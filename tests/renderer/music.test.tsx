// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { TitleBarIsland } from '../../src/renderer/src/components/MusicIsland'
import { MusicSection } from '../../src/renderer/src/screens/Settings'
import { installFakeApi, settings } from './fakeApi'

describe('dynamic island da barra de cima', () => {
  it('mostra a faixa a tocar e abre os controlos', async () => {
    const api = installFakeApi()
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    const pill = await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' })
    expect(pill.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(pill)
    const panel = screen.getByRole('dialog', { name: 'Música' })
    expect(panel.textContent).toContain('Midnight Drive')
    fireEvent.click(screen.getByRole('button', { name: 'Seguinte' }))
    expect(api.mediaControl).toHaveBeenCalledWith('next')
    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }))
    expect(api.mediaControl).toHaveBeenCalledWith('previous')
  })

  it('abre ao passar o rato e fecha quando o rato sai (pílula e painel contam como um só)', async () => {
    installFakeApi()
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    const pill = await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' })
    const island = screen.getByTestId('music-island')
    fireEvent.mouseEnter(island)
    expect(pill.getAttribute('aria-expanded')).toBe('true')
    const panel = screen.getByRole('dialog', { name: 'Música' })
    // o painel está dentro da ilha: passar da pílula para o painel não a fecha
    expect(island.contains(panel)).toBe(true)
    fireEvent.mouseLeave(island)
    expect(screen.queryByRole('dialog', { name: 'Música' })).toBeNull()
    // clicar na pílula abre (não volta a fechar o que o rato abriu)
    fireEvent.mouseEnter(island)
    fireEvent.click(pill)
    expect(screen.getByRole('dialog', { name: 'Música' })).toBeTruthy()
  })

  it('fecha com Esc e ao clicar fora', async () => {
    installFakeApi()
    render(<div><span>fora</span><TitleBarIsland accent="#A9BEFF" button="#3D63D6" /></div>)
    const pill = await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' })
    fireEvent.click(pill)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Música' })).toBeNull()
    fireEvent.click(pill)
    fireEvent.mouseDown(screen.getByText('fora'))
    expect(screen.queryByRole('dialog', { name: 'Música' })).toBeNull()
  })

  it('aberta: o título fica só no painel, sem a linha da fonte e com ícones desenhados', async () => {
    installFakeApi({ getMedia: async () => ({ source: 'spotify' as const, app: 'Spotify', title: 'Midnight Drive', artist: 'Neon Coast', album: 'Night', playing: true, position: 92, duration: 216, updatedAt: Date.now(), cover: null }) })
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    const pill = await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' })
    expect(pill.textContent).toContain('Midnight Drive')
    fireEvent.click(pill)
    expect(pill.textContent).not.toContain('Midnight Drive')
    const panel = screen.getByRole('dialog', { name: 'Música' })
    expect(panel.textContent).toContain('Midnight Drive')
    expect(panel.textContent).not.toMatch(/conta ligada|música do Windows/)
    const pause = screen.getByRole('button', { name: 'Pausa' })
    expect(pause.querySelector('svg')).toBeTruthy()
    expect(pause.textContent).toBe('')
    // vidro dos cartões, não o preto de antes
    expect(panel.style.background).not.toContain('rgba(5, 5, 6')
  })

  it('sem música fica só com a nota; ao passar o rato diz "Põe música no Spotify" e clicar abre o Spotify', async () => {
    const api = installFakeApi({ getMedia: async () => null })
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    const idle = await screen.findByRole('button', { name: 'Nada a tocar. Abrir o Spotify' })
    expect(idle.textContent).toBe('')
    expect(idle.querySelector('svg')).toBeTruthy()
    expect(idle.style.width).toBe('26px')
    fireEvent.mouseEnter(idle)
    expect(idle.textContent).toBe('Põe música no Spotify')
    expect(idle.style.width).toBe('162px')
    fireEvent.click(idle)
    expect(api.openMusicApp).toHaveBeenCalledTimes(1)
    fireEvent.mouseLeave(idle)
    expect(idle.textContent).toBe('')
    expect(screen.queryByRole('dialog', { name: 'Música' })).toBeNull()
  })

  it('está na barra de título da app e a barra lateral não desliza na horizontal', async () => {
    installFakeApi()
    render(<App />)
    const bar = await screen.findByTestId('title-bar')
    await waitFor(() => expect(bar.querySelector('[data-testid="music-island"]')).toBeTruthy())
    expect((screen.getByTestId('sidebar-scroll') as HTMLElement).style.overflowX).toBe('hidden')
  })
})

describe('Definições › Música', () => {
  const music = settings.music

  it('por defeito lê a música do Windows', () => {
    installFakeApi()
    render(<MusicSection value={music} />)
    expect(screen.getByRole('button', { name: 'Windows' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(/Não precisa de conta/)).toBeTruthy()
  })

  it('escolher Spotify mostra o guia com o Redirect URI e liga a conta com o Client ID', async () => {
    const api = installFakeApi()
    render(<MusicSection value={music} />)
    fireEvent.click(screen.getByRole('button', { name: 'Spotify' }))
    // sem conta ligada ainda não muda a fonte guardada
    expect(api.setMusicSource).not.toHaveBeenCalled()
    expect(screen.getByText('http://127.0.0.1:43821/callback')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'developer.spotify.com/dashboard' }).getAttribute('href')).toBe('https://developer.spotify.com/dashboard')
    const button = screen.getByRole('button', { name: 'Ligar ao Spotify' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    fireEvent.change(screen.getByRole('textbox', { name: 'Client ID do Spotify' }), { target: { value: ' 0123456789abcdef0123456789abcdef ' } })
    fireEvent.click(button)
    expect(api.connectSpotify).toHaveBeenCalledWith('0123456789abcdef0123456789abcdef')
    expect((await screen.findByTestId('spotify-status')).textContent).toBe('Conta Spotify ligada')
  })

  it('mostra o erro do Spotify e deixa desligar uma conta ligada', async () => {
    const api = installFakeApi({ connectSpotify: async () => ({ ok: false, error: 'O Spotify recusou a ligação.' }) })
    const { unmount } = render(<MusicSection value={music} />)
    fireEvent.click(screen.getByRole('button', { name: 'Spotify' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Client ID do Spotify' }), { target: { value: '0123456789abcdef0123456789abcdef' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ligar ao Spotify' }))
    expect((await screen.findByRole('alert')).textContent).toBe('O Spotify recusou a ligação.')
    unmount()

    render(<MusicSection value={{ ...music, source: 'spotify', spotifyConnected: true, spotifyClientId: '0123456789abcdef0123456789abcdef' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desligar' }))
    expect(api.disconnectSpotify).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Windows' }).getAttribute('aria-pressed')).toBe('true')
  })
})
