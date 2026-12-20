import { createHash, randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { MediaCommand, MediaState } from '../../shared/api'
import type { Cipher, SecretStore } from '../secrets'

/**
 * Spotify pela API oficial (Authorization Code com PKCE, sem segredo no código).
 * O Client ID é do próprio utilizador (app criada em developer.spotify.com, que pede Premium);
 * os tokens ficam cifrados neste PC. Redirect: http://127.0.0.1:43821/callback (com PKCE o
 * Spotify aceita qualquer porta de loopback com o mesmo caminho).
 */
export const SPOTIFY_REDIRECT_PORT = 43821
export const SPOTIFY_REDIRECT_PATH = '/callback'
export const SPOTIFY_REDIRECT = `http://127.0.0.1:${SPOTIFY_REDIRECT_PORT}${SPOTIFY_REDIRECT_PATH}`
const SCOPES = 'user-read-currently-playing user-read-playback-state user-modify-playback-state'
const TOKEN_FILE = 'spotify-token.bin'
const AUTH = 'https://accounts.spotify.com'
const API = 'https://api.spotify.com/v1'

export const isSpotifyClientId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{32}$/i.test(s.trim())

export interface SpotifyTokens { access: string; refresh: string; expiresAt: number; clientId: string }

type Http = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; text?(): Promise<string> }>

export interface SpotifyDeps {
  http: Http
  store: SecretStore
  cipher: Cipher
  openExternal(url: string): Promise<void> | void
  now(): number
  /** servidor de loopback para o regresso do login (injetável nos testes) */
  listen?(onRequest: (path: string, query: URLSearchParams) => { status: number; html: string }): Promise<{ port: number; close(): void }>
}

const b64url = (b: Buffer): string => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export function pkcePair(): { verifier: string; challenge: string } {
  const verifier = b64url(randomBytes(64))
  return { verifier, challenge: b64url(createHash('sha256').update(verifier).digest()) }
}

const page = (msg: string): string =>
  `<!doctype html><meta charset="utf-8"><title>Achievement Gambit</title><body style="font-family:system-ui;background:#1A1C22;color:#E6E8EE;display:grid;place-items:center;height:100vh;margin:0"><p style="font-size:18px">${msg}</p></body>`

