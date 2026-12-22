import { createHash, randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { MediaCommand, MediaState, MusicLibrary, MusicPlaylist, MusicSearch, MusicTrack, MusicTracks, PlayResult, SpotifyFailure } from '../../shared/api'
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

type Http = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{
  ok: boolean; status: number; json(): Promise<unknown>; text?(): Promise<string>; headers?: { get(name: string): string | null }
}>
type Resp = Awaited<ReturnType<Http>>
const isResp = (x: unknown): x is Resp => !!x && typeof x === 'object' && typeof (x as { json?: unknown }).json === 'function'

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
  playlistTracks(id: string): Promise<MusicTracks>
  /** procura músicas e playlists em todo o Spotify (até 10 de cada, o máximo desde fev. 2026) */
  search(query: string): Promise<MusicSearch>
  /**
   * Põe uma playlist a tocar (a partir de uma música, se vier); sem playlist, toca só a música.
   * Sem nenhum Spotify aberto, chama launch() para abrir o do PC e toca assim que ele aparece na conta (até ~15 s).
   */
  play(target: { playlistUri: string | null; trackUri?: string | null }, launch?: () => Promise<unknown>): Promise<PlayResult>
}

/**
 * As apps pessoais do Spotify (Personal tier) têm uma quota de pedidos por conta de programador: passada,
 * o Spotify responde 429 "QUOTA_EXCEEDED" a tudo durante o tempo do Retry-After (pode ser mais de uma hora).
 * Por isso o Gambit pede pouco: as playlists ficam guardadas 10 min e cada pesquisa 5 min.
 */
const LIBRARY_TTL_MS = 10 * 60_000
const SEARCH_TTL_MS = 5 * 60_000
const MAX_PLAYLISTS = 200
const LAUNCH_TRIES = 10
const LAUNCH_STEP_MS = 1500
/** nenhum pedido ao Spotify fica pendurado: passado isto conta como sem ligação */
const REQUEST_TIMEOUT_MS = 10_000
/** 429 sem Retry-After: espera 30 s (limite curto) ou 1 h (quota esgotada) */
const RATE_LIMIT_DEFAULT_S = 30
const QUOTA_DEFAULT_S = 3600

const LOGIN_TIMEOUT_MS = 5 * 60_000
/**
 * De quanto em quanto tempo se pergunta ao Spotify o que está a tocar: 5 s a tocar, 15 s em pausa ou
 * sem nada. Entre leituras a ilha faz andar o tempo sozinha; no fim da música e depois de um comando
 * (pausa, seguinte) lê mais cedo.
 */
const POLL_PLAYING_MS = 5000
const POLL_IDLE_MS = 15_000
const POLL_SOON_MS = 1500
/** a arrastar o volume só segue o último valor, passado este tempo sem mexer: cada pedido conta para a quota */
const VOLUME_SETTLE_MS = 300
/** o Spotify ainda devolve o volume antigo logo a seguir a mudar: até aqui vale o que o utilizador escolheu */
const VOLUME_HOLD_MS = 4000

