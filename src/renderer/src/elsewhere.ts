import type { ElsewhereView, GameCard } from '../../shared/api'

/** Os jogos recentes, até max, com lugar garantido para o que se abriu por último noutro aparelho: se já lá está, não muda de sítio. */
export function withElsewhere(recent: GameCard[], elsewhere: ElsewhereView | null, max: number): GameCard[] {
  const list = recent.slice(0, max)
  if (!elsewhere || list.some((g) => g.id === elsewhere.game.id)) return list
  return [...list.slice(0, max - 1), elsewhere.game]
}

export const installedHere = (g: Pick<GameCard, 'installed'>): string => (g.installed ? 'Instalado neste aparelho' : 'Não está instalado neste aparelho')
