/** Ficha de personagem: barras tiradas dos números verdadeiros do perfil, de 0 a 100. */
import type { ProfilePageView } from './api'
import type { SectionKey } from './profileCustom'

export interface SheetNumbers {
  games: number
  hours: number
  /** conquistas que menos de 1% dos jogadores têm */
  legendary: number
  stores: number
  /** dias com jogo ou conquistas nos últimos 30; null quando o mapa está escondido */
  activeDays: number | null
}
export interface SheetBar { name: string; value: number; how: string }

/** sobe depressa ao princípio e devagar perto do fim: `half` vale 50 */
const grow = (n: number, half: number, top: number): number => (n >= top ? 100 : Math.min(99, Math.round((n / (n + half)) * 100)))

export function sheetBars(n: SheetNumbers): SheetBar[] {
  return [
    { name: 'Dedicação', value: grow(n.hours, 400, 10_000), how: 'Horas de jogo' },
    { name: 'Raridade', value: grow(n.legendary, 12, 300), how: 'Conquistas que menos de 1% têm' },
    { name: 'Variedade', value: Math.min(100, Math.round((n.stores / 6) * 100)), how: 'Lojas diferentes' },
    ...(n.activeDays === null ? [] : [{ name: 'Ritmo', value: Math.min(100, Math.round((n.activeDays / 30) * 100)), how: 'Dias a jogar nos últimos 30' }]),
    { name: 'Coleção', value: grow(n.games, 120, 2000), how: 'Jogos na biblioteca' }
  ]
}

const DAY_MS = 86_400_000
/** As barras de uma página de perfil, sem o que a pessoa escondeu; `legendary` vem do perfil curto. */
export function sheetOf(p: Pick<ProfilePageView, 'numbers' | 'stores' | 'activity'>, legendary: number, hidden: SectionKey[]): SheetBar[] | null {
  if (hidden.includes('numeros')) return null
  const today = Date.parse(p.activity.today)
  const recent = p.activity.days.filter((d) => (d.seconds > 0 || d.unlocks > 0) && today - Date.parse(d.day) < 30 * DAY_MS)
  return sheetBars({
    games: p.numbers.games, hours: p.numbers.hours, legendary,
    stores: Math.max(p.numbers.stores, p.stores.length), activeDays: hidden.includes('mapa') ? null : recent.length
  })
}
