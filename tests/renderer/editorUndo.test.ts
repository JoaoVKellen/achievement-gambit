import { describe, expect, it } from 'vitest'
import { History } from '../../src/renderer/src/components/editor/undo'

const tick = (): Promise<void> => Promise.resolve()

describe('anular no editor do perfil', () => {
  it('volta à fotografia de antes de cada mudança, da mais nova para a mais velha', async () => {
    const h = new History<number>()
    h.note(1, null, 0); await tick()
    h.note(2, null, 10); await tick()
    expect(h.back(3)).toBe(2)
    expect(h.back(2)).toBe(1)
    expect(h.back(1)).toBeNull()
  })
  it('mudanças do mesmo toque contam uma vez', async () => {
    const h = new History<number>()
    h.note(1, null, 0)
    h.note(2, null, 0)
    await tick()
    expect(h.back(3)).toBe(1)
    expect(h.can(1)).toBe(false)
  })
  it('um cursor arrastado conta uma vez; parar, ou mexer noutro, começa outra', async () => {
    const h = new History<number>()
    for (const [v, key, at] of [[1, 'blur', 0], [2, 'blur', 100], [3, 'blur', 700], [4, 'blur', 1500], [5, 'bannerY', 1600]] as const) { h.note(v, key, at); await tick() }
    expect([h.back(6), h.back(5), h.back(4), h.back(1)]).toEqual([5, 4, 1, null])
  })
  it('depois de anular, o mesmo cursor volta a contar', async () => {
    const h = new History<number>()
    h.note(1, 'blur', 0); await tick()
    h.back(2)
    h.note(1, 'blur', 100); await tick()
    expect(h.back(2)).toBe(1)
  })
  it('o que não mudou nada não se anula', async () => {
    const h = new History<{ a: number }>()
    h.note({ a: 1 }, null, 0); await tick()
    h.note({ a: 1 }, null, 10); await tick()
    expect(h.can({ a: 1 })).toBe(false)
    expect(h.back({ a: 2 })).toEqual({ a: 1 })
    expect(h.can({ a: 1 })).toBe(false)
  })
  it('guarda as últimas 30 e esquece tudo quando se limpa', async () => {
    const h = new History<number>()
    for (let i = 0; i < 40; i++) { h.note(i, null, i); await tick() }
    let n = 0
    for (let at = 40; ; n++) { const v = h.back(at); if (v === null) break; at = v }
    expect(n).toBe(30)
    h.note(1, null, 99); await tick()
    h.clear()
    expect(h.can(2)).toBe(false)
  })
})
