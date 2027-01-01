// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { MutableRefObject } from 'react'
import { PALCOS, applyTheme, type PalcoKey } from '../../src/shared/appStyle'
import { App } from '../../src/renderer/src/App'
import { BigPicture } from '../../src/renderer/src/bigpicture/BigPicture'
import type { PadEvent } from '../../src/renderer/src/gamepad'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'
import { ach, card, game, installFakeApi, profile, settings } from './fakeApi'

const games = [
  card({ id: 1, name: 'Hades', installed: true, installedPlatforms: ['steam'], lastPlayedAt: 300, hoursPlayed: 46, achievementsTotal: 40, achievementsUnlocked: 31 }),
  card({ id: 2, name: 'Celeste', lastPlayedAt: 200 }),
  card({ id: 3, name: 'Ícaro', installed: true, installedPlatforms: ['steam'], lastPlayedAt: 100 })
]
const official = [ach({ id: 1, name: 'Fuga', unlockedAt: 5, rarityPct: 9 }), ach({ id: 2, name: 'Todos os deuses', unlockedAt: null, rarityPct: 2 })]
const base: Parameters<typeof installFakeApi>[0] = {
  getLibrary: async (q) => games.filter((g) => (!q?.installedOnly || g.installed) && (!q?.notInstalledOnly || !g.installed) && (!q?.search || g.name.toLowerCase().includes(q.search))),
  getHome: async () => ({ recentGames: games, recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }),
  getGame: vi.fn(async (id: number) => ({ ...game, ...games.find((g) => g.id === id)!, official: id === 1 ? official : [], app: [] }))
}

beforeEach(() => { localStorage.clear(); vi.clearAllMocks() })
afterEach(cleanup)

