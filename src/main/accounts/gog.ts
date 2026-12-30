import { achievementsDue, isoToSec, markAchievementsSeen } from './due'
import { getJson, AccountExpiredError, type AccountAchievement, type AccountGame, type AccountProvider, type Credentials, type Fetch } from './types'

/**
 * GOG: o mesmo login e os mesmos serviços do GOG Galaxy (não oficiais), como no Heroic e no Playnite.
 * https://gogapidocs.readthedocs.io/en/latest/auth.html
 */
const CLIENT_ID = '46899977096215655'
const CLIENT_SECRET = '9d85c43b1482497dbbce61f6e4aa173a433796eeae2ca8c5f6129f2dc4de46d9'
const REDIRECT = 'https://embed.gog.com/on_login_success?origin=client'

const tokenUrl = (params: Record<string, string>): string =>
  'https://auth.gog.com/token?' +
  new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...params }).toString()

interface TokenResponse {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  user_id?: string
}

function toCredentials(raw: unknown, nowSec: number): Credentials {
  const t = raw as TokenResponse
  if (!t || typeof t.access_token !== 'string' || typeof t.user_id !== 'string') {
    throw new AccountExpiredError('Resposta de autorização inválida')
  }
  return {
    accessToken: t.access_token,
    refreshToken: typeof t.refresh_token === 'string' ? t.refresh_token : null,
    expiresAt: nowSec + (typeof t.expires_in === 'number' ? t.expires_in : 3600),
    userId: t.user_id
  }
}

const auth = (c: Credentials): { headers: Record<string, string> } => ({
  headers: { Authorization: `Bearer ${c.accessToken}` }
})

interface FilteredProducts {
  totalPages?: number
  products?: { id?: number; title?: string; image?: string; isGame?: boolean }[]
}

export const gogProvider: AccountProvider = {
  id: 'gog',
  platform: 'gog',
  readsOneGame: true,
  loginUrl:
    'https://auth.gog.com/auth?' +
    new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: REDIRECT, response_type: 'code', layout: 'client2' }).toString(),
  allowedHosts: ['gog.com', 'gog-statics.com', 'google.com', 'gstatic.com', 'recaptcha.net'],

  captureCode(url) {
    try {
      const u = new URL(url)
      if (u.hostname !== 'embed.gog.com' || u.pathname !== '/on_login_success') return null
      return u.searchParams.get('code')
    } catch {
      return null
    }
  },

  async exchange(code, http, nowSec) {
    return toCredentials(await getJson(http, tokenUrl({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT })), nowSec)
  },

  async refresh(c, http, nowSec) {
    if (!c.refreshToken) throw new AccountExpiredError('Sem autorização renovável')
    let raw: unknown
    try {
      raw = await getJson(http, tokenUrl({ grant_type: 'refresh_token', refresh_token: c.refreshToken }))
    } catch (e) {
      // 400 ao renovar = a GOG já não aceita esta autorização
      if (e instanceof Error && /HTTP 400/.test(e.message)) throw new AccountExpiredError(e.message)
      throw e
    }
    return toCredentials(raw, nowSec)
  },

  async userName(c, http) {
    const u = (await getJson(http, `https://users.gog.com/users/${encodeURIComponent(c.userId)}`, auth(c))) as {
      username?: string
    }
    return u?.username || 'GOG'
  },

  async listGames(c, http) {
    const out: AccountGame[] = []
    let page = 1
    let total = 1
    do {
      const data = (await getJson(
        http,
        `https://embed.gog.com/account/getFilteredProducts?mediaType=1&page=${page}`,
        auth(c)
      )) as FilteredProducts
      total = typeof data?.totalPages === 'number' ? data.totalPages : 1
      for (const p of data?.products ?? []) {
        if (typeof p.id !== 'number' || !p.title || p.isGame === false) continue
        out.push({
          platformGameId: String(p.id),
          name: p.title,
          coverUrl: p.image ? `https:${p.image}_392.jpg` : null,
          playtimeMinutes: null
        })
      }
      page++
    } while (page <= total && page <= 100)
    return out
  },

  async achievements(c, http, cache, games) {
    const out = new Map<string, AccountAchievement[]>()
    const now = Math.floor(Date.now() / 1000)
    for (const g of achievementsDue(games, cache, now)) {
      try {
        const r = (await getJson(
          http,
          `https://gameplay.gog.com/clients/${encodeURIComponent(g.platformGameId)}/users/${encodeURIComponent(c.userId)}/achievements`,
          auth(c)
        )) as { items?: GogAchievement[] }
        const items = (r?.items ?? []).filter((a) => a.achievement_key && a.name)
        if (!items.length) {
          markAchievementsSeen(cache, g, now, true)
          continue
        }
        out.set(
          g.platformGameId,
          items.map((a) => ({
            apiName: a.achievement_key as string,
            name: (a.name as string).trim(),
            description: a.description?.trim() || null,
            iconUrl: a.image_url_unlocked || null,
            rarityPct: typeof a.rarity === 'number' ? a.rarity : null,
            unlockedAt: a.date_unlocked ? isoToSec(a.date_unlocked) ?? 0 : null
          }))
        )
        markAchievementsSeen(cache, g, now)
      } catch (e) {
        // conquistas recusadas (401/403) não invalidam a conta: pára este ciclo e tenta no próximo
        if (e instanceof AccountExpiredError) break
        // 404 = jogo sem conquistas na GOG; outros erros: tenta no próximo ciclo
        if (e instanceof Error && /HTTP 404/.test(e.message)) markAchievementsSeen(cache, g, now, true)
      }
    }
    return out
  }
}

interface GogAchievement {
  achievement_key?: string
  name?: string
  description?: string
  image_url_unlocked?: string
  rarity?: number
  date_unlocked?: string | null
}

export const gogForTests = { CLIENT_ID, REDIRECT }
export type { Fetch }
