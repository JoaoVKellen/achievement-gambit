import { describe, expect, it } from 'vitest'
import {
  BREED_COST, EGG_CHOICES, FEED_COST, PetError, bathe, breed, canBreed, emptyState, feed, giveWater, homesUnlocked, levelOf, moodOf, parseState,
  offerEggs, phaseOf, poolOf, receiveFirstEgg, setSleeping, tick, xpForLevel, type PetState
} from '../../src/shared/pets/core'
import { seededRng } from '../../src/shared/pets/rng'

const DAY = 86400
const T0 = 1_800_000_000

function withEgg(playerXp = 1000): PetState {
  return receiveFirstEgg(emptyState(), playerXp, T0, seededRng(7))
}

describe('nível e fases', () => {
  it('nível N custa 20·N²', () => {
    expect(xpForLevel(10)).toBe(2000)
    expect(levelOf(1999)).toBe(9)
    expect(levelOf(2000)).toBe(10)
    expect(levelOf(10_000_000)).toBe(50)
    expect(levelOf(0)).toBe(1)
  })

  it('fases pelo nível', () => {
    expect(phaseOf({ hatched: false, xp: 99999 })).toBe('ovo')
    expect(phaseOf({ hatched: true, xp: 50 })).toBe('cria')
    expect(phaseOf({ hatched: true, xp: xpForLevel(10) })).toBe('jovem')
    expect(phaseOf({ hatched: true, xp: xpForLevel(25) })).toBe('adulto')
    expect(phaseOf({ hatched: true, xp: xpForLevel(40) })).toBe('lenda')
  })

  it('casinhas abrem com o nível', () => {
    expect(homesUnlocked(1)).toEqual(['ninho'])
    expect(homesUnlocked(15)).toEqual(['ninho', 'floresta', 'recife', 'gruta'])
    expect(homesUnlocked(50)).toHaveLength(6)
  })
})

describe('primeiro ovo e reserva', () => {
  it('ovo aleatório, reserva começa com 10% do XP (máx. 5000)', () => {
    const s = withEgg(1000)
    expect(s.pets).toHaveLength(1)
    expect(s.activeId).toBe(s.pets[0].id)
    expect(s.pets[0].hatched).toBe(false)
    expect(poolOf(s, 1000)).toBe(100)
    expect(poolOf(s, 1300)).toBe(400)
    expect(withEgg(1_000_000).bonus).toBe(5000)
  })

  it('só se recebe um ovo inicial', () => {
    expect(() => receiveFirstEgg(withEgg(), 0, T0, seededRng(1))).toThrow(PetError)
  })

  it('ovos diferentes com sementes diferentes', () => {
    const species = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((n) => receiveFirstEgg(emptyState(), 0, T0, seededRng(n)).pets[0].speciesId))
    expect(species.size).toBeGreaterThan(3)
  })
})

describe('escolha do ovo', () => {
  it('há 3 ovos de espécies diferentes, sorteados uma vez', () => {
    const s = offerEggs(emptyState(), seededRng(5))
    expect(s.eggOffer).toHaveLength(EGG_CHOICES)
    expect(new Set(s.eggOffer).size).toBe(EGG_CHOICES)
    // voltar a pedir não muda a oferta
    expect(offerEggs(s, seededRng(99)).eggOffer).toEqual(s.eggOffer)
  })

  it('o ovo escolhido traz a espécie desse ovo e a oferta desaparece', () => {
    const s = offerEggs(emptyState(), seededRng(5))
    for (let i = 0; i < EGG_CHOICES; i++) {
      const next = receiveFirstEgg(s, 0, T0, seededRng(1), i)
      expect(next.pets[0].speciesId).toBe(s.eggOffer![i])
      expect(next.eggOffer).toBeNull()
    }
  })

  it('um ovo que não existe dá erro', () => {
    const s = offerEggs(emptyState(), seededRng(5))
    expect(() => receiveFirstEgg(s, 0, T0, seededRng(1), EGG_CHOICES)).toThrow(/não existe/)
    expect(() => receiveFirstEgg(s, 0, T0, seededRng(1), 1.5)).toThrow(/não existe/)
    expect(() => receiveFirstEgg(s, 0, T0, seededRng(1), -1)).toThrow(/não existe/)
  })

  it('os pets da versão 1 recomeçam do zero para escolher o ovo', () => {
    const v1 = { ...withEgg(), version: 1 }
    const s = parseState(JSON.stringify(v1))
    expect(s.pets).toEqual([])
    expect(s.version).toBe(2)
    expect(s.resetFromV1).toBe(true)
    // e o recomeço fica guardado: não volta a apagar
    const chosen = receiveFirstEgg(offerEggs(s, seededRng(2)), 0, T0, seededRng(1), 0)
    expect(parseState(JSON.stringify(chosen)).pets).toHaveLength(1)
  })

  it('uma oferta guardada com espécies que não existem é ignorada', () => {
    const raw = { ...emptyState(), eggOffer: ['brasa', 'nao-existe', 'kitsu'] }
    expect(parseState(JSON.stringify(raw)).eggOffer).toBeNull()
  })
})