describe.each(PALCOS)('Big Picture, tema %s', (theme) => {
  function setup(over: Parameters<typeof installFakeApi>[0] = {}): { api: ReturnType<typeof installFakeApi>; press: (...a: PadEvent[]) => void } {
    const api = installFakeApi({ ...base, getSettings: async () => ({ ...settings, bigPicture: { ...settings.bigPicture, theme } }), ...over })
    const ref = { current: null } as MutableRefObject<((a: PadEvent) => void) | null>
    render(<LaunchProvider><BigPicture actionRef={ref} padKind="xbox" padConnected switchConfirm="direita" solid={false} onExit={() => undefined} /></LaunchProvider>)
    return { api, press: (...all) => { for (const a of all) act(() => ref.current?.(a)) } }
  }
  const ready = async (): Promise<void> => { await waitFor(() => expect(within(screen.getByRole('group', { name: 'Início' })).queryAllByRole('button').length).toBeGreaterThan(0)) }
  const focused = (): string | null => document.querySelector('[data-foco]')?.getAttribute('aria-label') ?? null
  const shown = (): string[] => within(screen.getByRole('group', { name: 'Jogos' })).queryAllByRole('button').map((b) => b.getAttribute('aria-label') ?? '')

  it('a fila do Início começa no último jogo, e A abre a página dele com os quatro números', async () => {
    const { api, press } = setup()
    await ready()
    expect(focused()).toContain('Hades')
    press('confirm')
    await waitFor(() => expect(base.getGame).toHaveBeenCalledWith(1))
    const page = within(await screen.findByRole('region', { name: 'Hades' }))
    expect(page.getByText('31 de 40')).toBeTruthy()
    // a mais rara das que se tem, não a mais rara do jogo
    expect(page.getByText('9% dos jogadores')).toBeTruthy()
    expect(page.getByText('Todos os deuses')).toBeTruthy()
    press('confirm')
    await waitFor(() => expect(api.play).toHaveBeenCalled())
    press('back')
    await ready()
  })

  // a barra de cima e a legenda vivem cada uma num palco do tamanho do ecrã, por cima dos cartões:
  // um clique a sério ficava nelas (fireEvent não dá por isso, porque vai direto ao botão)
  it('os palcos por cima deixam passar o rato, e os botões todos recebem-no', async () => {
    const { press } = setup()
    await ready()
    const takes = (el: Element): boolean => getComputedStyle(el).pointerEvents !== 'none'
    const check = (where: string): void => {
      const stages = [...document.querySelectorAll('.pc-bp')]
      expect(stages.length, where).toBeGreaterThan(1)
      expect(stages.filter(takes).map((s) => s.firstElementChild?.className), where).toEqual([])
      const buttons = screen.getAllByRole('button')
      expect(buttons.filter((b) => !takes(b)).map((b) => b.getAttribute('aria-label') ?? b.textContent), where).toEqual([])
    }
    check('Início')
    press('confirm')
    await screen.findByRole('region', { name: 'Hades' })
    check('página do jogo')
    press('back', 'search')
    await screen.findByRole('group', { name: 'Teclado' })
    check('Biblioteca')
  })

  it('L1 e R1 passam entre Todos, Instalados e Por instalar na Biblioteca', async () => {
    const { press } = setup()
    await ready()
    press('nextTab')
    await waitFor(() => expect(shown()).toEqual(['Hades', 'Celeste, por instalar', 'Ícaro']))
    press('nextTab')
    expect(shown()).toEqual(['Hades', 'Ícaro'])
    expect(screen.getByRole('button', { name: 'Instalados' }).getAttribute('aria-pressed')).toBe('true')
    press('nextTab')
    expect(shown()).toEqual(['Celeste, por instalar'])
    press('nextTab')
    expect(shown()).toHaveLength(3)
    // B sai da Biblioteca para o Início
    press('back')
    await ready()
  })

  it('X abre o teclado no ecrã, também a partir do Início, e a pesquisa não liga a acentos', async () => {
    const { press } = setup()
    await ready()
    press('search')
    await screen.findByRole('group', { name: 'Teclado' })
    // a tecla de partida é o Q; o I fica sete à direita
    press('right', 'right', 'right', 'right', 'right', 'right', 'right', 'confirm')
    await waitFor(() => expect(shown()).toEqual(['Ícaro']))
    press('back')
    expect(screen.queryByRole('group', { name: 'Teclado' })).toBeNull()
    expect(focused()).toBe('Ícaro')
    // o primeiro B limpa a pesquisa, o segundo sai
    press('back')
    expect(shown()).toHaveLength(3)
    press('back')
    await ready()
  })

  it('chega-se aos outros ecrãs e volta-se ao Início só com o comando', async () => {
    const { press } = setup()
    await ready()
    if (theme === 'prisma') {
      press('right', 'right')
      expect(focused()).toBe('Conquistas')
      press('confirm')
    } else press('up', 'right', 'right', 'confirm')
    await screen.findByText('Desbloqueadas recentemente')
    press('back')
    if (theme !== 'prisma') press('left', 'left', 'confirm')
    await ready()
  })

  it('a cor do tema escolhe-se nas Definições e fica guardada', async () => {
    const { api, press } = setup()
    await ready()
    fireEvent.click(screen.getAllByRole('button', { name: 'Definições' })[0])
    if (theme === 'prisma') fireEvent.click(screen.getAllByRole('button', { name: 'Definições' })[0])
    const row = await screen.findByRole('button', { name: /^Cor: / })
    fireEvent.click(row)
    await waitFor(() => expect(api.setBigPictureSettings).toHaveBeenCalledWith({ color: 1 }))
    void press
  })
})

