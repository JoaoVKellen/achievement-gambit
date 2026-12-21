import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSpotify } from '../../src/main/music/spotify'
import type { Cipher, SecretStore } from '../../src/main/secrets'

/**
 * O leitor do Spotify visto por quem o usa: um Spotify falso com estado (login que caduca ao fim de 1 h e
 * troca de refresh token, aparelho, playlists, pesquisa e quota de pedidos), e a ilha a pedir o estado de
 * segundo a segundo na barra de cima e no overlay ao mesmo tempo.
 */
const CLIENT = '0123456789abcdef0123456789abcdef'
const API = 'https://api.spotify.com/v1'
const MINE = '37i9dQZF1DXcBWIGoYBM5M'
const EDITORIAL = '37i9dQZEVXcJZyENOWUFo7'
const T = ['4uLU6hMCjMI75M1A2tKUQC', '7ouMYWpwJ422jRcDASZB7P', '0VjIjW4GlUZAMYd2vXMi3b'] as const
const SEARCH_TRACK = '3n3Ppam7vgaVa1iaRUc9Lp'
const track = (id: string, name: string) => ({ uri: `spotify:track:${id}`, name, duration_ms: 200_000, artists: [{ name: 'Neon Coast' }], album: { name: 'Night', images: [] } })
const TRACKS = [track(T[0], 'Midnight Drive'), track(T[1], 'Overclocked'), track(T[2], 'Boss Fight')]

type Init = { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }
const reply = (status: number, body: unknown = {}, headers: Record<string, string> = {}) => ({
  ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: (n: string) => headers[n.toLowerCase()] ?? null }
})

function fakeSpotify(clock: { v: number }) {
  const s = {
    access: new Map<string, number>([['A0', clock.v + 3_600_000]]),
    refresh: 'R0',
    refreshes: 0,
    revoked: false,
    quotaUntil: 0,
    hangNext: false,
    requests: [] as string[],
    player: { playing: false, context: null as string | null, index: -1, single: null as string | null, position: 0, at: clock.v }
  }
  let n = 0
  const http = async (url: string, init: Init = {}) => {
    const path = url.replace(API, '').replace('https://accounts.spotify.com', '')
    s.requests.push(`${init.method ?? 'GET'} ${path}`)
    if (path === '/api/token') {
      const body = new URLSearchParams(init.body)
      if (s.revoked || body.get('refresh_token') !== s.refresh) return reply(400, { error: 'invalid_grant', error_description: 'Refresh token revoked' })
      s.refreshes++
      n++
      const a = `A${n}`
      s.access.set(a, clock.v + 3_600_000)
      // PKCE: cada renovação troca o refresh token e o antigo deixa de valer
      s.refresh = `R${n}`
      return reply(200, { access_token: a, refresh_token: s.refresh, expires_in: 3600, scope: 'user-read-currently-playing user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative' })
    }
    if (s.hangNext && path.startsWith('/me/player/currently-playing')) {
      s.hangNext = false
      return new Promise<never>((_, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted'))))
    }
    const tok = (init.headers?.Authorization ?? '').replace('Bearer ', '')
    if (!s.access.has(tok) || clock.v >= s.access.get(tok)!) return reply(401, { error: { status: 401, message: 'The access token expired' } })
    if (clock.v < s.quotaUntil) {
      return reply(429, { error: { status: 429, message: 'API rate limit exceeded', reason: 'QUOTA_EXCEEDED' } }, { 'retry-after': String(Math.ceil((s.quotaUntil - clock.v) / 1000)) })
    }
    const p = s.player
    const item = p.single ? track(p.single, 'Vida Loka, Pt. 1') : p.index >= 0 ? TRACKS[p.index] : null
    if (path === '/me/player/currently-playing') {
      if (!item) return reply(204)
      const pos = p.position + (p.playing ? clock.v - p.at : 0)
      return reply(200, { is_playing: p.playing, progress_ms: pos, context: p.context ? { uri: p.context } : null, item })
    }
    if (path === '/me/player/devices') return reply(200, { devices: [{ id: 'pc-1', type: 'Computer', is_active: false }] })
    if (path.startsWith('/me/player/play?device_id=pc-1') && init.method === 'PUT') {
      const b = JSON.parse(init.body ?? '{}') as { context_uri?: string; offset?: { uri: string }; uris?: string[] }
      p.single = b.uris ? b.uris[0].split(':')[2] : null
      p.context = b.context_uri ?? null
      p.index = b.context_uri ? Math.max(0, TRACKS.findIndex((t) => t.uri === b.offset?.uri)) : -1
      Object.assign(p, { playing: true, position: 0, at: clock.v })
      return reply(204)
    }
    if (path === '/me/player/pause' && init.method === 'PUT') { p.position += clock.v - p.at; Object.assign(p, { playing: false, at: clock.v }); return reply(204) }
    if (path === '/me/player/play' && init.method === 'PUT') { Object.assign(p, { playing: true, at: clock.v }); return reply(204) }
    if (path === '/me/player/next' && init.method === 'POST') { p.index = Math.min(TRACKS.length - 1, p.index + 1); Object.assign(p, { position: 0, at: clock.v }); return reply(204) }
    if (path === '/me/player/previous' && init.method === 'POST') { p.index = Math.max(0, p.index - 1); Object.assign(p, { position: 0, at: clock.v }); return reply(204) }
    if (path === '/me/playlists?limit=50') {
      return reply(200, { items: [{ id: MINE, name: 'Para jogar', items: { total: 3 }, owner: { display_name: 'João' } }, { id: EDITORIAL, name: 'Daily Mix 1', owner: { display_name: 'Spotify' } }], next: null })
    }
    if (path === `/playlists/${MINE}/items?limit=50`) return reply(200, { items: TRACKS.map((t) => ({ item: t })), next: null })
    if (path === `/playlists/${EDITORIAL}/items?limit=50`) return reply(404, { error: { status: 404, message: 'Resource not found' } })
    if (path.startsWith('/search?')) {
      const q = new URL(url).searchParams.get('q')
      return reply(200, { tracks: { items: q === 'vida loka' ? [track(SEARCH_TRACK, 'Vida Loka, Pt. 1')] : [] }, playlists: { items: [] } })
    }
    return reply(404, { error: { status: 404, message: `Sem rota: ${path}` } })
  }
  return { s, http }
}

function memStore(): SecretStore {
  const files = new Map<string, Buffer>()
  return { isAvailable: () => true, write: (n, d) => { files.set(n, d) }, read: (n) => files.get(n) ?? null, remove: (n) => { files.delete(n) } }
}
const cipher: Cipher = { isAvailable: () => true, encrypt: (s) => Buffer.from(s, 'utf8'), decrypt: (b) => Buffer.from(b).toString('utf8') }
// setImmediate e não setTimeout(0): no Windows cada setTimeout leva até 15 ms e o teste passava dos 5 s
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)) }

