// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameCard } from '../../src/shared/api'
import { GameCase } from '../../src/renderer/src/caixas/GameCase'
import { GameDisc } from '../../src/renderer/src/caixas/GameDisc'
import { shellOf } from '../../src/renderer/src/caixas/tipos'
import { SYSTEM_IDS } from '../../src/shared/emulation'
import { CARTRIDGE_SYSTEMS } from '../../src/shared/libraryView'
import { GameCard as Card } from '../../src/renderer/src/components/GameCard'
import { card } from './fakeApi'

const steam = card({ id: 1, name: 'Valdoria', steamAppId: 570, platforms: ['steam'] })
const snes = card({ id: 2, name: 'Salta Zé', steamAppId: null, platforms: ['emulacao'], emulation: { system: 'snes', systemShort: 'SNES', emulator: null, path: 'x' } as GameCard['emulation'] })
const box = (): HTMLElement => screen.getByTestId('view-caixa')
const open = (): boolean => box().querySelector('.cx')!.hasAttribute('data-aberta')

beforeEach(() => vi.useFakeTimers())
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })

describe('caixas dos jogos', () => {
  it('a caixa é de plástico, ou de cartão nas consolas de cartucho; a faixa muda com a loja', () => {
    expect(shellOf(steam, 'steam').kind).toBe('plastico')
    expect(shellOf(snes, 'emulacao').kind).toBe('cartao')
    expect(shellOf(steam, 'steam').band).not.toBe(shellOf(steam, 'gog').band)
    expect(shellOf(steam, null)).toEqual(shellOf(steam, 'native'))
    for (const system of SYSTEM_IDS) {
      const kind = shellOf({ emulation: { ...snes.emulation!, system } }, 'emulacao').kind
      expect(kind, system).toBe(CARTRIDGE_SYSTEMS.has(system) && system !== 'switch' ? 'cartao' : 'plastico')
    }
  })

  it('abre com o rato parado em cima e fecha quando ele sai; passar por ela não chega', () => {
    render(<GameCase g={steam} />)
    fireEvent.pointerEnter(box())
    act(() => void vi.advanceTimersByTime(200))
    fireEvent.pointerLeave(box())
    act(() => void vi.advanceTimersByTime(1000))
    expect(open()).toBe(false)
    expect(box().querySelector('.cx-disco')).toBeNull()

    fireEvent.pointerEnter(box())
    act(() => void vi.advanceTimersByTime(400))
    expect(open()).toBe(true)
    expect(box().querySelector('.cx-tabuleiro .cx-disco')).not.toBeNull()
    fireEvent.pointerLeave(box())
    expect(open()).toBe(false)
    act(() => void vi.advanceTimersByTime(800))
    expect(box().querySelector('.cx-disco')).toBeNull()
  })

  it('a de cartão não abre, e com menos movimento nenhuma abre nem se inclina', () => {
    const { unmount } = render(<GameCase g={snes} />)
    fireEvent.pointerEnter(box())
    act(() => void vi.advanceTimersByTime(1000))
    expect(open()).toBe(false)
    unmount()
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    render(<GameCase g={steam} />)
    fireEvent.pointerEnter(box())
    fireEvent.pointerMove(box(), { clientX: 10, clientY: 10 })
    act(() => void vi.advanceTimersByTime(1000))
    expect(open()).toBe(false)
    expect(box().style.getPropertyValue('--mx')).toBe('')
  })

  it('o disco leva o logótipo e, se ele falhar, o nome', () => {
    render(<GameDisc g={steam} />)
    const disc = screen.getByTestId('view-disco')
    const logo = disc.querySelector('img')!
    expect(logo.src).toContain('/570/logo.png')
    fireEvent.error(logo)
    expect(disc.querySelector('b')!.textContent).toBe('Valdoria')
  })

  it('na vista Caixa 3D a loja vem na faixa; as outras etiquetas continuam', () => {
    const { rerender } = render(<Card game={{ ...steam, installed: false }} view="caixa" onOpen={() => undefined} />)
    expect(box().querySelector('.cx-faixa')!.textContent).toBe('Steam')
    expect(screen.getAllByText('Steam')).toHaveLength(1)
    expect(screen.getByText('Não instalado')).toBeTruthy()
    rerender(<Card game={{ ...steam, installed: false }} view="disco" onOpen={() => undefined} />)
    expect(screen.getAllByText('Steam')).toHaveLength(1)
  })

  it('com turn, a caixa roda sempre e nunca abre com o rato', () => {
    render(<GameCase g={steam} turn />)
    expect(box().querySelector('.cx-verso')).toBeTruthy()
    fireEvent.pointerEnter(box())
    act(() => void vi.advanceTimersByTime(2000))
    expect(open()).toBe(false)
  })
})
