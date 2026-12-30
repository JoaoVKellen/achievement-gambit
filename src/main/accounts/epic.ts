import { achievementsDue, isoToSec, markAchievementsSeen, retryAchievementsTomorrow } from './due'
import { getJson, AccountExpiredError, type AccountAchievement, type AccountGame, type AccountProvider, type Credentials, type Fetch } from './types'

/**
 * Epic Games: o mesmo login e os mesmos serviços do Epic Games Launcher (não oficiais),
 * como no Legendary, no Heroic e no Playnite.
 */
const CLIENT_ID = '34a02cf8f4414e29b15921876da36f9a'
const CLIENT_SECRET = 'daafbccc737745039dffe53d94fc76cf'
const REDIRECT_PAGE = `https://www.epicgames.com/id/api/redirect?clientId=${CLIENT_ID}&responseType=code`
const OAUTH = 'https://account-public-service-prod03.ol.epicgames.com/account/api/oauth/token'
const LIBRARY = 'https://library-service.live.use1a.on.epicgames.com/library/api/public'
const CATALOG = 'https://catalog-public-service-prod06.ol.epicgames.com/catalog/api/shared/namespace'
const STORE_GRAPHQL = 'https://launcher.store.epicgames.com/graphql'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) EpicGamesLauncher'

/** Conquistas do jogo (definição, ícones e raridade), por sandbox = namespace. */
export const ACH_SCHEMA_QUERY =
  'query Achievement($SandboxId: String!, $Locale: String!) { Achievement { productAchievementsRecordBySandbox(sandboxId: $SandboxId, locale: $Locale) { ' +
  'productId achievements { achievement { name hidden unlockedDisplayName unlockedDescription lockedDescription unlockedIconLink lockedIconLink rarity { percent } } } } } }'

/** Desbloqueios do jogador num produto. */
export const ACH_PLAYER_QUERY =
  'query playerProfileAchievementsByProductId($EpicAccountId: String!, $ProductId: String!) { PlayerProfile { playerProfile(epicAccountId: $EpicAccountId) { ' +
  'productAchievements(productId: $ProductId) { ... on PlayerProductAchievementsResponseSuccess { data { playerAchievements { playerAchievement { achievementName unlocked unlockDate } } } } } } } }'

interface SchemaAch {
  achievement?: {
    name?: string
    hidden?: boolean
    unlockedDisplayName?: string
    unlockedDescription?: string
    lockedDescription?: string
    unlockedIconLink?: string
    lockedIconLink?: string
    rarity?: { percent?: number }
  }
}

async function storeGql(c: Credentials, http: Fetch, query: string, variables: Record<string, string>): Promise<{ data: Record<string, unknown>; error: string | null }> {
  const r = (await getJson(http, STORE_GRAPHQL, {
    method: 'POST',
    headers: { Authorization: `bearer ${c.accessToken}`, 'Content-Type': 'application/json', 'User-Agent': UA },
    body: JSON.stringify({ query, variables })
  })) as { data?: Record<string, unknown> | null; errors?: { message?: string }[] }
  // a Epic responde 200 também quando falha: o erro vem no corpo
  return { data: r?.data ?? {}, error: r?.errors?.length ? r.errors[0]?.message || 'erro sem texto' : null }
}

const basic = (): string => {
  const raw = `${CLIENT_ID}:${CLIENT_SECRET}`
  return typeof btoa === 'function' ? btoa(raw) : Buffer.from(raw).toString('base64')
}

interface TokenResponse {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  account_id?: string
  displayName?: string
}

function toCredentials(raw: unknown, nowSec: number): Credentials {
  const t = raw as TokenResponse
  if (!t || typeof t.access_token !== 'string' || typeof t.account_id !== 'string') {
    throw new AccountExpiredError('Resposta de autorização inválida')
  }
  return {
    accessToken: t.access_token,
    refreshToken: typeof t.refresh_token === 'string' ? t.refresh_token : null,
    expiresAt: nowSec + (typeof t.expires_in === 'number' ? t.expires_in : 7200),
    userId: t.account_id,
    extra: typeof t.displayName === 'string' ? { displayName: t.displayName } : undefined
  }
}