function defaultListen(onRequest: (path: string, query: URLSearchParams) => { status: number; html: string }): Promise<{ port: number; close(): void }> {
  const tryPort = (port: number): Promise<{ port: number; close(): void }> =>
    new Promise((resolve, reject) => {
      const srv: Server = createServer((req, res) => {
        const u = new URL(req.url ?? '/', 'http://127.0.0.1')
        const r = onRequest(u.pathname, u.searchParams)
        res.writeHead(r.status, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(r.html)
      })
      srv.once('error', reject)
      srv.listen(port, '127.0.0.1', () => {
        const addr = srv.address()
        resolve({ port: typeof addr === 'object' && addr ? addr.port : port, close: () => srv.close() })
      })
    })
  return tryPort(SPOTIFY_REDIRECT_PORT).catch(() => tryPort(0))
}

export function loadSpotifyTokens(store: SecretStore, cipher: Cipher): SpotifyTokens | null {
  if (!cipher.isAvailable()) return null
  const raw = store.read(TOKEN_FILE)
  if (!raw) return null
  try {
    const t = JSON.parse(cipher.decrypt(raw)) as SpotifyTokens
    return t && typeof t.access === 'string' && typeof t.refresh === 'string' && isSpotifyClientId(t.clientId) ? t : null
  } catch {
    return null
  }
}

export interface Spotify {
  /** abre o login no navegador e espera pelo regresso (até 5 min) */
  connect(clientId: string): Promise<{ ok: boolean; error?: string }>
  disconnect(): void
  connected(): boolean
  state(): MediaState | null
  control(cmd: MediaCommand): Promise<void>
}

const LOGIN_TIMEOUT_MS = 5 * 60_000
const POLL_MS = 1500

export function createSpotify(deps: SpotifyDeps): Spotify {
  let tokens = loadSpotifyTokens(deps.store, deps.cipher)
  let current: MediaState | null = null
  let lastPoll = 0
  let polling = false
  let pending: Promise<{ ok: boolean; error?: string }> | null = null

  const save = (t: SpotifyTokens): void => {
    tokens = t
    if (deps.cipher.isAvailable() && deps.store.isAvailable()) deps.store.write(TOKEN_FILE, deps.cipher.encrypt(JSON.stringify(t)))
  }

  async function tokenRequest(body: Record<string, string>): Promise<{ access_token: string; refresh_token?: string; expires_in: number } | null> {
    const r = await deps.http(`${AUTH}/api/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body).toString()
    })
    if (!r.ok) return null
    const j = (await r.json()) as { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown }
    return typeof j.access_token === 'string' && typeof j.expires_in === 'number'
      ? { access_token: j.access_token, refresh_token: typeof j.refresh_token === 'string' ? j.refresh_token : undefined, expires_in: j.expires_in }
      : null
  }

  async function access(): Promise<string | null> {
    if (!tokens) return null
    if (deps.now() < tokens.expiresAt - 30_000) return tokens.access
    const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: tokens.refresh, client_id: tokens.clientId }).catch(() => null)
    if (!t) return null
    save({ ...tokens, access: t.access_token, refresh: t.refresh_token ?? tokens.refresh, expiresAt: deps.now() + t.expires_in * 1000 })
    return tokens.access
  }

  async function poll(): Promise<void> {
    if (polling) return
    polling = true
    try {
      const a = await access()
      if (!a) { current = null; return }
      const r = await deps.http(`${API}/me/player/currently-playing`, { headers: { Authorization: `Bearer ${a}` } })
      if (r.status === 204 || !r.ok) { current = null; return }
      current = parseCurrentlyPlaying(await r.json(), deps.now())
    } catch {
      // sem rede: fica o último estado
    } finally {
      polling = false
    }
  }

  return {
    connect(clientId) {
      if (pending) return pending
      const id = clientId.trim()
      if (!isSpotifyClientId(id)) return Promise.resolve({ ok: false, error: 'O Client ID tem 32 letras e números.' })
      pending = new Promise<{ ok: boolean; error?: string }>((resolve) => {
        const { verifier, challenge } = pkcePair()
        const stateTok = b64url(randomBytes(16))
        let done = false
        let server: { port: number; close(): void } | null = null
        const finish = (r: { ok: boolean; error?: string }): void => {
          if (done) return
          done = true
          clearTimeout(timer)
          setTimeout(() => server?.close(), 500)
          pending = null
          resolve(r)
        }
        const timer = setTimeout(() => finish({ ok: false, error: 'O login no Spotify não foi concluído a tempo.' }), LOGIN_TIMEOUT_MS)
        const listen = deps.listen ?? defaultListen
        void listen((path, q) => {
          if (path !== SPOTIFY_REDIRECT_PATH) return { status: 404, html: page('Página não encontrada.') }
          if (q.get('state') !== stateTok) return { status: 400, html: page('Pedido inválido.') }
          const code = q.get('code')
          if (!code) {
            finish({ ok: false, error: q.get('error') === 'access_denied' ? 'Cancelaste o acesso no Spotify.' : 'O Spotify não devolveu autorização.' })
            return { status: 200, html: page('Não foi ligado. Podes fechar esta janela.') }
          }
          const redirect = `http://127.0.0.1:${server?.port ?? SPOTIFY_REDIRECT_PORT}${SPOTIFY_REDIRECT_PATH}`
          void tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirect, client_id: id, code_verifier: verifier })
            .then((t) => {
              if (!t || !t.refresh_token) return finish({ ok: false, error: 'O Spotify recusou a ligação. Confirma o Redirect URI e se a tua conta está na lista de utilizadores da app.' })
              save({ access: t.access_token, refresh: t.refresh_token, expiresAt: deps.now() + t.expires_in * 1000, clientId: id })
              finish({ ok: true })
            })
            .catch(() => finish({ ok: false, error: 'Sem ligação ao Spotify.' }))
          return { status: 200, html: page('Spotify ligado ao Achievement Gambit. Podes fechar esta janela.') }
        })
          .then((srv) => {
            server = srv
            const redirect = `http://127.0.0.1:${srv.port}${SPOTIFY_REDIRECT_PATH}`
            const url = `${AUTH}/authorize?` + new URLSearchParams({
              client_id: id, response_type: 'code', redirect_uri: redirect, code_challenge_method: 'S256', code_challenge: challenge, scope: SCOPES, state: stateTok
            }).toString()
            void deps.openExternal(url)
          })
          .catch(() => finish({ ok: false, error: 'Não foi possível abrir a porta local para o regresso do login.' }))
      })
      return pending
    },
    disconnect() {
      tokens = null
      current = null
      deps.store.remove(TOKEN_FILE)
    },
    connected: () => tokens !== null,
    state() {
      if (tokens && deps.now() - lastPoll >= POLL_MS) { lastPoll = deps.now(); void poll() }
      return current
    },
    async control(cmd) {
      const a = await access()
      if (!a) return
      const [method, path] = cmd === 'next' ? ['POST', 'next'] : cmd === 'previous' ? ['POST', 'previous'] : current?.playing ? ['PUT', 'pause'] : ['PUT', 'play']
      if (cmd === 'toggle' && current) current = { ...current, playing: !current.playing }
      await deps.http(`${API}/me/player/${path}`, { method, headers: { Authorization: `Bearer ${a}` } }).catch(() => undefined)
      lastPoll = 0
    }
  }
}

/** Resposta de /me/player/currently-playing → estado da ilha (só músicas e episódios com nome). */
export function parseCurrentlyPlaying(j: unknown, now: number): MediaState | null {
  if (!j || typeof j !== 'object') return null
  const o = j as { is_playing?: unknown; progress_ms?: unknown; item?: { name?: unknown; duration_ms?: unknown; artists?: { name?: unknown }[]; album?: { name?: unknown; images?: { url?: unknown; width?: unknown }[] }; show?: { name?: unknown; images?: { url?: unknown }[] } } | null }
  const it = o.item
  if (!it || typeof it.name !== 'string' || !it.name) return null
  const artists = Array.isArray(it.artists) ? it.artists.map((a) => (typeof a?.name === 'string' ? a.name : '')).filter(Boolean).join(', ') : ''
  const imgs = it.album?.images ?? it.show?.images ?? []
  // a imagem mais pequena chega para a ilha
  const img = [...imgs].reverse().find((i) => typeof i?.url === 'string' && /^https:\/\/i\.scdn\.co\//.test(i.url as string))
  const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
  return {
    source: 'spotify',
    app: 'Spotify',
    title: it.name,
    artist: artists || (typeof it.show?.name === 'string' ? it.show.name : ''),
    album: typeof it.album?.name === 'string' ? it.album.name : '',
    playing: o.is_playing === true,
    position: Math.floor(n(o.progress_ms) / 1000),
    duration: Math.floor(n(it.duration_ms) / 1000),
    updatedAt: now,
    cover: img ? (img.url as string) : null
  }
}
