import type { Db } from '../db/database'
import type { SessionRecap } from '../../shared/api'

/** abaixo disto foi um arranque falhado ou um engano: não há nada para contar */
export const RECAP_MIN_S = 60
/** um resumo que ninguém viu deixa de fazer sentido */
export const RECAP_EXPIRES_S = 12 * 3600
const MAX_LISTED = 3

/** O que se fez na última sessão acabada deste jogo: tempo, conquistas e XP. Null se foi demasiado curta. */
export function sessionRecap(db: Db, gameId: number): SessionRecap | null {
  const s = db.prepare(
    `SELECT id, started_at AS startedAt, ended_at AS endedAt FROM sessions
     WHERE game_id = ? AND ended_at IS NOT NULL ORDER BY ended_at DESC, id DESC LIMIT 1`
  ).get(gameId) as { id: number; startedAt: number; endedAt: number } | undefined
  if (!s || s.endedAt - s.startedAt < RECAP_MIN_S) return null
  const game = db.prepare(`SELECT name, cover_url AS coverUrl FROM games WHERE id = ?`).get(gameId) as { name: string; coverUrl: string | null } | undefined
  if (!game) return null
  const steam = db.prepare(`SELECT platform_game_id AS pid FROM game_platforms WHERE game_id = ? AND platform = 'steam' LIMIT 1`).get(gameId) as { pid: string } | undefined
  const got = db.prepare(
    `SELECT a.name, a.icon_url AS iconUrl, a.rarity_pct AS rarityPct, a.xp FROM unlocks u JOIN achievements a ON a.id = u.achievement_id
     WHERE a.game_id = ? AND u.unlocked_at IS NOT NULL AND u.unlocked_at >= ?
     ORDER BY COALESCE(a.rarity_pct, 101), a.xp DESC, a.id`
  ).all(gameId, s.startedAt) as { name: string; iconUrl: string | null; rarityPct: number | null; xp: number }[]
  return {
    id: s.id,
    gameId,
    gameName: game.name,
    steamAppId: steam && /^\d+$/.test(steam.pid) ? Number(steam.pid) : null,
    coverUrl: game.coverUrl,
    seconds: s.endedAt - s.startedAt,
    endedAt: s.endedAt,
    unlocks: got.length,
    xp: got.reduce((n, a) => n + a.xp, 0),
    top: got.slice(0, MAX_LISTED).map(({ name, iconUrl, rarityPct }) => ({ name, iconUrl, rarityPct }))
  }
}

/** Guarda o resumo até a janela o mostrar e o jogador o fechar. */
export class RecapHolder {
  private current: SessionRecap | null = null
  constructor(private nowSec: () => number) {}
  set(r: SessionRecap | null): void { if (r) this.current = r }
  /** começou outro jogo: o resumo antigo já não interessa */
  clear(): void { this.current = null }
  get(): SessionRecap | null {
    if (this.current && this.nowSec() - this.current.endedAt > RECAP_EXPIRES_S) this.current = null
    return this.current
  }
}
