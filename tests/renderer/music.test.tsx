// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { TitleBarIsland } from '../../src/renderer/src/components/MusicIsland'
import { MusicSection } from '../../src/renderer/src/screens/Settings'
import type { MusicLibrary, MusicPlaylist, MusicSearch, MusicTrack, PlayResult } from '../../src/shared/api'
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

  it('volume: a barra mostra-o, envia o último valor ao arrastar e o altifalante corta e repõe o som', async () => {
    const m = { source: 'spotify' as const, app: 'Spotify', title: 'Midnight Drive', artist: 'Neon Coast', album: '', playing: true, position: 1, duration: 216, updatedAt: Date.now(), cover: null, volume: 65 }
    const api = installFakeApi({ getMedia: async () => m })
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' }))
    const bar = screen.getByRole<HTMLInputElement>('slider', { name: 'Volume da música' })
    expect(bar.value).toBe('65')
    fireEvent.change(bar, { target: { value: '50' } })
    fireEvent.change(bar, { target: { value: '30' } })
    expect(bar.value).toBe('30')
    await waitFor(() => expect(api.mediaControl).toHaveBeenCalledTimes(1))
    expect(api.mediaControl).toHaveBeenLastCalledWith({ volume: 30 })
    fireEvent.click(screen.getByRole('button', { name: 'Cortar o som' }))
    expect(bar.value).toBe('0')
    fireEvent.click(screen.getByRole('button', { name: 'Repor o som' }))
    expect(bar.value).toBe('30')
  })

  it('sem volume para mudar, a ilha não mostra a barra', async () => {
    installFakeApi()
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' }))
    expect(screen.queryByRole('slider')).toBeNull()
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

const PL = (n: number, name: string): MusicPlaylist => ({
  id: `${String(n).padStart(2, '0')}${'a'.repeat(20)}`, uri: `spotify:playlist:${String(n).padStart(2, '0')}${'a'.repeat(20)}`,
  name, cover: null, tracks: n * 10, collaborative: n === 8, owner: 'João'
})
const LISTS = ['Para jogar', 'Synthwave à noite', 'Lo-fi para estudar', 'Rap tuga', 'Boss fight', 'Road trip', 'Domingo calmo', 'Partilhada com o Pedro'].map((n, i) => PL(i + 1, n))
const TRACK = (n: number, name: string): MusicTrack => ({ uri: `spotify:track:${String(n).padStart(2, '0')}${'b'.repeat(20)}`, name, artist: 'Neon Coast', duration: 221 })
const library = async (): Promise<MusicLibrary> => ({ state: 'ok', playlists: LISTS })

describe('playlists do Spotify na ilha', () => {
  it('as playlists só aparecem ao carregar no botão das playlists; clicar numa põe-na a tocar', async () => {
    const api = installFakeApi({ getMusicLibrary: library })
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' }))
    const toggle = await screen.findByRole('button', { name: 'Playlists' })
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByTestId('playlist-browser')).toBeNull()
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    const list = await screen.findByRole('list', { name: 'As tuas playlists' })
    expect(list.textContent).toContain('Synthwave à noite')
    expect(list.textContent).toContain('80 músicas · colaborativa')
    fireEvent.click(screen.getByRole('button', { name: 'Tocar Synthwave à noite' }))
    await waitFor(() => expect(api.playMusic).toHaveBeenCalledWith(LISTS[1].uri, null))
    // carregar outra vez esconde a lista
    fireEvent.click(toggle)
    expect(screen.queryByTestId('playlist-browser')).toBeNull()
  })

  it('procura nas playlists, mostra as músicas de uma e toca a partir da escolhida', async () => {
    const api = installFakeApi({
      getMusicLibrary: library,
      getPlaylistTracks: async () => ({ state: 'ok' as const, tracks: [TRACK(1, 'Midnight Drive'), TRACK(2, 'Overclocked')] }),
      getMedia: async () => ({ source: 'spotify' as const, app: 'Spotify', title: 'Midnight Drive', artist: 'Neon Coast', album: '', playing: true, position: 1, duration: 221, updatedAt: Date.now(), cover: null, contextUri: LISTS[0].uri, itemUri: TRACK(1, '').uri })
    })
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Playlists' }))
    // a que está a tocar fica marcada
    expect(await screen.findByRole('button', { name: 'Para jogar, a tocar. Tocar outra vez' })).toBeTruthy()
    const search = screen.getByRole('textbox', { name: 'Procurar músicas e playlists' })
    fireEvent.change(search, { target: { value: 'boss' } })
    expect(screen.getByRole('list', { name: 'As tuas playlists' }).querySelectorAll('[role="listitem"]')).toHaveLength(1)
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(await screen.findByText('Nada encontrado para "zzz".')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Limpar a pesquisa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ver as músicas de Para jogar' }))
    const tracks = await screen.findByRole('list', { name: 'Músicas de Para jogar' })
    await waitFor(() => expect(tracks.textContent).toContain('Overclocked'))
    fireEvent.click(screen.getByRole('button', { name: 'Tocar Overclocked, de Neon Coast' }))
    await waitFor(() => expect(api.playMusic).toHaveBeenCalledWith(LISTS[0].uri, TRACK(2, '').uri))
    fireEvent.click(screen.getByRole('button', { name: 'Tocar tudo' }))
    await waitFor(() => expect(api.playMusic).toHaveBeenLastCalledWith(LISTS[0].uri, null))
    fireEvent.click(screen.getByRole('button', { name: '‹ Playlists' }))
    expect(await screen.findByRole('list', { name: 'As tuas playlists' })).toBeTruthy()
  })

  it('sem nada a tocar, a nota abre logo as playlists; sem Spotify aberto avisa', async () => {
    const api = installFakeApi({ getMedia: async () => null, getMusicLibrary: library, playMusic: async (): Promise<PlayResult> => 'no-device' })
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    const idle = await screen.findByRole('button', { name: 'Nada a tocar. Escolher uma playlist do Spotify' })
    expect(idle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(idle)
    expect(idle.getAttribute('aria-expanded')).toBe('true')
    expect(api.openMusicApp).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'Tocar Rap tuga' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Não encontrámos o Spotify aberto. Abre-o e tenta outra vez.')
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o Spotify ↗' }))
    expect(api.openMusicApp).toHaveBeenCalledTimes(1)
    // o rato sai: fecha
    fireEvent.mouseLeave(screen.getByTestId('music-island'))
    expect(screen.queryByTestId('playlist-browser')).toBeNull()
  })

  it('contas ligadas antes pedem para ligar outra vez; com a fonte Windows não há botão', async () => {
    installFakeApi({ getMusicLibrary: async () => ({ state: 'reconnect' }) })
    const { unmount } = render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Playlists' }))
    expect((await screen.findByTestId('playlist-browser')).textContent).toContain('Ligar outra vez')
    unmount()

    installFakeApi()
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' }))
    expect(screen.getByRole('button', { name: 'Seguinte' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Playlists' })).toBeNull()
  })

  it('Definições › Música: "Ligar outra vez" dá a permissão nova com o mesmo Client ID', async () => {
    const api = installFakeApi()
    const id = '0123456789abcdef0123456789abcdef'
    render(<MusicSection value={{ ...settings.music, source: 'spotify', spotifyConnected: true, spotifyClientId: id, spotifyNeedsReconnect: true }} />)
    expect(screen.getByText(/ler as tuas playlists/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ligar outra vez' }))
    expect(api.connectSpotify).toHaveBeenCalledWith(id)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Ligar outra vez' })).toBeNull())
  })
})

describe('ilha: pesquisa no Spotify inteiro', () => {
  it('procura músicas e playlists; clicar numa música toca-a, clicar numa playlist abre-a', async () => {
    const found = PL(9, 'Vida Loka mix')
    const api = installFakeApi({
      getMusicLibrary: library,
      searchMusic: vi.fn(async (q: string): Promise<MusicSearch> => ({ state: 'ok', tracks: [{ ...TRACK(5, `Vida Loka, Pt. 1`), artist: 'Racionais MCs', cover: null }, TRACK(6, 'Vida Loka, Pt. 2')], playlists: q.includes('vida') ? [found] : [] })),
      getPlaylistTracks: async () => ({ state: 'ok' as const, tracks: [TRACK(7, 'Negro Drama')] })
    })
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Playlists' }))
    fireEvent.change(await screen.findByRole('textbox', { name: 'Procurar músicas e playlists' }), { target: { value: 'vida loka' } })
    const songs = await screen.findByRole('list', { name: 'Músicas encontradas' })
    expect(songs.querySelectorAll('[role="listitem"]')).toHaveLength(2)
    expect(api.searchMusic).toHaveBeenCalledWith('vida loka')
    expect(screen.getByRole('list', { name: 'Playlists encontradas' }).textContent).toContain('Vida Loka mix')
    // uma música da pesquisa toca sozinha (sem playlist)
    fireEvent.click(screen.getByRole('button', { name: 'Tocar Vida Loka, Pt. 1, de Racionais MCs' }))
    await waitFor(() => expect(api.playMusic).toHaveBeenCalledWith(null, TRACK(5, '').uri))
    // o ▶ da playlist toca-a; clicar na linha abre-a
    fireEvent.click(screen.getByRole('button', { name: 'Tocar Vida Loka mix' }))
    await waitFor(() => expect(api.playMusic).toHaveBeenLastCalledWith(found.uri, null))
    fireEvent.click(screen.getByRole('button', { name: 'Ver as músicas de Vida Loka mix' }))
    expect((await screen.findByRole('list', { name: 'Músicas de Vida Loka mix' })).textContent).toContain('Negro Drama')
    // voltar leva à pesquisa, com o que estava escrito
    fireEvent.click(screen.getByRole('button', { name: '‹ Pesquisa' }))
    expect((screen.getByRole('textbox', { name: 'Procurar músicas e playlists' }) as HTMLInputElement).value).toBe('vida loka')
  })

  it('com uma letra só procura nas tuas playlists; sem resposta do Spotify avisa', async () => {
    const api = installFakeApi({ getMusicLibrary: library, searchMusic: vi.fn(async (): Promise<MusicSearch> => ({ state: 'offline', status: 400, detail: 'Invalid limit' })) })
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Playlists' }))
    const search = await screen.findByRole('textbox', { name: 'Procurar músicas e playlists' })
    fireEvent.change(search, { target: { value: 'x' } })
    expect(screen.getByText('Escreve mais uma letra para procurar no Spotify.')).toBeTruthy()
    expect(api.searchMusic).not.toHaveBeenCalled()
    fireEvent.change(search, { target: { value: 'xq' } })
    // o erro do Spotify, com o código e a mensagem dele
    expect(await screen.findByText('O Spotify recusou o pedido (erro 400: Invalid limit).')).toBeTruthy()
  })
})

describe('ilha: erros do Spotify em palavras', () => {
  it('cada erro diz o que fazer, e a quota diz até quando', async () => {
    const { spotifyProblem } = await import('../../src/renderer/src/components/Playlists')
    const now = new Date(2026, 11, 21, 0, 20).getTime()
    const until = new Date(2026, 11, 21, 1, 5).getTime()
    expect(spotifyProblem({ status: 429, until, detail: 'quota de pedidos esgotada' }, 'search', now))
      .toBe('O Spotify pôs a tua app do Spotify em pausa por excesso de pedidos (quota de pedidos esgotada). Volta a funcionar às 01:05.')
    expect(spotifyProblem({ status: 429, until: now + 20_000 }, 'search', now)).toBe('O Spotify está a limitar os pedidos desta app. Tenta daqui a um minuto.')
    expect(spotifyProblem({ status: 0 }, 'library', now)).toContain('Sem ligação ao Spotify')
    expect(spotifyProblem({ status: 401 }, 'search', now)).toContain('Ligar outra vez')
    expect(spotifyProblem({ status: 404, detail: 'Resource not found' }, 'tracks', now)).toContain('"Tocar tudo" funciona')
    expect(spotifyProblem({ status: 403, detail: 'Forbidden' }, 'search', now)).toContain('lista de utilizadores')
    expect(spotifyProblem({ status: 502 }, 'search', now)).toBe('O Spotify recusou o pedido (erro 502).')
  })

  it('abrir uma playlist que o Spotify não deixa ler mostra porquê, e a quota aparece na ilha', async () => {
    const until = Date.now() + 40 * 60_000
    installFakeApi({
      getMusicLibrary: library,
      getPlaylistTracks: async () => ({ state: 'error' as const, status: 404, detail: 'Resource not found' }),
      getMedia: async () => ({ source: 'spotify' as const, app: 'Spotify', title: 'Midnight Drive', artist: 'Neon Coast', album: '', playing: true, position: 1, duration: 221, updatedAt: Date.now(), cover: null, limitedUntil: until })
    })
    render(<TitleBarIsland accent="#A9BEFF" button="#3D63D6" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' }))
    const hhmm = new Date(until).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
    expect(screen.getByRole('dialog', { name: 'Música' }).textContent).toContain(`Spotify em pausa até às ${hhmm}`)
    fireEvent.click(await screen.findByRole('button', { name: 'Playlists' }))
    fireEvent.click(await screen.findByRole('button', { name: `Ver as músicas de ${LISTS[0].name}` }))
    expect(await screen.findByText(/O Spotify não deixa outras apps lerem as músicas desta playlist/)).toBeTruthy()
  })
})
