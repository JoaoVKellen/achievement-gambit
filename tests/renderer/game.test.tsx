// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Game } from '../../src/renderer/src/screens/Game'
import { installFakeApi, game } from './fakeApi'

describe('Game', () => {
  it('mostra as duas secções e o segmentado filtra as linhas', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />)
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
    render(<Game id={game.id} onBack={() => undefined} />)
    fireEvent.click(await screen.findByRole('button', { name: /Jogar/ }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Não encontrei o executável deste jogo.'))
  })
})

describe('Game banner', () => {
  it('tenta library_hero, depois header, depois cor sólida', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />)
    let img = await screen.findByTestId('game-banner')
    expect(img.getAttribute('src')).toBe('https://cdn.cloudflare.steamstatic.com/steam/apps/570/library_hero.jpg')
    fireEvent.error(img)
    img = await screen.findByTestId('game-banner')
    expect(img.getAttribute('src')).toBe('https://cdn.cloudflare.steamstatic.com/steam/apps/570/header.jpg')
    fireEvent.error(img)
    await waitFor(() => expect(screen.queryByTestId('game-banner')).toBeNull())
  })
})
