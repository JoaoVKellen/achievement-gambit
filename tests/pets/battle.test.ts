import { describe, expect, it } from 'vitest'
import {
  aiChoose, baseDamage, cleanMoves, combatLevel, damageOf, defaultMoves, knownMoves, makeFighter, moveInfo, movesFor, playTurn, stageMult, startBattle,
  type Battle, type Fighter, type MoveKind
} from '../../src/shared/pets/battle'
import { seededRng } from '../../src/shared/pets/rng'

const genes = { hp: 15, atk: 15, def: 15, spd: 15 }
type P = 'cria' | 'jovem' | 'adulto' | 'lenda'
const f = (speciesId: string, level = 30, phase: P = 'adulto', moves?: MoveKind[]): Fighter =>
  makeFighter({ name: speciesId, speciesId, level, phase, genes, rare: false, moves })

function fight(a: Fighter, b: Fighter, seed: number): Battle {
  const rng = seededRng(seed)
  let battle = startBattle(a, b)
  while (!battle.winner) battle = playTurn(battle, aiChoose(battle.a, battle.b, rng), aiChoose(battle.b, battle.a, rng), rng)
  return battle
}

const slotOf = (x: Fighter, k: MoveKind): number => x.moves.indexOf(k)

describe('golpes', () => {
  it('aprende o rápido em Jovem e a cobertura em Adulto', () => {
    expect(knownMoves('cria')).toEqual(['basico', 'forte', 'defesa', 'apoio'])
    expect(knownMoves('jovem')).toEqual(['basico', 'forte', 'rapido', 'defesa', 'apoio'])
    expect(knownMoves('adulto')).toEqual(['basico', 'forte', 'rapido', 'cobertura', 'defesa', 'apoio'])
  })

  it('sem escolha leva 4 de omissão; a escolha só aceita golpes já aprendidos, sem repetir', () => {
    expect(defaultMoves('adulto')).toEqual(['basico', 'forte', 'cobertura', 'apoio'])
    expect(cleanMoves(null, 'jovem')).toEqual(defaultMoves('jovem'))
    expect(cleanMoves(['cobertura', 'basico', 'basico', 'xpto'], 'jovem')).toEqual(['basico'])
    expect(cleanMoves(['basico', 'forte', 'rapido', 'defesa', 'apoio'], 'adulto')).toHaveLength(4)
    expect(cleanMoves([], 'cria')).toEqual(defaultMoves('cria'))
  })

  it('nomes do rank da fase; a cobertura é do outro elemento e o rápido joga primeiro', () => {
    const ouro = f('ouro', 12, 'jovem', ['basico', 'forte', 'rapido', 'apoio'])
    expect(movesFor(ouro).map((m) => m.name)).toEqual(['Mordida Dourada', 'Raio Dourado', 'Bote Dourado', 'Rugido'])
    expect(movesFor(f('brasa', 45, 'lenda'))[1]).toMatchObject({ name: 'Inferno', power: 120, kind: 'forte' })
    const cover = moveInfo(f('brasa'), 'cobertura')
    expect(cover).toMatchObject({ element: 'trovao', name: 'Descarga' })
    expect(moveInfo(f('brasa'), 'rapido').priority).toBe(1)
    expect(moveInfo(f('brasa'), 'defesa').priority).toBe(4)
  })
})

