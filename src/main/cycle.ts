import type { Db } from './db/database'
import * as repo from './db/repo'
import { findExtraArt } from './library/extraArt'
import { refreshLibrary } from './library/refresh'
import type { Detector, FileSystem, RegistryReader } from './platform/types'
import type { SteamApi } from './steam/api'
import { recomputeProgress, syncSteam } from './steam/sync'
import { syncAccount, type AccountDeps } from './accounts/sync'
import type { AccountProvider, Fetch } from './accounts/types'
import { runFallback } from './achievements/fallback'
import { findCovers } from './library/covers'
import { runSaveRules } from './saves/engine'
import type { SaveEnv } from './saves/rules'
import { SAVE_PACKS } from './saves/packs'
import { syncSteamFamily, type FamilySyncDeps } from './steam/family'
import { syncRetro, syncRetroGame } from './retro/sync'
import type { RetroCredentials } from './retro/api'
import { loadUserPacks, mergePacks } from './saves/userPacks'

export interface SteamAccess {
  api: SteamApi
  steamId: string
}

export interface CycleDeps {
  db: Db
  detectors: Detector[]
  fs: FileSystem
  reg: RegistryReader
  log: (msg: string) => void
  /** milissegundos */
  now: () => number
  steam: SteamAccess | null
  /** Estado a guardar quando não há acesso Steam (por defeito 'sem-chave'). */
  noSteamStatus?: 'sem-chave' | 'sem-conta'
  /** Chamado depois do refresh da biblioteca e depois da recolha Steam (para a interface atualizar). */
  onStep?: () => void
  /** Contas das lojas ligadas por login (cada uma isolada: uma falha não pára as outras). */
  accounts?: { providers: AccountProvider[]; deps: Omit<AccountDeps, 'db' | 'log' | 'nowSec'> }
  /** Plano de recurso de conquistas (lista da Steam para jogos de outras lojas); precisa da chave Steam. */
  fallback?: { http: Fetch; /** chave da SteamGridDB para as capas que a Steam não tem */ sgdbKey?: () => string | null }
  /** Regras de save: confirmam as conquistas "por confirmar" lendo o save do próprio jogo. */
  saves?: SavesConfig
  /** Steam Family: jogos que a família partilha contigo (só com a ligação feita em Definições) */
  steamFamily?: Omit<FamilySyncDeps, 'db' | 'log'>
  /** RetroAchievements (0.18.0): conquistas dos jogos de emulação, com a conta do jogador */
  retro?: RetroAccess
}

export interface RetroAccess {
  http: Fetch
  creds(): RetroCredentials | null
}

export interface SavesConfig {
  env: SaveEnv
  /** pasta com pacotes extra do utilizador (.json) */
  userPackDir?: string
}

async function confirmBySaves(
  deps: Pick<CycleDeps, 'db' | 'fs' | 'log' | 'saves'>,
  nowSec: number,
  gameIds?: number[]
): Promise<number> {
  if (!deps.saves) return 0
  try {
    const user = deps.saves.userPackDir ? await loadUserPacks(deps.fs, deps.saves.userPackDir, deps.log) : []
    return await runSaveRules({
      db: deps.db,
      fs: deps.fs,
      env: deps.saves.env,
      packs: mergePacks(user, SAVE_PACKS),
      nowSec,
      log: deps.log,
      gameIds
    })
  } catch (e) {
    deps.log(`Regras de save falharam: ${String(e)}`)
    return 0
  }
}

function step(deps: CycleDeps): void {
  try {
    deps.onStep?.()
  } catch (e) {
    deps.log(`Aviso de progresso falhou: ${String(e)}`)
  }
}

