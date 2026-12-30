// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { GameCard, ToastPayload } from '../../src/shared/api'
import { CONSOLES, PALETTES, applyTheme, bootSkin, styleOf, type ConsoleKey } from '../../src/shared/appStyle'
import { App } from '../../src/renderer/src/App'
import { ToastView, readToastStyling } from '../../src/renderer/src/Toast'
import { countCups, cupOf } from '../../src/renderer/src/consolas/art'
import { sceneClock } from '../../src/renderer/src/cenas/LiveCanvas'
import { BOOT_MS, Boot, bootOf, bootPad, bootTint, sceneOf } from '../../src/renderer/src/consolas/Boot'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'
import { OverlayView } from '../../src/renderer/src/Overlay'
import { PinnedView } from '../../src/renderer/src/Pinned'
import { defaultOverlayLayout } from '../../src/shared/overlayLayout'
import { ach, card, installFakeApi, profile, settings } from './fakeApi'

const games: GameCard[] = [
  card({ id: 1, name: 'Hades', installed: true, installedPlatforms: ['steam'], lastPlayedAt: 300, achievementsTotal: 10, achievementsUnlocked: 10, genre: 'roguelike' }),
  card({ id: 2, name: 'Celeste', lastPlayedAt: 200, achievementsTotal: 4, achievementsUnlocked: 1, genre: 'plataformas' }),
  card({ id: 3, name: 'Jogo sem género', lastPlayedAt: 100 })
]
const look = (k: ConsoleKey): typeof settings => ({ ...settings, appearance: applyTheme(DEFAULT_APPEARANCE, k) })
const withTheme = (k: ConsoleKey, over: Parameters<typeof installFakeApi>[0] = {}): ReturnType<typeof installFakeApi> => installFakeApi({
  getSettings: async () => look(k), getLibrary: async () => games,
  getHome: async () => ({ recentGames: games, recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }),
  getAllAchievements: async () => [ach({ id: 1, name: 'Fuga', gameName: 'Hades', unlockedAt: 5, rarityTier: 'epica' }), ach({ id: 2, name: 'Primeiro passo', gameName: 'Hades', unlockedAt: 4, rarityTier: 'comum' })],
  ...over
})
const go = async (name: string): Promise<void> => { fireEvent.click((await screen.findAllByRole('button', { name }))[0]) }