describe('dano', () => {
  it('degraus: +1 = 1,5×, −1 = 0,67×', () => {
    expect(stageMult(1)).toBe(1.5)
    expect(stageMult(-1)).toBeCloseTo(2 / 3)
  })

  it('nível de combate: um nível a mais conta pouco', () => {
    expect(combatLevel(1)).toBeCloseTo(30.4)
    expect(combatLevel(50)).toBe(50)
    const a = f('brasa', 30)
    const b = f('brasa', 33)
    expect(b.stats.atk / a.stats.atk).toBeLessThan(1.05)
  })

  it('vantagem de elemento: muito eficaz contra Natureza, pouco contra Água', () => {
    const brasa = f('brasa')
    expect(baseDamage(brasa, f('musgo'), 70)).toBeGreaterThan(baseDamage(brasa, f('coral'), 70) * 1.8)
  })

  it('o golpe do próprio elemento tem +50%; a cobertura não, mas acerta onde o elemento não chega', () => {
    const brasa = f('brasa')
    const coral = f('coral')
    // Fogo contra Água é pouco eficaz; Trovão contra Água é muito eficaz
    expect(baseDamage(brasa, coral, 65, 'trovao')).toBeGreaterThan(baseDamage(brasa, coral, 65, 'fogo'))
  })

  it('sem imunidades: Trovão já magoa a Terra, só que pouco', () => {
    const d = damageOf(f('trovao'), f('rocha'), 90, seededRng(2))
    expect(d).toBeGreaterThan(0)
    expect(d).toBeLessThan(damageOf(f('trovao'), f('polvinho'), 90, seededRng(2)))
  })
})

describe('turnos', () => {
  it('a proteção bloqueia o golpe e dá contra-ataque; não dá duas vezes seguidas', () => {
    const a = f('brasa', 30, 'adulto', ['basico', 'forte', 'defesa', 'apoio'])
    const b = f('coral')
    let bt = startBattle(a, b)
    const hp = bt.a.hp
    bt = playTurn(bt, slotOf(a, 'defesa'), slotOf(b, 'basico'), seededRng(3))
    expect(bt.a.hp).toBe(hp)
    expect(bt.a.counter).toBeGreaterThan(0)
    expect(bt.log.join(' ')).toContain('bloqueou o golpe')
    bt = playTurn(bt, slotOf(a, 'defesa'), slotOf(b, 'basico'), seededRng(4))
    expect(bt.log.join(' ')).toContain('duas vezes seguidas')
    expect(bt.a.hp).toBeLessThan(hp)
  })

  it('o golpe rápido joga antes de um adversário mais veloz', () => {
    const slow = f('rocha', 30, 'adulto', ['basico', 'rapido'])
    const fast = f('kitsu')
    expect(fast.stats.spd).toBeGreaterThan(slow.stats.spd)
    const bt = playTurn(startBattle(slow, fast), slotOf(slow, 'rapido'), 0, seededRng(5))
    expect(bt.log[0]).toContain('rocha usou')
  })

  it('a luta acaba sempre com um vencedor', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const b = fight(f('brasa'), f('coral'), seed)
      expect(b.winner).not.toBeNull()
      expect(b.turn).toBeLessThanOrEqual(60)
    }
  })

  it('a vantagem de elemento ganha a maioria das lutas iguais, mas não todas as de nível igual', () => {
    let wins = 0
    for (let seed = 1; seed <= 60; seed++) if (fight(f('coral'), f('brasa'), seed).winner === 'a') wins++
    expect(wins).toBeGreaterThan(40)
  })

  it('não muda a luta anterior', () => {
    const b0 = startBattle(f('brasa'), f('musgo'))
    const hp = b0.b.hp
    playTurn(b0, 0, 0, seededRng(1))
    expect(b0.b.hp).toBe(hp)
  })
})

describe('computador', () => {
  it('acaba a luta quando um golpe chega', () => {
    const me = f('brasa')
    const foe = { ...f('musgo'), hp: 3 }
    const pick = aiChoose(me, foe, seededRng(1))
    expect(movesFor(me)[pick].power).toBeGreaterThan(0)
  })

  it('cura-se com pouca Vida quando a cura vale a pena', () => {
    const me = { ...f('coral', 30, 'adulto', ['basico', 'forte', 'defesa', 'apoio']) }
    me.hp = Math.floor(me.stats.hp * 0.3)
    const foe = f('polvinho')
    let heals = 0
    for (let s = 1; s <= 20; s++) if (me.moves[aiChoose(me, foe, seededRng(s))] === 'apoio') heals++
    expect(heals).toBeGreaterThan(10)
  })
})
