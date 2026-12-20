// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Game } from '../../src/renderer/src/screens/Game'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { installFakeApi, game } from './fakeApi'

describe('Game', () => {
  it('mostra as duas secções e o segmentado filtra as linhas', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    expect(await screen.findByText('Conquistas oficiais', { selector: 'h2' })).toBeTruthy()
    expect(screen.getByText('Conquistas Achievement Gambit', { selector: 'h2' })).toBeTruthy()
    expect(screen.getByText('Fim da saga')).toBeTruthy()
    expect(screen.getByText('Lenda nórdica')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Desbloqueadas' }))
    expect(screen.getByText('Fim da saga')).toBeTruthy()
    expect(screen.queryByText('Lenda nórdica')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Por fazer' }))
    expect(screen.queryByText('Fim da saga')).toBeNull()
    expect(screen.getByText('Lenda nórdica')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Todas' }))
    expect(screen.getByText('Fim da saga')).toBeTruthy()
    expect(screen.getByText('Lenda nórdica')).toBeTruthy()
  })

  it('mostra uma mensagem em português quando jogar falha', async () => {
    const api = installFakeApi()
    ;(api.play as ReturnType<typeof import('vitest').vi.fn>).mockResolvedValue({ ok: false, error: 'sem-executavel' })
    render(<Game id={game.id} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: /Jogar/ }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Este jogo não tem executável. Na página do jogo, usa Escolher executável.'))
  })
})

describe('Game SteamDB', () => {
  it('jogo Steam tem a ligação "Ver no SteamDB" que abre noutro separador', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    const link = await screen.findByRole('link', { name: 'Ver no SteamDB' })
    expect(link.getAttribute('href')).toBe('https://steamdb.info/app/570/')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noreferrer')
  })

  it('jogo sem appid Steam não mostra a ligação', async () => {
    installFakeApi({ getGame: async () => ({ ...game, steamAppId: null, platforms: ['epic'], preferredPlatform: 'epic' }) })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    await screen.findByRole('button', { name: /Jogar/ })
    expect(screen.queryByRole('link', { name: 'Ver no SteamDB' })).toBeNull()
  })
})

describe('Game banner', () => {
  it('tenta library_hero, depois header, depois cor sólida', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    let img = await screen.findByTestId('game-banner')
    expect(img.getAttribute('src')).toBe('https://cdn.cloudflare.steamstatic.com/steam/apps/570/library_hero.jpg')
    fireEvent.error(img)
    img = await screen.findByTestId('game-banner')
    expect(img.getAttribute('src')).toBe('https://cdn.cloudflare.steamstatic.com/steam/apps/570/header.jpg')
    fireEvent.error(img)
    await waitFor(() => expect(screen.queryByTestId('game-banner')).toBeNull())
  })
})
