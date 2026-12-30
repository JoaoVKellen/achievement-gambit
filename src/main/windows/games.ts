import type { ActivityView, GameCard } from '../../shared/api'
import type { StartMenuChoice } from '../../shared/windows'

/** argumento dos atalhos e dos jogos recentes: abre este jogo em segundo plano */
const PLAY = '--jogar='
export const playArg = (gameId: number): string => `${PLAY}${gameId}`

/** O jogo pedido por um atalho, ou null. */
export function gameFromArgs(argv: readonly string[]): number | null {
  for (const a of argv) {
    const id = /^--jogar=([1-9]\d{0,14})$/.exec(a)?.[1]
    if (id) return Number(id)
  }
  return null
}

const RECENT_MAX = 6
export function recentGames(cards: GameCard[]): GameCard[] {
  return cards.filter((g) => g.installed && g.lastPlayedAt !== null).sort((a, b) => b.lastPlayedAt! - a.lastPlayedAt!).slice(0, RECENT_MAX)
}

/** Quanto o ícone enche (0 a 1), 'sem-fim' quando a loja não diz quanto falta, null sem instalações. */
export function taskbarProgress(items: ActivityView[]): number | 'sem-fim' | null {
  const active = items.filter((i) => i.kind === 'install' && i.phase === 'a-instalar')
  if (active.length === 0) return null
  const known = active.flatMap((i) => (i.percent === null ? [] : [i.percent]))
  return known.length > 0 ? known.reduce((t, p) => t + p, 0) / known.length / 100 : 'sem-fim'
}

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i
/** Um nome de ficheiro para cada jogo: sem os sinais que o Windows recusa e sem repetidos. */
export function shortcutNames(games: Pick<GameCard, 'id' | 'name'>[]): Map<number, string> {
  const used = new Set<string>()
  const out = new Map<number, string>()
  for (const g of games) {
    // eslint-disable-next-line no-control-regex
    const clean = g.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').slice(0, 80).replace(/[. ]+$/, '').trim()
    let name = clean || `Jogo ${g.id}`
    if (RESERVED.test(name) || used.has(name.toLowerCase())) name = `${name} (${g.id})`
    used.add(name.toLowerCase())
    out.set(g.id, name)
  }
  return out
}

export function startMenuGames(cards: GameCard[], choice: StartMenuChoice, chosen: number[]): GameCard[] {
  if (choice === 'nenhum') return []
  return cards.filter((g) => g.installed && (choice === 'todos' || chosen.includes(g.id)))
}
