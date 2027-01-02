import type { PetFrame, Rect } from './brain'
import type { PetWear } from './outfits'

export const PET_EVENT_CHANNEL = 'ourox:pet'
/** O que a app manda às duas janelas pequenas do pet: a dele e a do gelo e da janela aspirada. */
export type PetEvent =
  /** ox, oy: canto da janela do pet no ecrã; cursor: rato dentro dela, ou null */
  | { k: 'quadro'; frame: PetFrame; wear?: PetWear; ox: number; oy: number; cursor: { x: number; y: number } | null }
  /** a janela encolhe até à boca, em `ms`; medidas a contar do canto da janela do efeito */
  | { k: 'aspirar'; image: string | null; rect: Rect; mouth: { x: number; y: number }; dir: 1 | -1; ms: number }
  | { k: 'gelo'; level: number; rect: Rect; mouth: { x: number; y: number } | null }
  /** o gelo parte-se (ou derrete) */
  | { k: 'partir'; melt: boolean }
  | { k: 'limpar' }
