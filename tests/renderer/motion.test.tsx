// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ActivityView, OverlayEvent, SessionRecap as Recap } from '../../src/shared/api'
import { App } from '../../src/renderer/src/App'
import { Hero, heroSlides } from '../../src/renderer/src/components/Hero'
import { Segmented } from '../../src/renderer/src/components/ui'
import { LaunchProvider, useLauncher } from '../../src/renderer/src/launch'
import { SessionRecap } from '../../src/renderer/src/components/SessionRecap'
import { clipFrom } from '../../src/renderer/src/origin'
import { card, game, installFakeApi, profile, settings } from './fakeApi'

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('destaque do Início', () => {
  it('a arte anterior fica por baixo até a nova carregar', () => {
    const imgs: { onload?: () => void; src?: string }[] = []
    vi.stubGlobal('Image', class { onload?: () => void; constructor() { imgs.push(this) } })
    installFakeApi()
    const slides = heroSlides([card({ id: 1, name: 'A', steamAppId: 10 }), card({ id: 2, name: 'B', steamAppId: 20 })], [])
    render(<Hero slides={slides} onPlay={() => undefined} onOpenGame={() => undefined} onOpenNews={() => undefined} />)
    expect(screen.getByTestId('hero-art').style.opacity).toBe('1')
    fireEvent.click(screen.getByRole('button', { name: 'Destaque seguinte' }))
    expect(screen.getByTestId('hero-art-old').getAttribute('src')).toContain('/10/')
    expect(screen.getByTestId('hero-art').style.opacity).toBe('0')
    act(() => imgs[0].onload?.())
    expect(screen.getByTestId('hero-art').style.opacity).toBe('1')
    expect(screen.getByTestId('hero-art').getAttribute('src')).toContain('/20/')
  })
})

describe('cápsula que desliza', () => {
  it('fica por trás da opção escolhida', () => {
    installFakeApi()
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) { return this.textContent === 'B' ? 80 : 4 })
    const opts = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]
    const ui = (v: string): JSX.Element => <Segmented label="x" options={opts} value={v} onChange={() => undefined} />
    const { container, rerender } = render(ui('a'))
    const pill = container.querySelector<HTMLElement>('[data-slider]')!
    expect(pill.style.transform).toContain('4px')
    rerender(ui('b'))
    expect(pill.style.transform).toContain('80px')
    vi.restoreAllMocks()
  })
})

const starting: ActivityView = { id: 5, gameId: 1, gameName: 'Dark Souls', steamAppId: 570, coverUrl: null, platform: 'steam', kind: 'play', phase: 'a-iniciar', percent: null, bytesDone: null, bytesTotal: null }

