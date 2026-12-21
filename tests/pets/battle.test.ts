import { describe, expect, it } from 'vitest'
import { aiChoose, damageOf, makeFighter, movesFor, playTurn, stageMult, startBattle, type Battle } from '../../src/shared/pets/battle'
import { seededRng } from '../../src/shared/pets/rng'

const genes = { hp: 15, atk: 15, def: 15, spd: 15 }
const f = (speciesId: string, level = 20, phase: 'cria' | 'jovem' | 'adulto' | 'lenda' = 'jovem') =>
  makeFighter({ name: speciesId, speciesId, level, phase, genes, rare: false })

function fight(a: string, b: string, seed: number): Battle {
  const rng = seededRng(seed)
  let battle = startBattle(f(a), f(b))
  while (!battle.winner) battle = playTurn(battle, aiChoose(battle.a, battle.b, rng), aiChoose(battle.b, battle.a, rng), rng)
  return battle
}

describe('lutas', () => {
  it('golpes com nomes do rank da fase', () => {
    const m = movesFor(f('ouro', 12, 'jovem'))
    expect(m.map((x) => x.name)).toEqual(['Mordida Dourada', 'Raio Dourado', 'Anel Infinito', 'Rugido'])
    expect(movesFor(f('brasa', 45, 'lenda'))[1]).toMatchObject({ name: 'Inferno', power: 130 })
  })

  it('degraus: +1 = 1,5×, −1 = 0,67×', () => {
    expect(stageMult(1)).toBe(1.5)
    expect(stageMult(-1)).toBeCloseTo(2 / 3)
  })

  it('vantagem de tipo dá mais dano', () => {
    const rngA = seededRng(1)
    const rngB = seededRng(1)
    const fogoVsNatureza = damageOf(f('brasa'), f('musgo'), 70, rngA)
    const fogoVsAgua = damageOf(f('brasa'), f('coral'), 70, rngB)
    expect(fogoVsNatureza).toBeGreaterThan(fogoVsAgua * 2.5)
  })

  it('Trovão não magoa a Terra', () => {
    expect(damageOf(f('trovao'), f('rocha'), 90, seededRng(2))).toBe(0)
  })

  it('a luta acaba sempre com um vencedor', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const b = fight('brasa', 'coral', seed)
      expect(b.winner).not.toBeNull()
      expect(b.turn).toBeLessThanOrEqual(60)
    }
  })

  it('a vantagem de tipo ganha a maioria das lutas iguais', () => {
    let wins = 0
    for (let seed = 1; seed <= 40; seed++) if (fight('coral', 'brasa', seed).winner === 'a') wins++
    expect(wins).toBeGreaterThan(28)
  })

  it('a defesa corta o dano a metade', () => {
    const a = f('grifo')
    const shielded = { ...f('cervo'), shieldTurns: 2 }
    const open = f('cervo')
    expect(damageOf(a, shielded, 70, seededRng(5))).toBeLessThan(damageOf(a, open, 70, seededRng(5)) * 0.6)
  })

  it('não muda a luta anterior', () => {
    const b0 = startBattle(f('brasa'), f('musgo'))
    const hp = b0.b.hp
    playTurn(b0, 0, 0, seededRng(1))
    expect(b0.b.hp).toBe(hp)
  })
})
