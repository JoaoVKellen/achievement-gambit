// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StoreGame, achievementsNote } from '../../src/renderer/src/screens/StoreGame'
import { installFakeApi } from './fakeApi'
import type { GameDetailsView, StoreGameView } from '../../src/shared/api'

const DETAILS: GameDetailsView = {
  appId: 1145360, name: 'Hades', shortDescription: 'Foge do submundo.', aboutHtml: '<p>Um roguelike.</p>', developers: ['Supergiant'], publishers: [],
  releaseDate: '17 set, 2020', comingSoon: false, genres: ['Ação', 'Indie'], metacritic: { score: 93, url: null }, screenshots: [], movies: [],
  requirements: { minimum: [{ label: 'SO', value: 'Windows 7' }], recommended: [] }, storeUrl: 'https://store.steampowered.com/app/1145360/', fetchedAt: 1
}
const view = (v: Partial<StoreGameView> = {}): StoreGameView => ({ appId: 1145360, name: 'Hades', details: DETAILS, libraryGameId: null, wishlistId: null, ...v })

describe('Loja › página do jogo', () => {
  it('mostra a página da Steam, e os botões juntam à lista e à biblioteca', async () => {
    let current = view()
    const api = installFakeApi({
      getStoreGame: vi.fn(async () => current),
      addToWishlist: vi.fn(async () => { current = { ...current, wishlistId: 9 } }),
      addStoreGame: vi.fn(async () => { current = { ...current, libraryGameId: 42 }; return { ok: true as const, gameId: 42 } })
    })
    const onOpenGame = vi.fn()
    const onBack = vi.fn()
    render(<StoreGame game={{ appId: 1145360, title: 'Hades' }} onBack={onBack} onOpenGame={onOpenGame} />)
    expect((await screen.findAllByText('Foge do submundo.')).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Hades' })).toBeTruthy()
    expect(screen.getByText('Metacritic 93')).toBeTruthy()
    expect(screen.getByText('Supergiant')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Lista de desejos' }))
    expect(api.addToWishlist).toHaveBeenCalledWith({ appId: 1145360, title: 'Hades', imageUrl: 'https://cdn.cloudflare.steamstatic.com/steam/apps/1145360/header.jpg' })
    expect(await screen.findByRole('button', { name: 'Na lista de desejos' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }))
    expect(api.addStoreGame).toHaveBeenCalledWith({ appId: 1145360, title: 'Hades' })
    expect((await screen.findByRole('status')).textContent).toContain('em Nativo')
    fireEvent.click(await screen.findByRole('button', { name: 'Na tua biblioteca' }))
    expect(onOpenGame).toHaveBeenCalledWith(42)

    fireEvent.click(screen.getByRole('button', { name: 'Ver na Steam' }))
    expect(api.openStoreOffer).toHaveBeenCalledWith({ appId: 1145360, title: 'Hades' }, 'https://store.steampowered.com/app/1145360/')
    fireEvent.click(screen.getByRole('button', { name: 'Loja' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('Comprar abre o comparador do jogo; Requisitos e Conquistas', async () => {
    const api = installFakeApi({
      getStoreGame: vi.fn(async () => view()),
      getStoreAchievements: vi.fn(async () => ({ status: 'ok' as const, total: 2, list: [
        { name: 'Comum', description: 'Fácil', iconUrl: null, rarityPct: 60, xp: 10 },
        { name: 'Rara', description: null, iconUrl: null, rarityPct: 0.4, xp: 120 }
      ] }))
    })
    render(<StoreGame game={{ appId: 1145360, title: 'Hades' }} onBack={() => undefined} />)
    await screen.findAllByText('Foge do submundo.')
    const [hero] = screen.getAllByRole('button', { name: 'Comprar' })
    fireEvent.click(hero)
    await waitFor(() => expect(api.getStorePrices).toHaveBeenCalledWith({ appId: 1145360, title: 'Hades' }, undefined))
    fireEvent.click(screen.getByRole('button', { name: 'Requisitos' }))
    expect(await screen.findByText('Windows 7')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Conquistas' }))
    const list = await screen.findByRole('list', { name: 'Conquistas do jogo' })
    expect(list.textContent).toContain('Comum')
    expect(list.textContent).toContain('+120 XP')
    expect(api.getStoreAchievements).toHaveBeenCalledWith(1145360)
  })

  it('já na biblioteca: o botão leva ao jogo; sem página da Steam fica o nome do catálogo', async () => {
    installFakeApi({ getStoreGame: vi.fn(async () => view({ name: 'Do catálogo', details: null, libraryGameId: 3 })) })
    render(<StoreGame game={{ appId: 1145360, title: 'Do catálogo' }} onBack={() => undefined} />)
    expect(await screen.findByRole('button', { name: 'Na tua biblioteca' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Adicionar à biblioteca' })).toBeNull()
    expect(await screen.findByText(/não tem página/i)).toBeTruthy()
  })

  it('texto das conquistas sem lista', () => {
    expect(achievementsNote({ status: 'sem-chave', total: 12, list: [] })).toContain('12 conquistas na Steam')
    expect(achievementsNote({ status: 'sem-chave', total: 0, list: [] })).toContain('guarda a chave da Steam')
    expect(achievementsNote({ status: 'erro', total: 0, list: [] })).toContain('Tenta mais tarde')
    expect(achievementsNote({ status: 'ok', total: 0, list: [] })).toBe('Este jogo não tem conquistas na Steam.')
    expect(achievementsNote({ status: 'ok', total: 1, list: [{ name: 'a', description: null, iconUrl: null, rarityPct: null, xp: 0 }] })).toBeNull()
  })
})
