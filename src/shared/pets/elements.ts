/**
 * Os 8 elementos dos pets e a tabela de eficácia (ataque × defesa).
 * Cada elemento é muito eficaz (2×) contra exatamente 2 e fraco contra outros 2: pedra, papel, tesoura.
 * Fogo > Natureza > Água > Fogo é o triângulo do início; os outros cinco fecham ciclos maiores.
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

/** muito eficaz e pouco eficaz */
export const SUPER = 1.5
export const WEAK = 0.75

const S = SUPER
const W = WEAK

type Row = Partial<Record<Element, number>>

/**
 * Só as casas diferentes de 1. Cada elemento é muito eficaz contra 2, pouco eficaz contra 2 (ele
 * próprio e mais um) e resiste a 2: a tabela é igual para todos, sem imunidades.
 */
const CHART: Record<Element, Row> = {
  fogo: { natureza: S, gelo: S, fogo: W, agua: W },
  agua: { fogo: S, terra: S, agua: W, natureza: W },
  natureza: { agua: S, terra: S, natureza: W, fogo: W },
  trovao: { agua: S, sombra: S, trovao: W, terra: W },
  gelo: { natureza: S, luz: S, gelo: W, sombra: W },
  terra: { fogo: S, trovao: S, terra: W, luz: W },
  luz: { sombra: S, gelo: S, luz: W, trovao: W },
  sombra: { luz: S, trovao: S, sombra: W, gelo: W }
}

/** Multiplicador de um golpe do elemento `attack` contra um pet do elemento `defense`. */
export function effectiveness(attack: Element, defense: Element): number {
  return CHART[attack][defense] ?? 1
}

export function isElement(v: unknown): v is Element {
  return typeof v === 'string' && (ELEMENTS as readonly string[]).includes(v)
}
