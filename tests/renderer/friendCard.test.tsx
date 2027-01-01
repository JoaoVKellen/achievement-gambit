// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { CLOSE_MS, OPEN_MS, placeCard } from '../../src/renderer/src/components/FriendCard'
import { Friends } from '../../src/renderer/src/screens/Friends'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'
import { styleOf } from '../../src/shared/appStyle'
import { cleanFriendPage } from '../../src/shared/friendPage'
import { discordView, installFakeApi, settings } from './fakeApi'

const profile = { discordId: '222222222222', discordName: 'Diogo', discordAvatarUrl: null, level: 42, title: 'Caçador', titleEffect: null, stats: { games: 12, hours: 300, achievements: 410, legendary: 2 }, favorite: null, showcase: [], playing: null, updatedAt: 0 }
const page = (custom = {}) => cleanFriendPage({ name: 'Dikatra', emblem: 'coroa', tags: ['bronze-folha'], custom: { accent: 'verde', frame: 'metal', ...custom }, page: {} })
const wait = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const over = (text: string): HTMLElement => {
  const el = screen.getByText(text)
  fireEvent.pointerOver(el)
  fireEvent.pointerMove(el)
  return el
}

describe('Cartão de um amigo ao passar o rato', () => {
  beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }) })
  afterEach(() => { vi.useRealTimers() })

  it('só abre com o rato parado, com o aspeto do amigo, e fecha ao sair', async () => {
    const api = installFakeApi({ getFriendProfile: vi.fn(async () => profile), getFriendPage: vi.fn(async () => page()) })
    render(<Friends />)
    const el = await screen.findByText('Diogo')
    // a passar por cima: nada, nem pedidos
    fireEvent.pointerOver(el)
    await wait(OPEN_MS / 2)
    fireEvent.pointerOut(el, { relatedTarget: document.body })
    await wait(OPEN_MS * 2)
    expect(screen.queryByTestId('friend-card')).toBeNull()
    expect(api.getFriendPage).not.toHaveBeenCalled()

    over('Diogo')
    await wait(OPEN_MS + 20)
    const card = screen.getByTestId('friend-card')
    for (const s of ['Dikatra', 'Caçador', 'Nível 42', /A jogar Peggle/, '410']) expect(within(card).getByText(s)).toBeTruthy()
    expect(within(card).getByAltText(/^Emblema/)).toBeTruthy()
    // do amigo para o cartão não fecha; para fora fecha
    fireEvent.pointerMove(document.body)
    await wait(CLOSE_MS / 2)
    fireEvent.pointerMove(card)
    await wait(CLOSE_MS * 2)
    expect(screen.getByTestId('friend-card')).toBeTruthy()
    fireEvent.pointerMove(document.body)
    await wait(CLOSE_MS + 20)
    expect(screen.queryByTestId('friend-card')).toBeNull()
    // outra vez em menos de um minuto: não volta a pedir
    over('Diogo')
    await wait(OPEN_MS + 20)
    expect(within(screen.getByTestId('friend-card')).getByText('Dikatra')).toBeTruthy()
    expect(api.getFriendPage).toHaveBeenCalledTimes(1)
  })

  it('rolar dentro do cartão não o fecha; rolar a lista fecha', async () => {
    installFakeApi({ getFriendProfile: vi.fn(async () => profile), getFriendPage: vi.fn(async () => page()) })
    render(<Friends />)
    await screen.findByText('Diogo')
    over('Diogo')
    await wait(OPEN_MS + 20)
    fireEvent.scroll(screen.getByTestId('friend-card').firstElementChild!)
    expect(screen.queryByTestId('friend-card')).toBeTruthy()
    fireEvent.scroll(document.body)
    expect(screen.queryByTestId('friend-card')).toBeNull()
  })

  it('carregar no cartão abre o perfil', async () => {
    installFakeApi({ getFriendProfile: vi.fn(async () => profile), getFriendPage: vi.fn(async () => page()) })
    render(<Friends />)
    await screen.findByText('Diogo')
    over('Diogo')
    await wait(OPEN_MS + 20)
    fireEvent.click(screen.getByTestId('friend-card'))
    expect(await screen.findByRole('region', { name: 'Perfil de Dikatra' })).toBeTruthy()
    expect(screen.queryByTestId('friend-card')).toBeNull()
  })

  it('números escondidos no perfil não aparecem; sem o Ourox só nome e estado, sem pedidos', async () => {
    const api = installFakeApi({ getFriendProfile: vi.fn(async () => profile), getFriendPage: vi.fn(async () => page({ hidden: ['numeros'] })) })
    render(<Friends />)
    await screen.findByText('Diogo')
    over('Diogo')
    await wait(OPEN_MS + 20)
    expect(within(screen.getByTestId('friend-card')).queryByText('410')).toBeNull()
    over('Rita')
    await wait(OPEN_MS + 20)
    const card = screen.getByTestId('friend-card')
    expect(within(card).getByText('Rita')).toBeTruthy()
    expect(within(card).getByText('Ausente')).toBeTruthy()
    expect(within(card).queryByTestId('friend-card-banner')).toBeNull()
    expect(within(card).queryByText(/Nível/)).toBeNull()
    expect(api.getFriendPage).not.toHaveBeenCalledWith('333333333333')
  })

  it('enquanto não se sabe se o amigo escondeu os números, não os mostra', async () => {
    let arrive: (p: ReturnType<typeof page>) => void = () => undefined
    installFakeApi({ getFriendProfile: vi.fn(async () => profile), getFriendPage: vi.fn(() => new Promise<ReturnType<typeof page>>((r) => { arrive = r })) })
    render(<Friends />)
    await screen.findByText('Diogo')
    over('Diogo')
    await wait(OPEN_MS + 20)
    const card = screen.getByTestId('friend-card')
    expect(within(card).getByText('Nível 42')).toBeTruthy()
    expect(within(card).queryByText('410')).toBeNull()
    await act(async () => arrive(page()))
    expect(within(card).getByText('410')).toBeTruthy()
  })

  it('sem ligação mostra o que se sabe e volta a pedir na passagem seguinte', async () => {
    const getFriendPage = vi.fn(async () => page())
    getFriendPage.mockRejectedValueOnce(new Error('rede'))
    installFakeApi({ getFriendProfile: vi.fn(async () => profile), getFriendPage })
    render(<Friends />)
    await screen.findByText('Diogo')
    over('Diogo')
    await wait(OPEN_MS + 20)
    expect(within(screen.getByTestId('friend-card')).getByText('Nível 42')).toBeTruthy()
    // não se sabe se ele escondeu os números: não aparecem
    expect(within(screen.getByTestId('friend-card')).queryByText('410')).toBeNull()
    fireEvent.pointerMove(document.body)
    await wait(CLOSE_MS + 20)
    over('Diogo')
    await wait(OPEN_MS + 20)
    expect(within(screen.getByTestId('friend-card')).getByText('Dikatra')).toBeTruthy()
  })

  it('no Início, o cartão leva direto ao perfil; pelo menu, Amigos volta a abrir na lista', async () => {
    const appearance = { ...DEFAULT_APPEARANCE, custom: { ...styleOf(DEFAULT_APPEARANCE), home: ['amigos' as const] } }
    installFakeApi({ getSettings: vi.fn(async () => ({ ...settings, appearance })), getFriendProfile: vi.fn(async () => profile), getFriendPage: vi.fn(async () => page()) })
    render(<App />)
    await screen.findByText('Amigos a jogar')
    over('Diogo')
    await wait(OPEN_MS + 20)
    fireEvent.click(screen.getByTestId('friend-card'))
    expect(await screen.findByRole('region', { name: 'Perfil de Dikatra' })).toBeTruthy()
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    fireEvent.click(within(nav).getByRole('button', { name: /Início/ }))
    await screen.findByText('Amigos a jogar')
    fireEvent.click(within(nav).getByRole('button', { name: /Amigos/ }))
    expect(await screen.findByRole('region', { name: 'Offline' })).toBeTruthy()
    expect(discordView.friends).toHaveLength(3)
  })

  it('fica ao lado do nome sem tapar os botões, ou por baixo e por cima quando não cabe', () => {
    const view = { width: 1000, height: 700 }
    const a = { left: 100, right: 250, top: 300, bottom: 340 }
    expect(placeCard(a, 800, 300, view)).toEqual({ left: 262, top: 288 })
    expect(placeCard(a, 500, 300, view)).toEqual({ left: 100, top: 346 })
    expect(placeCard({ ...a, top: 600, bottom: 640 }, 500, 300, view)).toEqual({ left: 100, top: 294 })
    expect(placeCard({ left: 700, right: 940, top: 650, bottom: 690 }, 1000, 300, view)).toEqual({ left: 368, top: 388 })
    // a moldura do cartão sai para fora dele: conta como parte do tamanho
    const room = { x: 100, top: 90, bottom: 110 }
    expect(placeCard({ ...a, top: 20, bottom: 60 }, 1000, 300, { width: 1000, height: 900 }, room)).toEqual({ left: 362, top: 102 })
    expect(placeCard({ ...a, top: 800, bottom: 840 }, 1000, 300, { width: 1000, height: 900 }, room)).toEqual({ left: 362, top: 478 })
  })
})
