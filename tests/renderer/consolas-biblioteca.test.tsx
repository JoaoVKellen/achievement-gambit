// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConsoleLibrary } from '../../src/renderer/src/consolas/ConsoleLibrary'
import type { ConsoleKey } from '../../src/shared/appStyle'
import { card } from './fakeApi'

const many = Array.from({ length: 200 }, (_, i) => card({ id: i + 1, name: `Jogo ${i + 1}`, steamAppId: 100 + i, platforms: ['steam'], hoursPlayed: 1 }))
const show = (kind: ConsoleKey, games = many, count?: number): { onOpen: ReturnType<typeof vi.fn>; onPlay: ReturnType<typeof vi.fn>; container: HTMLElement } => {
  const onOpen = vi.fn()
  const onPlay = vi.fn()
  const { container } = render(<ConsoleLibrary kind={kind} games={games} count={count} onOpen={onOpen} onPlay={onPlay} />)
  return { onOpen, onPlay, container }
}
const chosen = (c: HTMLElement): string => c.querySelector('[aria-pressed=true][aria-label]')!.getAttribute('aria-label')!

beforeEach(() => {
  localStorage.clear()
  // o jsdom não tem um rato a sério para prender ao elemento
  vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => undefined)
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('Biblioteca do tema Torres: o cartão de memória', () => {
  it('mostra todas as caixas, roda só a escolhida e diz o nome dela em cima', () => {
    const { container, onOpen, onPlay } = show('torres', many.slice(0, 5))
    expect(screen.getByText('5 jogos gravados, 5 h')).toBeTruthy()
    expect(container.querySelectorAll('.cs-pecas>button')).toHaveLength(5)
    expect(container.querySelectorAll('[data-roda]')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Jogo 3' }))
    expect(screen.getByRole('heading', { name: 'Jogo 3' })).toBeTruthy()
    expect(container.querySelectorAll('[data-roda]')).toHaveLength(1)
    expect(onOpen).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir Jogo 3' }))
    expect(onOpen).toHaveBeenCalledWith(3)
    fireEvent.click(container.querySelector('footer button')!)
    expect(onPlay).toHaveBeenCalledWith(many[2])
  })

  it('desenha só os que cabem, mas conta todos', () => {
    const { container } = show('torres', many, 60)
    expect(container.querySelectorAll('.cs-pecas>button')).toHaveLength(60)
    expect(screen.getByText('200 jogos gravados, 200 h')).toBeTruthy()
  })

  it('as setas andam pelas caixas', () => {
    const { container } = show('torres', many.slice(0, 5))
    const first = container.querySelector<HTMLElement>('.cs-pecas>button')!
    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(chosen(container)).toBe('Abrir Jogo 2')
    expect(document.activeElement).toBe(container.querySelectorAll('.cs-pecas>button')[1])
  })
})

describe('Biblioteca do tema Onda: a fila que desliza', () => {
  const strip = (): HTMLElement => screen.getByRole('group', { name: 'Jogos' })

  it('anda com a roda, com as setas e com Início e Fim, sem sair das pontas', () => {
    const { container } = show('onda')
    expect(screen.getByText('1 de 200')).toBeTruthy()
    // na ponta, a roda para trás fica para a página
    expect(fireEvent.wheel(strip(), { deltaY: -100 })).toBe(true)
    expect(fireEvent.wheel(strip(), { deltaY: 100 })).toBe(false)
    expect(chosen(container)).toBe('Abrir Jogo 2')
    fireEvent.keyDown(strip(), { key: 'ArrowRight' })
    expect(chosen(container)).toBe('Abrir Jogo 3')
    fireEvent.keyDown(strip(), { key: 'End' })
    expect(screen.getByText('200 de 200')).toBeTruthy()
    fireEvent.keyDown(strip(), { key: 'ArrowRight' })
    expect(chosen(container)).toBe('Abrir Jogo 200')
    fireEvent.keyDown(strip(), { key: 'Home' })
    expect(chosen(container)).toBe('Abrir Jogo 1')
  })

  it('a rodar pouco de cada vez, só passa ao fim de um entalhe', () => {
    const { container } = show('onda')
    fireEvent.wheel(strip(), { deltaY: 30 })
    fireEvent.wheel(strip(), { deltaY: 30 })
    expect(chosen(container)).toBe('Abrir Jogo 1')
    fireEvent.wheel(strip(), { deltaY: 30 })
    expect(chosen(container)).toBe('Abrir Jogo 2')
  })

  it('só desenha os quadrados à volta do escolhido', () => {
    const { container } = show('onda')
    fireEvent.keyDown(strip(), { key: 'End' })
    expect(container.querySelectorAll('.cs-carril>button').length).toBeLessThan(40)
  })

  it('carregar num jogo escolhe-o; carregar no escolhido abre-o', () => {
    const { onOpen } = show('onda')
    fireEvent.click(screen.getByRole('button', { name: 'Jogo 4' }))
    expect(onOpen).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir Jogo 4' }))
    expect(onOpen).toHaveBeenCalledWith(4)
  })

  it('arrastar passa jogos e não abre nenhum', () => {
    const { container, onOpen } = show('onda')
    const from = screen.getByRole('button', { name: 'Abrir Jogo 1' })
    fireEvent.pointerDown(from, { button: 0, buttons: 1, clientX: 600 })
    fireEvent.pointerMove(strip(), { buttons: 1, clientX: 270 })
    fireEvent.pointerUp(strip(), { clientX: 270 })
    fireEvent.click(from)
    expect(onOpen).not.toHaveBeenCalled()
    expect(chosen(container)).toBe('Abrir Jogo 3')
  })

  it('sem armazenamento, abre na fila e não rebenta', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
    const { container } = show('onda')
    expect(strip()).toBeTruthy()
    fireEvent.click(screen.getByText('Grelha'))
    expect(container.querySelector('.cs-quadros')).not.toBeNull()
  })

  it('a grelha fica guardada', () => {
    const first = show('onda')
    fireEvent.click(within(screen.getByRole('group', { name: 'Mostrar os jogos em' })).getByText('Grelha'))
    expect(first.container.querySelector('.cs-quadros')).not.toBeNull()
    cleanup()
    expect(show('onda').container.querySelector('.cs-quadros')).not.toBeNull()
  })
})
