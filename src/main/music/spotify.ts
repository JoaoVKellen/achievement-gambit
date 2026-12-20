import { createHash, randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { MediaCommand, MediaState, MusicLibrary, MusicPlaylist, MusicSearch, MusicTrack, PlayResult } from '../../shared/api'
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
const SCOPES = 'user-read-currently-playing user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative'
/** permissão que as playlists da ilha pedem (contas ligadas antes da 0.10.9 não a têm) */
const PLAYLIST_SCOPE = 'playlist-read-private'
const TOKEN_FILE = 'spotify-token.bin'
const AUTH = 'https://accounts.spotify.com'
const API = 'https://api.spotify.com/v1'

export const isSpotifyClientId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{32}$/i.test(s.trim())

export interface SpotifyTokens { access: string; refresh: string; expiresAt: number; clientId: string; /** permissões dadas (vazio nas contas ligadas antes das playlists) */ scope?: string }

type Http = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; text?(): Promise<string> }>

export interface SpotifyDeps {
  http: Http
  store: SecretStore
  cipher: Cipher
  openExternal(url: string): Promise<void> | void
  now(): number
  /** espera entre tentativas, ao abrir o Spotify (injetável nos testes) */
  wait?(ms: number): Promise<void>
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
  /** a conta deu a permissão das playlists (as ligadas antes têm de ligar outra vez) */
  canBrowse(): boolean
  /** as playlists da conta (guardadas 2 min) */
  playlists(): Promise<MusicLibrary>
  /** as músicas de uma playlist (até 100) */
  playlistTracks(id: string): Promise<MusicTrack[]>
  /** procura músicas e playlists em todo o Spotify (até 10 de cada, o máximo desde fev. 2026) */
  search(query: string): Promise<MusicSearch>
  /**
   * Põe uma playlist a tocar (a partir de uma música, se vier); sem playlist, toca só a música.
   * Sem nenhum Spotify aberto, chama launch() para abrir o do PC e toca assim que ele aparece na conta (até ~15 s).
   */
  play(target: { playlistUri: string | null; trackUri?: string | null }, launch?: () => Promise<unknown>): Promise<PlayResult>
}

const LIBRARY_TTL_MS = 2 * 60_000
const MAX_PLAYLISTS = 200
const LAUNCH_TRIES = 10
const LAUNCH_STEP_MS = 1500

const LOGIN_TIMEOUT_MS = 5 * 60_000
const POLL_MS = 1500

