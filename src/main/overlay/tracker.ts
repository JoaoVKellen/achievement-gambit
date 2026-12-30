import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { progressKey } from '../steam/progress'
import type { FollowResult, TrackerItem, TrackerView } from '../../shared/api'

/** quantas conquistas se podem seguir em cada jogo */
export const MAX_FOLLOWED = 5

type Row = Omit<TrackerItem, 'progress' | 'hidden' | 'followed'> & { cur: number | null; tot: number | null; hidden: number; followedAt: number | null; unverifiable: number }
type Item = TrackerItem & { followedAt: number | null; unverifiable: boolean }

/** As oficiais que faltam neste jogo. */
function missing(db: Db, gameId: number): Item[] {
  const rows = db.prepare(
    `SELECT a.id, a.name, a.description, a.icon_url AS iconUrl, a.rarity_pct AS rarityPct, a.hidden, COALESCE(a.save_state = 'unverifiable', 0) AS unverifiable,
            p.current AS cur, p.total AS tot, f.added_at AS followedAt
     FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
     LEFT JOIN achievement_progress p ON p.achievement_id = a.id LEFT JOIN followed_achievements f ON f.achievement_id = a.id
     WHERE a.game_id = ? AND a.origin <> 'app' AND u.achievement_id IS NULL`
  ).all(gameId) as Row[]
  return rows.map(({ cur, tot, hidden, followedAt, unverifiable, ...a }) => ({
    ...a,
    progress: cur !== null && tot !== null ? { current: cur, total: tot } : null,
    hidden: hidden === 1,
    followed: followedAt !== null,
    followedAt,
    unverifiable: unverifiable === 1
  }))
}

const done = (a: TrackerItem): number => (a.progress ? a.progress.current / a.progress.total : 0)
const byRarity = (x: TrackerItem, y: TrackerItem): number => (y.rarityPct ?? -1) - (x.rarityPct ?? -1)
const byProgress = (x: TrackerItem, y: TrackerItem): number => done(y) - done(x) || byRarity(x, y) || x.id - y.id
const clean = ({ followedAt: _f, unverifiable: _u, ...a }: Item): TrackerItem => a

export const EMPTY_TRACKER: TrackerView = { followed: [], suggestions: [], staleAt: null }

/** O que o widget mostra: as seguidas, a mais perto de cair e a que mais jogadores têm. */
export function trackerView(db: Db, gameId: number): TrackerView {
  const all = missing(db, gameId)
  const followed = all.filter((a) => a.followed).sort((x, y) => x.followedAt! - y.followedAt! || x.id - y.id)
  // escondidas não se sugerem: o nome e a descrição podem estragar a história
  const free = all.filter((a) => !a.followed && !a.hidden && !a.unverifiable)
  const near = free.filter((a) => done(a) > 0).sort(byProgress)[0]
  const common = free.filter((a) => a !== near && a.rarityPct !== null).sort(byRarity)[0]
  const suggestions: TrackerView['suggestions'] = []
  if (near) suggestions.push({ why: 'perto', item: clean(near) })
  if (common) suggestions.push({ why: 'comum', item: clean(common) })
  // sem progresso nem raridade (lojas que não os dão): uma qualquer, sem dizer que é a mais fácil
  if (suggestions.length === 0 && free[0]) suggestions.push({ why: null, item: clean(free[0]) })
  const appId = repo.steamAppIdOf(db, gameId)
  const stamp = appId === null ? null : repo.getSyncState(db, progressKey(appId))
  return { followed: followed.map(clean), suggestions, staleAt: stamp?.startsWith('pc:') && all.some((a) => a.progress) ? Number(stamp.slice(3)) : null }
}

/** Todas as que faltam, as mais adiantadas primeiro e depois as mais comuns. */
export function trackerList(db: Db, gameId: number): TrackerItem[] {
  return missing(db, gameId).filter((a) => !a.unverifiable).sort(byProgress).map(clean)
}

export function setFollowed(db: Db, id: number, on: boolean, now: number): FollowResult {
  if (!on) {
    db.prepare('DELETE FROM followed_achievements WHERE achievement_id = ?').run(id)
    return { ok: true }
  }
  const a = db.prepare(
    `SELECT a.game_id AS gameId FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
     WHERE a.id = ? AND a.origin <> 'app' AND u.achievement_id IS NULL AND COALESCE(a.save_state, '') <> 'unverifiable'`
  ).get(id) as { gameId: number } | undefined
  if (!a) return { ok: false, error: 'indisponivel' }
  const others = missing(db, a.gameId).filter((x) => x.followed && x.id !== id).length
  if (others >= MAX_FOLLOWED) return { ok: false, error: 'limite' }
  db.prepare('INSERT OR IGNORE INTO followed_achievements (achievement_id, added_at) VALUES (?, ?)').run(id, now)
  return { ok: true }
}
