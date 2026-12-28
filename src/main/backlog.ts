import type { Db } from './db/database'
import * as repo from './db/repo'
import { cards } from './views'
import type { BacklogItem, BacklogView } from '../shared/api'

/** conquista rara: menos de 10% dos jogadores */
export const RARE_PCT = 10
/** com menos desbloqueios do que isto, o ritmo do próprio jogo ainda não diz nada */
const MIN_UNLOCKS_FOR_PACE = 3
const MAX_HOURS_LEFT = 999
const HIDDEN_KEY = 'backlog_hidden'

interface GameCounts {
  gameId: number
  total: number
  unlocked: number
  leftRare: number
  xpLeft: number
}

/** conquistas oficiais de cada jogo; as "não verificáveis" ficam de fora (não há como as fazer) */
function officialCounts(db: Db): Map<number, GameCounts> {
  const rows = db
    .prepare(
      `SELECT a.game_id AS gameId, COUNT(*) AS total, COUNT(u.achievement_id) AS unlocked,
              SUM(CASE WHEN u.achievement_id IS NULL AND a.rarity_pct IS NOT NULL AND a.rarity_pct < ? THEN 1 ELSE 0 END) AS leftRare,
              SUM(CASE WHEN u.achievement_id IS NULL THEN a.xp ELSE 0 END) AS xpLeft
       FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
       WHERE a.origin != 'app' AND COALESCE(a.save_state, '') != 'unverifiable'
       GROUP BY a.game_id`
    )
    .all(RARE_PCT) as GameCounts[]
  return new Map(rows.map((r) => [r.gameId, r]))
}

export function backlogHidden(db: Db): Set<number> {
  try {
    const v = JSON.parse(repo.getSyncState(db, HIDDEN_KEY) ?? '[]') as unknown
    return new Set(Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : [])
  } catch {
    return new Set()
  }
}

export function setBacklogHidden(db: Db, gameId: number, hidden: boolean): void {
  const set = backlogHidden(db)
  if (hidden) set.add(gameId)
  else set.delete(gameId)
  saveBacklogHidden(db, set)
}

export function saveBacklogHidden(db: Db, set: Set<number>): void {
  repo.setSyncState(db, HIDDEN_KEY, JSON.stringify([...set].sort((a, b) => a - b)))
}

function median(xs: number[]): number | null {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

interface Candidate {
  item: Omit<BacklogItem, 'hoursLeft'>
  pace: number | null
  xpLeft: number
}

/**
 * Jogos começados e por acabar: pelo menos uma conquista oficial e ainda não todas.
 * Horas até aos 100% = ritmo do jogador nesse jogo (horas por conquista) × conquistas em falta,
 * com as raras a contar a dobrar. Sem ritmo próprio, usa a mediana dos outros jogos.
 */
export function backlogView(db: Db): BacklogView {
  const counts = officialCounts(db)
  const hidden = backlogHidden(db)
  const all: Candidate[] = []
  for (const g of cards(db)) {
    const c = counts.get(g.id)
    if (!c || c.unlocked === 0 || c.unlocked >= c.total) continue
    const pace = c.unlocked >= MIN_UNLOCKS_FOR_PACE && g.hoursPlayed > 0 ? g.hoursPlayed / c.unlocked : null
    all.push({
      item: {
        gameId: g.id,
        name: g.name,
        coverUrl: g.coverUrl,
        steamAppId: g.steamAppId,
        platforms: g.platforms,
        unlocked: c.unlocked,
        total: c.total,
        left: c.total - c.unlocked,
        leftRare: c.leftRare,
        hoursPlayed: g.hoursPlayed,
        lastPlayedAt: g.lastPlayedAt
      },
      pace,
      xpLeft: c.xpLeft
    })
  }
  const fallbackPace = median(all.map((c) => c.pace).filter((p): p is number => p !== null))
  const items: BacklogItem[] = []
  let xpLeft = 0
  const hiddenItems: { gameId: number; name: string }[] = []
  for (const c of all) {
    if (hidden.has(c.item.gameId)) {
      hiddenItems.push({ gameId: c.item.gameId, name: c.item.name })
      continue
    }
    const pace = c.pace ?? fallbackPace
    const hoursLeft =
      pace === null ? null : Math.min(MAX_HOURS_LEFT, Math.round(pace * (c.item.left + c.item.leftRare) * 10) / 10)
    items.push({ ...c.item, hoursLeft })
    xpLeft += c.xpLeft
  }
  // ordem por defeito: "Quase lá" (menos conquistas em falta primeiro)
  items.sort((a, b) => a.left - b.left || b.unlocked / b.total - a.unlocked / a.total || a.name.localeCompare(b.name))
  return {
    items,
    hidden: hiddenItems,
    totals: {
      games: items.length,
      left: items.reduce((n, i) => n + i.left, 0),
      hoursLeft: Math.round(items.reduce((n, i) => n + (i.hoursLeft ?? 0), 0)),
      xpLeft
    }
  }
}

/** ids dos jogos que estão no backlog agora (sem os escondidos) */
export function backlogGameIds(db: Db): number[] {
  return backlogView(db).items.map((i) => i.gameId)
}
