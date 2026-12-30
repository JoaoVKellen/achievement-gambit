// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { makeTheme, DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'
import { installFakeApi, settings, game, profile } from './fakeApi'

const amber = { accentDark: '#FAC88C', accentLight: '#6B3A08', button: '#8A4E12', hue: 32 }

describe('cores do jogo', () => {
  it('o tema troca o acento da app pelo do jogo, e "Da app" ignora-o', () => {
    const jogo = makeTheme(DEFAULT_APPEARANCE, amber)
    expect(jogo.accentText).toBe('#FAC88C')
    expect(jogo.accentBtn).toBe('#8A4E12')
    expect(jogo.wall).toContain('rgba(138,78,18')
    const claro = makeTheme({ ...DEFAULT_APPEARANCE, mode: 'claro' }, amber)
    expect(claro.accentText).toBe('#6B3A08')
    const app = makeTheme({ ...DEFAULT_APPEARANCE, colors: 'app' }, amber)
    expect(app.accentText).toBe(makeTheme(DEFAULT_APPEARANCE).accentText)
  })

  it('o Início põe a arte do jogo em destaque por trás da janela e pede as cores dela', async () => {
    const api = installFakeApi({
      getHome: async () => ({ recentGames: [{ ...game, lastPlayedAt: 1_766_000_000 }], recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }),
      getArtPalette: vi.fn(async () => amber)
    })
    render(<App />)
    const layer = await screen.findByTestId('ambient-art')
    expect(layer.style.backgroundImage).toContain('/570/header.jpg')
    await waitFor(() => expect(api.getArtPalette).toHaveBeenCalledWith('https://cdn.cloudflare.steamstatic.com/steam/apps/570/header.jpg'))
  })

  it('com "Da app" não há arte por trás nem pedido de cores', async () => {
    const api = installFakeApi({
      getSettings: async () => ({ ...settings, appearance: { ...settings.appearance, colors: 'app' } }),
      getHome: async () => ({ recentGames: [{ ...game, lastPlayedAt: 1_766_000_000 }], recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile })
    })
    render(<App />)
    await screen.findByRole('region', { name: 'Destaques' })
    await waitFor(() => expect(screen.queryByTestId('ambient-art')).toBeNull())
    expect(api.getArtPalette).not.toHaveBeenCalled()
  })

  it('em Definições › Aparência escolhe-se "Da app"', async () => {
    const api = installFakeApi()
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /Definições/ }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    fireEvent.click(await screen.findByRole('button', { name: 'À tua medida' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Da app' }))
    expect(api.setAppearance).toHaveBeenCalledWith(expect.objectContaining({ colors: 'app' }))
  })
})
