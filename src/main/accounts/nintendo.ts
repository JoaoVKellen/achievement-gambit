import { createHash, randomBytes } from 'node:crypto'
import {
  AccountExpiredError,
  AccountOfflineError,
  type AccountGame,
  type AccountProvider,
  type Credentials,
  type Fetch
} from './types'

/**
 * Conta Nintendo: o histórico de jogo das consolas Switch e Switch 2 (jogos com horas), pela mesma
 * autorização da app Nintendo Switch para telemóvel (não oficial), como no Raycast e no GameNode.
 * O login é feito na página oficial da Nintendo; no fim, o botão "Selecionar esta pessoa" leva a um
 * endereço npf…://auth com um código, que a app troca por um token de sessão (dura cerca de dois anos),
 * guardado cifrado só no PC. A Nintendo não tem conquistas: estes jogos contam só com as da app.
 * Não usa serviços de terceiros (nem o token "f" do nxapi).
 */
export const NINTENDO_CLIENT_ID = '5c38e31cd085304b'
const REDIRECT = `npf${NINTENDO_CLIENT_ID}://auth`
const SCOPE = 'openid user user.mii user.email user.links[].id'
const CONNECT = 'https://accounts.nintendo.com/connect/1.0.0'
const ME = 'https://api.accounts.nintendo.com/2.0.0/users/me'
export const NINTENDO_HISTORY_URL = 'https://app-api.znej.nintendo.com/api/v2.0/users/me/play_histories'
const GRANT = 'urn:ietf:params:oauth:grant-type:jwt-bearer-session-token'

const b64url = (b: Buffer): string => b.toString('base64url')

/** Logins em curso: estado → verificador PKCE. Só em memória; esquece os mais antigos. */
const pending = new Map<string, string>()

/** Endereço de login novo, com estado e desafio PKCE próprios. */
export function nintendoLoginUrl(): string {
  const state = b64url(randomBytes(36))
  const verifier = b64url(randomBytes(32))
  pending.set(state, verifier)
  while (pending.size > 5) pending.delete(pending.keys().next().value as string)
  const q = new URLSearchParams({
    state,
    redirect_uri: REDIRECT,
    client_id: NINTENDO_CLIENT_ID,
    scope: SCOPE,
    response_type: 'session_token_code',
    session_token_code_challenge: b64url(createHash('sha256').update(verifier).digest()),
    session_token_code_challenge_method: 'S256',
    theme: 'login_form'
  })
  return `${CONNECT}/authorize?${q.toString()}`
}

/**
 * Lê o código do endereço npf…://auth#session_token_code=…&state=… e junta-lhe o verificador do mesmo
 * login. Um estado desconhecido (login que não foi esta app a abrir) é ignorado.
 */
export function captureNintendoCode(url: string): string | null {
  if (!url.startsWith(`${REDIRECT}#`) && !url.startsWith(`${REDIRECT}/#`)) return null
  const p = new URLSearchParams(url.slice(url.indexOf('#') + 1))
  const code = p.get('session_token_code')
  const state = p.get('state')
  const verifier = state ? pending.get(state) : undefined
  if (!code || !state || !verifier) return null
  pending.delete(state)
  return JSON.stringify({ code, verifier })
}

async function post(http: Fetch, url: string, init: Parameters<Fetch>[1]): Promise<unknown> {
  let res
  try {
    res = await http(url, init)
  } catch (e) {
    throw new AccountOfflineError(e instanceof Error ? e.message : String(e))
  }
  // 400 invalid_grant: a Nintendo recusou o código ou o token de sessão (caducou ou foi revogado)
  if (res.status === 400 || res.status === 401 || res.status === 403) throw new AccountExpiredError(`HTTP ${res.status}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

async function accessToken(http: Fetch, sessionToken: string, nowSec: number): Promise<Credentials> {
  const t = (await post(http, `${CONNECT}/api/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ client_id: NINTENDO_CLIENT_ID, session_token: sessionToken, grant_type: GRANT })
  })) as { access_token?: unknown; id_token?: unknown; expires_in?: unknown }
  if (typeof t?.access_token !== 'string' || !t.access_token) throw new AccountExpiredError('Resposta de autorização inválida')
  return {
    accessToken: t.access_token,
    refreshToken: sessionToken,
    // o token de acesso dura 15 minutos; renova-se pelo token de sessão
    expiresAt: nowSec + (typeof t.expires_in === 'number' ? t.expires_in : 900),
    userId: 'me',
    ...(typeof t.id_token === 'string' && t.id_token ? { extra: { idToken: t.id_token } } : {})
  }
}

