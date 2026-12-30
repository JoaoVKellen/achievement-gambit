// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { GameCard } from '../../src/shared/api'
import { App } from '../../src/renderer/src/App'
import { card, installFakeApi, profile } from './fakeApi'

/** Um comando ligado: os botões seguem a ordem da Gamepad API. */
const A = 0, B = 1, X = 2, UP = 12, DOWN = 13
let down: number[] = []
const pad = (): Gamepad => ({ id: 'Xbox 360 Controller', index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), touched: false, value: 0 })) }) as unknown as Gamepad
const frames = (): Promise<void> => act(() => new Promise<void>((r) => { setTimeout(r, 60) }))
const press = async (...b: number[]): Promise<void> => { down = b; await frames(); down = []; await frames() }

const two: GameCard = card({ id: 1, name: 'Hades', installed: true, platforms: ['steam', 'epic'], installedPlatforms: ['steam', 'epic'], lastPlayedAt: 300 })
const start = async (over: Parameters<typeof installFakeApi>[0] = {}): Promise<ReturnType<typeof installFakeApi>> => {
  const api = installFakeApi({
    getHome: async () => ({ recentGames: [two], recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }),
    getLibrary: async () => [two],
    ...over
  })
  render(<App />)
  await frames()
  // aceita a pergunta que aparece quando o comando se liga
  await screen.findByRole('dialog', { name: /comando/i })
  await press(A)
  await screen.findByRole('button', { name: 'Hades' })
  return api
}

beforeEach(() => {
  down = []
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad()] })
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
})
afterEach(() => { delete (navigator as unknown as Record<string, unknown>).getGamepads; vi.restoreAllMocks() })

describe('Janelas com o comando, no Big Picture', () => {
  it.each([['A', A], ['B', B]])('as novidades fecham com %s, e o botão não passa para trás', async (_n, b) => {
    const api = await start({ getWhatsNew: async () => ({ version: '0.34.0', items: ['Tudo com o comando'] }) })
    await screen.findByRole('dialog', { name: /Novidades/ })
    await press(b)
    expect(screen.queryByRole('dialog', { name: /Novidades/ })).toBeNull()
    expect(api.dismissWhatsNew).toHaveBeenCalled()
    expect(api.getGame).not.toHaveBeenCalled()
  })

  it('um jogo em duas lojas pergunta onde; baixo e A escolhem a segunda', async () => {
    const api = await start()
    await press(A)
    await screen.findByRole('button', { name: /Jogar/ })
    await press(A)
    expect((await screen.findByRole('dialog')).textContent).toContain('Onde queres jogar?')
    expect(api.play).not.toHaveBeenCalled()
    await press(DOWN)
    await press(A)
    await waitFor(() => expect(api.play).toHaveBeenCalledWith(1, 'epic'))
    expect(api.setChosenPlatform).not.toHaveBeenCalled()
  })

  it('marca a loja da última vez e começa nela', async () => {
    const api = await start({ getLastStore: async () => 'epic' })
    await press(A)
    await screen.findByRole('button', { name: /Jogar/ })
    await press(A)
    expect(await screen.findByRole('button', { name: /Epic Games.*Última vez aqui/ })).toBeTruthy()
    await press(A)
    await waitFor(() => expect(api.play).toHaveBeenCalledWith(1, 'epic'))
  })

  it('as novidades voltam a abrir pelas Definições', async () => {
    await start({ getReleaseNotes: async () => ({ version: '0.34.0', items: ['Tudo com o comando'] }) })
    for (let i = 0; i < 4; i++) await press(5)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver as novidades desta versão' }))
    await screen.findByRole('dialog', { name: /Novidades da versão 0.34.0/ })
    await press(B)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('o tamanho da letra muda-se nas Definições e chega ao ecrã todo', async () => {
    let bigText = false
    const told: (() => void)[] = []
    const { settings } = await import('./fakeApi')
    await start({
      getSettings: async () => ({ ...settings, bigPicture: { ...settings.bigPicture, bigText } }),
      onDataChanged: (cb) => { told.push(() => cb(null)); return () => undefined },
      setBigPictureSettings: async (p) => { bigText = p.bigText ?? bigText; told.forEach((f) => f()); return { ...settings.bigPicture, bigText } }
    })
    expect(screen.getByTestId('big-picture').dataset.letra).toBeUndefined()
    for (let i = 0; i < 4; i++) await press(5)
    fireEvent.click(await screen.findByRole('button', { name: 'Tamanho da letra: Normal' }))
    await screen.findByRole('button', { name: 'Tamanho da letra: Grande' })
    expect(bigText).toBe(true)
    await waitFor(() => expect(screen.getByTestId('big-picture').dataset.letra).toBe('grande'))
  })

  it('X lembra a escolha para o jogo e B cancela sem jogar', async () => {
    const api = await start()
    await press(A)
    await screen.findByRole('button', { name: /Jogar/ })
    await press(A)
    await screen.findByRole('dialog')
    await press(X)
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true)
    await press(B)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.play).not.toHaveBeenCalled()
    // continua na página do jogo
    await press(A)
    await screen.findByRole('dialog')
    await press(X)
    await press(UP)
    await press(A)
    await waitFor(() => expect(api.setChosenPlatform).toHaveBeenCalledWith(1, 'steam'))
  })

  it('o Esc do teclado cancela a pergunta sem sair do Big Picture', async () => {
    await start()
    await press(A)
    await screen.findByRole('button', { name: /Jogar/ })
    await press(A)
    await screen.findByRole('dialog')
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByTestId('big-picture')).toBeTruthy()
  })

  it.each([['A', A], ['B', B]])('o resumo da sessão fecha com %s', async (_n, b) => {
    const api = await start({ getSessionRecap: async () => ({ id: 5, gameId: 1, gameName: 'Hades', steamAppId: null, coverUrl: null, seconds: 3600, unlocks: 0, xp: 0, top: [] }) as never })
    await screen.findByTestId('session-recap')
    expect(screen.queryByRole('button', { name: 'Ver jogo' })).toBeNull()
    await press(b)
    expect(screen.queryByTestId('session-recap')).toBeNull()
    expect(api.dismissSessionRecap).toHaveBeenCalled()
    expect(screen.getByTestId('big-picture')).toBeTruthy()
  })

  it('versão pronta: uma linha no Início e a instalação nas Definições', async () => {
    const api = await start({ getUpdateState: async () => ({ version: '0.35.0', percent: 100, ready: true }) })
    expect((await screen.findByTestId('bp-versao')).textContent).toBe('Versão 0.35.0 pronta. Instala-a em Definições.')
    expect(screen.queryByRole('button', { name: 'Mais tarde' })).toBeNull()
    for (let i = 0; i < 4; i++) await press(5)
    expect(await screen.findByRole('button', { name: 'Instalar a versão 0.35.0' })).toBeTruthy()
    await press(A)
    expect(api.installUpdate).toHaveBeenCalled()
  })

  it('com o jogo à frente, os botões não chegam à app', async () => {
    const api = await start()
    vi.mocked(document.hasFocus).mockReturnValue(false)
    await press(A)
    vi.mocked(document.hasFocus).mockReturnValue(true)
    expect(api.getGame).not.toHaveBeenCalled()
  })
})
