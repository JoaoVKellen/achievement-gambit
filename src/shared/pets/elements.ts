/**
 * Os 8 elementos dos pets e a tabela de eficácia (ataque × defesa).
 * Cada elemento é muito eficaz (2×) contra exatamente 2 e fraco contra outros 2: pedra, papel, tesoura.
 */

export const ELEMENTS = ['fogo', 'agua', 'natureza', 'trovao', 'gelo', 'terra', 'luz', 'sombra'] as const
export type Element = (typeof ELEMENTS)[number]

export const ELEMENT_NAMES: Record<Element, string> = {
  fogo: 'Fogo',
  agua: 'Água',
  natureza: 'Natureza',
  trovao: 'Trovão',
  gelo: 'Gelo',
  terra: 'Terra',
  luz: 'Luz',
  sombra: 'Sombra'
}

export const ELEMENT_COLORS: Record<Element, string> = {
  fogo: '#E2583A',
  agua: '#428CE2',
  natureza: '#60B050',
  trovao: '#E2BE32',
  gelo: '#78C8EB',
  terra: '#B08650',
  luz: '#ECDA96',
  sombra: '#7A58B4'
}

type Row = Partial<Record<Element, number>>

/** só as casas diferentes de 1 */
const CHART: Record<Element, Row> = {
  fogo: { natureza: 2, gelo: 2, fogo: 0.5, agua: 0.5 },
  agua: { fogo: 2, terra: 2, agua: 0.5, natureza: 0.5 },
  natureza: { agua: 2, terra: 2, natureza: 0.5, fogo: 0.5 },
  trovao: { agua: 2, sombra: 2, trovao: 0.5, natureza: 0.5, terra: 0 },
  gelo: { natureza: 2, luz: 2, gelo: 0.5, fogo: 0.5 },
  terra: { fogo: 2, trovao: 2, natureza: 0.5 },
  luz: { sombra: 2, gelo: 2, luz: 0.5 },
  sombra: { luz: 2, trovao: 2, sombra: 0.5 }
}

/** Multiplicador de um golpe do elemento `attack` contra um pet do elemento `defense`. */
export function effectiveness(attack: Element, defense: Element): number {
  return CHART[attack][defense] ?? 1
}

export function isElement(v: unknown): v is Element {
  return typeof v === 'string' && (ELEMENTS as readonly string[]).includes(v)
}
