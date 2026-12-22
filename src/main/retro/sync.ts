import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { normalizeName } from '../library/normalize'
import { xpFor } from '../xp/rules'
import { AccountExpiredError, AccountOfflineError, type Fetch } from '../accounts/types'
import { emuLinkId, parseEmuLinkId, type SystemId } from '../../shared/emulation'
import { RA_CONSOLES, RA_LINK_PREFIX, cleanRaTitle, isRaExtra, isRaPath, type RetroStatus, type RetroView } from '../../shared/retro'
import { raCompletion, raGame, type RaGame, type RaGameSummary, type RetroCredentials } from './api'

/** a lista da conta lê-se no máximo a cada 30 min (a API tem limite de pedidos) */
export const RETRO_EVERY_S = 30 * 60

const K = {
  status: 'ra_status',
  user: 'ra_user',
  games: 'ra_games',
  last: 'ra_last',
  /** { id do jogo no site: id do jogo na Biblioteca } */
  map: 'ra_map',
  /** { id do jogo no site: "conquistas feitas/total" da última leitura } */
  seen: 'ra_seen'
} as const

const readJson = <T extends object>(db: Db, key: string): T => {
  try {
    const v: unknown = JSON.parse(repo.getSyncState(db, key) ?? '{}')
    return (v && typeof v === 'object' ? v : {}) as T
  } catch {
    return {} as T
  }
}

export function retroView(db: Db, connected: boolean): RetroView {
  const s = repo.getSyncState(db, K.status)
  const status: RetroStatus = !connected ? (s === 'expirada' ? 'expirada' : 'desligado') : s === 'erro' || s === 'expirada' ? s : 'ligado'
  const map = readJson<Record<string, number>>(db, K.map)
  const games = repo.getSyncState(db, K.games)
  const withFile = connected
    ? Object.values(map).filter((id) => retroLinks(db, id).some((l) => !isRaPath(l.path))).length
    : null
  const last = repo.getSyncState(db, K.last)
  return {
    status,
    user: connected ? repo.getSyncState(db, K.user) || null : null,
    games: connected && games ? Number(games) : null,
    withFile,
    lastSync: connected && last ? Number(last) : null
  }
}

/** Depois de a chave ser aceite. */
export function markRetroConnected(db: Db, user: string): void {
  repo.setSyncState(db, K.user, user)
  repo.setSyncState(db, K.status, 'ligado')
  repo.setSyncState(db, K.last, '0')
}

/** Desligar: a chave sai; as conquistas já lidas ficam (como nas outras contas). */
export function markRetroDisconnected(db: Db): void {
  for (const k of [K.status, K.user, K.games, K.last, K.seen]) repo.setSyncState(db, k, '')
}

function retroLinks(db: Db, gameId: number): { system: SystemId; path: string; pid: string }[] {
  const rows = db.prepare("SELECT platform_game_id AS pid FROM game_platforms WHERE game_id = ? AND platform = 'emulacao'").all(gameId) as { pid: string }[]
  return rows.flatMap((r) => {
    const p = parseEmuLinkId(r.pid)
    return p ? [{ ...p, pid: r.pid }] : []
  })
}

/**
 * O jogo da Biblioteca para um jogo do site: o já ligado antes; senão o jogo de emulação da mesma
 * consola com o mesmo nome; senão um jogo novo, por instalar ("<sistema>|ra:<id>"), com a capa do site.
 */
function resolveGame(db: Db, s: RaGameSummary, system: SystemId, map: Record<string, number>, boxArt: string | null): number {
  const known = map[String(s.gameId)]
  if (known !== undefined && db.prepare('SELECT 1 FROM games WHERE id = ?').get(known) !== undefined) return known
  const name = cleanRaTitle(s.title)
  const raLink = emuLinkId(system, `${RA_LINK_PREFIX}${s.gameId}`)
  const linked = repo.findGameIdByLink(db, 'emulacao', raLink)
  if (linked !== null) return linked
  if (!isRaExtra(s.title)) {
    const key = normalizeName(name)
    const rows = db
      .prepare("SELECT g.id, g.name, p.platform_game_id AS pid FROM game_platforms p JOIN games g ON g.id = p.game_id WHERE p.platform = 'emulacao'")
      .all() as { id: number; name: string; pid: string }[]
    const hit = rows.find((r) => parseEmuLinkId(r.pid)?.system === system && normalizeName(r.name) === key)
    if (hit) return hit.id
  }
  // jogo novo: nunca se junta pelo nome a um jogo de PC com o mesmo nome
  const r = db
    .prepare("INSERT INTO games (name, cover_url, preferred_platform, exe_path, installed) VALUES (?, ?, 'emulacao', NULL, 0)")
    .run(name, boxArt ?? s.iconUrl)
  const id = Number(r.lastInsertRowid)
  repo.addPlatformLink(db, id, { platform: 'emulacao', platformGameId: raLink, installDir: null })
  return id
}

