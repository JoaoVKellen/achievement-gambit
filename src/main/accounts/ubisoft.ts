import { achievementsDue, isoToSec, markAchievementsSeen } from './due'
import { getJson, AccountExpiredError, type AccountAchievement, type AccountGame, type AccountProvider, type Credentials, type Fetch } from './types'

/**
 * Ubisoft Connect: a mesma página de login e os mesmos serviços que a integração Ubisoft do GOG Galaxy
 * (não oficiais). O login termina quando a página guarda a sessão (bilhete + bilhete "lembrar-me").
 */
const APP_ID = 'f68a4bb5-608a-4ff2-8123-be8ef797e0a6'
const GENOME_ID = '954e66a0-be1b-4aa0-9690-fb75201e4e9e'
const SESSIONS = 'https://public-ubiservices.ubi.com/v3/profiles/sessions'
const ENTITLEMENTS = 'https://api-ubiservices.ubi.com/v1/profiles/me/global/ubiconnect/entitlement/api/entitlements'
const GRAPHQL = 'https://public-ubiservices.ubi.com/v1/profiles/me/uplay/graphql'

const READ_SESSION = `JSON.stringify({ loginData: localStorage.getItem('PRODloginData'), rememberMe: localStorage.getItem('PRODrememberMe') })`

interface Session {
  ticket?: string
  sessionId?: string
  userId?: string
  nameOnPlatform?: string
  rememberMeTicket?: string | null
  expiration?: string
  serverTime?: string
}

function expiresAt(s: Session, nowSec: number): number {
  const exp = s.expiration ? Date.parse(s.expiration) : NaN
  const srv = s.serverTime ? Date.parse(s.serverTime) : NaN
  if (Number.isFinite(exp) && Number.isFinite(srv)) return nowSec + Math.max(60, Math.floor((exp - srv) / 1000))
  return nowSec + 2 * 3600
}

function toCredentials(s: Session, nowSec: number, previous?: Credentials): Credentials {
  if (!s || !s.ticket || !s.sessionId || !(s.userId || previous?.userId)) throw new AccountExpiredError('Sessão Ubisoft inválida')
  const name = s.nameOnPlatform || previous?.extra?.name
  return {
    accessToken: s.ticket,
    refreshToken: s.rememberMeTicket || previous?.refreshToken || null,
    expiresAt: expiresAt(s, nowSec),
    userId: (s.userId || previous?.userId) as string,
    extra: { sessionId: s.sessionId, ...(name ? { name } : {}) }
  }
}

const base = { 'Ubi-AppId': APP_ID, 'Content-Type': 'application/json', Origin: 'https://connect.ubisoft.com', Referer: 'https://connect.ubisoft.com/' }

const auth = (c: Credentials, extra: Record<string, string> = {}): Record<string, string> => ({
  ...base,
  Authorization: `Ubi_v1 t=${c.accessToken}`,
  'Ubi-SessionId': c.extra?.sessionId ?? '',
  'Ubi-LocaleCode': 'pt-PT',
  ...extra
})

interface Entitlement {
  spaceId?: string
  productId?: string | number
  accessLevel?: string
  type?: string
  availability?: string
}

const DETAILS_QUERY =
  'query GetOwnedGames($spaceIds: [String!]) { games(spaceIds: $spaceIds) { id spaceId name ' +
  'platform { type } availablePlatformGroups { type } availablePlatforms { nodes { type } } } }'

function hasPc(v: unknown): boolean {
  if (Array.isArray(v)) return v.some(hasPc)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (String(o.type ?? '').toUpperCase() === 'PC') return true
    return Object.values(o).some(hasPc)
  }
  return false
}

