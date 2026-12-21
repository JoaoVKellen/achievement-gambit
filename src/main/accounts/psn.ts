import { ACH_PER_CYCLE, isoToSec } from './due'
import {
  getJson,
  AccountExpiredError,
  AccountOfflineError,
  type AccountAchievement,
  type AccountGame,
  type AccountProvider,
  type Credentials,
  type Fetch,
  type ProviderCache
} from './types'

/**
 * PlayStation Network: a mesma autorização da app PlayStation para telemóvel (não oficial), como no
 * psn-api e no Playnite. O login é feito na página oficial da Sony; a app lê o NPSSO da página
 * ca.account.sony.com/api/v1/ssocookie e troca-o por tokens, guardados cifrados só no PC.
 * https://github.com/achievements-app/psn-api
 */
const CLIENT_ID = '09515159-7237-4370-9b40-3806e67c0891'
const BASIC = 'MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A='
const REDIRECT = 'com.scee.psxandroid.scecompcall://redirect'
const SCOPE = 'psn:mobile.v2.core psn:clientapp'
const AUTH = 'https://ca.account.sony.com/api/authz/v3/oauth'
export const PSN_SSO_URL = 'https://ca.account.sony.com/api/v1/ssocookie'
const LOGIN =
  'https://web.np.playstation.com/api/session/v1/signin?redirect_uri=https://io.playstation.com/central/auth/login%3FpostSignInURL=https://www.playstation.com/home%26cancelURL=https://www.playstation.com/home&smcid=web:pdc'
const API = 'https://m.np.playstation.com/api'

interface TokenResponse {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  refresh_token_expires_in?: number
}

function toCredentials(raw: unknown, nowSec: number, previous?: Credentials): Credentials {
  const t = raw as TokenResponse
  if (!t || typeof t.access_token !== 'string') throw new AccountExpiredError('Resposta de autorização inválida')
  return {
    accessToken: t.access_token,
    refreshToken: typeof t.refresh_token === 'string' ? t.refresh_token : previous?.refreshToken ?? null,
    expiresAt: nowSec + (typeof t.expires_in === 'number' ? t.expires_in : 3600),
    userId: 'me'
  }
}

