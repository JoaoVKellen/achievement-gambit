import type { Db } from './db/database'
import * as repo from './db/repo'
import { refreshLibrary } from './library/refresh'
import type { Detector, FileSystem, RegistryReader } from './platform/types'
import type { SteamApi } from './steam/api'
import { recomputeProgress, syncSteam } from './steam/sync'
import { syncAccount, type AccountDeps } from './accounts/sync'
import type { AccountProvider, Fetch } from './accounts/types'
import { runFallback } from './achievements/fallback'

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
  fallback?: { http: Fetch }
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
  if (deps.fallback && deps.steam) {
    try {
      const n = await runFallback({ db, http: deps.fallback.http, steam: deps.steam.api, nowSec, log: deps.log })
      if (n > 0) step(deps)
    } catch (e) {
      deps.log(`Plano de recurso falhou: ${String(e)}`)
    }
  }
  try {
    recomputeProgress(db, nowSec)
  } catch (e) {
    deps.log(`Recálculo falhou: ${String(e)}`)
  }
  return { errors }
}

/** Ao fechar um jogo: recolhe o appid Steam dele (se tiver) e recalcula. */
export async function syncAfterClose(
  deps: Pick<CycleDeps, 'db' | 'now' | 'steam'>,
  gameId: number
): Promise<void> {
  const nowSec = Math.floor(deps.now() / 1000)
  const appId = repo.steamAppIdOf(deps.db, gameId)
  if (deps.steam && appId !== null) {
    await syncSteam(deps.db, deps.steam.api, deps.steam.steamId, { appIds: [appId], now: nowSec })
  }
  recomputeProgress(deps.db, nowSec)
}
