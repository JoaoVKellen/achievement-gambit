import { describe, expect, it } from 'vitest'
import { ELEMENTS, SUPER, WEAK, effectiveness } from '../../src/shared/pets/elements'
import { SPECIES, movesOf } from '../../src/shared/pets/species'

describe('tabela de elementos', () => {
  it('igual para todos: muito eficaz contra 2, pouco eficaz contra 2, fraco a 2 e resiste a 2', () => {
    for (const e of ELEMENTS) {
      expect(ELEMENTS.filter((d) => effectiveness(e, d) === SUPER)).toHaveLength(2)
      expect(ELEMENTS.filter((d) => effectiveness(e, d) === WEAK)).toHaveLength(2)
      expect(ELEMENTS.filter((a) => effectiveness(a, e) === SUPER)).toHaveLength(2)
      expect(ELEMENTS.filter((a) => effectiveness(a, e) === WEAK)).toHaveLength(2)
      expect(effectiveness(e, e)).toBe(WEAK)
    }
  })

  it('pedra, papel, tesoura: Fogo > Natureza > Água > Fogo', () => {
    expect(effectiveness('fogo', 'natureza')).toBe(SUPER)
    expect(effectiveness('natureza', 'agua')).toBe(SUPER)
    expect(effectiveness('agua', 'fogo')).toBe(SUPER)
  })

  it('sem imunidades: Trovão contra Terra é só pouco eficaz', () => {
    expect(effectiveness('trovao', 'terra')).toBe(WEAK)
    for (const a of ELEMENTS) for (const d of ELEMENTS) expect(effectiveness(a, d)).toBeGreaterThan(0)
  })
})

describe('espécies', () => {
  it('o golpe de cobertura é muito eficaz contra pelo menos um dos elementos que ganham à espécie', () => {
    for (const s of SPECIES) {
      expect(s.coverage).not.toBe(s.element)
      const counters = ELEMENTS.filter((a) => effectiveness(a, s.element) === SUPER)
      expect(counters.some((c) => effectiveness(s.coverage, c) === SUPER)).toBe(true)
    }
  })

  it('25 espécies com ids únicos, 4 golpes de 4 ranks e base perto de 320', () => {
    expect(SPECIES).toHaveLength(25)
    expect(new Set(SPECIES.map((s) => s.id)).size).toBe(25)
    for (const s of SPECIES) {
      const m = movesOf(s)
      expect(m).toHaveLength(4)
      for (const r of m) expect(r).toHaveLength(4)
      const sum = s.base.hp + s.base.atk + s.base.def + s.base.spd
      expect(sum).toBeGreaterThanOrEqual(300)
      expect(sum).toBeLessThanOrEqual(340)
    }
  })
})
