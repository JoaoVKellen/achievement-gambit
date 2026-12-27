/** Contas dos ecrãs do telemóvel, a partir do resumo do PC. */
import type { Platform } from '../shared/api'
import type { MobileAchievement, MobileGame, MobileSnapshot } from '../shared/mobile/snapshot'
import { matchesSearch } from '../shared/search'

const LETTERS = 'STQQSSD'
const key = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export interface Week { days: { letter: string; seconds: number; today: boolean }[]; seconds: number; played: number }

/** A semana de agora, de segunda a domingo. */
export function weekOf(days: MobileSnapshot['days'], now: Date): Week {
  const by = new Map(days.map((d) => [d.day, d.seconds]))
  const today = (now.getDay() + 6) % 7
  const list = [...LETTERS].map((letter, i) => ({
    letter, today: i === today,
    seconds: by.get(key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - today + i))) ?? 0
  }))
  return { days: list, seconds: list.reduce((n, d) => n + d.seconds, 0), played: list.filter((d) => d.seconds > 0).length }
}

export type Order = 'recente' | 'horas' | 'nome'
export const ORDERS: { key: Order; name: string }[] = [
  { key: 'recente', name: 'última sessão' },
  { key: 'horas', name: 'horas' },
  { key: 'nome', name: 'nome' }
]
const collator = new Intl.Collator('pt', { sensitivity: 'base', numeric: true })

export function filterGames(games: MobileGame[], f: { query: string; store: Platform | null; order: Order }): MobileGame[] {
  const list = games.filter((g) => (f.store === null || g.stores.includes(f.store)) && matchesSearch(f.query, g.name))
  if (f.order === 'nome') return list.sort((a, b) => collator.compare(a.name, b.name))
  if (f.order === 'horas') return list.sort((a, b) => b.hours - a.hours)
  return list.sort((a, b) => (b.last ?? 0) - (a.last ?? 0))
}

export function storesOf(games: MobileGame[]): Platform[] {
  const n = new Map<Platform, number>()
  for (const g of games) for (const p of g.stores) n.set(p, (n.get(p) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1]).map(([p]) => p)
}

export const pctOf = (g: MobileGame): number => (g.total > 0 ? Math.floor((g.done / g.total) * 100) : 0)

export const almostDone = (games: MobileGame[]): MobileGame[] =>
  games.filter((g) => g.done > 0 && g.done < g.total).sort((a, b) => b.done / b.total - a.done / a.total || a.total - a.done - (b.total - b.done)).slice(0, 10)

export type AchievementList = 'recentes' | 'raras' | 'falta'

/** 'falta' vem da mais fácil para a mais difícil, e só de jogos já começados. */
export function achievementsFor(list: MobileAchievement[], games: MobileGame[], kind: AchievementList): MobileAchievement[] {
  if (kind === 'recentes') return list.filter((a) => a.at !== null).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
  if (kind === 'raras') return list.filter((a) => a.at !== null && a.rarity !== null).sort((a, b) => (a.rarity ?? 0) - (b.rarity ?? 0))
  const started = new Set(games.filter((g) => g.hours > 0 || g.done > 0).map((g) => g.id))
  return list.filter((a) => a.at === null && started.has(a.game)).sort((a, b) => (b.rarity ?? -1) - (a.rarity ?? -1))
}
