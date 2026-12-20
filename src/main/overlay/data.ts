import type { Db } from '../db/database'
import type { OverlayView } from '../../shared/api'

interface GameRow { id: number; name: string; steamAppId: number | null; coverUrl: string | null }

/**
 * Dados do quick overlay: o jogo aberto (ou o último jogado), o que se ganhou nesta sessão e a
 * conquista que falta mais fácil (o atalho é preenchido pela ipc). `runningIds`: jogos com sessão
 * aberta segundo o vigia de processos (lançados pelo Gambit ou encontrados abertos).
 */
export function overlayView(db: Db, runningIds: number[]): OverlayView {
  const open = db.prepare(
    `SELECT s.game_id AS gameId, s.started_at AS startedAt FROM sessions s
     WHERE s.ended_at IS NULL ORDER BY s.started_at DESC`
  ).all() as { gameId: number; startedAt: number }[]
  const live = open.find((s) => runningIds.includes(s.gameId)) ?? null
  const gameId = live?.gameId ?? (db.prepare(
    `SELECT game_id AS gameId FROM sessions ORDER BY COALESCE(ended_at, started_at) DESC LIMIT 1`
  ).get() as { gameId: number } | undefined)?.gameId ?? null
  const empty: OverlayView = { game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, next: null, achievements: { total: 0, unlocked: 0 }, hotkey: '' }
  if (gameId === null) return empty
  const game = gameRow(db, gameId)
  if (!game) return empty

  let sessionUnlocks = 0, sessionXp = 0
  if (live) {
    const r = db.prepare(
      `SELECT COUNT(*) AS n, COALESCE(SUM(a.xp), 0) AS xp FROM unlocks u JOIN achievements a ON a.id = u.achievement_id
       WHERE a.game_id = ? AND u.unlocked_at IS NOT NULL AND u.unlocked_at >= ?`
    ).get(gameId, live.startedAt) as { n: number; xp: number }
    sessionUnlocks = r.n
    sessionXp = r.xp
  }

  const locked = db.prepare(
    `SELECT a.name, a.description, a.icon_url AS iconUrl, a.rarity_pct AS rarityPct,
            u.progress_current AS cur, u.progress_total AS tot
     FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
     WHERE a.game_id = ? AND a.origin <> 'app' AND u.unlocked_at IS NULL`
  ).all(gameId) as { name: string; description: string | null; iconUrl: string | null; rarityPct: number | null; cur: number | null; tot: number | null }[]
  const withProgress = locked.filter((a) => a.tot && a.tot > 0 && a.cur !== null && a.cur < a.tot)
  const pick = withProgress.length
    ? withProgress.sort((x, y) => (y.cur! / y.tot!) - (x.cur! / x.tot!))[0]
    : locked.sort((x, y) => (y.rarityPct ?? -1) - (x.rarityPct ?? -1))[0]
  const next = pick
    ? { name: pick.name, description: pick.description, iconUrl: pick.iconUrl, rarityPct: pick.rarityPct, progress: pick.tot && pick.cur !== null ? { current: pick.cur, total: pick.tot } : null }
    : null

  const counts = db.prepare(
    `SELECT COUNT(*) AS total, COUNT(u.achievement_id) AS unlocked
     FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
     WHERE a.game_id = ? AND a.origin <> 'app'`
  ).get(gameId) as { total: number; unlocked: number }

  return { game, running: !!live, sessionStartedAt: live?.startedAt ?? null, sessionUnlocks, sessionXp, next, achievements: counts, hotkey: '' }
}

function gameRow(db: Db, id: number): GameRow | null {
  const g = db.prepare(`SELECT id, name, cover_url AS coverUrl FROM games WHERE id = ?`).get(id) as { id: number; name: string; coverUrl: string | null } | undefined
  if (!g) return null
  const steam = db.prepare(`SELECT platform_game_id AS pid FROM game_platforms WHERE game_id = ? AND platform = 'steam' LIMIT 1`).get(id) as { pid: string } | undefined
  const appId = steam && /^\d+$/.test(steam.pid) ? Number(steam.pid) : null
  return { id: g.id, name: g.name, steamAppId: appId, coverUrl: g.coverUrl }
}
