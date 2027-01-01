import type { Db } from './db/database'
import * as repo from './db/repo'
import { cards } from './views'
import type { GameCard } from '../shared/api'
import type { CardChoices } from '../shared/cardFree'

/** O que o cartão Novo pode mostrar: os jogos a 100%, do mais difícil para o mais fácil, e os outros do mais jogado para o menos. */
export function cardChoices(db: Db, all: GameCard[] = cards(db)): CardChoices {
  // a mais difícil é a que tem a conquista com menos jogadores; no SQLite, as outras colunas vêm da linha do mínimo
  const hardest = new Map(
    (db.prepare(
      `SELECT a.game_id AS id, a.name AS name, MIN(a.rarity_pct) AS pct FROM unlocks u JOIN achievements a ON a.id = u.achievement_id
       WHERE u.unlocked_at IS NOT NULL AND a.origin <> 'app' AND a.rarity_pct IS NOT NULL GROUP BY a.game_id`
    ).all() as { id: number; name: string; pct: number }[]).map((r) => [r.id, r])
  )
  const favorite = Number(repo.getSyncState(db, 'profile_favorite'))
  return {
    platinums: all
      .filter((g) => g.achievementsTotal > 0 && g.achievementsUnlocked === g.achievementsTotal)
      .map((g) => ({ id: g.id, name: g.name, cover: g.coverUrl, achievement: hardest.get(g.id)?.name ?? '', rarityPct: hardest.get(g.id)?.pct ?? null }))
      .sort((a, b) => (a.rarityPct ?? 101) - (b.rarityPct ?? 101) || a.name.localeCompare(b.name, 'pt')),
    games: [...all].sort((a, b) => b.hoursPlayed - a.hoursPlayed).map((g) => ({ id: g.id, name: g.name, cover: g.coverUrl, hours: Math.round(g.hoursPlayed) })),
    favorite: all.some((g) => g.id === favorite) ? favorite : null
  }
}