export const ubisoftProvider: AccountProvider = {
  id: 'ubisoft',
  platform: 'ubisoft',
  readsOneGame: true,
  loginUrl:
    'https://connect.ubisoft.com/login?' +
    new URLSearchParams({ appId: APP_ID, genomeId: GENOME_ID, lang: 'pt-PT', nextUrl: 'https://connect.ubisoft.com/' }).toString(),
  allowedHosts: ['ubisoft.com', 'ubi.com', 'ubisoftconnect.com', 'google.com', 'gstatic.com', 'recaptcha.net', 'hcaptcha.com', 'arkoselabs.com', 'facebook.com', 'apple.com', 'live.com', 'microsoft.com', 'playstation.com', 'nintendo.com', 'steamcommunity.com'],

  captureCode() {
    return null
  },

  codePage: {
    matches(url) {
      try {
        const u = new URL(url)
        return u.protocol === 'https:' && u.hostname === 'connect.ubisoft.com'
      } catch {
        return false
      }
    },
    script: READ_SESSION,
    parse(text) {
      try {
        const j = JSON.parse(text) as { loginData?: string | null; rememberMe?: string | null }
        if (!j.loginData) return null
        const s = JSON.parse(j.loginData) as Session
        if (!s.ticket || !s.sessionId || !s.userId) return null
        let remember: string | null = s.rememberMeTicket ?? null
        if (!remember && j.rememberMe) {
          try {
            const r = JSON.parse(j.rememberMe) as { rememberMeTicket?: string } | string
            remember = typeof r === 'string' ? r : r?.rememberMeTicket ?? null
          } catch {
            remember = j.rememberMe
          }
        }
        return JSON.stringify({ ...s, rememberMeTicket: remember })
      } catch {
        return null
      }
    }
  },

  async exchange(code, _http, nowSec) {
    let s: Session
    try {
      s = JSON.parse(code) as Session
    } catch {
      throw new AccountExpiredError('Sessão Ubisoft inválida')
    }
    return toCredentials(s, nowSec)
  },

  async refresh(c, http, nowSec) {
    try {
      // renova o bilhete da sessão
      const s = (await getJson(http, SESSIONS, { method: 'PUT', headers: { ...base, Authorization: `Ubi_v1 t=${c.accessToken}` } })) as Session
      return toCredentials(s, nowSec, c)
    } catch (e) {
      if (!(e instanceof AccountExpiredError) && !(e instanceof Error && /HTTP 40[0-9]/.test(e.message))) throw e
    }
    if (!c.refreshToken) throw new AccountExpiredError('Sessão Ubisoft terminada')
    try {
      // bilhete "lembrar-me": cria uma sessão nova sem pedir a palavra-passe
      const s = (await getJson(http, SESSIONS, {
        method: 'POST',
        headers: { ...base, Authorization: `rm_v1 t=${c.refreshToken}` },
        body: JSON.stringify({ rememberMe: true })
      })) as Session
      return toCredentials(s, nowSec, c)
    } catch (e) {
      if (e instanceof Error && /HTTP 4\d\d/.test(e.message)) throw new AccountExpiredError(e.message)
      throw e
    }
  },

  async userName(c) {
    return c.extra?.name || 'Ubisoft'
  },

  async listGames(c, http, cache) {
    const data = (await getJson(http, ENTITLEMENTS, { headers: auth(c) })) as { entitlements?: Entitlement[] | { nodes?: Entitlement[] } }
    const raw = Array.isArray(data?.entitlements) ? data.entitlements : data?.entitlements?.nodes ?? []
    // por espaço de jogo: o identificador do produto (o mesmo do Ubisoft Connect instalado) e se é só subscrição
    const bySpace = new Map<string, { productId: string; subscription: boolean }>()
    for (const e of raw) {
      const level = String(e.accessLevel ?? '').toLowerCase()
      if (String(e.type ?? '').toLowerCase() !== 'game' || String(e.availability ?? '').toLowerCase() === 'expired') continue
      if (!e.spaceId || e.productId === undefined || e.productId === null || e.productId === '') continue
      const owned = level === 'owned'
      const prev = bySpace.get(e.spaceId)
      if (!prev || (owned && prev.subscription)) bySpace.set(e.spaceId, { productId: String(e.productId), subscription: !owned })
    }
    // as conquistas pedem o espaço de jogo de cada produto
    for (const [space, e] of bySpace) cache.set(`space_${e.productId}`, space)
    const spaces = [...bySpace.keys()]
    const out: AccountGame[] = []
    for (let i = 0; i < spaces.length; i += 50) {
      const batch = spaces.slice(i, i + 50)
      const r = (await getJson(http, GRAPHQL, {
        method: 'POST',
        headers: auth(c),
        body: JSON.stringify({ operationName: 'GetOwnedGames', variables: { spaceIds: batch }, query: DETAILS_QUERY })
      })) as { data?: { games?: { spaceId?: string; id?: string; name?: string }[] } }
      for (const g of r?.data?.games ?? []) {
        const space = g.spaceId || g.id
        const e = space ? bySpace.get(space) : undefined
        if (!e || !g.name || !hasPc(g)) continue
        out.push({ platformGameId: e.productId, name: g.name, coverUrl: null, playtimeMinutes: null, subscription: e.subscription })
      }
    }
    return out
  },

  /** Conquistas do Ubisoft Connect (a mesma consulta que a app Ubisoft Connect usa). Sem raridade. */
  async achievements(c, http, cache, games) {
    const out = new Map<string, AccountAchievement[]>()
    const now = Math.floor(Date.now() / 1000)
    for (const g of achievementsDue(games, cache, now)) {
      const spaceId = cache.get(`space_${g.platformGameId}`)
      const productId = Number(g.platformGameId)
      if (!spaceId || !Number.isInteger(productId)) {
        markAchievementsSeen(cache, g, now, true)
        continue
      }
      try {
        const r = (await getJson(http, GRAPHQL, {
          method: 'POST',
          headers: auth(c),
          body: JSON.stringify({ operationName: 'GetAchievements', variables: { spaceId, productId }, query: ACHIEVEMENTS_QUERY })
        })) as UbiAchievementsResponse
        const errors = r?.errors ?? []
        if (errors.length) {
          // NOT_FOUND = jogo sem conquistas no Ubisoft Connect; outros erros: tenta no próximo ciclo
          if (errors.every((e) => String(e?.extensions?.code ?? '').toUpperCase() === 'NOT_FOUND')) markAchievementsSeen(cache, g, now, true)
          continue
        }
        const nodes = (r?.data?.game?.viewer?.meta?.achievements?.nodes ?? []).filter((a) => (a.achievementId || a.id) && a.title)
        if (!nodes.length) {
          markAchievementsSeen(cache, g, now, true)
          continue
        }
        out.set(
          g.platformGameId,
          nodes.map((a) => {
            const meta = a.viewer?.meta
            const done = meta?.isCompleted === true
            return {
              apiName: String(a.achievementId ?? a.id),
              name: (a.title as string).trim(),
              description: a.description?.trim() || null,
              iconUrl: a.icon || null,
              rarityPct: null,
              unlockedAt: done ? (meta?.completionDate ? isoToSec(meta.completionDate) ?? 0 : 0) : null
            }
          })
        )
        markAchievementsSeen(cache, g, now)
      } catch (e) {
        // conquistas recusadas (401/403) não invalidam a conta: pára este ciclo e tenta no próximo
        if (e instanceof AccountExpiredError) break
      }
    }
    return out
  }
}

const ACHIEVEMENTS_QUERY = `query GetAchievements($spaceId: String!, $productId: Int) {
  game(spaceId: $spaceId) {
    id
    name
    viewer {
      meta {
        id
        achievements(productId: $productId) {
          totalCount
          completedCount
          nodes {
            id
            achievementId
            title
            description
            icon
            viewer { meta { id completionDate isCompleted } }
          }
        }
      }
    }
  }
}`

interface UbiAchievementsResponse {
  data?: {
    game?: {
      viewer?: {
        meta?: {
          achievements?: {
            nodes?: {
              id?: string
              achievementId?: string | number
              title?: string
              description?: string
              icon?: string
              viewer?: { meta?: { completionDate?: string | null; isCompleted?: boolean } }
            }[]
          }
        }
      }
    } | null
  }
  errors?: { message?: string; extensions?: { code?: string } }[]
}

export const ubisoftForTests = { APP_ID, READ_SESSION }
export type { Fetch }