async function getWith(http: Fetch, url: string, token: string): Promise<{ status: number; ok: boolean; json(): Promise<unknown> }> {
  try {
    return await http(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'gentry-locale': 'en-US' } })
  } catch (e) {
    throw new AccountOfflineError(e instanceof Error ? e.message : String(e))
  }
}

interface PlayHistory {
  titleId?: unknown
  titleName?: unknown
  imageUrl?: unknown
  totalPlayedMinutes?: unknown
}

/** Histórico de jogo → jogos (um por título; minutos somados se o mesmo título vier de duas consolas). */
export function parsePlayHistories(raw: unknown): AccountGame[] {
  const r = (raw ?? {}) as { playHistories?: unknown; hiddenTitleList?: unknown }
  const hidden = new Set(
    (Array.isArray(r.hiddenTitleList) ? r.hiddenTitleList : []).map((h) =>
      typeof h === 'string' ? h : String((h as { titleId?: unknown } | null)?.titleId ?? '')
    )
  )
  const games = new Map<string, AccountGame>()
  for (const h of (Array.isArray(r.playHistories) ? r.playHistories : []) as PlayHistory[]) {
    if (typeof h?.titleId !== 'string' || !h.titleId || hidden.has(h.titleId)) continue
    const name = typeof h.titleName === 'string' ? h.titleName.trim() : ''
    if (!name) continue
    const minutes = typeof h.totalPlayedMinutes === 'number' && h.totalPlayedMinutes >= 0 ? Math.round(h.totalPlayedMinutes) : null
    const cover = typeof h.imageUrl === 'string' && /^https:\/\//.test(h.imageUrl) ? h.imageUrl : null
    const prev = games.get(h.titleId)
    if (prev) {
      if (minutes !== null) prev.playtimeMinutes = (prev.playtimeMinutes ?? 0) + minutes
      prev.coverUrl ??= cover
      continue
    }
    games.set(h.titleId, { platformGameId: h.titleId, name, coverUrl: cover, playtimeMinutes: minutes })
  }
  return [...games.values()]
}

export const nintendoProvider: AccountProvider = {
  id: 'nintendo',
  platform: 'nintendo',
  get loginUrl() {
    return nintendoLoginUrl()
  },
  allowedHosts: ['nintendo.com', 'nintendo.net', 'nintendo.co.jp', 'google.com', 'gstatic.com', 'recaptcha.net', 'apple.com', 'appleid.apple.com', 'facebook.com', 'twitter.com', 'x.com'],

  captureCode: captureNintendoCode,

  async exchange(raw, http, nowSec) {
    let p: { code?: unknown; verifier?: unknown }
    try {
      p = JSON.parse(raw) as typeof p
    } catch {
      throw new AccountExpiredError('Código de login inválido')
    }
    if (typeof p.code !== 'string' || typeof p.verifier !== 'string') throw new AccountExpiredError('Código de login inválido')
    const s = (await post(http, `${CONNECT}/api/session_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ client_id: NINTENDO_CLIENT_ID, session_token_code: p.code, session_token_code_verifier: p.verifier }).toString()
    })) as { session_token?: unknown }
    if (typeof s?.session_token !== 'string' || !s.session_token) throw new AccountExpiredError('A Nintendo não aceitou o login')
    return accessToken(http, s.session_token, nowSec)
  },

  refresh(c, http, nowSec) {
    if (!c.refreshToken) return Promise.reject(new AccountExpiredError('Sem token de sessão'))
    return accessToken(http, c.refreshToken, nowSec)
  },

  async userName(c, http) {
    const res = await getWith(http, ME, c.accessToken)
    if (res.status === 401 || res.status === 403) throw new AccountExpiredError(`HTTP ${res.status}`)
    if (!res.ok) return 'Nintendo'
    const u = (await res.json()) as { nickname?: unknown } | null
    return typeof u?.nickname === 'string' && u.nickname ? u.nickname : 'Nintendo'
  },

  async listGames(c, http) {
    let res = await getWith(http, NINTENDO_HISTORY_URL, c.accessToken)
    // em algumas contas o histórico quer o token de identidade em vez do de acesso
    const idToken = c.extra?.idToken
    if ((res.status === 401 || res.status === 403) && idToken) res = await getWith(http, NINTENDO_HISTORY_URL, idToken)
    if (res.status === 401 || res.status === 403) throw new AccountExpiredError(`HTTP ${res.status}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return parsePlayHistories(await res.json())
  }
}
