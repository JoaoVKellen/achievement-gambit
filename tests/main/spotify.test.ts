import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { SPOTIFY_REDIRECT, chooseDevice, createSpotify, parseTrack, isSpotifyClientId, loadSpotifyTokens, parseCurrentlyPlaying, parsePlaylist, parsePlaylistItem, pkcePair } from '../../src/main/music/spotify'
import type { Cipher, SecretStore } from '../../src/main/secrets'

const CLIENT = '0123456789abcdef0123456789abcdef'

function memStore(): SecretStore & { files: Map<string, Buffer> } {
  const files = new Map<string, Buffer>()
  return {
    files,
    isAvailable: () => true,
    write: (n, d) => { files.set(n, d) },
    read: (n) => files.get(n) ?? null,
    remove: (n) => { files.delete(n) }
  }
}
// "cifra" reversível, só para os testes
const cipher: Cipher = {
  isAvailable: () => true,
  encrypt: (s) => Buffer.from(s, 'utf8').reverse(),
  decrypt: (b) => Buffer.from(b).reverse().toString('utf8')
}
const res = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body })

type Handler = (path: string, q: URLSearchParams) => { status: number; html: string }
function fakeListen() {
  const box: { handler: Handler | null; closed: boolean } = { handler: null, closed: false }
  const listen = async (h: Handler) => {
    box.handler = h
    return { port: 43821, close: () => { box.closed = true } }
  }
  return { box, listen }
}
const flush = () => new Promise((r) => setTimeout(r, 0))

const playing = {
  is_playing: true,
  progress_ms: 61_500,
  item: {
    name: 'Bohemian Rhapsody',
    duration_ms: 354_000,
    artists: [{ name: 'Queen' }],
    album: { name: 'A Night at the Opera', images: [{ url: 'https://i.scdn.co/image/640', width: 640 }, { url: 'https://i.scdn.co/image/64', width: 64 }] }
  }
}

describe('Spotify: utilitários', () => {
  it('valida o Client ID (32 hexadecimais)', () => {
    expect(isSpotifyClientId(CLIENT)).toBe(true)
    expect(isSpotifyClientId(` ${CLIENT.toUpperCase()} `)).toBe(true)
    expect(isSpotifyClientId('abc')).toBe(false)
    expect(isSpotifyClientId(CLIENT.replace('0', 'g'))).toBe(false)
    expect(isSpotifyClientId(42)).toBe(false)
  })

  it('o redirect é o loopback com IP explícito', () => {
    expect(SPOTIFY_REDIRECT).toBe('http://127.0.0.1:43821/callback')
  })

  it('PKCE: o challenge é o SHA-256 do verifier em base64url', () => {
    const { verifier, challenge } = pkcePair()
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43,128}$/)
    const expected = createHash('sha256').update(verifier).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    expect(challenge).toBe(expected)
  })

  it('lê a música a tocar e escolhe a capa mais pequena do Spotify', () => {
    const m = parseCurrentlyPlaying(playing, 1000)
    expect(m).toEqual({
      source: 'spotify', app: 'Spotify', title: 'Bohemian Rhapsody', artist: 'Queen', album: 'A Night at the Opera',
      playing: true, position: 61, duration: 354, updatedAt: 1000, cover: 'https://i.scdn.co/image/64', contextUri: null, itemUri: null
    })
  })

  it('ignora capas fora do i.scdn.co e respostas sem faixa', () => {
    const evil = { ...playing, item: { ...playing.item, album: { name: 'x', images: [{ url: 'https://evil.example/a.jpg' }] } } }
    expect(parseCurrentlyPlaying(evil, 0)?.cover).toBeNull()
    expect(parseCurrentlyPlaying({ is_playing: true, item: null }, 0)).toBeNull()
    expect(parseCurrentlyPlaying(null, 0)).toBeNull()
  })

  it('episódios de podcast usam o nome do programa como artista', () => {
    const ep = { is_playing: false, progress_ms: 0, item: { name: 'Ep. 1', duration_ms: 60_000, show: { name: 'O Programa', images: [] } } }
    expect(parseCurrentlyPlaying(ep, 0)).toMatchObject({ title: 'Ep. 1', artist: 'O Programa', playing: false, cover: null })
  })
})

