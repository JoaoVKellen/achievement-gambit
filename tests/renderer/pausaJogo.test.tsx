// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setGameOpen, useMotion } from '../../src/renderer/src/components/Cosmetics'

function Probe(): JSX.Element {
  return <span data-testid="mexe">{useMotion() ? 'sim' : 'não'}</span>
}
const moves = (): string | null => screen.getByTestId('mexe').textContent

let front = true
vi.spyOn(document, 'hasFocus').mockImplementation(() => front)
/** a pessoa passa para o Ourox (true) ou para outra janela, como o jogo (false) */
const look = (on: boolean): void => act(() => {
  front = on
  window.dispatchEvent(new Event(on ? 'focus' : 'blur'))
})

afterEach(() => {
  cleanup()
  act(() => setGameOpen(false))
  front = true
})

describe('banners e efeitos com um jogo aberto', () => {
  it('mexem enquanto se está a olhar para o Ourox, mesmo com um jogo aberto atrás', () => {
    render(<Probe />)
    act(() => setGameOpen(true))
    expect(moves()).toBe('sim')
  })
  it('param quando se volta ao jogo e recomeçam ao voltar ao Ourox', () => {
    render(<Probe />)
    act(() => setGameOpen(true))
    look(false)
    expect(moves()).toBe('não')
    look(true)
    expect(moves()).toBe('sim')
  })
  it('sem jogo aberto, mexem mesmo com outra janela à frente', () => {
    render(<Probe />)
    look(false)
    expect(moves()).toBe('sim')
  })
  it('param logo se o jogo abre com o Ourox atrás de outra janela', () => {
    render(<Probe />)
    look(false)
    act(() => setGameOpen(true))
    expect(moves()).toBe('não')
  })
})
