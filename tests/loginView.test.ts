import { describe, expect, it } from 'vitest'
import { PadCursor, asLoginFrame, asLoginPad } from '../src/main/accounts/loginView'

const setup = () => {
  const sent: Record<string, unknown>[] = []
  const at: [number, number][] = []
  const c = new PadCursor({ x: 40, y: 20, width: 600, height: 400 }, (e) => sent.push(e), (x, y) => at.push([x, y]))
  return { c, sent, at }
}

describe('Cursor do comando na página da loja', () => {
  it('começa a meio e não sai da página', () => {
    const { c, sent, at } = setup()
    expect(at[0]).toEqual([340, 220])
    c.act({ kind: 'move', dx: 5000, dy: -5000 })
    expect(sent[sent.length - 1]).toMatchObject({ type: 'mouseMove', x: 599, y: 0 })
    // a posição do desenho é na janela, a dos toques é na página
    expect(at[at.length - 1]).toEqual([639, 20])
  })
  it('A carrega e larga onde está o cursor', () => {
    const { c, sent } = setup()
    c.act({ kind: 'move', dx: 10, dy: 10 })
    sent.length = 0
    c.act({ kind: 'click' })
    expect(sent).toEqual([
      { type: 'mouseDown', x: 310, y: 210, button: 'left', clickCount: 1 },
      { type: 'mouseUp', x: 310, y: 210, button: 'left', clickCount: 1 }
    ])
  })
  it('o analógico direito anda na página', () => {
    const { c, sent } = setup()
    c.act({ kind: 'scroll', dy: 30 })
    expect(sent[0]).toMatchObject({ type: 'mouseWheel', deltaY: -30, canScroll: true, x: 300, y: 200 })
  })
  it('só aceita pedidos e molduras com números', () => {
    expect(asLoginPad({ kind: 'move', dx: 1, dy: 2 })).toEqual({ kind: 'move', dx: 1, dy: 2 })
    for (const bad of [null, {}, { kind: 'outro' }, { kind: 'move', dx: 'a', dy: 0 }, { kind: 'scroll' }]) expect(asLoginPad(bad)).toBeNull()
    expect(asLoginFrame({ x: 1.4, y: 2, width: 600.6, height: 400 })).toEqual({ x: 1, y: 2, width: 601, height: 400 })
    for (const bad of [undefined, null, { x: 0 }, { x: 0, y: 0, width: 10, height: 400 }, { x: NaN, y: 0, width: 600, height: 400 }]) expect(asLoginFrame(bad)).toBeNull()
  })
})
