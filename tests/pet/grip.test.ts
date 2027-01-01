import { describe, expect, it } from 'vitest'
import { Grip } from '../../src/main/pet/grip'

const on = { x: 100, y: 100 }
const ready = (): Grip => { const g = new Grip(); g.look(on, false, false, 0); g.aim(on, 0); return g }

describe('agarrar o pet do ecrã', () => {
  it('agarra sem esperar pelo aviso da janela, mesmo que o rato já tenha saído de cima dele', () => {
    const g = ready()
    expect(g.look({ x: 190, y: 40 }, true, true, 16)).toBe('arrasta')
    g.pressed(200) // o aviso chega tarde e não muda nada
    expect(g.look({ x: 300, y: 40 }, true, true, 220)).toBeNull()
    expect(g.look({ x: 300, y: 40 }, false, false, 240)).toBe('largou')
    g.pressed(260)
    expect(g.held).toBe(false)
  })
  it('carregar e largar no mesmo sítio é um clique', () => {
    const g = ready()
    expect(g.look(on, true, true, 16)).toBeNull()
    expect(g.look({ x: 102, y: 101 }, false, false, 90)).toBe('clique')
  })
  it('um botão que já vinha em baixo, ou carregado fora do pet, não o agarra', () => {
    const g = new Grip()
    g.look({ x: 0, y: 0 }, true, true, 0)
    g.aim(on, 0)
    g.look(on, true, true, 16)
    expect(g.held).toBe(false)
    const other = ready()
    other.aim(null, 20)
    other.look({ x: 400, y: 100 }, true, true, 36)
    expect(other.held).toBe(false)
  })
  it('sem se saber do botão (janela de administrador), valem os avisos, também os que chegam tarde', () => {
    const g = ready()
    g.aim(null, 300)
    g.pressed(400)
    expect(g.look({ x: 220, y: 100 }, false, false, 416)).toBe('arrasta')
    expect(g.released(false)).toBe('largou')
    g.pressed(9000)
    expect(g.held).toBe(false)
  })
  it('o aviso de largar de um clique anterior não larga o arrasto de agora', () => {
    const g = ready()
    g.look(on, true, true, 16)
    expect(g.released(true)).toBeNull()
    expect(g.held).toBe(true)
  })
})