export function createSpotify(deps: SpotifyDeps): Spotify {
  let tokens = loadSpotifyTokens(deps.store, deps.cipher)
  let current: MediaState | null = null
  let lastPoll = 0
  let polling = false
  let pending: Promise<{ ok: boolean; error?: string }> | null = null

  let library: { at: number; value: MusicLibrary & { state: 'ok' } } | null = null
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const auth = (a: string): Record<string, string> => ({ Authorization: `Bearer ${a}` })

  const save = (t: SpotifyTokens): void => {
    tokens = t
    if (deps.cipher.isAvailable() && deps.store.isAvailable()) deps.store.write(TOKEN_FILE, deps.cipher.encrypt(JSON.stringify(t)))
  }

  async function tokenRequest(body: Record<string, string>): Promise<{ access_token: string; refresh_token?: string; expires_in: number; scope?: string } | null> {
    const r = await deps.http(`${AUTH}/api/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body).toString()
    })
    if (!r.ok) return null
    const j = (await r.json()) as { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown; scope?: unknown }
    return typeof j.access_token === 'string' && typeof j.expires_in === 'number'
      ? {
          access_token: j.access_token, refresh_token: typeof j.refresh_token === 'string' ? j.refresh_token : undefined, expires_in: j.expires_in,
          scope: typeof j.scope === 'string' ? j.scope : undefined
        }
      : null
  }

  async function access(): Promise<string | null> {
    if (!tokens) return null
    if (deps.now() < tokens.expiresAt - 30_000) return tokens.access
    const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: tokens.refresh, client_id: tokens.clientId }).catch(() => null)
    if (!t) return null
    save({ ...tokens, access: t.access_token, refresh: t.refresh_token ?? tokens.refresh, expiresAt: deps.now() + t.expires_in * 1000, scope: t.scope ?? tokens.scope })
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
              library = null
              save({ access: t.access_token, refresh: t.refresh_token, expiresAt: deps.now() + t.expires_in * 1000, clientId: id, scope: t.scope ?? SCOPES })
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
      library = null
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
    },
    canBrowse: () => !!tokens && (tokens.scope ?? '').split(/\s+/).includes(PLAYLIST_SCOPE),
    async playlists() {
      if (!tokens) return { state: 'windows' }
      if (!(tokens.scope ?? '').split(/\s+/).includes(PLAYLIST_SCOPE)) return { state: 'reconnect' }
      if (library && deps.now() - library.at < LIBRARY_TTL_MS) return library.value
      const a = await access()
      if (!a) return { state: 'offline' }
      const out: MusicPlaylist[] = []
      let url: string | null = `${API}/me/playlists?limit=50`
      try {
        while (url && out.length < MAX_PLAYLISTS) {
          const r = await deps.http(url, { headers: auth(a) })
          if (r.status === 401 || r.status === 403) return { state: 'reconnect' }
          if (!r.ok) return library?.value ?? { state: 'offline' }
          const j = (await r.json()) as { items?: unknown[]; next?: unknown }
          for (const it of Array.isArray(j.items) ? j.items : []) {
            const p = parsePlaylist(it)
            if (p && !out.some((x) => x.id === p.id)) out.push(p)
          }
          url = typeof j.next === 'string' && j.next.startsWith(`${API}/`) ? j.next : null
        }
      } catch {
        return library?.value ?? { state: 'offline' }
      }
      library = { at: deps.now(), value: { state: 'ok', playlists: out.slice(0, MAX_PLAYLISTS) } }
      return library.value
    },
    async playlistTracks(id) {
      const a = await access()
      if (!a || !isSpotifyId(id)) return []
      try {
        const r = await deps.http(`${API}/playlists/${id}/items?limit=100&additional_types=track,episode`, { headers: auth(a) })
        if (!r.ok) return []
        const j = (await r.json()) as { items?: unknown[] }
        return (Array.isArray(j.items) ? j.items : []).map(parsePlaylistItem).filter((x): x is MusicTrack => x !== null)
      } catch {
        return []
      }
    },
    async search(query) {
      const q = query.trim().slice(0, 100)
      if (!tokens) return { state: 'windows' }
      if (!q) return { state: 'ok', tracks: [], playlists: [] }
      const a = await access()
      if (!a) return { state: 'offline' }
      try {
        const r = await deps.http(`${API}/search?${new URLSearchParams({ q, type: 'track,playlist', limit: '10', market: 'from_token' }).toString()}`, { headers: auth(a) })
        if (r.status === 401) return { state: 'reconnect' }
        if (!r.ok) return { state: 'offline' }
        const j = (await r.json()) as { tracks?: { items?: unknown[] }; playlists?: { items?: unknown[] } }
        const tracks = (Array.isArray(j.tracks?.items) ? j.tracks!.items! : []).map((t) => parseTrack(t)).filter((x): x is MusicTrack => x !== null)
        const playlists: MusicPlaylist[] = []
        for (const it of Array.isArray(j.playlists?.items) ? j.playlists!.items! : []) {
          const p = parsePlaylist(it)
          if (p && !playlists.some((x) => x.id === p.id)) playlists.push(p)
        }
        return { state: 'ok', tracks: tracks.slice(0, 10), playlists: playlists.slice(0, 10) }
      } catch {
        return { state: 'offline' }
      }
    },
    async play(target, launch) {
      const ctx = target.playlistUri
      if (ctx === null ? !isItemUri(target.trackUri) : !isContextUri(ctx) || (target.trackUri != null && !isItemUri(target.trackUri))) return 'failed'
      const a = await access()
      if (!a) return 'reconnect'
      const pickDevice = async (): Promise<string | null | undefined> => {
        try {
          const r = await deps.http(`${API}/me/player/devices`, { headers: auth(a) })
          if (r.status === 401) return undefined
          if (!r.ok) return null
          return chooseDevice(await r.json())
        } catch {
          return undefined
        }
      }
      const start = async (device: string): Promise<number> => {
        // com playlist: a playlist a partir da música; sem playlist: só a música
        const body: Record<string, unknown> = ctx ? { context_uri: ctx } : { uris: [target.trackUri] }
        if (ctx && target.trackUri) body.offset = { uri: target.trackUri }
        try {
          const r = await deps.http(`${API}/me/player/play?device_id=${encodeURIComponent(device)}`, {
            method: 'PUT', headers: { ...auth(a), 'Content-Type': 'application/json' }, body: JSON.stringify(body)
          })
          return r.status
        } catch {
          return 0
        }
      }
      let device = await pickDevice()
      if (device === undefined) return 'failed'
      let launched = false
      if (!device && launch) {
        launched = true
        await launch()
        for (let i = 0; i < LAUNCH_TRIES && !device; i++) {
          await wait(LAUNCH_STEP_MS)
          device = (await pickDevice()) ?? null
        }
      }
      if (!device) return 'no-device'
      let status = await start(device)
      // o Spotify acabado de abrir às vezes ainda não aceita o pedido: mais uma tentativa
      if (launched && status === 404) { await wait(LAUNCH_STEP_MS); status = await start(device) }
      if (status >= 200 && status < 300) { lastPoll = 0; return 'ok' }
      if (status === 403) return 'premium'
      if (status === 404) return 'no-device'
      if (status === 401) return 'reconnect'
      return 'failed'
    }
  }
}

const SPOTIFY_ID = /^[0-9A-Za-z]{22}$/
export const isSpotifyId = (s: unknown): s is string => typeof s === 'string' && SPOTIFY_ID.test(s)
/** spotify:playlist:… (ou álbum, artista, podcast): o que se põe a tocar */
export const isContextUri = (s: unknown): s is string => typeof s === 'string' && /^spotify:(playlist|album|artist|show):[0-9A-Za-z]{22}$/.test(s)
/** spotify:track:… ou spotify:episode:… */
export const isItemUri = (s: unknown): s is string => typeof s === 'string' && /^spotify:(track|episode):[0-9A-Za-z]{22}$/.test(s)

/** Só imagens dos servidores do Spotify (a CSP do Gambit só deixa essas). */
const SPOTIFY_IMAGE = /^https:\/\/(i\.scdn\.co|mosaic\.scdn\.co|image-cdn-[a-z]+\.spotifycdn\.com)\//
function smallestImage(imgs: unknown): string | null {
  if (!Array.isArray(imgs)) return null
  const ok = imgs.filter((i): i is { url: string; width?: unknown } => !!i && typeof (i as { url?: unknown }).url === 'string' && SPOTIFY_IMAGE.test((i as { url: string }).url))
  if (!ok.length) return null
  // a mais pequena que ainda tenha pelo menos 60 px; sem larguras, a última (o Spotify ordena da maior para a menor)
  const sized = ok.filter((i) => typeof i.width === 'number') as { url: string; width: number }[]
  if (sized.length) return [...sized].sort((x, y) => x.width - y.width).find((i) => i.width >= 60)?.url ?? sized[sized.length - 1].url
  return ok[ok.length - 1].url
}

/** Uma playlist de /me/playlists (desde fev. 2026 o total vem em items, antes em tracks). */
export function parsePlaylist(j: unknown): MusicPlaylist | null {
  if (!j || typeof j !== 'object') return null
  const o = j as { id?: unknown; uri?: unknown; name?: unknown; images?: unknown; items?: { total?: unknown } | null; tracks?: { total?: unknown } | null; collaborative?: unknown; owner?: { display_name?: unknown } | null }
  if (!isSpotifyId(o.id) || typeof o.name !== 'string') return null
  const uri = `spotify:playlist:${o.id}`
  if (typeof o.uri === 'string' && o.uri !== uri) return null
  const total = o.items?.total ?? o.tracks?.total
  return {
    id: o.id,
    uri,
    name: o.name.trim() || 'Sem nome',
    cover: smallestImage(o.images),
    tracks: typeof total === 'number' && Number.isFinite(total) && total >= 0 ? total : null,
    collaborative: o.collaborative === true,
    owner: typeof o.owner?.display_name === 'string' ? o.owner.display_name : ''
  }
}

/** Uma entrada de /playlists/{id}/items (desde fev. 2026 a faixa vem em item, antes em track). */
export function parsePlaylistItem(j: unknown): MusicTrack | null {
  if (!j || typeof j !== 'object') return null
  const o = j as { item?: unknown; track?: unknown; is_local?: unknown }
  if (o.is_local === true) return null
  return parseTrack(o.item ?? o.track, false)
}

/** Uma música (ou episódio) do Spotify; com withCover, junta a capa do álbum (resultados da pesquisa). */
export function parseTrack(j: unknown, withCover = true): MusicTrack | null {
  const it = j as { uri?: unknown; name?: unknown; duration_ms?: unknown; artists?: { name?: unknown }[]; show?: { name?: unknown; images?: unknown }; album?: { images?: unknown }; images?: unknown } | null | undefined
  if (!it || typeof it !== 'object' || !isItemUri(it.uri) || typeof it.name !== 'string' || !it.name) return null
  const artists = Array.isArray(it.artists) ? it.artists.map((a) => (typeof a?.name === 'string' ? a.name : '')).filter(Boolean).join(', ') : ''
  const ms = typeof it.duration_ms === 'number' && Number.isFinite(it.duration_ms) && it.duration_ms > 0 ? it.duration_ms : 0
  const t: MusicTrack = { uri: it.uri, name: it.name, artist: artists || (typeof it.show?.name === 'string' ? it.show.name : ''), duration: Math.round(ms / 1000) }
  if (withCover) t.cover = smallestImage(it.album?.images ?? it.images ?? it.show?.images)
  return t
}

/** Escolhe onde tocar: o aparelho ativo; senão o do PC; senão o primeiro que aceite comandos. */
export function chooseDevice(j: unknown): string | null {
  const list = (j && typeof j === 'object' && Array.isArray((j as { devices?: unknown }).devices) ? (j as { devices: unknown[] }).devices : [])
    .filter((d): d is { id: string; is_active?: unknown; is_restricted?: unknown; type?: unknown } => !!d && typeof (d as { id?: unknown }).id === 'string' && (d as { id: string }).id !== '')
    .filter((d) => d.is_restricted !== true)
  const pick = list.find((d) => d.is_active === true) ?? list.find((d) => typeof d.type === 'string' && d.type.toLowerCase() === 'computer') ?? list[0]
  return pick ? pick.id : null
}

/** Resposta de /me/player/currently-playing → estado da ilha (só músicas e episódios com nome). */
export function parseCurrentlyPlaying(j: unknown, now: number): MediaState | null {
  if (!j || typeof j !== 'object') return null
  const o = j as { is_playing?: unknown; progress_ms?: unknown; context?: { uri?: unknown } | null; item?: { uri?: unknown; name?: unknown; duration_ms?: unknown; artists?: { name?: unknown }[]; album?: { name?: unknown; images?: { url?: unknown; width?: unknown }[] }; show?: { name?: unknown; images?: { url?: unknown }[] } } | null }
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
    cover: img ? (img.url as string) : null,
    contextUri: isContextUri(o.context?.uri) ? o.context.uri : null,
    itemUri: isItemUri(it.uri) ? it.uri : null
  }
}
