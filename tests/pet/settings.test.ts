import { expect, it } from 'vitest'
import { openDatabase } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { readPet, savePet } from '../../src/main/pet/settings'
import { HEADS, STAMPS } from '../../src/renderer/src/pet/heads'
import { HATS, type HatId } from '../../src/shared/pet/outfits'
import { DEFAULT_PET, petAsks, petMay } from '../../src/shared/pet/settings'

it('de origem não há pet nem permissões, e só se guarda o que é válido', () => {
  const db = openDatabase(':memory:')
  expect(readPet(db)).toEqual(DEFAULT_PET)
  expect(DEFAULT_PET).toMatchObject({ pet: null, allowed: [] })
  savePet(db, { pet: 'geada' })
  savePet(db, { allowed: ['congelar'], safeApps: ['jogo.exe'] })
  expect(readPet(db)).toMatchObject({ pet: 'geada', allowed: ['congelar'], safeApps: ['jogo.exe'] })
  for (const bad of [null, { pet: 'x' }, { size: 500 }, { allowed: ['fechar'] }, { allowed: ['levar', 'levar'] }, { safeApps: ['C:\\a.exe'] }, { toString: 1 }]) expect(() => savePet(db, bad as never)).toThrow()
  repo.setSyncState(db, 'pet_settings', '{estragado')
  expect(readPet(db)).toEqual(DEFAULT_PET)
})
it('a permissão é de cada traquinice', () => {
  const s = { ...DEFAULT_PET, pet: 'grifo' as const }
  expect(petAsks(s)).toBe('levar')
  expect(petMay({ ...s, allowed: ['congelar'] })).toBeNull()
  expect(petMay({ ...s, allowed: ['levar'] })).toBe('levar')
  expect(petAsks({ ...s, asked: ['levar'] })).toBeNull()
  expect(petAsks({ ...s, pet: 'kitsu' as never })).toBeNull()
})
it('cada pet guarda o que veste, e só peças que são dele', () => {
  const db = openDatabase(':memory:')
  savePet(db, { wear: { kitsu: { outfit: 'kitsu-samurai', hat: 'coroa' }, sombra: { hat: 'oculos' } } })
  expect(readPet(db).wear).toEqual({ kitsu: { outfit: 'kitsu-samurai', hat: 'coroa' }, sombra: { hat: 'oculos' } })
  for (const wear of [null, [], { x: {} }, { kitsu: null }, { sombra: { outfit: 'kitsu-samurai' } }, { gelatina: { hat: 'coroa' } }, { kitsu: { cor: 'azul' } }]) expect(() => savePet(db, { wear } as never)).toThrow()
})
it('há onde pôr cada acessório em todos os pets que o podem usar', () => {
  for (const hat of Object.keys(HATS) as HatId[]) for (const pet of HATS[hat].pets) {
    expect(STAMPS[hat][pet]).toHaveLength(2)
    expect(HEADS[pet]!.length).toBe(pet === 'kitsu' ? 32 : 24)
  }
})
