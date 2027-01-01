// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createRef, type MutableRefObject } from 'react'
import type { BigPictureSettings } from '../../src/shared/api'
import { BigPicture } from '../../src/renderer/src/bigpicture/BigPicture'
import { findGames } from '../../src/renderer/src/bigpicture/Bolso'
import { TINTS, MONTHS } from '../../src/renderer/src/bigpicture/bolso/wave'
import { LaunchProvider } from '../../src/renderer/src/launch'
import type { PadEvent } from '../../src/renderer/src/gamepad'
import { card, game, installFakeApi, profile, settings } from './fakeApi'

const games = [
  card({ id: 1, name: 'Dark Souls', installed: true, installedPlatforms: ['steam'], lastPlayedAt: 300, achievementsTotal: 10, achievementsUnlocked: 4 }),
  card({ id: 2, name: 'Hades', platforms: ['epic'], preferredPlatform: 'epic', lastPlayedAt: 200 }),
  card({ id: 3, name: 'Céleste', installed: true, platforms: ['steam', 'gog'], installedPlatforms: ['steam', 'gog'], lastPlayedAt: 100 })
]

async function setup(over: Parameters<typeof installFakeApi>[0] = {}, deck = false) {
  let bp: BigPictureSettings = { ...settings.bigPicture, theme: 'bolso', sounds: false }
  const api = installFakeApi({
    getSettings: async () => ({ ...settings, bigPicture: bp }),
    getHome: async () => ({ recentGames: games, recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }),
    getLibrary: async () => games,
    setBigPictureSettings: vi.fn(async (p) => (bp = { ...bp, ...p })),
    ...over
  })
  const ref = createRef<((a: PadEvent) => void) | null>() as MutableRefObject<((a: PadEvent) => void) | null>
  ref.current = null
  const onExit = vi.fn()
  render(<LaunchProvider><BigPicture actionRef={ref} padKind="xbox" padConnected switchConfirm="direita" solid={false} deck={deck} onExit={onExit} /></LaunchProvider>)
  const press = (...as: PadEvent[]): void => { for (const a of as) act(() => ref.current?.(a)) }
  await screen.findByRole('button', { name: 'Dark Souls' })
  /** a entrada escolhida */
  const now = (): string | null | undefined => document.querySelector('.bo-i.on')?.getAttribute('aria-label')
  const cat = (): string | null | undefined => document.querySelector('.bo-c[aria-current]')?.getAttribute('aria-label')
  return { api, press, onExit, now, cat }
}

