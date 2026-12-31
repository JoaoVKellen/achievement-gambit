import type { GameCard } from './api'
import { matchesSearch, searchKey } from './search'

export const QUICK_MAX = 6
/** Procura rápida: sem texto, os últimos jogos abertos; com texto, os da Biblioteca que o têm no nome. */
export function quickResults(query: string, games: GameCard[]): GameCard[] {
  const q = searchKey(query)
  const recent = (a: GameCard, b: GameCard): number => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0)
  if (!q) return games.filter((g) => g.installed && g.lastPlayedAt !== null).sort(recent).slice(0, QUICK_MAX)
  const starts = (g: GameCard): number => Number(searchKey(g.name).startsWith(q))
  return games
    .filter((g) => matchesSearch(query, g.name))
    .sort((a, b) => starts(b) - starts(a) || Number(b.installed) - Number(a.installed) || recent(a, b) || a.name.localeCompare(b.name, 'pt'))
    .slice(0, QUICK_MAX)
}
