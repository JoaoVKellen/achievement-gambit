import { describe, it, expect } from 'vitest'
import { PadRepeater, detectPadKind, glyphsFor, heldActions, moveInGrid } from '../src/shared/gamepad'

const btns = (...on: number[]): boolean[] => Array.from({ length: 17 }, (_, i) => on.includes(i))

describe('detectPadKind', () => {
  it('reconhece Xbox, PlayStation e Switch pelo fabricante ou pelo nome', () => {
    expect(detectPadKind('Xbox 360 Controller (XInput STANDARD GAMEPAD)')).toBe('xbox')
    expect(detectPadKind('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe('xbox')
    expect(detectPadKind('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('playstation')
    expect(detectPadKind('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)')).toBe('playstation')
    expect(detectPadKind('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('switch')
    expect(detectPadKind('057e-2009-Pro Controller')).toBe('switch')
    expect(detectPadKind('Joy-Con L+R (STANDARD GAMEPAD)')).toBe('switch')
    expect(detectPadKind('8BitDo SN30 (Vendor: 2dc8 Product: 6101)')).toBe('generic')
  })
})

describe('heldActions', () => {
  it('Xbox e PlayStation: confirmar em baixo, voltar à direita, cruz e analógico', () => {
    expect([...heldActions(btns(0), [0, 0], 'xbox')]).toEqual(['confirm'])
    expect([...heldActions(btns(1), [0, 0], 'playstation')]).toEqual(['back'])
    expect([...heldActions(btns(12), [0, 0], 'xbox')]).toEqual(['up'])
    expect([...heldActions(btns(), [0.9, 0], 'xbox')]).toEqual(['right'])
    expect([...heldActions(btns(), [0.2, -0.3], 'xbox')]).toEqual([])
    expect([...heldActions(btns(4, 5, 8, 9), [0, 0], 'xbox')].sort()).toEqual(['menu', 'nextTab', 'prevTab', 'view'])
  })
  it('Switch: o A (à direita) confirma, a não ser que se escolha o botão de baixo', () => {
    expect([...heldActions(btns(1), [0, 0], 'switch')]).toEqual(['confirm'])
    expect([...heldActions(btns(0), [0, 0], 'switch')]).toEqual(['back'])
    expect([...heldActions(btns(0), [0, 0], 'switch', 'baixo')]).toEqual(['confirm'])
  })
})

describe('glyphsFor', () => {
  it('na Steam Deck os botões de cima são L1 e R1, mesmo vistos como um comando Xbox', () => {
    expect(glyphsFor('xbox', 'direita', true)).toMatchObject({ confirm: 'A', lb: 'L1', rb: 'R1' })
    expect(glyphsFor('playstation', 'direita', true).confirmShape).toBe('cross')
  })
  it('mostra os símbolos de cada comando', () => {
    expect(glyphsFor('xbox')).toMatchObject({ confirm: 'A', back: 'B', lb: 'LB', rb: 'RB' })
    expect(glyphsFor('playstation')).toMatchObject({ confirmShape: 'cross', backShape: 'circle', lb: 'L1', rb: 'R1', menu: 'Options' })
    expect(glyphsFor('switch')).toMatchObject({ confirm: 'A', back: 'B', lb: 'L', rb: 'R', menu: '+' })
    expect(glyphsFor('switch', 'baixo')).toMatchObject({ confirm: 'B', back: 'A' })
    // o glifo das opções é o do botão que se lê: o 2 (Y, à esquerda) ou, com o confirmar em baixo, o 3 (X, em cima)
    expect([...heldActions(btns(2), [0, 0], 'switch')]).toEqual(['option'])
    expect(glyphsFor('switch').option).toBe('Y')
    expect([...heldActions(btns(3), [0, 0], 'switch', 'baixo')]).toEqual(['option'])
    expect(glyphsFor('switch', 'baixo').option).toBe('X')
  })
})

describe('PadRepeater', () => {
  it('botões disparam uma vez por toque', () => {
    const r = new PadRepeater()
    expect(r.step(new Set(['confirm']), 0)).toEqual(['confirm'])
    expect(r.step(new Set(['confirm']), 500)).toEqual([])
    expect(r.step(new Set(), 600)).toEqual([])
    expect(r.step(new Set(['confirm']), 700)).toEqual(['confirm'])
  })
  it('direções mantidas repetem depois de uma pausa', () => {
    const r = new PadRepeater(380, 110)
    expect(r.step(new Set(['right']), 0)).toEqual(['right'])
    expect(r.step(new Set(['right']), 300)).toEqual([])
    expect(r.step(new Set(['right']), 380)).toEqual(['right'])
    expect(r.step(new Set(['right']), 450)).toEqual([])
    expect(r.step(new Set(['right']), 490)).toEqual(['right'])
  })
  it('View + Menu juntos abrem o Big Picture sem disparar o Menu sozinho', () => {
    const r = new PadRepeater()
    expect(r.step(new Set(['view', 'menu']), 0)).toEqual(['view+menu'])
    expect(r.step(new Set(['view', 'menu']), 50)).toEqual([])
  })
})

describe('moveInGrid', () => {
  it('anda pela grelha e devolve null ao sair por cima', () => {
    expect(moveInGrid(0, 10, 4, 'right')).toBe(1)
    expect(moveInGrid(3, 10, 4, 'right')).toBe(3)
    expect(moveInGrid(4, 10, 4, 'left')).toBe(4)
    expect(moveInGrid(5, 10, 4, 'up')).toBe(1)
    expect(moveInGrid(1, 10, 4, 'up')).toBeNull()
    expect(moveInGrid(1, 10, 4, 'down')).toBe(5)
    expect(moveInGrid(7, 10, 4, 'down')).toBe(9)
    expect(moveInGrid(9, 10, 4, 'down')).toBe(9)
    expect(moveInGrid(0, 0, 4, 'down')).toBeNull()
  })
})