describe('Big Picture, tema Bolso', () => {
  it('abre no último jogo, e a cruz anda nas categorias e nas listas', async () => {
    const { press, now, cat } = await setup()
    expect([cat(), now()]).toEqual(['Jogos', 'Dark Souls'])
    press('down')
    expect(now()).toBe('Todos os jogos')
    press('left')
    expect(cat()).toBe('Música')
    press('right')
    expect([cat(), now()]).toEqual(['Jogos', 'Todos os jogos'])
    press('confirm', 'down')
    expect(now()).toBe('Hades')
    press('back')
    expect(now()).toBe('Todos os jogos')
  })

  it('num monitor vê-se de mais longe; na Deck e com a letra grande enche o ecrã', async () => {
    const zoom = (): number => Number(/scale\(([\d.]+)\)/.exec((document.querySelector('.bo-s') as HTMLElement).style.transform)?.[1])
    const full = Math.min(window.innerWidth / 480, window.innerHeight / 272)
    await setup()
    expect(zoom()).toBeCloseTo(full * 0.55)
    cleanup()
    await setup({}, true)
    expect(zoom()).toBeCloseTo(full)
    cleanup()
    await setup({ getSettings: async () => ({ ...settings, bigPicture: { ...settings.bigPicture, theme: 'bolso', sounds: false, bigText: true } }) })
    expect(zoom()).toBeCloseTo(full)
  })

  it('confirmar num jogo abre-o pela loja dele, ou instala-o', async () => {
    const { api, press } = await setup()
    press('confirm')
    await waitFor(() => expect(api.play).toHaveBeenCalledWith(1, 'steam'))
    press('down', 'confirm', 'down', 'confirm')
    await waitFor(() => expect(api.install).toHaveBeenCalledWith(2, 'epic'))
  })

  it('os ombros filtram os instalados e o jogo escolhido fica, se couber no filtro', async () => {
    const { press, now } = await setup()
    press('down', 'confirm', 'down', 'down')
    const filter = screen.getByRole('group', { name: 'Filtro' })
    expect(within(filter).getByRole('status').textContent).toBe('Todos (3)')
    press('nextTab')
    expect(within(filter).getByRole('status').textContent).toBe('Instalados (2)')
    expect(now()).toBe('Céleste')
    press('nextTab')
    expect(within(filter).getByRole('status').textContent).toBe('Por instalar (1)')
    expect(now()).toBe('Hades')
    // o filtro mantém-se noutra loja; sem jogos, diz porquê
    press('back', 'down', 'confirm')
    expect(now()).toBe('Está tudo instalado')
    press('nextTab')
    expect(within(screen.getByRole('group', { name: 'Filtro' })).getByRole('status').textContent).toBe('Todos (2)')
  })

  it('procura só com o comando e leva ao jogo', async () => {
    const { press, now } = await setup()
    press('search')
    const box = screen.getByRole('dialog', { name: 'Procurar jogo' })
    // C, E
    press('right', 'right', 'confirm', 'right', 'right', 'confirm')
    expect(within(box).getByRole('status').textContent).toBe('CE')
    expect(within(box).getByRole('button', { name: /Céleste/ })).toBeTruthy()
    expect(within(box).queryByRole('button', { name: /Hades/ })).toBeNull()
    press('right', 'right', 'confirm')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(now()).toBe('Céleste')
  })

  it('com o teclado escreve-se logo, e o Esc fecha a pesquisa sem sair', async () => {
    const { onExit } = await setup()
    fireEvent.keyDown(window, { key: 'p' })
    for (const key of ['h', 'a', 'z']) fireEvent.keyDown(window, { key })
    expect(screen.getByText('Nenhum jogo com esse nome.')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Backspace' })
    expect(screen.getByRole('button', { name: /Hades/ })).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onExit).not.toHaveBeenCalled()
  })

  it('o menu de opções tem as conquistas do jogo e a escolha da loja', async () => {
    const { api, press } = await setup({ getGame: vi.fn(async (id: number) => ({ ...game, id })) })
    press('down', 'confirm', 'option')
    expect(screen.getAllByRole('menuitem').map((x) => x.textContent)).toEqual(['Jogar', 'Conquistas', 'Informações', 'Filtro', 'Procurar'])
    press('down', 'confirm')
    await waitFor(() => expect(api.getGame).toHaveBeenCalledWith(1))
    press('back', 'down', 'down', 'option')
    expect(screen.getAllByRole('menuitem').map((x) => x.textContent)).toContain('Escolher a loja')
    press('down', 'down', 'confirm')
    expect(screen.getAllByRole('menuitem').map((x) => x.textContent)).toEqual(['Steam', 'GOG'])
    press('down', 'confirm')
    await waitFor(() => expect(api.play).toHaveBeenCalledWith(3, 'gog'))
  })

  it('muda a cor e volta ao tema do Ourox', async () => {
    const { api, press, now } = await setup()
    press('left', 'left', 'left', 'left', 'down')
    expect(now()).toBe('Cor')
    press('confirm', 'down', 'confirm')
    expect(api.setBigPictureSettings).toHaveBeenCalledWith({ tint: 0 })
    press('up', 'confirm', 'up', 'confirm')
    expect(api.setBigPictureSettings).toHaveBeenLastCalledWith({ theme: 'ourox' })
  })

  it('as Definições do Big Picture estão em pastas e os valores mudam com a cruz', async () => {
    const { api, press, now } = await setup()
    press('left', 'left', 'left', 'left', 'down', 'down', 'down', 'down', 'down')
    expect(now()).toBe('Conquistas')
    press('confirm', 'confirm', 'up')
    await waitFor(() => expect(api.setNotifications).toHaveBeenCalled())
    press('confirm')
    expect(now()).toBe('Avisos de conquista')
  })

  it('sair pergunta sempre, e só sai com o sim', async () => {
    const { press, onExit } = await setup()
    press('menu')
    expect(screen.getByRole('dialog', { name: 'Queres sair do Big Picture?' })).toBeTruthy()
    press('right', 'confirm')
    expect(onExit).not.toHaveBeenCalled()
    press('menu', 'confirm')
    expect(onExit).toHaveBeenCalledTimes(1)
  })

  it('na Deck, com um jogo aberto, dá para voltar a ele', async () => {
    const { api, press } = await setup({ getOverlay: async () => ({ running: true, game: games[0] }) as never, returnToGame: vi.fn(async () => true) }, true)
    await act(async () => undefined)
    press('menu', 'confirm')
    expect(api.returnToGame).toHaveBeenCalled()
  })

  it('uma biblioteca grande só desenha as entradas à volta da escolhida', async () => {
    const many = Array.from({ length: 3000 }, (_, n) => card({ id: n + 1, name: `Jogo ${n + 1}`, lastPlayedAt: 5000 - n }))
    const { press } = await setup({ getLibrary: async () => [games[0], ...many.slice(1)] })
    press('down', 'confirm', 'pageDown', 'pageDown')
    expect(document.querySelectorAll('.bo-i').length).toBeLessThan(20)
  })
})

describe('Bolso: pesquisa e cores', () => {
  it('ignora acentos e põe primeiro os que começam pelo que se escreveu', () => {
    const l = [card({ id: 1, name: 'Super Hades' }), card({ id: 2, name: 'Hades' }), card({ id: 3, name: 'Shades' }), card({ id: 4, name: 'Órbita' })]
    expect(findGames(l, 'hade').map((x) => x.id)).toEqual([2, 1, 3])
    expect(findGames(l, 'orb').map((x) => x.id)).toEqual([4])
    expect(findGames(l, 'zz')).toEqual([])
  })
  it('há uma cor por mês', () => {
    expect(TINTS.length).toBe(12)
    expect(MONTHS.length).toBe(12)
  })
})
