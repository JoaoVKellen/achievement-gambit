import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameCard } from '../../src/shared/api'
import { quickResults } from '../../src/shared/quickSearch'

const g = (id: number, name: string, lastPlayedAt: number | null = null, installed = true): GameCard => ({ id, name, lastPlayedAt, installed }) as GameCard
const names = (q: string, l: GameCard[]): string[] => quickResults(q, l).map((x) => x.name)

describe('resultados da procura rápida', () => {
  const LIB = [g(1, 'The Witcher 3'), g(2, 'Witcher Tales', 5, false), g(3, 'Hades', 50), g(4, 'Dark Souls III', 80), g(5, 'Hades II', null)]
  it('vazia mostra os jogos recentes', () => expect(names('  ', LIB)).toEqual(['Dark Souls III', 'Hades']))
  it('quem começa pelo que se escreveu vem primeiro, e os instalados antes dos outros', () => {
    expect(names('witch', LIB)).toEqual(['Witcher Tales', 'The Witcher 3'])
    expect(names('ha', [g(1, 'Hablo', 90, false), g(2, 'Hades', 1)])).toEqual(['Hades', 'Hablo'])
  })
  it('percebe números romanos e mostra no máximo seis', () => {
    expect(names('souls 3', LIB)).toEqual(['Dark Souls III'])
    expect(names('jogo', Array.from({ length: 9 }, (_, i) => g(i + 1, `Jogo ${i}`)))).toHaveLength(6)
  })
})

const keys = new Map<string, () => void>()
vi.mock('electron', () => ({
  globalShortcut: { register: (a: string, cb: () => void) => { if (keys.has(a)) return false; keys.set(a, cb); return true }, unregister: (a: string) => { keys.delete(a) } },
  BrowserWindow: class {}, screen: {}
}))
const { quickHotkey } = await import('../../src/main/windows/quickWindow')
beforeEach(() => keys.clear())
afterEach(() => vi.restoreAllMocks())

describe('atalho da procura rápida', () => {
  const A = 'CommandOrControl+Shift+Space', B = 'Alt+Q'
  it('com um jogo aberto as teclas são dele, e voltam no fim', () => {
    const k = quickHotkey(() => undefined)
    k.update({ on: true, accel: A })
    expect(keys.has(A)).toBe(true)
    k.update({ playing: true })
    expect(keys.has(A)).toBe(false)
    k.update({ playing: false })
    expect(keys.has(A)).toBe(true)
    k.update({ on: false })
    expect(keys.size).toBe(0)
  })
  it('diz quando outra app já usa as teclas, e volta a tentar', () => {
    keys.set(A, () => undefined)
    const k = quickHotkey(() => undefined)
    k.update({ on: true, accel: A })
    expect(k.taken()).toBe(true)
    keys.delete(A)
    k.update({ on: true })
    expect(k.taken()).toBe(false)
  })
  it('trocar para teclas ocupadas fica com as de antes', () => {
    keys.set(B, () => undefined)
    const k = quickHotkey(() => undefined)
    k.update({ on: true, accel: A })
    expect(k.change(B)).toBe(false)
    expect(keys.has(A)).toBe(true)
    keys.delete(B)
    expect(k.change(B)).toBe(true)
    expect([...keys.keys()]).toEqual([B])
  })
})