function app() {
  const clock = { v: 1_800_000_000_000 }
  const spotify = fakeSpotify(clock)
  const store = memStore()
  store.write('spotify-token.bin', cipher.encrypt(JSON.stringify({
    access: 'A0', refresh: 'R0', expiresAt: clock.v + 3_600_000, clientId: CLIENT,
    scope: 'user-read-currently-playing user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative'
  })))
  const sp = createSpotify({ http: spotify.http, store, cipher, openExternal: vi.fn(), now: () => clock.v, wait: async () => undefined })
  /** a barra de cima (de 1,5 em 1,5 s) e o overlay (de 1 em 1 s) pedem o estado durante `secs` segundos */
  const islands = async (secs: number) => {
    for (let i = 0; i < secs; i++) {
      clock.v += 1000
      sp.state()
      sp.state()
      await flush()
    }
    return sp.state()
  }
  const count = (prefix: string) => spotify.s.requests.filter((r) => r.startsWith(prefix)).length
  return { clock, sp, s: spotify.s, islands, count }
}

afterEach(() => { vi.useRealTimers() })

describe('Spotify como utilizador: barra de cima e overlay', () => {
  it('abrir playlists, tocar, pausa, seguinte, pesquisar e tocar uma música', async () => {
    const { sp, s, islands } = app()
    expect(await islands(2)).toBeNull()

    const lib = await sp.playlists()
    expect(lib).toMatchObject({ state: 'ok', playlists: [{ name: 'Para jogar', tracks: 3 }, { name: 'Daily Mix 1' }] })
    // entrar numa playlist minha mostra as músicas
    expect(await sp.playlistTracks(MINE)).toMatchObject({ state: 'ok', tracks: [{ name: 'Midnight Drive' }, { name: 'Overclocked' }, { name: 'Boss Fight' }] })
    // uma Daily Mix do Spotify: a ilha recebe o erro dele, em vez de uma lista vazia
    expect(await sp.playlistTracks(EDITORIAL)).toEqual({ state: 'error', status: 404, detail: 'Resource not found' })

    // tocar a partir da 2.ª música
    expect(await sp.play({ playlistUri: `spotify:playlist:${MINE}`, trackUri: TRACKS[1].uri })).toBe('ok')
    expect(await islands(2)).toMatchObject({ title: 'Overclocked', playing: true, contextUri: `spotify:playlist:${MINE}`, itemUri: TRACKS[1].uri })

    // pausa: a ilha muda logo e o Spotify confirma na leitura seguinte
    await sp.control('toggle')
    expect(sp.state()?.playing).toBe(false)
    expect(s.player.playing).toBe(false)
    expect(await islands(3)).toMatchObject({ title: 'Overclocked', playing: false })
    await sp.control('toggle')
    await sp.control('next')
    expect(await islands(3)).toMatchObject({ title: 'Boss Fight', playing: true })
    await sp.control('previous')
    expect(await islands(3)).toMatchObject({ title: 'Overclocked' })

    // pesquisa e toca uma música sozinha
    const found = await sp.search('vida loka')
    expect(found).toMatchObject({ state: 'ok', tracks: [{ name: 'Vida Loka, Pt. 1' }] })
    expect(await sp.play({ playlistUri: null, trackUri: `spotify:track:${SEARCH_TRACK}` })).toBe('ok')
    expect(await islands(3)).toMatchObject({ title: 'Vida Loka, Pt. 1', playing: true, contextUri: null })
  })

  it('pede pouco ao Spotify: com as duas ilhas abertas, no máximo uma leitura de 5 em 5 s a tocar e de 15 em 15 s parado', async () => {
    const { sp, islands, count, s } = app()
    await islands(60)
    // nada a tocar: 1 leitura logo ao abrir e depois de 15 em 15 s
    expect(count('GET /me/player/currently-playing')).toBeLessThanOrEqual(5)
    await sp.play({ playlistUri: `spotify:playlist:${MINE}` })
    s.requests.length = 0
    await islands(60)
    expect(count('GET /me/player/currently-playing')).toBeLessThanOrEqual(13)
    expect(count('GET /me/player/currently-playing')).toBeGreaterThanOrEqual(10)
  })

  it('ao fim de uma hora o login renova-se uma só vez, mesmo com tudo a pedir ao mesmo tempo', async () => {
    const { clock, sp, s, islands } = app()
    await sp.play({ playlistUri: `spotify:playlist:${MINE}` })
    expect(await islands(2)).toMatchObject({ title: 'Midnight Drive' })
    clock.v += 61 * 60_000
    // a barra de cima, o overlay, a lista e a pesquisa ao mesmo tempo
    const [lib, found, tracks] = await Promise.all([sp.playlists(), sp.search('vida loka'), sp.playlistTracks(MINE), Promise.resolve(sp.state())])
    expect(s.refreshes).toBe(1)
    expect(lib).toMatchObject({ state: 'ok' })
    expect(found).toMatchObject({ state: 'ok', tracks: [{ name: 'Vida Loka, Pt. 1' }] })
    expect(tracks).toMatchObject({ state: 'ok' })
    expect(await islands(6)).toMatchObject({ playing: true })
    // e mais duas horas: continua a funcionar, sempre com o refresh token novo
    for (let h = 0; h < 2; h++) {
      clock.v += 61 * 60_000
      expect(await islands(6)).toMatchObject({ playing: true })
    }
    expect(s.refreshes).toBe(3)
    expect(sp.canBrowse()).toBe(true)
  })

  it('um 401 a meio (token revogado pelo Spotify) renova o login e repete o pedido', async () => {
    const { sp, s } = app()
    s.access.clear()
    expect(await sp.search('vida loka')).toMatchObject({ state: 'ok' })
    expect(s.refreshes).toBe(1)
  })

  it('quota esgotada: a ilha diz até quando, não insiste, e volta sozinha', async () => {
    const { clock, sp, s, islands } = app()
    await sp.play({ playlistUri: `spotify:playlist:${MINE}` })
    await islands(2)
    s.quotaUntil = clock.v + 30 * 60_000
    const m = await islands(6)
    // fica a última música, com a hora a que o Spotify volta a responder
    expect(m).toMatchObject({ title: 'Midnight Drive' })
    expect(m?.limitedUntil).toBeGreaterThanOrEqual(s.quotaUntil - 1000)
    const before = s.requests.length
    expect(await sp.search('boss')).toMatchObject({ state: 'offline', status: 429 })
    expect(await sp.playlistTracks(MINE)).toMatchObject({ state: 'error', status: 429 })
    expect(await sp.play({ playlistUri: `spotify:playlist:${MINE}` })).toBe('limited')
    await sp.control('next')
    await islands(120)
    // nenhum pedido enquanto o Spotify disser para esperar
    expect(s.requests.length).toBe(before)
    clock.v = s.quotaUntil + 1000
    const back = await islands(2)
    expect(back?.limitedUntil).toBeUndefined()
    expect(await sp.search('vida loka')).toMatchObject({ state: 'ok' })
  })

  it('um pedido pendurado não deixa a ilha parada', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], now: 0 })
    const { clock, sp, s, count } = app()
    await sp.play({ playlistUri: `spotify:playlist:${MINE}` })
    s.hangNext = true
    clock.v += 20_000
    sp.state()
    await vi.advanceTimersByTimeAsync(0)
    expect(count('GET /me/player/currently-playing')).toBe(1)
    // passados 10 s o pedido é cancelado e a leitura seguinte já sai
    await vi.advanceTimersByTimeAsync(10_000)
    clock.v += 20_000
    sp.state()
    await vi.advanceTimersByTimeAsync(0)
    expect(count('GET /me/player/currently-playing')).toBe(2)
    expect(sp.state()).toMatchObject({ title: 'Midnight Drive' })
  })

  it('login revogado: a ilha esvazia e Definições pede para ligar outra vez', async () => {
    const { clock, sp, s, islands } = app()
    s.revoked = true
    clock.v += 61 * 60_000
    expect(await islands(2)).toBeNull()
    expect(sp.canBrowse()).toBe(false)
    expect(await sp.search('vida loka')).toEqual({ state: 'reconnect' })
    expect(await sp.playlists()).toEqual({ state: 'reconnect' })
    expect(await sp.play({ playlistUri: `spotify:playlist:${MINE}` })).toBe('reconnect')
  })
})