describe('Temas de consola: Início, Biblioteca e Conquistas', () => {
  it.each(CONSOLES)('%s: o Início mostra os últimos jogos e abre a página de um', async (k) => {
    const api = withTheme(k)
    render(<App />)
    const home = within(await screen.findByRole('region', { name: 'Últimos jogos' }))
    expect(screen.getByTestId('app-root').dataset.skin).toBe(k)
    fireEvent.click(home.getAllByRole('button', { name: 'Abrir Hades' })[0])
    await waitFor(() => expect(api.getGame).toHaveBeenCalledWith(1))
  })

  it.each(CONSOLES)('%s: o menu leva a todos os ecrãs', async (k) => {
    withTheme(k)
    render(<App />)
    await screen.findByRole('region', { name: 'Últimos jogos' })
    for (const name of ['Biblioteca', 'Conquistas', 'Loja', 'Amigos', 'Perfil', 'Definições']) {
      await go(name)
      await waitFor(() => expect(screen.getAllByRole('button', { name }).some((b) => b.getAttribute('aria-current') === 'page')).toBe(true))
    }
  })

  it('Torres: o jogo é um cubo com a arte dele, entre os dois vizinhos', async () => {
    withTheme('torres')
    const { container } = render(<App />)
    await screen.findByRole('region', { name: 'Últimos jogos' })
    expect(container.querySelectorAll('.cs-centro .cs-cubo > span > *')).toHaveLength(6)
    expect(container.querySelectorAll('.cs-vizinho .cs-cubo')).toHaveLength(2)
    // só o do meio roda
    expect(container.querySelectorAll('.cs-cubo[data-spin]')).toHaveLength(1)
  })

  it('Torres: trocar o disco desliza os mesmos cubos uma casa, também do último para o primeiro', async () => {
    withTheme('torres')
    const { container } = render(<App />)
    await screen.findByRole('region', { name: 'Últimos jogos' })
    const places = (): string[] => [...container.querySelectorAll<HTMLElement>('.cs-anel>button')].map((b) => b.style.getPropertyValue('--casa'))
    const centre = (): HTMLElement => container.querySelector<HTMLElement>('.cs-centro')!
    expect(places()).toEqual(['-2', '-1', '0', '1', '2'])
    for (const name of ['Celeste', 'Jogo sem género', 'Hades']) {
      const next = container.querySelectorAll<HTMLElement>('.cs-vizinho')[1]
      const now = centre()
      fireEvent.click(screen.getByRole('button', { name: 'Trocar o disco' }))
      // o vizinho da direita passa a ser o do meio, e o do meio vai para a esquerda: é o mesmo elemento, por isso desliza
      expect(centre()).toBe(next)
      expect(now.style.getPropertyValue('--casa')).toBe('-1')
      expect(centre().getAttribute('aria-label')).toBe(`Abrir ${name}`)
      expect(container.querySelector<HTMLElement>('.cs-desliza')!.style.getPropertyValue('--dir')).toBe('1')
    }
    // carregar no da esquerda anda para o outro lado
    const left = container.querySelectorAll<HTMLElement>('.cs-vizinho')[0]
    fireEvent.click(left)
    expect(centre()).toBe(left)
    expect(container.querySelector<HTMLElement>('.cs-desliza')!.style.getPropertyValue('--dir')).toBe('-1')
  })

  it('Torres: com dois jogos só aparece um vizinho, e com um não há disco para trocar', async () => {
    for (const n of [2, 1]) {
      withTheme('torres', { getHome: async () => ({ recentGames: games.slice(0, n), recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }), getLibrary: async () => games.slice(0, n) })
      const { container } = render(<App />)
      await screen.findByRole('region', { name: 'Últimos jogos' })
      expect(container.querySelectorAll('.cs-vizinho')).toHaveLength(n - 1)
      expect(screen.queryByRole('button', { name: 'Trocar o disco' }) === null).toBe(n === 1)
      cleanup()
    }
  })

  it('sem jogos recentes, o Início de sempre explica como começar', async () => {
    withTheme('onda', { getHome: async () => ({ recentGames: [], recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }), getLibrary: async () => [] })
    render(<App />)
    await screen.findAllByRole('button', { name: 'Biblioteca' })
    expect(screen.queryByRole('region', { name: 'Últimos jogos' })).toBeNull()
  })

  it('as taças: ouro para lendárias e épicas, prata para raras, bronze para o resto e platina por jogo a 100%', () => {
    expect((['lendaria', 'epica', 'rara', 'incomum', 'comum', 'sem-dados'] as const).map(cupOf)).toEqual(['ouro', 'ouro', 'prata', 'bronze', 'bronze', 'bronze'])
    expect(countCups([{ rarityTier: 'epica' }, { rarityTier: 'rara' }, { rarityTier: 'comum' }], 2)).toEqual({ platina: 2, ouro: 1, prata: 1, bronze: 1 })
  })
})