async function tokenRequest(http: Fetch, params: Record<string, string>): Promise<unknown> {
  let res
  try {
    res = await http(`${AUTH}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${BASIC}` },
      body: new URLSearchParams({ ...params, token_format: 'jwt' }).toString()
    })
  } catch (e) {
    throw new AccountOfflineError(e instanceof Error ? e.message : String(e))
  }
  // 400 invalid_grant: a autorização caducou (o NPSSO dura cerca de dois meses)
  if (res.status === 400 || res.status === 401 || res.status === 403) throw new AccountExpiredError(`HTTP ${res.status}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

const auth = (c: Credentials): { headers: Record<string, string> } => ({ headers: { Authorization: `Bearer ${c.accessToken}` } })

/** "PT228H56M33S" → 13737 minutos */
export function isoDurationMinutes(v: unknown): number | null {
  if (typeof v !== 'string') return null
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(v)
  if (!m || v === 'P' || v === 'PT') return null
  const [d, h, min, s] = [m[1], m[2], m[3], m[4]].map((x) => (x ? Number(x) : 0))
  return Math.round(d * 1440 + h * 60 + min + s / 60)
}

const norm = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[™®©]/g, '')
    .replace(/\b(ps4|ps5|playstation ?[45])\b/g, '')
    .replace(/[^a-z0-9]+/g, '')

const httpsOrNull = (v: unknown): string | null => (typeof v === 'string' && /^https:\/\//.test(v) ? v : null)

interface PlayedTitle {
  titleId?: string
  name?: string
  localizedName?: string
  imageUrl?: string
  localizedImageUrl?: string
  playDuration?: string
}
interface TrophyTitle {
  npServiceName?: string
  npCommunicationId?: string
  trophyTitleName?: string
  trophyTitleIconUrl?: string
  lastUpdatedDateTime?: string
}
/** Que lista de troféus pertence a um jogo, guardada na cache da conta. */
interface TrophyLink {
  id: string
  svc: 'trophy' | 'trophy2'
  upd: string
}

const linkKey = (platformGameId: string): string => `np_${platformGameId}`
const seenKey = (platformGameId: string): string => `npseen_${platformGameId}`
const defsKey = (npId: string): string => `npdefs_${npId}`

function readLink(cache: ProviderCache, platformGameId: string): TrophyLink | null {
  try {
    const raw = cache.get(linkKey(platformGameId))
    const l = raw ? (JSON.parse(raw) as TrophyLink) : null
    return l && typeof l.id === 'string' && (l.svc === 'trophy' || l.svc === 'trophy2') ? l : null
  } catch {
    return null
  }
}

interface TrophyDef { id: number; name: string; detail: string | null; icon: string | null }

export const psnProvider: AccountProvider = {
  id: 'psn',
  platform: 'psn',
  loginUrl: LOGIN,
  allowedHosts: ['playstation.com', 'sony.com', 'sonyentertainmentnetwork.com', 'playstation.net'],
  // depois do login a Sony leva à página inicial: daí, a janela abre a página do NPSSO
  afterLogin: {
    matches: (url) => {
      try {
        const u = new URL(url)
        return u.protocol === 'https:' && u.hostname === 'www.playstation.com'
      } catch {
        return false
      }
    },
    next: PSN_SSO_URL
  },
  captureCode: () => null,
  codePage: {
    matches: (url) => url.split('?')[0] === PSN_SSO_URL,
    parse(text) {
      try {
        const npsso = (JSON.parse(text) as { npsso?: unknown }).npsso
        return typeof npsso === 'string' && /^[A-Za-z0-9]{20,128}$/.test(npsso) ? npsso : null
      } catch {
        return null
      }
    }
  },

  async exchange(npsso, http, nowSec) {
    const qs = new URLSearchParams({ access_type: 'offline', client_id: CLIENT_ID, redirect_uri: REDIRECT, response_type: 'code', scope: SCOPE })
    let res
    try {
      res = await http(`${AUTH}/authorize?${qs.toString()}`, { headers: { Cookie: `npsso=${npsso}` }, redirect: 'manual' })
    } catch (e) {
      throw new AccountOfflineError(e instanceof Error ? e.message : String(e))
    }
    const location = res.headers?.get('location') ?? ''
    const code = /[?&]code=([^&]+)/.exec(location)?.[1]
    if (!code) throw new AccountExpiredError('A Sony não aceitou a sessão')
    return toCredentials(await tokenRequest(http, { code: decodeURIComponent(code), redirect_uri: REDIRECT, grant_type: 'authorization_code' }), nowSec)
  },

  async refresh(c, http, nowSec) {
    if (!c.refreshToken) throw new AccountExpiredError('Sem token de renovação')
    return toCredentials(await tokenRequest(http, { refresh_token: c.refreshToken, grant_type: 'refresh_token', scope: SCOPE }), nowSec, c)
  },

  async userName(c, http) {
    const p = (await getJson(http, `${API}/userProfile/v1/internal/users/me/profiles`, auth(c))) as { onlineId?: unknown }
    return typeof p?.onlineId === 'string' && p.onlineId ? p.onlineId : 'PlayStation'
  },

  async listGames(c, http, cache) {
    // jogos PS4 e PS5 com horas (a PSN não dá horas de PS3 nem Vita)
    const played: PlayedTitle[] = []
    for (let offset = 0, page = 0; page < 10; page++) {
      const r = (await getJson(http, `${API}/gamelist/v2/users/me/titles?categories=ps4_game,ps5_native_game&limit=200&offset=${offset}`, auth(c))) as {
        titles?: PlayedTitle[]
        nextOffset?: number
        totalItemCount?: number
      }
      played.push(...(r?.titles ?? []))
      if (typeof r?.nextOffset !== 'number' || r.nextOffset <= offset || r.nextOffset >= (r.totalItemCount ?? 0)) break
      offset = r.nextOffset
    }
    // listas de troféus (PS3, PS4, PS5 e Vita)
    const trophies: TrophyTitle[] = []
    for (let offset = 0, page = 0; page < 20; page++) {
      const r = (await getJson(http, `${API}/trophy/v1/users/me/trophyTitles?limit=250&offset=${offset}`, auth(c))) as {
        trophyTitles?: TrophyTitle[]
        nextOffset?: number
        totalItemCount?: number
      }
      trophies.push(...(r?.trophyTitles ?? []))
      if (typeof r?.nextOffset !== 'number' || r.nextOffset <= offset || r.nextOffset >= (r.totalItemCount ?? 0)) break
      offset = r.nextOffset
    }

    const games: AccountGame[] = []
    const byName = new Map<string, AccountGame>()
    for (const t of played) {
      const name = (t.localizedName || t.name || '').trim()
      if (!t.titleId || !name) continue
      const minutes = isoDurationMinutes(t.playDuration)
      const prev = byName.get(norm(name))
      // o mesmo jogo em PS4 e PS5: fica um só, com as horas somadas
      if (prev) {
        if (minutes !== null) prev.playtimeMinutes = (prev.playtimeMinutes ?? 0) + minutes
        continue
      }
      const g: AccountGame = { platformGameId: t.titleId, name, coverUrl: httpsOrNull(t.localizedImageUrl) ?? httpsOrNull(t.imageUrl), playtimeMinutes: minutes }
      games.push(g)
      byName.set(norm(name), g)
    }
    for (const t of trophies) {
      const name = (t.trophyTitleName || '').trim()
      if (!t.npCommunicationId || !name) continue
      const svc = t.npServiceName === 'trophy2' ? 'trophy2' : 'trophy'
      let g = byName.get(norm(name))
      if (!g) {
        g = { platformGameId: t.npCommunicationId, name, coverUrl: httpsOrNull(t.trophyTitleIconUrl), playtimeMinutes: null }
        games.push(g)
        byName.set(norm(name), g)
      } else if (readLink(cache, g.platformGameId)?.id === t.npCommunicationId || !readLink(cache, g.platformGameId)) {
        // ok: primeira lista de troféus com este nome
      } else {
        continue
      }
      const link: TrophyLink = { id: t.npCommunicationId, svc, upd: t.lastUpdatedDateTime ?? '' }
      cache.set(linkKey(g.platformGameId), JSON.stringify(link))
    }
    return games
  },

  async achievements(c, http, cache, games) {
    const out = new Map<string, AccountAchievement[]>()
    // só as listas que mudaram desde a última leitura (a PSN diz quando), no máximo ACH_PER_CYCLE por ciclo
    const due = games
      .map((g) => ({ g, link: readLink(cache, g.platformGameId) }))
      .filter((x): x is { g: AccountGame; link: TrophyLink } => x.link !== null && cache.get(seenKey(x.g.platformGameId)) !== x.link.upd)
      .slice(0, ACH_PER_CYCLE)
    for (const { g, link } of due) {
      try {
        const q = `npServiceName=${link.svc}&limit=800`
        let defs: TrophyDef[] | null = null
        try {
          const raw = cache.get(defsKey(link.id))
          defs = raw ? (JSON.parse(raw) as TrophyDef[]) : null
        } catch {
          defs = null
        }
        if (!defs) {
          const r = (await getJson(http, `${API}/trophy/v1/npCommunicationIds/${encodeURIComponent(link.id)}/trophyGroups/all/trophies?${q}`, auth(c))) as {
            trophies?: { trophyId?: number; trophyName?: string; trophyDetail?: string; trophyIconUrl?: string }[]
          }
          defs = (r?.trophies ?? [])
            .filter((t) => typeof t.trophyId === 'number')
            .map((t) => ({ id: t.trophyId as number, name: (t.trophyName ?? '').trim(), detail: t.trophyDetail?.trim() || null, icon: httpsOrNull(t.trophyIconUrl) }))
          cache.set(defsKey(link.id), JSON.stringify(defs))
        }
        const e = (await getJson(http, `${API}/trophy/v1/users/me/npCommunicationIds/${encodeURIComponent(link.id)}/trophyGroups/all/trophies?${q}`, auth(c))) as {
          trophies?: { trophyId?: number; earned?: boolean; earnedDateTime?: string; trophyEarnedRate?: string }[]
        }
        const mine = new Map((e?.trophies ?? []).map((t) => [t.trophyId, t]))
        const list: AccountAchievement[] = []
        for (const d of defs) {
          const m = mine.get(d.id)
          const rate = Number(m?.trophyEarnedRate)
          list.push({
            apiName: String(d.id),
            name: d.name || 'Troféu oculto',
            description: d.detail,
            iconUrl: d.icon,
            rarityPct: m?.trophyEarnedRate !== undefined && Number.isFinite(rate) ? rate : null,
            unlockedAt: m?.earned ? isoToSec(m.earnedDateTime) ?? 0 : null
          })
        }
        if (list.length) out.set(g.platformGameId, list)
        cache.set(seenKey(g.platformGameId), link.upd)
      } catch (err) {
        if (err instanceof AccountOfflineError) throw err
        // troféus de um jogo recusados (401/403) não invalidam a conta: pára este ciclo e tenta no próximo
        if (err instanceof AccountExpiredError) break
        // lista que a PSN já não tem: não volta a pedir até mudar; outros erros tentam no próximo ciclo
        if (err instanceof Error && /^HTTP 404/.test(err.message)) cache.set(seenKey(g.platformGameId), link.upd)
      }
    }
    return out
  }
}

/** Página do jogo na PlayStation Store (os jogos de consola não se lançam a partir do PC). */
export function psnStoreUrl(name: string): string {
  return `https://store.playstation.com/pt-pt/search/${encodeURIComponent(name)}`
}