async function token(http: Fetch, form: Record<string, string>, nowSec: number): Promise<Credentials> {
  let raw: unknown
  try {
    raw = await getJson(http, OAUTH, {
      method: 'POST',
      headers: { Authorization: `basic ${basic()}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...form, token_type: 'eg1' }).toString()
    })
  } catch (e) {
    // 400 = código usado ou autorização já não aceite
    if (e instanceof Error && /HTTP 400/.test(e.message)) throw new AccountExpiredError(e.message)
    throw e
  }
  return toCredentials(raw, nowSec)
}

const auth = (c: Credentials): { headers: Record<string, string> } => ({
  headers: { Authorization: `bearer ${c.accessToken}` }
})

interface LibraryPage {
  responseMetadata?: { nextCursor?: string | null }
  records?: { namespace?: string; catalogItemId?: string; appName?: string; sandboxName?: string }[]
}

interface CatalogItem {
  title?: string
  keyImages?: { type?: string; url?: string }[]
  categories?: { path?: string }[]
  mainGameItem?: unknown
}

interface CachedItem {
  t: string
  c: string | null
  g: boolean
}

const COVER_ORDER = ['DieselGameBoxTall', 'OfferImageTall', 'DieselGameBox', 'Thumbnail']

export function pickCover(images: CatalogItem['keyImages']): string | null {
  for (const type of COVER_ORDER) {
    const hit = images?.find((i) => i.type === type && typeof i.url === 'string')
    if (hit?.url) return hit.url
  }
  return null
}

/** É um jogo (ou aplicação) e não um DLC, extra ou recurso do Unreal. */
export function isPlayable(item: CatalogItem): boolean {
  if (item.mainGameItem) return false
  const paths = (item.categories ?? []).map((c) => c.path)
  return paths.includes('games') || paths.includes('applications')
}

export const epicProvider: AccountProvider = {
  id: 'epic',
  platform: 'epic',
  readsOneGame: true,
  loginUrl: 'https://www.epicgames.com/id/login?' + new URLSearchParams({ redirectUrl: REDIRECT_PAGE }).toString(),
  allowedHosts: [
    'epicgames.com', 'epicgames.dev', 'unrealengine.com', 'hcaptcha.com', 'arkoselabs.com',
    'google.com', 'gstatic.com', 'recaptcha.net', 'apple.com', 'facebook.com', 'steamcommunity.com',
    'live.com', 'microsoft.com', 'xboxlive.com', 'playstation.com', 'sonyentertainmentnetwork.com', 'nintendo.com'
  ],

  captureCode() {
    return null
  },

  codePage: {
    matches(url) {
      try {
        const u = new URL(url)
        return u.protocol === 'https:' && u.hostname === 'www.epicgames.com' && u.pathname === '/id/api/redirect'
      } catch {
        return false
      }
    },
    parse(text) {
      try {
        const j = JSON.parse(text) as { authorizationCode?: unknown }
        return typeof j.authorizationCode === 'string' && j.authorizationCode ? j.authorizationCode : null
      } catch {
        return null
      }
    }
  },

  exchange(code, http, nowSec) {
    return token(http, { grant_type: 'authorization_code', code }, nowSec)
  },

  refresh(c, http, nowSec) {
    if (!c.refreshToken) return Promise.reject(new AccountExpiredError('Sem autorização renovável'))
    return token(http, { grant_type: 'refresh_token', refresh_token: c.refreshToken }, nowSec)
  },

  async userName(c) {
    return c.extra?.displayName || 'Epic'
  },

  async listGames(c, http, cache) {
    const records: NonNullable<LibraryPage['records']> = []
    let cursor: string | null = null
    for (let i = 0; i < 50; i++) {
      const q = new URLSearchParams({ includeMetadata: 'true', platform: 'Windows' })
      if (cursor) q.set('cursor', cursor)
      const page = (await getJson(http, `${LIBRARY}/items?${q.toString()}`, auth(c))) as LibraryPage
      records.push(...(page?.records ?? []))
      cursor = page?.responseMetadata?.nextCursor || null
      if (!cursor) break
    }

    let playtime = new Map<string, number>()
    try {
      const rows = (await getJson(http, `${LIBRARY}/playtime/account/${encodeURIComponent(c.userId)}/all`, auth(c))) as {
        artifactId?: string
        totalTime?: number
      }[]
      playtime = new Map(
        (Array.isArray(rows) ? rows : [])
          .filter((r) => typeof r.artifactId === 'string' && typeof r.totalTime === 'number')
          .map((r) => [r.artifactId as string, Math.round((r.totalTime as number) / 60)])
      )
    } catch (e) {
      if (e instanceof AccountExpiredError) throw e
      // sem horas oficiais: ficam as medidas pela app
    }

    const out: AccountGame[] = []
    const seen = new Set<string>()
    for (const r of records) {
      const { namespace: ns, catalogItemId: item, appName } = r
      if (!ns || !item || !appName || ns === 'ue') continue
      const id = `${ns}:${item}:${appName}`
      if (seen.has(id)) continue
      seen.add(id)

      let info: CachedItem | null = null
      const hit = cache.get(`cat_${item}`)
      if (hit) {
        try {
          info = JSON.parse(hit) as CachedItem
        } catch {
          info = null
        }
      }
      if (!info) {
        try {
          const q = new URLSearchParams({
            id: item, includeDLCDetails: 'true', includeMainGameDetails: 'true', country: 'PT', locale: 'pt-PT'
          })
          const data = (await getJson(http, `${CATALOG}/${encodeURIComponent(ns)}/bulk/items?${q.toString()}`, auth(c))) as Record<
            string,
            CatalogItem
          >
          const ci = data?.[item]
          if (!ci || !ci.title) continue
          info = { t: ci.title, c: pickCover(ci.keyImages), g: isPlayable(ci) }
          cache.set(`cat_${item}`, JSON.stringify(info))
        } catch (e) {
          if (e instanceof AccountExpiredError) throw e
          continue // tenta outra vez no próximo ciclo
        }
      }
      if (!info.g) continue
      out.push({ platformGameId: id, name: info.t, coverUrl: info.c, playtimeMinutes: playtime.get(appName) ?? null })
    }
    return out
  },

  achievements(c, http, cache, games) {
    return epicAchievements(c, http, cache, games)
  }
}

async function epicAchievements(
  c: Credentials,
  http: Fetch,
  cache: Parameters<AccountProvider['listGames']>[2],
  games: AccountGame[]
): Promise<Map<string, AccountAchievement[]>> {
  const out = new Map<string, AccountAchievement[]>()
  const now = Math.floor(Date.now() / 1000)
  for (const g of achievementsDue(games, cache, now)) {
    const ns = g.platformGameId.split(':')[0]
    try {
      const s = await storeGql(c, http, ACH_SCHEMA_QUERY, { SandboxId: ns, Locale: 'pt-PT' })
      const d = s.data as {
        Achievement?: { productAchievementsRecordBySandbox?: { productId?: string; achievements?: SchemaAch[] } | null }
      }
      const rec = d.Achievement?.productAchievementsRecordBySandbox
      const schema = (rec?.achievements ?? []).map((x) => x.achievement).filter((a): a is NonNullable<SchemaAch['achievement']> => !!a?.name)
      if (!rec?.productId || schema.length === 0) {
        // um erro não é "sem conquistas": não se espera 14 dias
        if (s.error) {
          console.warn(`Epic: lista de conquistas de ${g.name} recusada: ${s.error}`)
          retryAchievementsTomorrow(cache, g, now)
        } else markAchievementsSeen(cache, g, now, true)
        continue
      }
      const mine = await storeGql(c, http, ACH_PLAYER_QUERY, { EpicAccountId: c.userId, ProductId: rec.productId })
      const p = mine.data as {
        PlayerProfile?: { playerProfile?: { productAchievements?: { data?: { playerAchievements?: { playerAchievement?: { achievementName?: string; unlocked?: boolean; unlockDate?: string } }[] } } } }
      }
      const unlocked = new Map<string, number>()
      const own = p.PlayerProfile?.playerProfile?.productAchievements?.data?.playerAchievements
      for (const x of own ?? []) {
        const pa = x.playerAchievement
        if (pa?.achievementName && pa.unlocked) unlocked.set(pa.achievementName, isoToSec(pa.unlockDate) ?? 0)
      }
      out.set(
        g.platformGameId,
        schema.map((a) => {
          const done = unlocked.has(a.name as string)
          return {
            apiName: a.name as string,
            name: (a.unlockedDisplayName || a.name || '').trim(),
            description: ((done || !a.hidden ? a.unlockedDescription : a.lockedDescription) || a.unlockedDescription || '').trim() || null,
            iconUrl: a.unlockedIconLink || null,
            rarityPct: typeof a.rarity?.percent === 'number' ? a.rarity.percent : null,
            unlockedAt: done ? (unlocked.get(a.name as string) as number) : null
          }
        })
      )
      if (own) markAchievementsSeen(cache, g, now)
      else {
        // veio a lista do jogo, mas não o que o jogador já fez
        console.warn(`Epic: conquistas do jogador em ${g.name} por ler: ${mine.error ?? 'resposta sem dados'}`)
        retryAchievementsTomorrow(cache, g, now)
      }
    } catch (e) {
      // conquistas recusadas (401/403) não invalidam a conta: pára este ciclo e tenta no próximo
      if (e instanceof AccountExpiredError) {
        console.warn(`Epic: conquistas recusadas (${e.message})`)
        break
      }
      console.warn(`Epic: conquistas de ${g.name} falharam (${e instanceof Error ? e.message : String(e)})`)
      // este jogo fica para o próximo ciclo
    }
  }
  return out
}

export const epicForTests = { CLIENT_ID, REDIRECT_PAGE }