describe('Spotify: ligar a conta', () => {
  it('abre o login com PKCE, troca o código e guarda os tokens cifrados', async () => {
    const store = memStore()
    const { box, listen } = fakeListen()
    const opened: string[] = []
    const http = vi.fn(async (_url: string, _init?: { body?: string }) => res(200, { access_token: 'A1', refresh_token: 'R1', expires_in: 3600 }))
    const sp = createSpotify({ http, store, cipher, listen, openExternal: (u) => { opened.push(u) }, now: () => 1_000 })

    const p = sp.connect(CLIENT)
    await flush()
    expect(opened).toHaveLength(1)
    const auth = new URL(opened[0])
    expect(auth.origin + auth.pathname).toBe('https://accounts.spotify.com/authorize')
    expect(auth.searchParams.get('client_id')).toBe(CLIENT)
    expect(auth.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:43821/callback')
    expect(auth.searchParams.get('code_challenge_method')).toBe('S256')
    expect(auth.searchParams.get('scope')).toContain('user-modify-playback-state')
    expect(auth.searchParams.get('scope')).toContain('playlist-read-private')
    expect(auth.searchParams.get('scope')).toContain('playlist-read-collaborative')
    const state = auth.searchParams.get('state')!

    // um pedido com state errado é recusado e não conclui
    expect(box.handler!('/callback', new URLSearchParams({ code: 'x', state: 'outro' })).status).toBe(400)
    expect(box.handler!('/favicon.ico', new URLSearchParams()).status).toBe(404)

    expect(box.handler!('/callback', new URLSearchParams({ code: 'COD', state })).status).toBe(200)
    await expect(p).resolves.toEqual({ ok: true })

    const body = new URLSearchParams(http.mock.calls[0][1]!.body)
    expect(body.get('grant_type')).toBe('authorization_code')
    expect(body.get('code')).toBe('COD')
    expect(body.get('client_id')).toBe(CLIENT)
    expect(body.get('code_verifier')).toMatch(/^[A-Za-z0-9_-]{43,128}$/)
    expect(sp.connected()).toBe(true)
    const saved = loadSpotifyTokens(store, cipher)
    expect(saved).toMatchObject({ access: 'A1', refresh: 'R1', expiresAt: 1_000 + 3_600_000, clientId: CLIENT })
    // sem scope na resposta, conta como as permissões pedidas: as playlists ficam disponíveis
    expect(saved?.scope).toContain('playlist-read-private')
    expect(sp.canBrowse()).toBe(true)
    // no disco não fica o token em claro
    expect(store.files.get('spotify-token.bin')!.toString('utf8')).not.toContain('R1')
  })

  it('se o utilizador cancelar, devolve o erro e não guarda nada', async () => {
    const store = memStore()
    const { box, listen } = fakeListen()
    let url = ''
    const sp = createSpotify({ http: vi.fn(), store, cipher, listen, openExternal: (u) => { url = u }, now: () => 0 })
    const p = sp.connect(CLIENT)
    await flush()
    const state = new URL(url).searchParams.get('state')!
    box.handler!('/callback', new URLSearchParams({ error: 'access_denied', state }))
    await expect(p).resolves.toEqual({ ok: false, error: 'Cancelaste o acesso no Spotify.' })
    expect(sp.connected()).toBe(false)
    expect(store.files.size).toBe(0)
  })

  it('recusa um Client ID inválido sem abrir o navegador', async () => {
    const open = vi.fn()
    const sp = createSpotify({ http: vi.fn(), store: memStore(), cipher, listen: fakeListen().listen, openExternal: open, now: () => 0 })
    await expect(sp.connect('nao-e-um-id')).resolves.toMatchObject({ ok: false })
    expect(open).not.toHaveBeenCalled()
  })
})

describe('Spotify: estado e controlos', () => {
  function connected(now: { v: number }, http: (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<ReturnType<typeof res>>) {
    const store = memStore()
    store.write('spotify-token.bin', cipher.encrypt(JSON.stringify({ access: 'A1', refresh: 'R1', expiresAt: 100_000, clientId: CLIENT })))
    return createSpotify({ http, store, cipher, openExternal: vi.fn(), now: () => now.v })
  }

  it('lê a faixa atual com o token guardado', async () => {
    const now = { v: 10_000 }
    const http = vi.fn(async () => res(200, playing))
    const sp = connected(now, http)
    expect(sp.connected()).toBe(true)
    expect(sp.state()).toBeNull()
    await flush()
    expect(http).toHaveBeenCalledWith('https://api.spotify.com/v1/me/player', expect.objectContaining({ headers: { Authorization: 'Bearer A1' } }))
    expect(sp.state()).toMatchObject({ title: 'Bohemian Rhapsody', source: 'spotify' })
  })

  it('204 (nada a tocar) limpa o estado', async () => {
    const now = { v: 10_000 }
    const sp = connected(now, vi.fn(async () => res(204)))
    sp.state()
    await flush()
    expect(sp.state()).toBeNull()
  })

  it('renova o token antes de expirar', async () => {
    const now = { v: 90_000 } // faltam 10 s para expirar
    const http = vi.fn(async (url: string) => url.includes('/api/token') ? res(200, { access_token: 'A2', expires_in: 3600 }) : res(204))
    const sp = connected(now, http)
    sp.state()
    await flush(); await flush()
    const body = new URLSearchParams((http.mock.calls[0] as unknown as [string, { body: string }])[1].body)
    expect(body.get('grant_type')).toBe('refresh_token')
    expect(body.get('refresh_token')).toBe('R1')
    expect(http.mock.calls[1]).toEqual(['https://api.spotify.com/v1/me/player', expect.objectContaining({ headers: { Authorization: 'Bearer A2' } })])
  })

  it('pausa, continua e muda de faixa nos endpoints certos', async () => {
    const now = { v: 10_000 }
    const calls: string[] = []
    const http = vi.fn(async (url: string, init?: { method?: string }) => {
      if (url.endsWith('/me/player')) return res(200, playing)
      calls.push(`${init?.method} ${url.replace('https://api.spotify.com/v1/me/player/', '')}`)
      return res(204)
    })
    const sp = connected(now, http)
    sp.state(); await flush()
    await sp.control('toggle')
    expect(sp.state()?.playing).toBe(false)
    await sp.control('toggle')
    await sp.control('next')
    await sp.control('previous')
    expect(calls).toEqual(['PUT pause', 'PUT play', 'POST next', 'POST previous'])
  })

  it('muda o volume do aparelho: a arrastar segue só o último valor e uma leitura atrasada não o desfaz', async () => {
    const now = { v: 10_000 }
    const calls: string[] = []
    const http = vi.fn(async (url: string, init?: { method?: string }) => {
      if (url.endsWith('/me/player')) return res(200, { ...playing, device: { volume_percent: 40, supports_volume: true } })
      calls.push(`${init?.method} ${url.replace('https://api.spotify.com/v1/me/player/', '')}`)
      return res(204)
    })
    const store = memStore()
    store.write('spotify-token.bin', cipher.encrypt(JSON.stringify({ access: 'A1', refresh: 'R1', expiresAt: 9_000_000, clientId: CLIENT })))
    const sp = createSpotify({ http, store, cipher, openExternal: vi.fn(), now: () => now.v, wait: () => flush() as Promise<void> })
    sp.state(); await flush()
    expect(sp.state()?.volume).toBe(40)
    await Promise.all([sp.control({ volume: 50 }), sp.control({ volume: 60 }), sp.control({ volume: 75 })])
    expect(calls).toEqual(['PUT volume?volume_percent=75'])
    now.v += 3000; sp.state(); now.v += 500
    await sp.control('next')
    now.v += 200; sp.state(); await flush()
    expect(sp.state()?.volume).toBe(75)
    // passados uns segundos vale o que o Spotify disser (mudado no telemóvel, por exemplo)
    now.v += 6000; sp.state(); await flush()
    expect(sp.state()?.volume).toBe(40)
  })

  it('volume recusado: volta ao verdadeiro na leitura seguinte; aparelho sem volume não o mostra nem pede', async () => {
    const now = { v: 10_000 }
    let device: Record<string, unknown> = { volume_percent: 40, supports_volume: true }
    const calls: string[] = []
    const http = vi.fn(async (url: string) => {
      if (url.endsWith('/me/player')) return res(200, { ...playing, device })
      calls.push(url)
      return res(403)
    })
    const store = memStore()
    store.write('spotify-token.bin', cipher.encrypt(JSON.stringify({ access: 'A1', refresh: 'R1', expiresAt: 9_000_000, clientId: CLIENT })))
    const sp = createSpotify({ http, store, cipher, openExternal: vi.fn(), now: () => now.v, wait: async () => undefined })
    sp.state(); await flush()
    await sp.control({ volume: 90 })
    expect(calls).toHaveLength(1)
    now.v += 1600; sp.state(); await flush()
    expect(sp.state()?.volume).toBe(40)
    device = { volume_percent: 100, supports_volume: false }
    now.v += 6000; sp.state(); await flush()
    expect(sp.state()).not.toHaveProperty('volume')
    await sp.control({ volume: 10 })
    expect(calls).toHaveLength(1)
  })

  it('um 401 noutro pedido durante a renovação não deita fora o refresh token novo', async () => {
    const now = { v: 10_000 }
    let releaseToken: (v: ReturnType<typeof res>) => void = () => undefined
    let releaseSlow: (v: ReturnType<typeof res>) => void = () => undefined
    let tokenCalls = 0
    const http = vi.fn((url: string, init?: { headers?: Record<string, string> }) => {
      if (url.includes('/api/token')) {
        tokenCalls++
        return new Promise<ReturnType<typeof res>>((r) => { releaseToken = r })
      }
      const bearer = init?.headers?.Authorization
      if (bearer === 'Bearer A1' && url.includes('q=lenta')) return new Promise<ReturnType<typeof res>>((r) => { releaseSlow = r })
      if (bearer === 'Bearer A1') return Promise.resolve(res(401))
      return Promise.resolve(res(200, { tracks: { items: [] }, playlists: { items: [] } }))
    })
    const store = memStore()
    store.write('spotify-token.bin', cipher.encrypt(JSON.stringify({ access: 'A1', refresh: 'R1', expiresAt: 100_000, clientId: CLIENT })))
    const sp = createSpotify({ http, store, cipher, openExternal: vi.fn(), now: () => now.v })
    const slow = sp.search('lenta')
    const fast = sp.search('rapida')
    await flush(); await flush()
    expect(tokenCalls).toBe(1) // o 401 do pedido rápido começou a renovação
    releaseSlow(res(401)) // o pedido lento também falha com o token antigo, a meio da renovação
    await flush()
    releaseToken(res(200, { access_token: 'A2', refresh_token: 'R2', expires_in: 3600 }))
    await expect(fast).resolves.toMatchObject({ state: 'ok' })
    await expect(slow).resolves.toMatchObject({ state: 'ok' })
    expect(loadSpotifyTokens(store, cipher)).toMatchObject({ access: 'A2', refresh: 'R2' })
    expect(tokenCalls).toBe(1)
  })

  it('desligar apaga os tokens do PC', () => {
    const now = { v: 10_000 }
    const sp = connected(now, vi.fn(async () => res(204)))
    sp.disconnect()
    expect(sp.connected()).toBe(false)
    expect(sp.state()).toBeNull()
  })
})

const PL1 = '37i9dQZF1DXcBWIGoYBM5M'
const PL2 = '1a2b3c4d5e6f7g8h9i0jKL'
const TR1 = '4uLU6hMCjMI75M1A2tKUQC'
const TR2 = '7ouMYWpwJ422jRcDASZB7P'

describe('Spotify: playlists na ilha', () => {
  const SCOPE = 'user-read-currently-playing user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative'
  type Init = { method?: string; headers?: Record<string, string>; body?: string }
  function linked(http: (url: string, init?: Init) => Promise<ReturnType<typeof res>>, opts: { scope?: string; now?: { v: number }; waits?: number[] } = {}) {
    const store = memStore()
    store.write('spotify-token.bin', cipher.encrypt(JSON.stringify({ access: 'A1', refresh: 'R1', expiresAt: 10_000_000, clientId: CLIENT, scope: opts.scope ?? SCOPE })))
    const now = opts.now ?? { v: 10_000 }
    return createSpotify({ http, store, cipher, openExternal: vi.fn(), now: () => now.v, wait: async (ms) => { opts.waits?.push(ms) } })
  }

  it('lê uma playlist: total em items (desde fev. 2026) ou em tracks, e só capas do Spotify', () => {
    expect(parsePlaylist({
      id: PL1, uri: `spotify:playlist:${PL1}`, name: 'Para jogar', collaborative: false, owner: { display_name: 'João' },
      images: [{ url: 'https://mosaic.scdn.co/640/x', width: 640 }, { url: 'https://mosaic.scdn.co/300/x', width: 300 }, { url: 'https://mosaic.scdn.co/60/x', width: 60 }],
      items: { total: 48 }
    })).toEqual({ id: PL1, uri: `spotify:playlist:${PL1}`, name: 'Para jogar', cover: 'https://mosaic.scdn.co/60/x', tracks: 48, collaborative: false, owner: 'João' })
    expect(parsePlaylist({ id: PL2, name: 'Antiga', tracks: { total: 3 }, images: [{ url: 'https://evil.example/a.jpg' }], collaborative: true })).toMatchObject({ tracks: 3, cover: null, collaborative: true })
    // playlists de outras pessoas só trazem metadados
    expect(parsePlaylist({ id: PL2, name: 'De outro', images: null })).toMatchObject({ tracks: null })
    expect(parsePlaylist({ id: 'curto', name: 'x' })).toBeNull()
    expect(parsePlaylist({ id: PL1, uri: `spotify:playlist:${PL2}`, name: 'uri trocada' })).toBeNull()
    expect(parsePlaylist(null)).toBeNull()
  })

  it('lê as músicas: item (desde fev. 2026) ou track, sem ficheiros locais', () => {
    expect(parsePlaylistItem({ item: { uri: `spotify:track:${TR1}`, name: 'Midnight Drive', duration_ms: 221_400, artists: [{ name: 'Neon Coast' }, { name: 'Kairo' }] } }))
      .toEqual({ uri: `spotify:track:${TR1}`, name: 'Midnight Drive', artist: 'Neon Coast, Kairo', duration: 221 })
    expect(parsePlaylistItem({ track: { uri: `spotify:track:${TR2}`, name: 'Antiga', duration_ms: 60_000, artists: [] } })).toMatchObject({ name: 'Antiga', duration: 60 })
    expect(parsePlaylistItem({ is_local: true, item: { uri: `spotify:track:${TR1}`, name: 'Local' } })).toBeNull()
    expect(parsePlaylistItem({ item: { uri: 'spotify:local:abc', name: 'x' } })).toBeNull()
    expect(parsePlaylistItem({ item: null })).toBeNull()
  })

  it('escolhe o aparelho ativo, senão o PC, senão o primeiro; ignora os restritos', () => {
    expect(chooseDevice({ devices: [{ id: 'tel', type: 'Smartphone' }, { id: 'pc', type: 'Computer' }, { id: 'tv', type: 'TV', is_active: true }] })).toBe('tv')
    expect(chooseDevice({ devices: [{ id: 'tel', type: 'Smartphone' }, { id: 'pc', type: 'Computer' }] })).toBe('pc')
    expect(chooseDevice({ devices: [{ id: 'x', type: 'Speaker', is_restricted: true, is_active: true }, { id: 'tel', type: 'Smartphone' }] })).toBe('tel')
    expect(chooseDevice({ devices: [] })).toBeNull()
    expect(chooseDevice(null)).toBeNull()
  })

  it('contas ligadas antes das playlists pedem para ligar outra vez', async () => {
    const http = vi.fn()
    const sp = linked(http, { scope: 'user-read-currently-playing user-read-playback-state user-modify-playback-state' })
    expect(sp.canBrowse()).toBe(false)
    await expect(sp.playlists()).resolves.toEqual({ state: 'reconnect' })
    expect(http).not.toHaveBeenCalled()
    // tokens antigos, sem scope guardado
    const store = memStore()
    store.write('spotify-token.bin', cipher.encrypt(JSON.stringify({ access: 'A1', refresh: 'R1', expiresAt: 10_000_000, clientId: CLIENT })))
    expect(createSpotify({ http, store, cipher, openExternal: vi.fn(), now: () => 0 }).canBrowse()).toBe(false)
  })

  it('junta as páginas de /me/playlists e guarda a lista 10 minutos', async () => {
    const now = { v: 10_000 }
    const urls: string[] = []
    const http = vi.fn(async (url: string) => {
      urls.push(url)
      if (url === 'https://api.spotify.com/v1/me/playlists?limit=50') {
        return res(200, { items: [{ id: PL1, name: 'Para jogar', items: { total: 48 } }], next: 'https://api.spotify.com/v1/me/playlists?offset=50&limit=50' })
      }
      return res(200, { items: [{ id: PL2, name: 'Synthwave', items: { total: 63 } }, { id: PL1, name: 'Repetida' }], next: null })
    })
    const sp = linked(http, { now })
    const lib = await sp.playlists()
    expect(lib).toMatchObject({ state: 'ok', playlists: [{ id: PL1, name: 'Para jogar', tracks: 48 }, { id: PL2, name: 'Synthwave' }] })
    expect(urls).toHaveLength(2)
    expect(http.mock.calls[0]).toEqual(['https://api.spotify.com/v1/me/playlists?limit=50', expect.objectContaining({ headers: { Authorization: 'Bearer A1' } })])
    await sp.playlists()
    expect(urls).toHaveLength(2)
    now.v += 9 * 60_000
    await sp.playlists()
    expect(urls).toHaveLength(2)
    now.v += 60_000
    await sp.playlists()
    expect(urls).toHaveLength(4)
  })

  it('não segue um next fora da API e trata 401/403 e falhas de rede', async () => {
    const urls: string[] = []
    const sp = linked(vi.fn(async (url: string) => { urls.push(url); return res(200, { items: [{ id: PL1, name: 'A' }], next: 'https://evil.example/next' }) }))
    await expect(sp.playlists()).resolves.toMatchObject({ state: 'ok', playlists: [{ id: PL1 }] })
    expect(urls).toHaveLength(1)
    await expect(linked(vi.fn(async () => res(403))).playlists()).resolves.toEqual({ state: 'reconnect' })
    await expect(linked(vi.fn(async () => res(500, { error: { status: 500, message: 'Server error' } }))).playlists()).resolves.toEqual({ state: 'offline', status: 500, detail: 'Server error' })
    await expect(linked(vi.fn(async () => { throw new Error('rede') })).playlists()).resolves.toEqual({ state: 'offline', status: 0 })
  })

  it('lê as músicas de uma playlist pelo endpoint novo /items', async () => {
    const http = vi.fn(async (_url: string) => res(200, { items: [{ item: { uri: `spotify:track:${TR1}`, name: 'Midnight Drive', duration_ms: 221_000, artists: [{ name: 'Neon Coast' }] } }, { is_local: true, item: null }] }))
    const sp = linked(http)
    await expect(sp.playlistTracks(PL1)).resolves.toEqual({ state: 'ok', tracks: [{ uri: `spotify:track:${TR1}`, name: 'Midnight Drive', artist: 'Neon Coast', duration: 221 }] })
    expect(http.mock.calls[0][0]).toBe(`https://api.spotify.com/v1/playlists/${PL1}/items?limit=50`)
    await expect(sp.playlistTracks('../me')).resolves.toEqual({ state: 'error', status: 400 })
    expect(http).toHaveBeenCalledTimes(1)
    // playlist do próprio Spotify: o erro dele chega à ilha
    const editorial = linked(vi.fn(async () => res(404, { error: { status: 404, message: 'Resource not found' } })))
    await expect(editorial.playlistTracks(PL1)).resolves.toEqual({ state: 'error', status: 404, detail: 'Resource not found' })
  })

  it('põe a playlist a tocar no aparelho ativo, a partir da música escolhida', async () => {
    const calls: { url: string; init?: Init }[] = []
    const http = vi.fn(async (url: string, init?: Init) => {
      calls.push({ url, init })
      if (url.endsWith('/me/player/devices')) return res(200, { devices: [{ id: 'pc-1', type: 'Computer', is_active: true }] })
      return res(204)
    })
    const sp = linked(http)
    await expect(sp.play({ playlistUri: `spotify:playlist:${PL1}`, trackUri: `spotify:track:${TR1}` })).resolves.toBe('ok')
    const put = calls.find((c) => c.init?.method === 'PUT')!
    expect(put.url).toBe('https://api.spotify.com/v1/me/player/play?device_id=pc-1')
    expect(JSON.parse(put.init!.body!)).toEqual({ context_uri: `spotify:playlist:${PL1}`, offset: { uri: `spotify:track:${TR1}` } })
    expect(put.init!.headers).toMatchObject({ Authorization: 'Bearer A1', 'Content-Type': 'application/json' })
    // tocar tudo: sem offset
    await sp.play({ playlistUri: `spotify:playlist:${PL1}` })
    expect(JSON.parse(calls.filter((c) => c.init?.method === 'PUT')[1].init!.body!)).toEqual({ context_uri: `spotify:playlist:${PL1}` })
  })

  it('com o Spotify fechado, abre-o e toca quando ele aparece', async () => {
    const waits: number[] = []
    let checks = 0
    let puts = 0
    const http = vi.fn(async (url: string) => {
      if (url.endsWith('/me/player/devices')) { checks++; return res(200, { devices: checks >= 3 ? [{ id: 'pc-1', type: 'Computer' }] : [] }) }
      puts++
      // o Spotify acabado de abrir ainda não aceita o primeiro pedido
      return res(puts === 1 ? 404 : 204)
    })
    const sp = linked(http, { waits })
    const launch = vi.fn(async () => undefined)
    await expect(sp.play({ playlistUri: `spotify:playlist:${PL1}` }, launch)).resolves.toBe('ok')
    expect(launch).toHaveBeenCalledTimes(1)
    expect(checks).toBe(3)
    expect(puts).toBe(2)
    expect(waits).toEqual([1500, 1500, 1500])
  })

  it('sem aparelho mesmo depois de abrir, sem Premium e com URIs inválidos', async () => {
    const waits: number[] = []
    const none = linked(vi.fn(async () => res(200, { devices: [] })), { waits })
    const launch = vi.fn(async () => undefined)
    await expect(none.play({ playlistUri: `spotify:playlist:${PL1}` }, launch)).resolves.toBe('no-device')
    expect(waits).toHaveLength(10)
    await expect(none.play({ playlistUri: `spotify:playlist:${PL1}` })).resolves.toBe('no-device')

    const free = linked(vi.fn(async (url: string) => url.endsWith('/devices') ? res(200, { devices: [{ id: 'pc' }] }) : res(403, { error: { reason: 'PREMIUM_REQUIRED' } })))
    await expect(free.play({ playlistUri: `spotify:playlist:${PL1}` })).resolves.toBe('premium')

    const http = vi.fn()
    const sp = linked(http)
    await expect(sp.play({ playlistUri: 'https://evil.example' })).resolves.toBe('failed')
    await expect(sp.play({ playlistUri: `spotify:playlist:${PL1}`, trackUri: 'spotify:track:../x' })).resolves.toBe('failed')
    expect(http).not.toHaveBeenCalled()
  })

  it('procura músicas e playlists no Spotify inteiro (até 10 de cada)', async () => {
    const urls: string[] = []
    const http = vi.fn(async (url: string) => {
      urls.push(url)
      return res(200, {
        tracks: { items: [{ uri: `spotify:track:${TR1}`, name: 'Vida Loka, Pt. 1', duration_ms: 300_000, artists: [{ name: 'Racionais MCs' }], album: { uri: `spotify:album:${PL1}`, images: [{ url: 'https://i.scdn.co/image/300', width: 300 }, { url: 'https://i.scdn.co/image/64', width: 64 }] } }, null] },
        playlists: { items: [null, { id: PL2, name: 'Vida Loka mix', owner: { display_name: 'Ana' }, images: [] }] }
      })
    })
    const sp = linked(http)
    const r = await sp.search('  vida loka ')
    expect(r).toEqual({
      state: 'ok',
      tracks: [{ uri: `spotify:track:${TR1}`, name: 'Vida Loka, Pt. 1', artist: 'Racionais MCs', duration: 300, cover: 'https://i.scdn.co/image/64', album: `spotify:album:${PL1}` }],
      playlists: [{ id: PL2, uri: `spotify:playlist:${PL2}`, name: 'Vida Loka mix', cover: null, tracks: null, collaborative: false, owner: 'Ana' }]
    })
    const u = new URL(urls[0])
    expect(u.origin + u.pathname).toBe('https://api.spotify.com/v1/search')
    // sem market (o from_token saiu da documentação) e com o espaço como %20
    expect(urls[0]).toBe('https://api.spotify.com/v1/search?q=vida%20loka&type=track,playlist&limit=10')
    expect(Object.fromEntries(u.searchParams)).toEqual({ q: 'vida loka', type: 'track,playlist', limit: '10' })
    await expect(sp.search('   ')).resolves.toEqual({ state: 'ok', tracks: [], playlists: [] })
    // a mesma pesquisa outra vez vem da memória (cada pedido gasta quota)
    await expect(sp.search('Vida Loka')).resolves.toMatchObject({ state: 'ok' })
    expect(urls).toHaveLength(1)
    await expect(linked(vi.fn(async () => res(400, { error: { status: 400, message: 'Invalid market code' } }))).search('x')).resolves.toEqual({ state: 'offline', status: 400, detail: 'Invalid market code' })
    await expect(linked(vi.fn(async () => res(401))).search('x')).resolves.toEqual({ state: 'reconnect' })
    expect(parseTrack({ uri: 'spotify:artist:x', name: 'Não é música' })).toBeNull()
    // só um álbum verdadeiro serve para continuar a tocar
    expect(parseTrack({ uri: `spotify:track:${TR1}`, name: 'x', album: { uri: `spotify:playlist:${PL1}` } })?.album).toBeNull()
    expect(parseTrack({ uri: `spotify:episode:${TR1}`, name: 'Episódio' })?.album).toBeNull()
  })

  it('sem álbum (um episódio), a música toca sozinha (uris)', async () => {
    const bodies: string[] = []
    const http = vi.fn(async (url: string, init?: Init) => {
      if (url.endsWith('/me/player/devices')) return res(200, { devices: [{ id: 'pc-1', type: 'Computer' }] })
      bodies.push(init!.body!)
      return res(204)
    })
    const sp = linked(http)
    await expect(sp.play({ playlistUri: null, trackUri: `spotify:track:${TR1}` })).resolves.toBe('ok')
    expect(JSON.parse(bodies[0])).toEqual({ uris: [`spotify:track:${TR1}`] })
    await expect(sp.play({ playlistUri: null })).resolves.toBe('failed')
    await expect(sp.play({ playlistUri: null, trackUri: 'spotify:playlist:x' })).resolves.toBe('failed')
    expect(bodies).toHaveLength(1)
  })

  it('uma música da pesquisa toca a partir do álbum dela, para não parar no fim', async () => {
    const bodies: string[] = []
    const http = vi.fn(async (url: string, init?: Init) => {
      if (url.endsWith('/me/player/devices')) return res(200, { devices: [{ id: 'pc-1', type: 'Computer' }] })
      bodies.push(init!.body!)
      return res(204)
    })
    const sp = linked(http)
    await expect(sp.play({ playlistUri: `spotify:album:${PL1}`, trackUri: `spotify:track:${TR1}` })).resolves.toBe('ok')
    expect(JSON.parse(bodies[0])).toEqual({ context_uri: `spotify:album:${PL1}`, offset: { uri: `spotify:track:${TR1}` } })
  })

  it('a faixa a tocar diz de que playlist vem', () => {
    const m = parseCurrentlyPlaying({ ...playing, context: { uri: `spotify:playlist:${PL1}`, type: 'playlist' }, item: { ...playing.item, uri: `spotify:track:${TR1}` } }, 0)
    expect(m).toMatchObject({ contextUri: `spotify:playlist:${PL1}`, itemUri: `spotify:track:${TR1}` })
    expect(parseCurrentlyPlaying({ ...playing, context: { uri: 'javascript:alert(1)' } }, 0)?.contextUri).toBeNull()
  })
})