describe('Arranque do tema', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { cleanup(); vi.useRealTimers(); window.history.replaceState(null, '', '/') })

  it('só os temas de consola o têm, e o interruptor desliga-o', () => {
    expect(bootSkin(DEFAULT_APPEARANCE)).toBeNull()
    expect(bootSkin(applyTheme(DEFAULT_APPEARANCE, 'eclipse'))).toBeNull()
    const a = applyTheme(DEFAULT_APPEARANCE, 'onda')
    expect(bootSkin(a)).toBe('onda')
    expect(bootSkin({ ...a, custom: { ...styleOf(a), boot: false } })).toBeNull()
    expect(bootOf('?deck=1&arranque=torres')).toBe('torres')
    expect(bootOf('?arranque=eclipse')).toBeNull()
    expect(bootOf('')).toBeNull()
    expect(bootTint('?arranque=torres&cor=FF3F52')).toBe('#FF3F52')
    expect(bootTint('?arranque=torres&cor=url(x)')).toBeNull()
    expect(bootTint('?arranque=torres')).toBeNull()
  })

  it.each(CONSOLES)('%s: mostra o logótipo do Ourox e sai sozinho em 3 segundos', (k) => {
    const done = vi.fn()
    render(<Boot kind={k} name="Jogador" onDone={done} />)
    expect(screen.getByRole('img', { name: 'Ourox' })).toBeTruthy()
    act(() => { vi.advanceTimersByTime(BOOT_MS - 1) })
    expect(done).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(1) })
    expect(done).toHaveBeenCalledTimes(1)
  })

  it.each(CONSOLES)('%s: a cena é desenhada em direto, sem imagens paradas', (k) => {
    render(<Boot kind={k} name={null} onDone={() => undefined} />)
    const boot = screen.getByTestId('arranque')
    expect(boot.querySelector('canvas')).toBeTruthy()
    expect(boot.querySelector('img')).toBeNull()
    expect(boot.innerHTML).not.toMatch(/\.(webp|png|jpe?g)/)
  })

  it.each(['torres', 'onda'] as const)('%s: acaba à velocidade do fundo da app, que continua do mesmo segundo', (k) => {
    const g = { addColorStop: () => undefined }
    const c = new Proxy({}, { get: (_, key) => (String(key).startsWith('create') ? () => g : () => undefined), set: () => true }) as CanvasRenderingContext2D
    const draw = sceneOf(k, PALETTES[k])
    const at = (t: number): number => { draw(c, 320, 200, t); return sceneClock.current }
    const seconds = [0, 0.5, 1, 1.5, 2, 2.5, 3].map(at)
    expect(seconds).toEqual([...seconds].sort((a, b) => a - b))
    expect(seconds[0]).toBe(6)
    // no fim, um segundo da cena é quase um segundo a sério
    expect((at(3) - at(2.65)) / 0.35).toBeLessThan(1.8)
    expect(sceneClock.current).toBe(at(2.65))
    sceneClock.current = 6
  })

  it('uma tecla, um clique ou um botão do comando saltam-no, uma só vez e sem chegar à app', () => {
    const below = vi.fn()
    window.addEventListener('keydown', below)
    for (const skip of [() => fireEvent.keyDown(document.body, { key: 'Enter' }), () => fireEvent.pointerDown(document.body), () => act(() => bootPad.current?.())]) {
      const done = vi.fn()
      render(<Boot kind="torres" name={null} onDone={done} />)
      skip(); skip()
      act(() => { vi.advanceTimersByTime(400) })
      expect(done).toHaveBeenCalledTimes(1)
      cleanup()
    }
    expect(below).not.toHaveBeenCalled()
    expect(bootPad.current).toBeNull()
    window.removeEventListener('keydown', below)
  })

  it('a janela só o mostra quando o endereço o pede', async () => {
    vi.useRealTimers()
    withTheme('encaixe')
    const first = render(<App />)
    await screen.findByRole('region', { name: 'Últimos jogos' })
    expect(screen.queryByTestId('arranque')).toBeNull()
    first.unmount()
    window.history.replaceState(null, '', '/?arranque=encaixe')
    render(<App />)
    expect(screen.getByTestId('arranque').dataset.kind).toBe('encaixe')
    // o fundo só se desenha quando o arranque começa a sair, ainda com ele à vista
    await screen.findByRole('region', { name: 'Últimos jogos' })
    expect(screen.queryByTestId('backdrop')).toBeNull()
    fireEvent.pointerDown(document.body)
    expect(screen.getByTestId('backdrop')).toBeTruthy()
    expect(screen.getByTestId('arranque')).toBeTruthy()
    await waitFor(() => expect(screen.queryByTestId('arranque')).toBeNull())
  })
})