export function createSpotify(deps: SpotifyDeps): Spotify {
  let tokens = loadSpotifyTokens(deps.store, deps.cipher)
  /** o Spotify recusou a renovação do login (revogado ou caducado): só ligando outra vez */
  let dead = false
  let refreshing: Promise<string | null> | null = null
  let current: MediaState | null = null
  let lastPoll = Number.NEGATIVE_INFINITY
  let polling = false
  let volumeSeq = 0
  let volumeSet: { value: number; until: number } | null = null
  /** 429: até esta hora não se pede nada ao Spotify (ms desde epoch) */
  let blockedUntil = 0
  let pending: Promise<{ ok: boolean; error?: string }> | null = null

  let library: { at: number; value: MusicLibrary & { state: 'ok' } } | null = null
  const searches = new Map<string, { at: number; value: MusicSearch & { state: 'ok' } }>()
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const auth = (a: string): Record<string, string> => ({ Authorization: `Bearer ${a}` })
  const blocked = (): boolean => deps.now() < blockedUntil
  const limited = (): SpotifyFailure => ({ status: 429, until: blockedUntil })

  const save = (t: SpotifyTokens): void => {
    tokens = t
    if (deps.cipher.isAvailable() && deps.store.isAvailable()) deps.store.write(TOKEN_FILE, deps.cipher.encrypt(JSON.stringify(t)))
  }

  /** Um pedido com limite de tempo: um pedido pendurado já não deixa a ilha parada. */
  function call(url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<Resp> {
    return new Promise<Resp>((resolve, reject) => {
      const ctl = new AbortController()
      const timer = setTimeout(() => { ctl.abort(); reject(new Error('timeout')) }, REQUEST_TIMEOUT_MS)
      deps.http(url, { ...init, signal: ctl.signal }).then(
        (r) => { clearTimeout(timer); resolve(r) },
        (e: unknown) => { clearTimeout(timer); reject(e instanceof Error ? e : new Error(String(e))) }
      )
    })
  }

  /**
   * O código e a mensagem de erro do Spotify ({ error: { status, message, reason } }), curta, para mostrar na ilha.
   * 429: deixa de se pedir até ao Retry-After. 401: o token de acesso deixou de valer e o próximo pedido renova-o.
   */
  async function failure(r: Resp): Promise<SpotifyFailure> {
    let detail: string | undefined
    let reason: string | undefined
    try {
      const j = (await r.json()) as { error?: { message?: unknown; reason?: unknown } | string; error_description?: unknown; reason?: unknown }
      const m = typeof j.error === 'object' ? j.error?.message : typeof j.error_description === 'string' ? j.error_description : j.error
      if (typeof m === 'string' && m.trim()) detail = m.trim().slice(0, 120)
      const why = typeof j.error === 'object' ? j.error?.reason ?? j.reason : j.reason
      if (typeof why === 'string') reason = why
    } catch {
      // corpo vazio ou não JSON
    }
    const f: SpotifyFailure = { status: r.status }
    if (r.status === 401 && tokens) tokens = { ...tokens, expiresAt: 0 }
    if (r.status === 429) {
      const ra = Number(r.headers?.get('retry-after') ?? NaN)
      const secs = Number.isFinite(ra) && ra > 0 ? ra : reason === 'QUOTA_EXCEEDED' ? QUOTA_DEFAULT_S : RATE_LIMIT_DEFAULT_S
      blockedUntil = Math.max(blockedUntil, deps.now() + secs * 1000)
      f.until = blockedUntil
      if (!detail && reason === 'QUOTA_EXCEEDED') detail = 'quota de pedidos esgotada'
    }
    if (detail) f.detail = detail
    return f
  }

  async function tokenRequest(body: Record<string, string>): Promise<{ status: number; token: { access_token: string; refresh_token?: string; expires_in: number; scope?: string } | null }> {
    const r = await call(`${AUTH}/api/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body).toString()
    })
    if (!r.ok) return { status: r.status, token: null }
    const j = (await r.json()) as { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown; scope?: unknown }
    return {
      status: r.status,
      token: typeof j.access_token === 'string' && typeof j.expires_in === 'number'
        ? {
            access_token: j.access_token, refresh_token: typeof j.refresh_token === 'string' ? j.refresh_token : undefined, expires_in: j.expires_in,
            scope: typeof j.scope === 'string' ? j.scope : undefined
          }
        : null
    }
  }

  /**
   * O token de acesso, renovado quando falta menos de 1 min. Uma renovação de cada vez: o Spotify troca o
   * refresh token a cada renovação, e duas ao mesmo tempo com o mesmo deixavam o login inválido.
   */
  async function access(): Promise<string | null> {
    if (!tokens || dead) return null
    if (deps.now() < tokens.expiresAt - 60_000) return tokens.access
    if (!refreshing) refreshing = refresh().finally(() => { refreshing = null })
    return refreshing
  }

  async function refresh(): Promise<string | null> {
    const t0 = tokens
    if (!t0) return null
    const r = await tokenRequest({ grant_type: 'refresh_token', refresh_token: t0.refresh, client_id: t0.clientId }).catch(() => null)
    if (!r) return null
    // 400 invalid_grant: o login foi revogado ou caducou; não adianta repetir
    if (r.status === 400 || r.status === 401) { dead = true; current = null; return null }
    if (!r.token) return null
    // desligou ou ligou outra vez entretanto: fica a ligação nova. Só a identidade do login conta,
    // porque um 401 noutro pedido só marca o token de acesso como velho (não é outra ligação), e
    // perder aqui o refresh token novo que o Spotify acabou de dar deixava o login inválido.
    if (!tokens || tokens.refresh !== t0.refresh || tokens.clientId !== t0.clientId) return tokens ? tokens.access : null
    const t = r.token
    const cur = tokens
    save({ ...cur, access: t.access_token, refresh: t.refresh_token ?? cur.refresh, expiresAt: deps.now() + t.expires_in * 1000, scope: t.scope ?? cur.scope })
    return t.access_token
  }

  /** GET à API; com 401 renova o login e repete uma vez. 'reconnect' = só ligando outra vez. */
  async function apiGet(url: string): Promise<Resp | SpotifyFailure | 'reconnect'> {
    if (blocked()) return limited()
    for (let attempt = 0; attempt < 2; attempt++) {
      const a = await access()
      if (!a) return dead || !tokens ? 'reconnect' : { status: 0 }
      let r: Resp
      try {
        r = await call(url, { headers: auth(a) })
      } catch {
        return { status: 0 }
      }
      if (r.ok) return r
      const f = await failure(r)
      if (f.status === 401 && attempt === 0) continue
      return f
    }
    return { status: 401 }
  }

  async function poll(): Promise<void> {
    if (polling || blocked()) return
    polling = true
    try {
      // /me/player e não /currently-playing: é o mesmo pedido, mas traz também o volume do aparelho
      const got = await apiGet(`${API}/me/player`)
      if (got === 'reconnect') { current = null; return }
      // limite de pedidos (429), falha do Spotify ou sem rede: fica o último estado, em vez de a ilha piscar
      if (!isResp(got)) { if (got.status === 403) current = null; return }
      if (got.status === 204) { current = null; return }
      const next = parseCurrentlyPlaying(await got.json(), deps.now())
      current = next?.volume !== undefined && volumeSet && deps.now() < volumeSet.until ? { ...next, volume: volumeSet.value } : next
    } catch {
      // resposta estragada: fica o último estado
    } finally {
      polling = false
    }
  }

  /** Quando voltar a ler o que está a tocar: mais cedo se a música já devia ter acabado. */
  function pollEvery(): number {
    if (!current?.playing) return POLL_IDLE_MS
    const ends = current.updatedAt + Math.max(0, current.duration - current.position) * 1000
    return current.duration > 0 && deps.now() >= ends ? POLL_SOON_MS : POLL_PLAYING_MS
  }

  /** Muda o volume do aparelho onde o Spotify toca; vários seguidos contam como um. */
  async function setVolume(volume: number): Promise<void> {
    if (blocked() || current?.volume === undefined) return
    current = { ...current, volume }
    volumeSet = { value: volume, until: deps.now() + VOLUME_HOLD_MS }
    const seq = ++volumeSeq
    await wait(VOLUME_SETTLE_MS)
    if (seq !== volumeSeq || blocked()) return
    const a = await access()
    if (!a || seq !== volumeSeq) return
    let ok = false
    try {
      const r = await call(`${API}/me/player/volume?volume_percent=${volume}`, { method: 'PUT', headers: auth(a) })
      ok = r.ok
      if (!ok) await failure(r)
    } catch {
      // sem resposta: trata-se como recusado
    }
    if (ok || seq !== volumeSeq) return
    // não mudou: a ilha volta a mostrar o volume verdadeiro na próxima leitura, daqui a pouco
    volumeSet = null
    lastPoll = deps.now() - pollEvery() + POLL_SOON_MS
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
            .then(({ token: t }) => {
              if (!t || !t.refresh_token) return finish({ ok: false, error: 'O Spotify recusou a ligação. Confirma o Redirect URI e se a tua conta está na lista de utilizadores da app.' })
              library = null
              searches.clear()
              dead = false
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
      dead = false
      current = null
      library = null
      searches.clear()
      deps.store.remove(TOKEN_FILE)
    },
    connected: () => tokens !== null,
    state() {
      if (!tokens || dead) return null
      if (deps.now() - lastPoll >= pollEvery()) { lastPoll = deps.now(); void poll() }
      if (blocked()) return current ? { ...current, limitedUntil: blockedUntil } : null
      return current
    },
    async control(cmd) {
      if (typeof cmd === 'object') return setVolume(cmd.volume)
      if (blocked()) return
      const a = await access()
      if (!a) return
      const [method, path] = cmd === 'next' ? ['POST', 'next'] : cmd === 'previous' ? ['POST', 'previous'] : current?.playing ? ['PUT', 'pause'] : ['PUT', 'play']
      if (cmd === 'toggle' && current) current = { ...current, playing: !current.playing, position: livePos(current, deps.now()), updatedAt: deps.now() }
      try {
        const r = await call(`${API}/me/player/${path}`, { method, headers: auth(a) })
        if (!r.ok) await failure(r)
      } catch {
        // sem resposta: a próxima leitura mostra o estado certo
      }
      // o Spotify demora um pouco a aplicar o comando: lê daqui a ~1,5 s
      lastPoll = deps.now() - pollEvery() + POLL_SOON_MS
    },
    canBrowse: () => !!tokens && !dead && (tokens.scope ?? '').split(/\s+/).includes(PLAYLIST_SCOPE),
    async playlists() {
      if (!tokens) return { state: 'windows' }
      if (dead || !(tokens.scope ?? '').split(/\s+/).includes(PLAYLIST_SCOPE)) return { state: 'reconnect' }
      if (library && deps.now() - library.at < LIBRARY_TTL_MS) return library.value
      const out: MusicPlaylist[] = []
      let url: string | null = `${API}/me/playlists?limit=50`
      try {
        while (url && out.length < MAX_PLAYLISTS) {
          const got = await apiGet(url)
          if (got === 'reconnect') return { state: 'reconnect' }
          if (!isResp(got)) return got.status === 403 ? { state: 'reconnect' } : library?.value ?? { state: 'offline', ...got }
          const j = (await got.json()) as { items?: unknown[]; next?: unknown }
          for (const it of Array.isArray(j.items) ? j.items : []) {
            const p = parsePlaylist(it)
            if (p && !out.some((x) => x.id === p.id)) out.push(p)
          }
          url = typeof j.next === 'string' && j.next.startsWith(`${API}/`) ? j.next : null
        }
      } catch {
        return library?.value ?? { state: 'offline', status: 0 }
      }
      library = { at: deps.now(), value: { state: 'ok', playlists: out.slice(0, MAX_PLAYLISTS) } }
      return library.value
    },
    async playlistTracks(id) {
      if (!isSpotifyId(id)) return { state: 'error', status: 400 }
      const out: MusicTrack[] = []
      // de 50 em 50 (o máximo que todas as versões da API aceitam), até 100 músicas
      let url: string | null = `${API}/playlists/${id}/items?limit=50`
      try {
        while (url && out.length < 100) {
          const got = await apiGet(url)
          if (got === 'reconnect') return { state: 'error', status: 401 }
          if (!isResp(got)) return out.length ? { state: 'ok', tracks: out } : { state: 'error', ...got }
          const j = (await got.json()) as { items?: unknown[]; next?: unknown }
          for (const it of Array.isArray(j.items) ? j.items : []) {
            const t = parsePlaylistItem(it)
            if (t) out.push(t)
          }
          url = typeof j.next === 'string' && j.next.startsWith(`${API}/`) ? j.next : null
        }
      } catch {
        return out.length ? { state: 'ok', tracks: out } : { state: 'error', status: 0 }
      }
      return { state: 'ok', tracks: out.slice(0, 100) }
    },
    async search(query) {
      const q = query.trim().slice(0, 100)
      if (!tokens) return { state: 'windows' }
      if (dead) return { state: 'reconnect' }
      if (!q) return { state: 'ok', tracks: [], playlists: [] }
      const key = q.toLocaleLowerCase('pt-PT')
      const hit = searches.get(key)
      if (hit && deps.now() - hit.at < SEARCH_TTL_MS) return hit.value
      try {
        // sem market: com o token do utilizador, o Spotify usa o país da conta (o from_token já não vem na documentação)
        const got = await apiGet(`${API}/search?q=${encodeURIComponent(q)}&type=track,playlist&limit=10`)
        if (got === 'reconnect') return { state: 'reconnect' }
        if (!isResp(got)) return { state: 'offline', ...got }
        const j = (await got.json()) as { tracks?: { items?: unknown[] }; playlists?: { items?: unknown[] } }
        const tracks = (Array.isArray(j.tracks?.items) ? j.tracks!.items! : []).map((t) => parseTrack(t)).filter((x): x is MusicTrack => x !== null)
        const playlists: MusicPlaylist[] = []
        for (const it of Array.isArray(j.playlists?.items) ? j.playlists!.items! : []) {
          const p = parsePlaylist(it)
          if (p && !playlists.some((x) => x.id === p.id)) playlists.push(p)
        }
        const value = { state: 'ok' as const, tracks: tracks.slice(0, 10), playlists: playlists.slice(0, 10) }
        if (searches.size >= 50) searches.delete(searches.keys().next().value as string)
        searches.set(key, { at: deps.now(), value })
        return value
      } catch {
        return { state: 'offline', status: 0 }
      }
    },
    async play(target, launch) {
      const ctx = target.playlistUri
      if (ctx === null ? !isItemUri(target.trackUri) : !isContextUri(ctx) || (target.trackUri != null && !isItemUri(target.trackUri))) return 'failed'
      if (!tokens || dead) return 'reconnect'
      if (blocked()) return 'limited'
      const asResult = (f: SpotifyFailure | 'reconnect'): PlayResult =>
        f === 'reconnect' || f.status === 401 ? 'reconnect' : f.status === 429 ? 'limited' : 'failed'
      const pickDevice = async (): Promise<{ device: string | null } | { fail: PlayResult }> => {
        const got = await apiGet(`${API}/me/player/devices`)
        if (!isResp(got)) return { fail: asResult(got) }
        try {
          return { device: chooseDevice(await got.json()) }
        } catch {
          return { device: null }
        }
      }
      const start = async (device: string): Promise<number> => {
        // com playlist ou álbum: continua a partir da música; sem nada: só a música (e o Spotify para no fim)
        const body: Record<string, unknown> = ctx ? { context_uri: ctx } : { uris: [target.trackUri] }
        if (ctx && target.trackUri) body.offset = { uri: target.trackUri }
        for (let attempt = 0; attempt < 2; attempt++) {
          const a = await access()
          if (!a) return dead ? 401 : 0
          try {
            const r = await call(`${API}/me/player/play?device_id=${encodeURIComponent(device)}`, {
              method: 'PUT', headers: { ...auth(a), 'Content-Type': 'application/json' }, body: JSON.stringify(body)
            })
            if (r.ok) return r.status
            const f = await failure(r)
            if (f.status === 401 && attempt === 0) continue
            return f.status
          } catch {
            return 0
          }
        }
        return 401
      }
      const first = await pickDevice()
      if ('fail' in first) return first.fail
      let device = first.device
      let launched = false
      if (!device && launch) {
        launched = true
        await launch()
        for (let i = 0; i < LAUNCH_TRIES && !device; i++) {
          await wait(LAUNCH_STEP_MS)
          const next = await pickDevice()
          if ('fail' in next) { if (next.fail !== 'failed') return next.fail } else device = next.device
        }
      }
      if (!device) return 'no-device'
      let status = await start(device)
      // o Spotify acabado de abrir às vezes ainda não aceita o pedido: mais uma tentativa
      if (launched && status === 404) { await wait(LAUNCH_STEP_MS); status = await start(device) }
      if (status >= 200 && status < 300) { lastPoll = deps.now() - pollEvery() + POLL_SOON_MS; return 'ok' }
      if (status === 403) return 'premium'
      if (status === 404) return 'no-device'
      if (status === 401) return 'reconnect'
      if (status === 429) return 'limited'
      return 'failed'
    }
  }
}

/** Posição atual (segundos) de uma música a tocar, a andar desde a última leitura. */
function livePos(m: MediaState, now: number): number {
  const p = m.position + (m.playing ? Math.max(0, (now - m.updatedAt) / 1000) : 0)
  return m.duration > 0 ? Math.min(m.duration, Math.floor(p)) : Math.floor(p)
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
  const it = j as { uri?: unknown; name?: unknown; duration_ms?: unknown; artists?: { name?: unknown }[]; show?: { name?: unknown; images?: unknown }; album?: { uri?: unknown; images?: unknown }; images?: unknown } | null | undefined
  if (!it || typeof it !== 'object' || !isItemUri(it.uri) || typeof it.name !== 'string' || !it.name) return null
  const artists = Array.isArray(it.artists) ? it.artists.map((a) => (typeof a?.name === 'string' ? a.name : '')).filter(Boolean).join(', ') : ''
  const ms = typeof it.duration_ms === 'number' && Number.isFinite(it.duration_ms) && it.duration_ms > 0 ? it.duration_ms : 0
  const t: MusicTrack = { uri: it.uri, name: it.name, artist: artists || (typeof it.show?.name === 'string' ? it.show.name : ''), duration: Math.round(ms / 1000) }
  if (withCover) {
    t.cover = smallestImage(it.album?.images ?? it.images ?? it.show?.images)
    const album = it.album?.uri
    t.album = typeof album === 'string' && album.startsWith('spotify:album:') && isContextUri(album) ? album : null
  }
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

/** Resposta de /me/player → estado da ilha (só músicas e episódios com nome). */
export function parseCurrentlyPlaying(j: unknown, now: number): MediaState | null {
  if (!j || typeof j !== 'object') return null
  const o = j as { device?: { volume_percent?: unknown; supports_volume?: unknown; is_restricted?: unknown } | null; is_playing?: unknown; progress_ms?: unknown; context?: { uri?: unknown } | null; item?: { uri?: unknown; name?: unknown; duration_ms?: unknown; artists?: { name?: unknown }[]; album?: { name?: unknown; images?: { url?: unknown; width?: unknown }[] }; show?: { name?: unknown; images?: { url?: unknown }[] } } | null }
  const it = o.item
  if (!it || typeof it.name !== 'string' || !it.name) return null
  const artists = Array.isArray(it.artists) ? it.artists.map((a) => (typeof a?.name === 'string' ? a.name : '')).filter(Boolean).join(', ') : ''
  const imgs = it.album?.images ?? it.show?.images ?? []
  // a imagem mais pequena chega para a ilha
  const img = [...imgs].reverse().find((i) => typeof i?.url === 'string' && /^https:\/\/i\.scdn\.co\//.test(i.url as string))
  const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
  // telemóveis e algumas colunas não deixam mudar o volume daqui
  const d = o.device
  const volume = d && d.supports_volume !== false && d.is_restricted !== true && typeof d.volume_percent === 'number' ? Math.min(100, Math.round(n(d.volume_percent))) : null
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
    ...(volume === null ? {} : { volume }),
    cover: img ? (img.url as string) : null,
    contextUri: isContextUri(o.context?.uri) ? o.context.uri : null,
    itemUri: isItemUri(it.uri) ? it.uri : null
  }
}