describe('cuidados', () => {
  it('alimentar choca o ovo, gasta 50 da reserva e dá XP ao pet', () => {
    let s = withEgg(1000)
    const id = s.pets[0].id
    s = feed(s, id, 1000, T0)
    expect(s.pets[0].hatched).toBe(true)
    expect(s.pets[0].xp).toBe(FEED_COST)
    expect(poolOf(s, 1000)).toBe(50)
    expect(() => feed(s, id, 1000, T0 + DAY)).not.toThrow()
    s = feed(s, id, 1000, T0 + DAY)
    expect(() => feed(s, id, 1000, T0 + 2 * DAY)).toThrow(/reserva/)
  })

  it('as barras descem com o tempo e dormir enche a energia', () => {
    let s = feed(withEgg(), 'p1', 1000, T0)
    const later = tick(s.pets[0], T0 + 2 * DAY)
    expect(later.needs.food).toBeCloseTo(80 - 50)
    expect(later.needs.clean).toBeCloseTo(60)
    expect(later.needs.energy).toBeCloseTo(40)
    s = setSleeping(s, 'p1', true, T0 + 2 * DAY)
    const rested = tick(s.pets[0], T0 + 2 * DAY + 5 * 3600)
    expect(rested.needs.energy).toBeCloseTo(100)
    expect(rested.sleeping).toBe(false)
  })

  it('banho põe a higiene a 100; não se alimenta a dormir', () => {
    let s = feed(withEgg(), 'p1', 1000, T0)
    s = bathe(s, 'p1', T0 + DAY)
    expect(s.pets[0].needs.clean).toBe(100)
    s = setSleeping(s, 'p1', true, T0 + DAY)
    expect(() => feed(s, 'p1', 5000, T0 + DAY)).toThrow(/dormir/)
  })

  it('humor pelas barras', () => {
    expect(moodOf({ food: 60, water: 60, clean: 60, energy: 60 })).toBe('feliz')
    expect(moodOf({ food: 10, water: 90, clean: 90, energy: 90 })).toBe('triste')
    expect(moodOf({ food: 40, water: 90, clean: 90, energy: 90 })).toBe('normal')
    expect(moodOf({ food: 90, water: 10, clean: 90, energy: 90 })).toBe('triste')
  })

  it('a água é de graça, enche a sede e a sede desce mais depressa que a fome', () => {
    let s = receiveFirstEgg(emptyState(), 10000, T0, seededRng(3))
    s = feed(s, 'p1', 10000, T0)
    const before = s.pets[0].needs
    s = { ...s, pets: [tick(s.pets[0], T0 + DAY)] }
    const p = s.pets[0]
    expect(before.water - p.needs.water).toBeGreaterThan(before.food - p.needs.food)
    const spent = s.spent
    s = giveWater(s, 'p1', T0 + DAY)
    expect(s.pets[0].needs.water).toBe(100)
    expect(s.spent).toBe(spent)
    s = setSleeping(s, 'p1', true, T0 + DAY)
    expect(() => giveWater(s, 'p1', T0 + DAY)).toThrow(/dormir/)
  })

  it('pets guardados antes da água começam com a sede cheia', () => {
    const old = { ...receiveFirstEgg(emptyState(), 100, T0, seededRng(1)) }
    const raw = JSON.parse(JSON.stringify(old))
    delete raw.pets[0].needs.water
    expect(parseState(JSON.stringify(raw)).pets[0].needs.water).toBe(100)
    // e sem golpes escolhidos: levam os de omissão
    expect(parseState(JSON.stringify(raw)).pets[0].moves).toBeNull()
  })
})

describe('criação', () => {
  function twoAdults(): PetState {
    const s = withEgg(0)
    const a = { ...s.pets[0], hatched: true, xp: xpForLevel(25) }
    const b = { ...a, id: 'p2', speciesId: 'kitsu', genes: { hp: 31, atk: 31, def: 31, spd: 31 } }
    return { ...s, pets: [a, b], nextId: 3, bonus: 2000 }
  }

  it('dois adultos fazem um ovo de uma das espécies, com genes dos pais', () => {
    const s = twoAdults()
    const next = breed(s, 'p1', 'p2', 0, T0, seededRng(3))
    expect(next.pets).toHaveLength(3)
    const egg = next.pets[2]
    expect([s.pets[0].speciesId, 'kitsu']).toContain(egg.speciesId)
    expect(egg.hatched).toBe(false)
    expect(poolOf(next, 0)).toBe(2000 - BREED_COST)
    expect(canBreed(next, 'p1', 'p2', 0, T0 + DAY).ok).toBe(false)
    expect(canBreed(next, 'p1', 'p2', 0, T0 + 8 * DAY).ok).toBe(true)
  })

  it('crias não criam', () => {
    const s = twoAdults()
    const young = { ...s, pets: [{ ...s.pets[0], xp: 100 }, s.pets[1]] }
    expect(canBreed(young, 'p1', 'p2', 0, T0).reason).toMatch(/nível 25/)
  })
})

describe('estado guardado', () => {
  it('lixo volta ao estado vazio', () => {
    expect(parseState('{nope')).toEqual(emptyState())
    expect(parseState(null).pets).toEqual([])
    const s = withEgg()
    expect(parseState(JSON.stringify(s))).toEqual(s)
  })
})