describe('Avisos dos temas de consola', () => {
  const unlock: ToastPayload = { kind: 'unlock', gameName: 'Hades', name: 'Fuga', description: null, iconUrl: null, xp: 120, rarityTier: 'epica', rarityPct: 3.2, genre: 'roguelike', dark: true }
  const show = (k: string, toast: ToastPayload): HTMLElement => {
    installFakeApi()
    render(<ToastView toast={toast} look={readToastStyling(`?estilo=${k}&cor=E8C15A&lado=direito`)} />)
    return screen.getByRole('status')
  }
  it.each([['torres', 'Conquista gravada, só 3,2% a têm'], ['onda', 'Ganhaste uma conquista de ouro'], ['encaixe', 'Conquista rara, só 3,2% a têm']])('%s', (k, line) => {
    const el = show(k, unlock)
    expect(el.dataset.style).toBe(k)
    expect(el.textContent).toContain(line)
    expect(el.textContent).toContain('+120 XP')
  })
  it('uma conquista comum não se diz rara', () => {
    expect(show('encaixe', { ...unlock, rarityTier: 'comum', rarityPct: 71 } as ToastPayload).textContent).toContain('Conquista em Hades')
  })
  it('resumos, desafios e etiquetas também têm a forma do tema; o alerta de preço fica como sempre', () => {
    expect(show('onda', { kind: 'summary', count: 4, xp: 80, dark: true }).textContent).toContain('Mais 4 conquistas')
    cleanup()
    expect(show('onda', { kind: 'price', title: 'Celeste', price: 5, currency: 'EUR', shop: 'Steam', target: 6, imageUrl: null, dark: true }).dataset.style).toBeUndefined()
  })
  it('sem a imagem do jogo usa o ícone da conquista e, sem ele, a taça', () => {
    const el = show('encaixe', { ...unlock, imageUrl: 'https://a/jogo.jpg', iconUrl: 'https://a/icone.png' } as ToastPayload)
    const img = (): HTMLImageElement | null => el.querySelector('img')
    expect(img()?.src).toBe('https://a/jogo.jpg')
    fireEvent.error(img()!)
    expect(img()?.src).toBe('https://a/icone.png')
    fireEvent.error(img()!)
    expect(img()).toBeNull()
  })
})

describe('Overlay com um tema de consola', () => {
  it('os painéis levam a forma do tema e deixam de ler a luz do jogo', async () => {
    const readScene = vi.fn(async () => null)
    const base = await installFakeApi().getOverlay()
    installFakeApi({ readScene, getOverlay: async () => ({ ...base, skin: 'encaixe' }), getOverlayLayout: async () => ({ ...defaultOverlayLayout(), followLight: false }) })
    render(<OverlayView />)
    await waitFor(() => expect(screen.getByTestId('overlay').dataset.tema).toBe('encaixe'))
    cleanup()
    installFakeApi({ readScene, getOverlay: async () => ({ ...base, skin: 'encaixe' }) })
    render(<PinnedView />)
    await waitFor(() => expect(screen.getByTestId('pinned').dataset.tema).toBe('encaixe'))
    readScene.mockClear()
    await new Promise((r) => setTimeout(r, 60))
    expect(readScene).not.toHaveBeenCalled()
  })
})

describe('Definições com um tema de consola', () => {
  const open = async (k: ConsoleKey | null): Promise<ReturnType<typeof installFakeApi>> => {
    const api = k ? withTheme(k) : installFakeApi()
    render(<App />)
    // o menu de origem aparece um instante antes de o tema chegar
    if (k) await screen.findByTestId('skin-menu')
    await go('Definições')
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Início e Biblioteca' }))
    return api
  }
  it('o arranque desliga-se e pode ver-se dali', async () => {
    const api = await open('onda')
    fireEvent.click(await screen.findByRole('button', { name: 'Ver' }))
    expect(screen.getByTestId('arranque').dataset.kind).toBe('onda')
    fireEvent.pointerDown(document.body)
    await waitFor(() => expect(screen.queryByTestId('arranque')).toBeNull())
    fireEvent.click(screen.getByRole('checkbox', { name: 'Arranque do tema' }))
    await waitFor(() => expect(vi.mocked(api.setAppearance).mock.lastCall?.[0].custom?.boot).toBe(false))
  })
  it('nos outros temas a opção não aparece', async () => {
    await open(null)
    expect(screen.queryByRole('checkbox', { name: 'Arranque do tema' })).toBeNull()
  })
})
