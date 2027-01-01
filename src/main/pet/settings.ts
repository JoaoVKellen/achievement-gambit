import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { DEFAULT_PET, validPet, type PetSettings } from '../../shared/pet/settings'

/** "pets" é do pet antigo, que saiu na 0.19.4 */
const KEY = 'pet_settings'

export function readPet(db: Db): PetSettings {
  let saved: unknown = null
  try { saved = JSON.parse(repo.getSyncState(db, KEY) || 'null') } catch { /* fica o de origem */ }
  const good = Object.entries(saved && typeof saved === 'object' ? saved : {}).filter(([k, v]) => validPet(k, v))
  return { ...DEFAULT_PET, ...Object.fromEntries(good) }
}

export function savePet(db: Db, patch: Partial<PetSettings>): PetSettings {
  if (!patch || typeof patch !== 'object' || !Object.entries(patch).every(([k, v]) => validPet(k, v))) throw new Error('Valor inválido')
  const next = { ...readPet(db), ...patch }
  repo.setSyncState(db, KEY, JSON.stringify(next))
  return next
}
