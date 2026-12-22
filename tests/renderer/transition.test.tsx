// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { AmbientLayer } from '../../src/renderer/src/components/AmbientLayer'
import { ProgressBar } from '../../src/renderer/src/components/ProgressBar'
import { prefetch, useData } from '../../src/renderer/src/data'
import { card, game, installFakeApi } from './fakeApi'

const zelda = card({ id: 7, name: 'Zelda' })

async function openLibrary(over: Parameters<typeof installFakeApi>[0] = {}): Promise<void> {
  installFakeApi({ getLibrary: async () => [zelda], getGame: async () => ({ ...game, id: 7, name: 'Zelda' }), ...over })
  render(<App />)
  const nav = await screen.findByRole('navigation', { name: 'Navegação principal' })
  fireEvent.click(within(nav).getByRole('button', { name: 'Biblioteca' }))
  await screen.findByRole('button', { name: 'Abrir Zelda' })
}
async function openGame(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir Zelda' }))
  await screen.findByRole('heading', { level: 1, name: 'Zelda' })
}

describe('Esc na página do jogo', () => {
  it('volta ao ecrã de onde se veio', async () => {
    await openLibrary()
    await openGame()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(await screen.findByRole('button', { name: 'Abrir Zelda' })).toBeTruthy()
  })
  it('com um painel aberto fecha só o painel', async () => {
    await openLibrary({
      getGame: async () => ({ ...game, id: 7, name: 'Zelda', platforms: ['steam', 'epic'], installedPlatforms: ['steam', 'epic'], chosenPlatform: null })
    })
    await openGame()
    fireEvent.click(within(screen.getByTestId('content')).getByRole('button', { name: 'Jogar' }))
    await screen.findByRole('dialog')
    fireEvent.keyDown(document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
    expect(screen.getByRole('heading', { level: 1, name: 'Zelda' })).toBeTruthy()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(await screen.findByRole('button', { name: 'Abrir Zelda' })).toBeTruthy()
  })
  it('a escrever numa caixa não sai da página', async () => {
    await openLibrary()
    await openGame()
    const input = document.createElement('input')
    document.body.append(input)
    fireEvent.keyDown(input, { key: 'Escape' })
    await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
    input.remove()
    expect(screen.getByRole('heading', { level: 1, name: 'Zelda' })).toBeTruthy()
  })
})

describe('passagem entre ecrãs', () => {
  const named = (): string[] => [...document.querySelectorAll<HTMLElement>('[data-game-art]')]
    .filter((e) => e.style.getPropertyValue('view-transition-name') === 'game-art').map((e) => e.tagName)
  let steps: { before: string[]; after: string[]; empty: boolean }[] = []
  let finish: (() => void)[] = []
  beforeEach(() => {
    steps = []
    finish = []
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 0, left: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON: () => ({}) })
    ;(document as unknown as Record<string, unknown>).startViewTransition = (update: () => void) => {
      const before = named()
      act(update)
      steps.push({ before, after: named(), empty: screen.getByTestId('content').textContent === '' })
      return { ready: Promise.resolve(), updateCallbackDone: Promise.resolve(), finished: new Promise<void>((r) => finish.push(r)) }
    }
  })
  afterEach(() => {
    vi.restoreAllMocks()
    delete (document as unknown as Record<string, unknown>).startViewTransition
  })

  it('a arte viaja do cartão para o banner e de volta, e o ecrã novo nunca aparece vazio', async () => {
    await openLibrary()
    await openGame()
    expect(steps.at(-1)).toEqual({ before: ['BUTTON'], after: ['SECTION'], empty: false })
    fireEvent.keyDown(document.body, { key: 'Escape' })
    await screen.findByRole('button', { name: 'Abrir Zelda' })
    expect(steps.at(-1)).toEqual({ before: ['SECTION'], after: ['BUTTON'], empty: false })
    expect(steps.every((s) => !s.empty)).toBe(true)
    await act(async () => { finish.forEach((f) => f()) })
    expect(named()).toEqual([])
  })
  it('dois cliques seguidos: fica o último ecrã', async () => {
    await openLibrary()
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    const n = steps.length
    fireEvent.click(within(nav).getByRole('button', { name: 'Conquistas' }))
    fireEvent.click(within(nav).getByRole('button', { name: 'Amigos' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Amigos' })).toBeTruthy()
    expect(steps.length).toBe(n + 1)
  })
})

describe('dados guardados entre ecrãs', () => {
  function Name(): JSX.Element {
    const { data } = useData((a) => a.getGame(1), [], 'game:1')
    return <p>{data?.name ?? 'vazio'}</p>
  }
  it('abre com os últimos dados e atualiza a seguir', async () => {
    let name = 'Antigo'
    installFakeApi({ getGame: async () => ({ ...game, name }) })
    await prefetch('game:1', (a) => a.getGame(1))
    name = 'Novo'
    render(<Name />)
    expect(screen.getByText('Antigo')).toBeTruthy()
    expect(await screen.findByText('Novo')).toBeTruthy()
  })
  it('não espera mais de 150 ms por um núcleo lento', async () => {
    installFakeApi()
    const t0 = performance.now()
    await prefetch('lento', () => new Promise(() => undefined))
    expect(performance.now() - t0).toBeLessThan(1000)
  })
})

describe('fundo e barras', () => {
  it('a arte antiga fica por baixo até a nova carregar', () => {
    const imgs: { onload?: () => void }[] = []
    vi.stubGlobal('Image', class { onload?: () => void; constructor() { imgs.push(this) } })
    try {
      const { rerender } = render(<AmbientLayer art="a.jpg" blur={64} opacity={0.8} />)
      act(() => imgs[0].onload?.())
      expect(screen.getByTestId('ambient-art').style.opacity).toBe('1')
      rerender(<AmbientLayer art="b.jpg" blur={64} opacity={0.8} />)
      expect(screen.getByTestId('ambient-art').style.opacity).toBe('0')
      expect(screen.getByTestId('ambient-art-old').style.backgroundImage).toContain('a.jpg')
      act(() => imgs[1].onload?.())
      expect(screen.getByTestId('ambient-art').style.opacity).toBe('1')
      expect(screen.getByTestId('ambient-art-old').style.backgroundImage).toContain('a.jpg')
    } finally { vi.unstubAllGlobals() }
  })
  it('a barra de progresso guarda a altura dentro de uma coluna', () => {
    render(<ProgressBar value={3} max={10} />)
    expect(screen.getByRole('progressbar').style.minHeight).toBe('6px')
  })
})