/** Grava as conquistas do jogo; devolve quantas ficaram desbloqueadas de novo. */
export function mergeRetroGame(db: Db, gameId: number, g: RaGame, nowSec: number): number {
  let added = 0
  db.transaction(() => {
    for (const a of g.achievements) {
      const id = repo.upsertAchievement(db, {
        gameId,
        origin: 'platform',
        platform: 'emulacao',
        apiName: `ra:${a.id}`,
        name: a.title,
        description: a.description,
        iconUrl: a.badgeUrl,
        rarityPct: a.rarityPct,
        xp: xpFor(a.rarityPct)
      })
      if (a.unlockedAt === null) continue
      if (db.prepare('SELECT 1 FROM unlocks WHERE achievement_id = ?').get(id) === undefined) added++
      repo.unlock(db, id, a.unlockedAt > 0 ? a.unlockedAt : nowSec, undefined, a.hardcore)
    }
  })()
  return added
}

export interface RetroSyncDeps {
  db: Db
  http: Fetch
  creds: RetroCredentials | null
  nowSec: number
  log(m: string): void
  /** ignora os 30 min (ligar a conta, Atualizar) */
  force?: boolean
}

/** Lê a conta: jogos com progresso e, dos que mudaram, as conquistas. Devolve o estado. */
export async function syncRetro(deps: RetroSyncDeps): Promise<RetroStatus> {
  const { db, creds, nowSec } = deps
  if (!creds) return 'desligado'
  const last = Number(repo.getSyncState(db, K.last) || 0)
  if (!deps.force && nowSec - last < RETRO_EVERY_S) return retroView(db, true).status
  try {
    const list = await raCompletion(deps.http, creds)
    const map = readJson<Record<string, number>>(db, K.map)
    const seen = readJson<Record<string, string>>(db, K.seen)
    let count = 0
    for (const s of list) {
      const system = RA_CONSOLES[s.consoleId]
      if (!system) continue
      count++
      const stamp = `${s.numAwarded}/${s.maxPossible}`
      const known = map[String(s.gameId)]
      if (seen[String(s.gameId)] === stamp && known !== undefined && db.prepare('SELECT 1 FROM games WHERE id = ?').get(known) !== undefined) continue
      try {
        const g = await raGame(deps.http, creds, s.gameId)
        const gameId = resolveGame(db, s, system, map, g.boxArtUrl)
        map[String(s.gameId)] = gameId
        mergeRetroGame(db, gameId, g, nowSec)
        seen[String(s.gameId)] = stamp
      } catch (e) {
        if (e instanceof AccountExpiredError || e instanceof AccountOfflineError) throw e
        deps.log(`RetroAchievements: jogo ${s.gameId} falhou (${e instanceof Error ? e.message : String(e)})`)
      }
    }
    repo.setSyncState(db, K.map, JSON.stringify(map))
    repo.setSyncState(db, K.seen, JSON.stringify(seen))
    repo.setSyncState(db, K.games, String(count))
    repo.setSyncState(db, K.last, String(nowSec))
    repo.setSyncState(db, K.status, 'ligado')
    return 'ligado'
  } catch (e) {
    // falhou: só volta a tentar no próximo intervalo de 30 min (a API tem limite de pedidos)
    repo.setSyncState(db, K.last, String(nowSec))
    if (e instanceof AccountExpiredError) {
      repo.setSyncState(db, K.status, 'expirada')
      return 'expirada'
    }
    if (e instanceof AccountOfflineError) {
      deps.log(`RetroAchievements: sem ligação (${e.message})`)
      return retroView(db, true).status
    }
    deps.log(`RetroAchievements: falha na leitura (${e instanceof Error ? e.message : String(e)})`)
    repo.setSyncState(db, K.status, 'erro')
    return 'erro'
  }
}

/** Com o jogo aberto: relê só as conquistas dele (de 2 em 2 min, como a Steam). Devolve as novas. */
export async function syncRetroGame(deps: Omit<RetroSyncDeps, 'force'>, gameId: number): Promise<number> {
  if (!deps.creds) return 0
  const map = readJson<Record<string, number>>(deps.db, K.map)
  const raId = Object.entries(map).find(([, id]) => id === gameId)?.[0]
  if (!raId) return 0
  try {
    const g = await raGame(deps.http, deps.creds, Number(raId))
    return mergeRetroGame(deps.db, gameId, g, deps.nowSec)
  } catch (e) {
    deps.log(`RetroAchievements: leitura do jogo aberto falhou (${e instanceof Error ? e.message : String(e)})`)
    return 0
  }
}
