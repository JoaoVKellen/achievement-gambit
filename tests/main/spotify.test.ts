import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { SPOTIFY_REDIRECT, createSpotify, isSpotifyClientId, loadSpotifyTokens, parseCurrentlyPlaying, pkcePair } from '../../src/main/music/spotify'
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
      playing: true, position: 61, duration: 354, updatedAt: 1000, cover: 'https://i.scdn.co/image/64'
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
    expect(saved).toEqual({ access: 'A1', refresh: 'R1', expiresAt: 1_000 + 3_600_000, clientId: CLIENT })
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
    expect(http).toHaveBeenCalledWith('https://api.spotify.com/v1/me/player/currently-playing', { headers: { Authorization: 'Bearer A1' } })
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
    expect(http.mock.calls[1]).toEqual(['https://api.spotify.com/v1/me/player/currently-playing', { headers: { Authorization: 'Bearer A2' } }])
  })

  it('pausa, continua e muda de faixa nos endpoints certos', async () => {
    const now = { v: 10_000 }
    const calls: string[] = []
    const http = vi.fn(async (url: string, init?: { method?: string }) => {
      if (url.endsWith('currently-playing')) return res(200, playing)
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

  it('desligar apaga os tokens do PC', () => {
    const now = { v: 10_000 }
    const sp = connected(now, vi.fn(async () => res(204)))
    sp.disconnect()
    expect(sp.connected()).toBe(false)
    expect(sp.state()).toBeNull()
  })
})
