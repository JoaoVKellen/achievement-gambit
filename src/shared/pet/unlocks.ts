import { EARNED_TAGS, type TagMetric } from '../profileTags'
import { OUTFITS, pieceName, type OutfitId, type PieceId } from './outfits'
import { PET_IDS, PETS, type PetId } from './settings'

/**
 * O que se abre: cada coisa tem uma chave "tipo:nome" e uma forma de abrir. Há pets e peças de roupa; outra coisa entra com
 * o seu tipo nesta lista e serve-se do mesmo registo, dos mesmos códigos e do mesmo aviso. O que se abre não volta a fechar.
 */
export type ItemKey = `pet:${PetId}` | `roupa:${PieceId}`
export interface Goal { text: string; metric: TagMetric | 'hora-zero'; target: number }
export type Opens =
  | { by: 'livre' }
  /** com uma etiqueta do perfil já ganha */
  | { by: 'etiqueta'; tag: string }
  /** com todas estas contas feitas */
  | { by: 'metas'; goals: Goal[] }
  /** só o servidor sabe o código (server/extras.ts) */
  | { by: 'codigo' }

export const ITEMS: Record<ItemKey, Opens> = {
  'pet:kitsu': { by: 'livre' },
  'pet:ouro': { by: 'etiqueta', tag: 'coroado' },
  'pet:fenix': { by: 'etiqueta', tag: 'bom-filho' },
  'pet:gelatina': { by: 'etiqueta', tag: 'dia-em-cheio' },
  'pet:sombra': { by: 'metas', goals: [
    { text: 'Conquistas entre a meia-noite e as 5h', metric: 'madrugada', target: 10 },
    { text: 'Uma delas entre as 00:00 e as 00:59', metric: 'hora-zero', target: 1 }
  ] },
  'pet:geada': { by: 'etiqueta', tag: 'olho-de-lince' },
  'pet:grifo': { by: 'codigo' },
  'roupa:kitsu-samurai': { by: 'etiqueta', tag: 'semana-cheia' },
  'roupa:ouro-feiticeiro': { by: 'etiqueta', tag: 'realeza' },
  'roupa:fenix-astronauta': { by: 'etiqueta', tag: 'cem-horas' },
  'roupa:gelatina-pirata': { by: 'etiqueta', tag: 'viajante' },
  'roupa:sombra-cavaleiro': { by: 'etiqueta', tag: 'coruja' },
  'roupa:geada-viking': { by: 'etiqueta', tag: 'um-em-cem' },
  'roupa:grifo-detetive': { by: 'etiqueta', tag: 'semana-limpa' },
  'roupa:coroa': { by: 'etiqueta', tag: 'primeira-coroa' },
  'roupa:oculos': { by: 'livre' }
}
export const ITEM_KEYS = Object.keys(ITEMS) as ItemKey[]
export const isItem = (v: unknown): v is ItemKey => typeof v === 'string' && Object.hasOwn(ITEMS, v)
export const petKey = (id: PetId): ItemKey => `pet:${id}`
export const pieceKey = (id: PieceId): ItemKey => `roupa:${id}`
export const isPiece = (k: string): boolean => k.startsWith('roupa:')
export function itemName(k: ItemKey): string {
  const id = k.slice(k.indexOf(':') + 1)
  if (!isPiece(k)) return PETS[id as PetId].name
  const pet = OUTFITS[id as OutfitId]?.pet
  return pieceName(id as PieceId) + (pet ? ` (${PETS[pet].name})` : '')
}

/** As contas que abrem uma coisa; vazio se for livre ou por código. */
export function goalsOf(key: ItemKey): Goal[] {
  const o = ITEMS[key]
  if (o.by === 'metas') return o.goals
  const tag = o.by === 'etiqueta' ? EARNED_TAGS.find((t) => t.key === o.tag) : undefined
  return tag ? [{ text: tag.how, metric: tag.metric, target: tag.target }] : []
}

/** Um pet na lista das Definições e do perfil. */
export interface UnlockState { open: boolean; goals: { text: string; now: number; target: number }[] }
export interface PetUnlock extends UnlockState { pet: PetId }
export interface PieceUnlock extends UnlockState { piece: PieceId }
export const openPets = (list: readonly PetUnlock[]): PetId[] => PET_IDS.filter((id) => list.some((x) => x.pet === id && x.open))
/** O que falta, numa linha. */
export const unlockText = (u: UnlockState): string =>
  u.open ? 'Aberto' : u.goals.length === 0 ? 'Abre com um código' : u.goals.map((g) => (g.target > 1 ? `${g.text}: ${g.now} de ${g.target}` : g.text)).join('. ')
