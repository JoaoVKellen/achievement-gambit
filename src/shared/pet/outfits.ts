import type { PetId } from './settings'

/**
 * O que os pets vestem. Uma roupa é uma folha inteira com as mesmas poses nos mesmos sítios; um acessório é pintado
 * na cabeça, quadro a quadro. A chave de cada peça ("roupa:<peça>") é a que os desbloqueios usam.
 */
export const OUTFITS = {
  'kitsu-samurai': { pet: 'kitsu', name: 'Samurai' }
} as const satisfies Record<string, { pet: PetId; name: string }>
export type OutfitId = keyof typeof OUTFITS

export const HATS = {
  coroa: { name: 'Coroa', pets: ['kitsu', 'sombra'] },
  oculos: { name: 'Óculos', pets: ['kitsu', 'sombra'] }
} as const satisfies Record<string, { name: string; pets: readonly PetId[] }>
export type HatId = keyof typeof HATS

/** null ou em falta: como nasceu */
export interface PetWear { outfit?: OutfitId | null; hat?: HatId | null }
/** Cada pet lembra-se do que tem vestido. */
export type PetWardrobe = Partial<Record<PetId, PetWear>>

export const pieceKey = (id: OutfitId | HatId): string => `roupa:${id}`
export const outfitsOf = (pet: PetId): OutfitId[] => (Object.keys(OUTFITS) as OutfitId[]).filter((id) => OUTFITS[id].pet === pet)
export const hatsOf = (pet: PetId): HatId[] => (Object.keys(HATS) as HatId[]).filter((id) => (HATS[id].pets as readonly PetId[]).includes(pet))

export function validWear(pet: PetId, v: unknown): v is PetWear {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  return Object.entries(v).every(([k, x]) => (k === 'outfit' ? x === null || outfitsOf(pet).includes(x) : k === 'hat' && (x === null || hatsOf(pet).includes(x))))
}
