import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import { getSyncState, setSyncState } from '../../src/main/db/repo'
import { createPets, profileCustomOf, sharedPetOf, type PetsDeps } from '../../src/main/pets'
import { seededRng } from '../../src/shared/pets/rng'
import { xpForLevel } from '../../src/shared/pets/core'
import type { SharedPet } from '../../src/shared/api'

const T0 = 1_800_000_000
let db: Db
let clock: number
let xp: number
let friends: { friendId: string; friendName: string; pet: SharedPet }[]

function service(over: Partial<PetsDeps> = {}) {
  return createPets({ db, now: () => clock, rng: seededRng(11), playerXp: () => xp, friendPets: () => friends, ...over })
}

beforeEach(() => {
  db = openDatabase(':memory:')
  clock = T0
  xp = 2000
  friends = []
})

describe('serviço dos pets', () => {
  it('começa sem pet; o ovo é aleatório e fica ativo', () => {
    const pets = service()
    expect(pets.view().started).toBe(false)
    const v = pets.receiveEgg()
    expect(v.started).toBe(true)
    expect(v.active?.phase).toBe('ovo')
    expect(v.pool).toBe(200)
    expect(v.homes.filter((h) => h.unlocked).map((h) => h.id)).toEqual(['ninho'])
  })

  it('alimentar choca e o pet passa a ser partilhado com os amigos', () => {
    const pets = service()
    const id = pets.receiveEgg().active!.id
    expect(sharedPetOf(db)).toBeNull()
    const v = pets.feed(id)
    expect(v.active?.phase).toBe('cria')
    expect(v.active?.moves).toHaveLength(4)
    expect(sharedPetOf(db)).toMatchObject({ phase: 'cria', level: 1 })
    // com o Companheiro desligado no perfil, o pet deixa de ser partilhado
    setSyncState(db, 'profile_custom', JSON.stringify({ hidden: ['pet'], optIn: [] }))
    expect(sharedPetOf(db)).toBeNull()
  })

  it('luta de treino até ao fim dá XP ao pet, no máximo 3 vezes por dia', () => {
    const pets = service()
    const id = pets.receiveEgg().active!.id
    pets.feed(id)
    const gains: number[] = []
    for (let i = 0; i < 4; i++) {
      let b = pets.startBattle({ kind: 'treino' })
      while (!b.winner) b = pets.move(0)
      gains.push(b.xpGained ?? -1)
      pets.leaveBattle()
    }
    expect(gains.slice(0, 3).every((g) => g === 40 || g === 15)).toBe(true)
    expect(gains[3]).toBe(0)
    const card = pets.view().active!
    expect(card.wins + card.losses).toBe(4)
  })

  it('luta contra a cópia do pet de um amigo', () => {
    friends = [{ friendId: '123456', friendName: 'Lucas', pet: { speciesId: 'kitsu', nickname: null, level: 11, phase: 'jovem', genes: { hp: 10, atk: 10, def: 10, spd: 10 }, rare: false } }]
    const pets = service()
    const id = pets.receiveEgg().active!.id
    pets.feed(id)
    const b = pets.startBattle({ kind: 'amigo', friendId: '123456' })
    expect(b.opponentLabel).toBe('Kitsu de Lucas')
    // luta justa: o meu pet (nível 1) luta também no nível 11, com os golpes da sua fase
    expect(b.foe.level).toBe(11)
    expect(b.you.level).toBe(11)
    expect(b.fairLevel).toBe(11)
    expect(b.moves.map((m) => m.kind)).toEqual(['basico', 'forte', 'defesa', 'apoio'])
    expect(() => pets.startBattle({ kind: 'amigo', friendId: '999999' })).toThrow(/amigo/)
  })

  it('casinhas só depois do nível', () => {
    const pets = service()
    const id = pets.receiveEgg().active!.id
    pets.feed(id)
    expect(() => pets.setHome(id, 'vulcao')).toThrow(/fechada/)
    expect(() => pets.setHome(id, 'ninho')).not.toThrow()
  })

  it('escolher um de 3 ovos: a oferta não muda ao reabrir e o escolhido é o que nasce', () => {
    const pets = service()
    expect(pets.view().eggChoices).toBe(3)
    const offer = JSON.parse(getSyncState(db, 'pets')!).eggOffer as string[]
    expect(offer).toHaveLength(3)
    pets.view()
    expect(JSON.parse(getSyncState(db, 'pets')!).eggOffer).toEqual(offer)
    const v = pets.receiveEgg(2)
    expect(v.eggChoices).toBe(0)
    expect(JSON.parse(getSyncState(db, 'pets')!).pets[0].speciesId).toBe(offer[2])
    expect(() => pets.receiveEgg('1')).toThrow()
  })

  it('um pet da 0.17.0 recomeça, mas o Companheiro continua ligado no perfil', () => {
    const pets = service()
    pets.receiveEgg()
    const old = JSON.parse(getSyncState(db, 'pets')!)
    setSyncState(db, 'pets', JSON.stringify({ ...old, version: 1 }))
    expect(profileCustomOf(db).hidden).not.toContain('pet')
    const v = pets.view()
    expect(v.started).toBe(false)
    expect(v.eggChoices).toBe(3)
    expect(profileCustomOf(db).hidden).not.toContain('pet')
    // sem pet e sem recomeço, o Companheiro começa desligado
    db = openDatabase(':memory:')
    expect(profileCustomOf(db).hidden).toContain('pet')
  })

  it('nome do pet', () => {
    const pets = service()
    const id = pets.receiveEgg().active!.id
    expect(pets.rename(id, '  Faísca  ').active?.name).toBe('Faísca')
    expect(() => pets.rename(id, 'x'.repeat(30))).toThrow()
    expect(pets.rename(id, null).active?.nickname).toBeNull()
  })

  it('o nível sobe com o XP do pet', () => {
    const pets = service()
    const id = pets.receiveEgg().active!.id
    xp = 2000 + xpForLevel(10)
    const v = pets.feed(id, true)
    expect(v.pool).toBeLessThan(50)
    expect(v.active!.needs.food).toBe(100)
    expect(v.active!.level).toBeGreaterThanOrEqual(10)
    expect(v.active!.phase).toBe('jovem')
  })

  it('escolher os golpes: só os aprendidos, de 1 a 4, e o amigo vê a escolha', () => {
    const pets = service()
    const id = pets.receiveEgg().active!.id
    xp = 2000 + xpForLevel(10)
    pets.feed(id, true)
    expect(pets.view().active!.learnset.map((m) => [m.kind, m.learned])).toEqual([
      ['basico', true], ['forte', true], ['rapido', true], ['cobertura', false], ['defesa', true], ['apoio', true]
    ])
    expect(() => pets.setMoves(id, ['basico', 'cobertura'])).toThrow(/aprendido/)
    expect(() => pets.setMoves(id, [])).toThrow(/1 a 4/)
    expect(() => pets.setMoves(id, ['basico', 'forte', 'rapido', 'defesa', 'apoio'])).toThrow(/1 a 4/)
    const v = pets.setMoves(id, ['defesa', 'rapido', 'basico'])
    expect(v.active!.moves.map((m) => m.kind)).toEqual(['basico', 'rapido', 'defesa'])
    expect(v.active!.learnset.filter((m) => m.equipped)).toHaveLength(3)
    expect(sharedPetOf(db)?.moves).toEqual(['basico', 'rapido', 'defesa'])
    const b = pets.startBattle({ kind: 'treino' })
    expect(b.moves.map((m) => m.kind)).toEqual(['basico', 'rapido', 'defesa'])
  })
})