/** Refresh da biblioteca + recolha Steam + recálculo. Nunca lança. */
export async function runSyncCycle(deps: CycleDeps): Promise<{ errors: string[] }> {
  const { db } = deps
  let errors: string[] = []
  try {
    await refreshLibrary(db, deps.detectors, { fs: deps.fs, reg: deps.reg, log: deps.log })
  } catch (e) {
    deps.log(`Refresh falhou: ${String(e)}`)
  }
  step(deps)
  const nowSec = Math.floor(deps.now() / 1000)
  if (deps.steam) {
    try {
      errors = (await syncSteam(db, deps.steam.api, deps.steam.steamId, { now: nowSec })).errors
    } catch (e) {
      deps.log(`Recolha Steam falhou: ${String(e)}`)
    }
  } else {
    repo.setSyncState(db, 'steam_status', deps.noSteamStatus ?? 'sem-chave')
  }
  step(deps)
  for (const provider of deps.accounts?.providers ?? []) {
    try {
      await syncAccount(provider, {
        ...deps.accounts!.deps,
        db,
        log: deps.log,
        nowSec: () => Math.floor(deps.now() / 1000)
      })
    } catch (e) {
      deps.log(`Conta ${provider.id} falhou: ${String(e)}`)
    }
  }
  if (deps.accounts?.providers.length) step(deps)
  if (deps.steamFamily && (await syncSteamFamily({ ...deps.steamFamily, db, log: deps.log }))) step(deps)
  if (deps.retro) {
    const creds = deps.retro.creds()
    if (creds) {
      await syncRetro({ db, http: deps.retro.http, creds, nowSec, log: deps.log })
      step(deps)
    }
  }
  try {
    // jogos juntados pela Loja que entretanto chegaram por uma loja
    if (repo.dropStorePlaceholders(db) > 0) step(deps)
  } catch (e) {
    deps.log(`Limpeza dos jogos da Loja falhou: ${String(e)}`)
  }
  if (deps.fallback && deps.steam) {
    try {
      const n = await runFallback({ db, http: deps.fallback.http, steam: deps.steam.api, nowSec, log: deps.log })
      if (n > 0) step(deps)
    } catch (e) {
      deps.log(`Plano de recurso falhou: ${String(e)}`)
    }
  }
  if (deps.fallback) {
    const n = await findCovers({ db, http: deps.fallback.http, nowSec, log: deps.log, sgdbKey: deps.fallback.sgdbKey?.() ?? null })
    const art = await findExtraArt({ db, http: deps.fallback.http, nowSec, log: deps.log, sgdbKey: deps.fallback.sgdbKey?.() ?? null })
    if (n > 0 || art > 0) step(deps)
  }
  await confirmBySaves(deps, nowSec)
  try {
    recomputeProgress(db, nowSec)
  } catch (e) {
    deps.log(`Recálculo falhou: ${String(e)}`)
  }
  return { errors }
}

/** Ao fechar um jogo: recolhe o appid Steam dele (se tiver), relê o save dele (se houver regras) e recalcula. */
export async function syncAfterClose(
  deps: Pick<CycleDeps, 'db' | 'now' | 'steam'> & Partial<Pick<CycleDeps, 'fs' | 'log' | 'saves' | 'retro'>>,
  gameId: number
): Promise<void> {
  const nowSec = Math.floor(deps.now() / 1000)
  const appId = repo.steamAppIdOf(deps.db, gameId)
  if (deps.steam && appId !== null) {
    await syncSteam(deps.db, deps.steam.api, deps.steam.steamId, { appIds: [appId], now: nowSec })
  }
  // jogo de emulação com conquistas do RetroAchievements: relê as dele
  if (deps.retro) {
    const creds = deps.retro.creds()
    if (creds) await syncRetroGame({ db: deps.db, http: deps.retro.http, creds, nowSec, log: deps.log ?? (() => undefined) }, gameId)
  }
  if (deps.fs && deps.saves) {
    await confirmBySaves({ db: deps.db, fs: deps.fs, log: deps.log ?? (() => undefined), saves: deps.saves }, nowSec, [gameId])
  }
  recomputeProgress(deps.db, nowSec)
}
