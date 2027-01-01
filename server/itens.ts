import { isItem, ITEMS, type ItemKey } from '../src/shared/pet/unlocks'
import { PETS, type PetId } from '../src/shared/pet/settings'

/**
 * Coisas que se abrem com código e não são só minhas nem trazem ficheiros: os pets. Os códigos fixos têm 16 letras ao acaso,
 * por isso o sha256 pode estar à vista sem dar para adivinhar o texto. Um código curto ou escolhido nunca vem para aqui.
 */
export const ITEM_CODES: { hash: string; item: ItemKey }[] = [
  { hash: '136c97604160e2d13a1a4f1e3184d8cb07d3382cbefee2b8666aad3f25cd87c7', item: 'pet:grifo' }
]
/** O que o dono pode dar com um código: tudo o que não é já de todos. */
export const canGive = (v: unknown): v is ItemKey => isItem(v) && ITEMS[v].by !== 'livre'
export const itemName = (k: ItemKey): string => PETS[k.slice(4) as PetId].name
