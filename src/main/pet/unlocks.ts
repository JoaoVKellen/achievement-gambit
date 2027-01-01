import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { PIECES, piecesOf, type PetWardrobe } from '../../shared/pet/outfits'
import { PET_IDS, type PetId } from '../../shared/pet/settings'
import { goalsOf, isItem, ITEM_KEYS, ITEMS, petKey, pieceKey, type ItemKey, type PetUnlock, type PieceUnlock, type UnlockState } from '../../shared/pet/unlocks'
import { earnedTags, measureTags } from '../xp/tags'
import { readPet } from './settings'

/** O que já se abriu, as contas da última recolha, e o que falta avisar. */
const K = { open: 'items_open', now: 'items_progress', toast: 'items_toast' } as const

function readJson(db: Db, key: string): unknown {
  try { return JSON.parse(repo.getSyncState(db, key) || 'null') } catch { return null }
}
const readList = (db: Db, key: string): ItemKey[] => {
  const v = readJson(db, key)
  return Array.isArray(v) ? v.filter(isItem) : []
}
function write(db: Db, key: string, value: unknown): void {
  const s = JSON.stringify(value)
  if (repo.getSyncState(db, key) !== s) repo.setSyncState(db, key, s)
}

/** Da primeira vez, o pet que a pessoa já usava (até à 0.38 eram todos livres) fica aberto para sempre. */
function kept(db: Db): ItemKey[] {
  if (repo.getSyncState(db, K.open) === null) {
    const { pet } = readPet(db)
    write(db, K.open, pet && ITEMS[petKey(pet)].by !== 'livre' ? [petKey(pet)] : [])
  }
  return readList(db, K.open)
}

/** Tudo o que esta pessoa pode usar. */
export function openItems(db: Db): ItemKey[] {
  const own = kept(db), tags = earnedTags(db)
  return ITEM_KEYS.filter((k) => {
    const o = ITEMS[k]
    return o.by === 'livre' || own.includes(k) || (o.by === 'etiqueta' && tags.includes(o.tag))
  })
}
export const isPetOpen = (db: Db, id: PetId): boolean => openItems(db).includes(petKey(id))
/** Tudo o que os pets têm vestido já se abriu? */
export function isWearOpen(db: Db, wear: PetWardrobe): boolean {
  const open = openItems(db)
  return Object.values(wear).every((w) => piecesOf(w).every((p) => open.includes(pieceKey(p))))
}

/** Abre coisas que o servidor confirmou (um código); uma que esta versão não conhece ignora-se. Devolve se abriu alguma. */
export function openWithCode(db: Db, keys: readonly string[]): boolean {
  const own = kept(db), fresh = [...new Set(keys.filter(isItem))].filter((k) => !own.includes(k))
  if (fresh.length > 0) write(db, K.open, [...own, ...fresh])
  return fresh.length > 0
}

/** Faz as contas outra vez, depois das etiquetas, e guarda o que abriu de novo. */
export function refreshItems(db: Db): void {
  const m = measureTags(db), own = kept(db), tags = earnedTags(db)
  write(db, K.now, Object.fromEntries(ITEM_KEYS.flatMap((k) => goalsOf(k)).map((g) => [g.metric, m[g.metric]])))
  const fresh = ITEM_KEYS.filter((k) => {
    const o = ITEMS[k]
    return !own.includes(k) && (o.by === 'etiqueta' ? tags.includes(o.tag) : o.by === 'metas' && o.goals.every((g) => m[g.metric] >= g.target))
  })
  if (fresh.length === 0) return
  write(db, K.open, [...own, ...fresh])
  write(db, K.toast, [...readList(db, K.toast), ...fresh])
}

/** O que abriu e ainda não se avisou. Como as etiquetas, espera pelo fim da primeira recolha. */
export function takeNewItems(db: Db): ItemKey[] {
  if (repo.getSyncState(db, 'notif_primed') !== '1') return []
  const keys = readList(db, K.toast)
  if (keys.length > 0) write(db, K.toast, [])
  return keys
}

/** O estado de cada coisa: aberta, ou o que lhe falta. */
function states(db: Db): (k: ItemKey) => UnlockState {
  // logo a seguir a atualizar ainda não houve recolha
  if (repo.getSyncState(db, K.now) === null) refreshItems(db)
  const open = openItems(db), v = readJson(db, K.now)
  const now = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  return (k) => ({ open: open.includes(k), goals: goalsOf(k).map((g) => ({ text: g.text, target: g.target, now: Math.min(g.target, Number(now[g.metric]) || 0) })) })
}
/** Os pets e as peças de roupa, e o que falta para cada um. */
export function petUnlocks(db: Db): PetUnlock[] {
  const of = states(db)
  return PET_IDS.map((pet) => ({ pet, ...of(petKey(pet)) }))
}
export function pieceUnlocks(db: Db): PieceUnlock[] {
  const of = states(db)
  return PIECES.map((piece) => ({ piece, ...of(pieceKey(piece)) }))
}