describe('ecrã de partida', () => {
  function PlayIt(): JSX.Element {
    const l = useLauncher()
    return <button type="button" onClick={() => void l.start(game, 'play')}>vai</button>
  }
  it('enche a janela ao jogar e sai quando o jogo abre', async () => {
    let items: ActivityView[] = []
    installFakeApi({ play: vi.fn(async () => { items = [starting]; return { ok: true } }), getActivities: async () => items })
    render(<PlayIt />, { wrapper: LaunchProvider })
    fireEvent.click(screen.getByRole('button', { name: 'vai' }))
    const stage = await screen.findByTestId('launch-stage')
    expect(stage.textContent).toContain('A iniciar pela Steam…')
    expect(stage.textContent).toContain('Dark Souls')
    // o pop-up do canto não repete o mesmo por cima
    expect(document.querySelectorAll('[aria-label^="A iniciar pela Steam"]')).toHaveLength(1)
    items = [{ ...starting, phase: 'a-jogar' }]
    await waitFor(() => expect(screen.queryByTestId('launch-stage')).toBeNull(), { timeout: 3000 })
  })
  it('Esc mostra a app outra vez e o pop-up continua', async () => {
    installFakeApi({ play: vi.fn(async () => ({ ok: true })), getActivities: async () => [starting] })
    render(<PlayIt />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: 'vai' }))
    await screen.findByTestId('launch-stage')
    fireEvent.keyDown(document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByTestId('launch-stage')).toBeNull())
    expect(screen.getByRole('status', { name: /A iniciar pela Steam/ })).toBeTruthy()
  })
  it('com ele aberto, o Enter não abre o jogo outra vez', async () => {
    const api = installFakeApi({ play: vi.fn(async () => ({ ok: true })), getActivities: async () => [starting] })
    render(<PlayIt />, { wrapper: LaunchProvider })
    const btn = await screen.findByRole('button', { name: 'vai' })
    fireEvent.click(btn)
    await screen.findByTestId('launch-stage')
    // fireEvent devolve false quando alguém trava a tecla (é isso que impede o clique no botão tapado)
    expect(fireEvent.keyDown(btn, { key: 'Enter' })).toBe(false)
    expect(fireEvent.keyDown(btn, { key: ' ' })).toBe(false)
    expect(api.play).toHaveBeenCalledTimes(1)
  })
  it('no Big Picture, com ele aberto o comando só o fecha', async () => {
    const pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] })
    const press = async (i: number): Promise<void> => {
      for (const on of [true, false]) {
        pad.buttons[i].pressed = on
        await act(async () => { await new Promise((r) => setTimeout(r, 60)) })
      }
    }
    let items: ActivityView[] = []
    try {
      const api = installFakeApi({
        getSettings: async () => ({ ...settings, bigPicture: { onController: 'nunca', switchConfirm: 'direita' } }),
        getHome: async () => ({ recentGames: [card({ id: 1, name: 'Dark Souls', installed: true, installedPlatforms: ['steam'], lastPlayedAt: 300 })], recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }),
        play: vi.fn(async () => { items = [starting]; return { ok: true } }), getActivities: async () => items
      })
      render(<App />)
      fireEvent.click(await screen.findByRole('button', { name: 'Abrir o Big Picture' }))
      await screen.findByTestId('big-picture')
      await waitFor(() => expect(screen.getByTestId('big-picture').textContent).toContain('Dark Souls'))
      await press(0) // abre a página do jogo
      await press(0) // Jogar
      await screen.findByTestId('launch-stage')
      await press(0)
      expect(api.play).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('launch-stage')).toBeTruthy()
      await press(1)
      await waitFor(() => expect(screen.queryByTestId('launch-stage')).toBeNull())
      expect(screen.getByTestId('big-picture')).toBeTruthy()
    } finally {
      delete (navigator as { getGamepads?: unknown }).getGamepads
    }
  })
  it('um jogo que não abre não mostra o ecrã', async () => {
    const api = installFakeApi({ play: vi.fn(async () => ({ ok: false, error: 'launcher' as const })), getActivities: async () => [starting] })
    render(<PlayIt />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: 'vai' }))
    await waitFor(() => expect(api.play).toHaveBeenCalled())
    await screen.findByRole('alert')
    expect(screen.queryByTestId('launch-stage')).toBeNull()
  })
  it('o recorte começa no cartão', () => {
    expect(clipFrom({ left: 100, top: 50, width: 200, height: 100, at: 0 })).toMatch(/^inset\(.*round 20px\)$/)
  })
})

const recap: Recap = { id: 9, gameId: 7, gameName: 'Zelda', steamAppId: null, coverUrl: null, seconds: 5400, endedAt: 1, unlocks: 2, xp: 150, top: [{ name: 'Rara', iconUrl: null, rarityPct: 2.5 }] }

describe('resumo ao fechar o jogo', () => {
  it('mostra o tempo, as conquistas e o XP, e fecha', async () => {
    const api = installFakeApi({ getSessionRecap: async () => recap })
    const open = vi.fn()
    render(<SessionRecap profile={null} auto={false} onOpenGame={open} />)
    const box = await screen.findByRole('region', { name: 'Resumo da sessão' })
    await waitFor(() => expect(box.textContent).toContain('1h 30m'), { timeout: 2500 })
    expect(box.textContent).toContain('2 conquistas')
    expect(box.textContent).toContain('Rara')
    fireEvent.click(within(box).getByRole('button', { name: 'Ver jogo' }))
    expect(open).toHaveBeenCalledWith(7)
    expect(api.dismissSessionRecap).toHaveBeenCalled()
    expect(screen.queryByTestId('session-recap')).toBeNull()
  })
})

