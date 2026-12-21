import { describe, expect, it } from 'vitest'
import { ELEMENTS, effectiveness } from '../../src/shared/pets/elements'
import { SPECIES, movesOf } from '../../src/shared/pets/species'

describe('tabela de elementos', () => {
  it('cada elemento é muito eficaz contra 2 e leva 2× de 2', () => {
    for (const e of ELEMENTS) {
      expect(ELEMENTS.filter((d) => effectiveness(e, d) === 2)).toHaveLength(2)
      expect(ELEMENTS.filter((a) => effectiveness(a, e) === 2)).toHaveLength(2)
    }
  })

  it('pedra, papel, tesoura: Fogo > Natureza > Água > Fogo', () => {
    expect(effectiveness('fogo', 'natureza')).toBe(2)
    expect(effectiveness('natureza', 'agua')).toBe(2)
    expect(effectiveness('agua', 'fogo')).toBe(2)
  })

  it('Trovão não faz nada à Terra', () => {
    expect(effectiveness('trovao', 'terra')).toBe(0)
  })
})

describe('espécies', () => {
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
