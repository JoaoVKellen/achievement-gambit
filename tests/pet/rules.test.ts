import { describe, expect, it } from 'vitest'
import { IN_USE_MS, ledges, mayTouch, visibleEnough, type DesktopWindow } from '../../src/main/pet/rules'
import { petShows } from '../../src/main/pet/pet'
import { MISCHIEFS } from '../../src/shared/pet/settings'

const screen = { area: { left: 0, top: 0, right: 1920, bottom: 1032 }, full: { x: 0, y: 0, w: 1920, h: 1080 } }
const win = (p: Partial<DesktopWindow> = {}): DesktopWindow => ({ id: '1', pid: 10, exe: 'notas.exe', title: 'Notas', rect: { x: 300, y: 300, w: 600, h: 400 }, maximized: false, topmost: false, ...p })
const ctx = (used = -1e12, safeApps: string[] = []) => ({ screen, usedAt: () => used, now: 1e6, safeApps, ownPid: 99 })

describe('em que janelas o pet pode mexer', () => {
  it.each(MISCHIEFS)('%s: uma janela normal, parada, pode', (m) => { expect(mayTouch(win(), m, ctx())).toBe(true) })
  it.each(MISCHIEFS)('%s: nunca nas proibidas', (m) => {
    expect(mayTouch(win(), m, ctx(1e6 - IN_USE_MS + 1)), 'em uso').toBe(false)
    expect(mayTouch(win(), m, ctx(-1e12, ['notas.exe'])), 'na lista').toBe(false)
    expect(mayTouch(win({ exe: null }), m, ctx()), 'administrador').toBe(false)
    expect(mayTouch(win({ pid: 99 }), m, ctx()), 'o próprio Ourox').toBe(false)
    expect(mayTouch(win({ topmost: true }), m, ctx()), 'sempre à frente').toBe(false)
    expect(mayTouch(win({ rect: screen.full }), m, ctx()), 'ecrã inteiro').toBe(false)
  })
  it('maximizada só se minimiza; noutro ecrã não se empurra', () => {
    const max = win({ maximized: true, rect: { x: -8, y: -8, w: 1936, h: 1048 } })
    expect(MISCHIEFS.filter((m) => mayTouch(max, m, ctx()))).toEqual(['minimizar'])
    expect(mayTouch(win({ rect: { x: 2000, y: 100, w: 600, h: 400 } }), 'empurrar', ctx())).toBe(false)
  })
  it('não mexe numa janela que está tapada', () => {
    const l = [win({ id: 'a', rect: { x: 200, y: 200, w: 900, h: 700 } }), win({ id: 'b' })]
    expect(visibleEnough(0, l)).toBe(true)
    expect(visibleEnough(1, l)).toBe(false)
  })
})

describe('onde o pet se senta', () => {
  it('só na parte do topo que se vê', () => {
    const l = [win({ id: 'a', rect: { x: 700, y: 200, w: 500, h: 500 } }), win({ id: 'b' })]
    expect(ledges(l, screen, 110)).toEqual([{ id: 'a', x: 700, y: 200, w: 500, from: 700, to: 1200 }, { id: 'b', x: 300, y: 300, w: 600, from: 300, to: 700 }])
  })
  it('nem em janelas maximizadas nem coladas ao cimo do ecrã', () => {
    expect(ledges([win({ maximized: true }), win({ rect: { x: 0, y: 20, w: 900, h: 500 } })], screen, 110)).toEqual([])
  })
})

describe('quando aparece', () => {
  const on = { game: false, front: true, overlayOpen: false }
  it.each([
    ['sempre', on, false, true], ['sempre', on, true, false], ['sempre', { ...on, game: true }, true, true],
    ['jogos', on, false, false], ['jogos', { ...on, game: true }, false, true], ['jogos', { ...on, game: true, front: false }, false, false],
    ['overlay', on, false, false], ['overlay', { ...on, overlayOpen: true }, true, true]
  ] as const)('%s %j ecrã inteiro %s -> %s', (place, st, busy, want) => {
    expect(petShows({ pet: 'kitsu', place }, st, busy)).toBe(want)
    expect(petShows({ pet: null, place }, st, busy)).toBe(false)
  })
})