describe('voltar e abrir', () => {
  async function toGame(): Promise<void> {
    let tell: (e: OverlayEvent) => void = () => undefined
    installFakeApi({ getLibrary: async () => [card({ id: 7, name: 'Zelda' })], getGame: async () => ({ ...game, id: 7, name: 'Zelda' }), onOverlayEvent: vi.fn((cb) => { tell = cb; return () => undefined }) })
    render(<App />)
    await screen.findByRole('navigation', { name: 'Navegação principal' })
    act(() => tell({ kind: 'open-game', gameId: 7 }))
    await screen.findByRole('heading', { level: 1, name: 'Zelda' })
  }
  it('o botão do overlay abre a página do jogo e o botão lateral do rato volta', async () => {
    await toGame()
    fireEvent.mouseUp(document.body, { button: 3 })
    await waitFor(() => expect(screen.queryByRole('heading', { level: 1, name: 'Zelda' })).toBeNull())
  })
  it('Alt+seta esquerda volta; a seta sozinha não', async () => {
    await toGame()
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
    expect(screen.getByRole('heading', { level: 1, name: 'Zelda' })).toBeTruthy()
    fireEvent.keyDown(document.body, { key: 'ArrowLeft', altKey: true })
    await waitFor(() => expect(screen.queryByRole('heading', { level: 1, name: 'Zelda' })).toBeNull())
  })
})

describe('ilha da barra de título', () => {
  const installing: ActivityView = { ...starting, id: 8, kind: 'install', phase: 'a-instalar', percent: 42 }
  async function app(over: Parameters<typeof installFakeApi>[0]): Promise<(e: OverlayEvent) => void> {
    const subs: ((e: OverlayEvent) => void)[] = []
    installFakeApi({ onOverlayEvent: vi.fn((cb) => { subs.push(cb); return () => undefined }), ...over })
    render(<App />)
    await screen.findByRole('navigation', { name: 'Navegação principal' })
    return (e) => act(() => subs.forEach((f) => f(e)))
  }
  it('mostra a instalação com a percentagem e o jogo aberto', async () => {
    await app({ getActivities: async () => [installing] })
    expect((await screen.findByTestId('island-install')).textContent).toContain('42%')
    expect(screen.getByTestId('island-session').textContent).toContain('Dark Souls')
  })
  it('sem jogo aberto não há cápsula da sessão', async () => {
    await app({ getOverlay: async () => ({ game: { id: 1, name: 'X', steamAppId: null, coverUrl: null }, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, tracker: { followed: [], suggestions: [], staleAt: null }, achievements: { total: 0, unlocked: 0 }, hotkey: '' }) })
    expect(screen.queryByTestId('island-session')).toBeNull()
  })
  it('conta uma conquista e fecha ao carregar', async () => {
    const tell = await app({})
    tell({ kind: 'news', items: [{ kind: 'unlock', name: 'Portão', gameName: 'Dark Souls', iconUrl: null, rarityPct: 3, rarityTier: 'rara', xp: 90, dark: true } as never] })
    const news = await screen.findByTestId('island-news')
    expect(news.textContent).toContain('Portão')
    fireEvent.click(news)
    await waitFor(() => expect(screen.queryByTestId('island-news')).toBeNull())
  })
})

describe('Big Picture', () => {
  it('cresce por cima da app, e só depois a app deixa de estar desenhada', async () => {
    const animate = vi.fn(() => ({}) as Animation)
    Element.prototype.animate = animate
    try {
      installFakeApi()
      render(<App />)
      await screen.findByRole('navigation', { name: 'Navegação principal' })
      fireEvent.click(screen.getByRole('button', { name: 'Abrir o Big Picture' }))
      expect(await screen.findByTestId('big-picture')).toBeTruthy()
      expect(screen.queryByTestId('title-bar')).toBeTruthy()
      await waitFor(() => expect(screen.queryByTestId('title-bar')).toBeNull(), { timeout: 2000 })
      fireEvent.keyDown(document.body, { key: 'Escape' })
      expect(await screen.findByTestId('title-bar')).toBeTruthy()
      await waitFor(() => expect(screen.queryByTestId('big-picture')).toBeNull(), { timeout: 2000 })
      expect(animate).toHaveBeenCalled()
    } finally {
      delete (Element.prototype as { animate?: unknown }).animate
    }
  })
})