describe.each(PALCOS)('Janela normal, tema %s', (k: PalcoKey) => {
  const open = async (over: Parameters<typeof installFakeApi>[0] = {}): Promise<ReturnType<typeof installFakeApi>> => {
    const api = installFakeApi({ ...base, getSettings: async () => ({ ...settings, appearance: applyTheme(DEFAULT_APPEARANCE, k) }), ...over })
    render(<App />)
    await screen.findByRole('region', { name: 'Últimos jogos' })
    return api
  }
  const go = async (name: string): Promise<void> => { fireEvent.click((await screen.findAllByRole('button', { name }))[0]) }

  it('ao mudar de jogo no Início, os números mudam com ele', async () => {
    const api = await open()
    const home = within(screen.getByRole('region', { name: 'Últimos jogos' }))
    if (k !== 'cinema') expect(home.getByText('31 de 40')).toBeTruthy()
    fireEvent.click(home.getByRole('button', { name: 'Passar para Celeste' }))
    expect(home.queryByText('31 de 40')).toBeNull()
    fireEvent.click(home.getByRole('button', { name: 'Abrir Celeste' }))
    await waitFor(() => expect(base.getGame).toHaveBeenCalledWith(2))
  })

  it('o menu leva a todos os ecrãs', async () => {
    await open()
    for (const name of ['Biblioteca', 'Conquistas', 'Loja', 'Amigos', 'Perfil', 'Definições']) {
      await go(name)
      await waitFor(() => expect(screen.getAllByRole('button', { name }).some((b) => b.getAttribute('aria-current') === 'page')).toBe(true))
    }
  })

  it('a Biblioteca são capas, com as por instalar marcadas, e a página do jogo mostra os quatro números', async () => {
    const api = await open()
    await go('Biblioteca')
    const grid = within(await screen.findByRole('group', { name: 'Jogos' }))
    expect(grid.getByRole('button', { name: 'Celeste, por instalar' })).toBeTruthy()
    fireEvent.click(screen.getAllByText('Por instalar')[0])
    await waitFor(() => expect(within(screen.getByRole('group', { name: 'Jogos' })).queryByRole('button', { name: 'Hades' })).toBeNull())
    fireEvent.click(screen.getAllByText('Todos')[0])
    fireEvent.click(await screen.findByRole('button', { name: 'Hades' }))
    await waitFor(() => expect(base.getGame).toHaveBeenCalledWith(1))
    expect(await screen.findByText('9% dos jogadores')).toBeTruthy()
  })
})

describe('Aparência: usar o tema também no Big Picture', () => {
  const open = async (bp: 'ourox' | 'cinema' = 'ourox', look: PalcoKey = 'cinema'): Promise<ReturnType<typeof installFakeApi>> => {
    const api = installFakeApi({ ...base, getSettings: async () => ({ ...settings, appearance: { ...applyTheme(DEFAULT_APPEARANCE, look), custom: { ...applyTheme(DEFAULT_APPEARANCE, look).custom!, opts: ['ouro'] } }, bigPicture: { ...settings.bigPicture, theme: bp } }) })
    render(<App />)
    await screen.findByRole('region', { name: 'Últimos jogos' })
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Navegação principal' })).getByRole('button', { name: 'Definições' }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    await screen.findByRole('radiogroup', { name: 'Tema completo' })
    return api
  }

  it('pergunta uma vez, e "Sim" leva o tema e a cor', async () => {
    const api = await open()
    fireEvent.click(await screen.findByRole('button', { name: 'Usar também no Big Picture' }))
    await waitFor(() => expect(api.setBigPictureSettings).toHaveBeenCalledTimes(2))
    expect(vi.mocked(api.setBigPictureSettings).mock.calls).toEqual([[{ theme: 'cinema' }], [{ color: 1 }]])
    cleanup()
    await open()
    expect(screen.queryByRole('button', { name: 'Usar também no Big Picture' })).toBeNull()
  })

  it('"Agora não" não muda nada e não volta a perguntar', async () => {
    const api = await open()
    fireEvent.click(await screen.findByRole('button', { name: 'Agora não' }))
    expect(screen.queryByRole('button', { name: 'Usar também no Big Picture' })).toBeNull()
    expect(api.setBigPictureSettings).not.toHaveBeenCalled()
    expect(localStorage.length).toBeGreaterThan(0)
  })

  it('não pergunta com o Cristal, que saiu do Big Picture', async () => {
    await open('ourox', 'prisma')
    await act(async () => undefined)
    expect(screen.queryByRole('button', { name: 'Usar também no Big Picture' })).toBeNull()
  })

  it('não pergunta quando o Big Picture já tem esse tema', async () => {
    await open('cinema')
    await act(async () => undefined)
    expect(screen.queryByRole('button', { name: 'Usar também no Big Picture' })).toBeNull()
  })
})
