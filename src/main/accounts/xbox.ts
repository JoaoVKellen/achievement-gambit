import {
  getJson,
  AccountExpiredError,
  AccountOfflineError,
  type AccountAchievement,
  type AccountGame,
  type AccountProvider,
  type Credentials,
  type Fetch
} from './types'

/**
 * Xbox (jogos de PC da app Xbox / Microsoft Store): login da Microsoft e os serviços Xbox Live
 * (não oficiais para terceiros), como no Playnite.
 */
const CLIENT_ID = '38cd2fa8-66fd-4760-afb2-405eb65d5b0c'
const REDIRECT = 'https://login.live.com/oauth20_desktop.srf'
const SCOPE = 'Xboxlive.signin Xboxlive.offline_access'
const TOKEN = 'https://login.live.com/oauth20_token.srf'

interface MsToken {
  access_token?: string
  refresh_token?: string
  expires_in?: number
}

interface XboxAuth {
  header: string
  xuid: string
  gamertag: string | null
}

async function msToken(http: Fetch, form: Record<string, string>): Promise<MsToken> {
  try {
    return (await getJson(http, TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...form, client_id: CLIENT_ID, redirect_uri: REDIRECT, scope: SCOPE }).toString()
    })) as MsToken
  } catch (e) {
    if (e instanceof Error && /HTTP 400/.test(e.message)) throw new AccountExpiredError(e.message)
    throw e
  }
}

const json = (body: unknown, version = '1'): { method: string; headers: Record<string, string>; body: string } => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-xbl-contract-version': version },
  body: JSON.stringify(body)
})

/** Token da Microsoft → token Xbox Live → XSTS (cabeçalho XBL3.0). Guardado em memória enquanto for válido. */
let memo: { access: string; auth: XboxAuth; until: number } | null = null

export async function xboxAuth(accessToken: string, http: Fetch, nowSec: number): Promise<XboxAuth> {
  if (memo && memo.access === accessToken && memo.until > nowSec + 60) return memo.auth
  const user = (await getJson(
    http,
    'https://user.auth.xboxlive.com/user/authenticate',
    json({
      RelyingParty: 'http://auth.xboxlive.com',
      TokenType: 'JWT',
      Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: `d=${accessToken}` }
    })
  )) as { Token?: string }
  if (!user?.Token) throw new AccountExpiredError('Xbox Live recusou a autorização')
  const xsts = (await getJson(
    http,
    'https://xsts.auth.xboxlive.com/xsts/authorize',
    json({ RelyingParty: 'http://xboxlive.com', TokenType: 'JWT', Properties: { SandboxId: 'RETAIL', UserTokens: [user.Token] } })
  )) as { Token?: string; NotAfter?: string; DisplayClaims?: { xui?: { uhs?: string; xid?: string; gtg?: string }[] } }
  const xui = xsts?.DisplayClaims?.xui?.[0]
  if (!xsts?.Token || !xui?.uhs || !xui.xid) throw new Error('Esta conta Microsoft não tem perfil Xbox')
  const auth = { header: `XBL3.0 x=${xui.uhs};${xsts.Token}`, xuid: xui.xid, gamertag: xui.gtg ?? null }
  const until = xsts.NotAfter ? Math.floor(Date.parse(xsts.NotAfter) / 1000) : nowSec + 3600
  memo = { access: accessToken, auth, until: Number.isFinite(until) ? until : nowSec + 3600 }
  return auth
}

export function resetXboxAuthForTests(): void {
  memo = null
}

const xbl = (a: XboxAuth, version = '2'): Record<string, string> => ({
  Authorization: a.header,
  'x-xbl-contract-version': version,
  'Accept-Language': 'pt-PT'
})

async function toCredentials(t: MsToken, http: Fetch, nowSec: number, previous?: Credentials): Promise<Credentials> {
  if (!t || typeof t.access_token !== 'string') throw new AccountExpiredError('Resposta de autorização inválida')
  const a = await xboxAuth(t.access_token, http, nowSec)
  const gamertag = a.gamertag ?? previous?.extra?.gamertag
  return {
    accessToken: t.access_token,
    refreshToken: typeof t.refresh_token === 'string' ? t.refresh_token : previous?.refreshToken ?? null,
    expiresAt: nowSec + (typeof t.expires_in === 'number' ? t.expires_in : 3600),
    userId: a.xuid,
    extra: gamertag ? { gamertag } : undefined
  }
}

interface Title {
  titleId?: string
  pfn?: string | null
  name?: string
  type?: string
  devices?: string[]
  displayImage?: string | null
  achievement?: { currentAchievements?: number; totalAchievements?: number }
}

/** Jogo de PC com pacote da Microsoft Store (o mesmo critério do Playnite). */
export function isPcGame(t: Title): boolean {
  return !!t.pfn && !!t.titleId && !!t.name && t.type !== 'App' && (t.devices ?? []).includes('PC')
}

const nowS = (): number => Math.floor(Date.now() / 1000)

export const xboxProvider: AccountProvider = {
  id: 'xbox',
  platform: 'xbox',
  loginUrl:
    'https://login.live.com/oauth20_authorize.srf?' +
    new URLSearchParams({ client_id: CLIENT_ID, response_type: 'code', approval_prompt: 'auto', scope: SCOPE, redirect_uri: REDIRECT }).toString(),
  allowedHosts: ['live.com', 'microsoft.com', 'microsoftonline.com', 'msauth.net', 'msftauth.net', 'xboxlive.com', 'xbox.com', 'live.net', 'hcaptcha.com', 'arkoselabs.com'],

  captureCode(url) {
    try {
      const u = new URL(url)
      if (u.protocol !== 'https:' || u.hostname !== 'login.live.com' || u.pathname !== '/oauth20_desktop.srf') return null
      return u.searchParams.get('code')
    } catch {
      return null
    }
  },

  async exchange(code, http, nowSec) {
    return toCredentials(await msToken(http, { grant_type: 'authorization_code', code }), http, nowSec)
  },

  async refresh(c, http, nowSec) {
    if (!c.refreshToken) throw new AccountExpiredError('Sem autorização renovável')
    return toCredentials(await msToken(http, { grant_type: 'refresh_token', refresh_token: c.refreshToken }), http, nowSec, c)
  },

  async userName(c) {
    return c.extra?.gamertag || 'Xbox'
  },

  async listGames(c, http, cache) {
    const a = await xboxAuth(c.accessToken, http, nowS())
    const data = (await getJson(
      http,
      `https://titlehub.xboxlive.com/users/xuid(${a.xuid})/titles/titlehistory/decoration/achievement,image,detail`,
      { headers: xbl(a) }
    )) as { titles?: Title[] }
    const titles = (data?.titles ?? []).filter(isPcGame)

    // horas oficiais (MinutesPlayed), em lotes
    const minutes = new Map<string, number>()
    for (let i = 0; i < titles.length; i += 100) {
      const batch = titles.slice(i, i + 100)
      try {
        const r = (await getJson(http, 'https://userstats.xboxlive.com/batch', {
          method: 'POST',
          headers: { ...xbl(a), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            arrangebyfield: 'xuid',
            xuids: [a.xuid],
            stats: batch.map((t) => ({ name: 'MinutesPlayed', titleid: t.titleId }))
          })
        })) as { statlistscollection?: { stats?: { titleid?: string; value?: string | number }[] }[] }
        for (const s of r?.statlistscollection?.[0]?.stats ?? []) {
          const v = Number(s.value)
          if (s.titleid && Number.isFinite(v)) minutes.set(s.titleid, Math.round(v))
        }
      } catch (e) {
        if (e instanceof AccountExpiredError) throw e
      }
    }

    return titles.map((t) => {
      cache.set(
        `title_${t.pfn}`,
        JSON.stringify({ id: t.titleId, cur: t.achievement?.currentAchievements ?? 0, tot: t.achievement?.totalAchievements ?? 0 })
      )
      return {
        platformGameId: t.pfn as string,
        name: (t.name as string).replace(/\s*\(PC\)\s*$/i, '').trim(),
        coverUrl: t.displayImage || null,
        playtimeMinutes: minutes.get(t.titleId as string) ?? null
      }
    })
  },

  async achievements(c, http, cache, games: AccountGame[]) {
    const a = await xboxAuth(c.accessToken, http, nowS())
    const out = new Map<string, AccountAchievement[]>()
    for (const g of games) {
      const raw = cache.get(`title_${g.platformGameId}`)
      if (!raw) continue
      let t: { id: string; cur: number; tot: number }
      try {
        t = JSON.parse(raw)
      } catch {
        continue
      }
      if (!t.tot) continue
      // só volta a pedir quando o número de desbloqueadas muda
      const stamp = `${t.cur}/${t.tot}`
      if (cache.get(`ach_${t.id}`) === stamp) continue
      let r: {
        achievements?: {
          id?: string
          name?: string
          description?: string
          lockedDescription?: string
          progressState?: string
          progression?: { timeUnlocked?: string }
          mediaAssets?: { type?: string; url?: string }[]
          rarity?: { currentPercentage?: number }
        }[]
      }
      try {
        r = (await getJson(
          http,
          `https://achievements.xboxlive.com/users/xuid(${a.xuid})/achievements?titleId=${encodeURIComponent(t.id)}&maxItems=1000`,
          { headers: xbl(a) }
        )) as typeof r
      } catch (e) {
        if (e instanceof AccountOfflineError) throw e
        // conquistas de um jogo recusadas (401/403) não invalidam a conta: pára este ciclo e tenta no próximo
        if (e instanceof AccountExpiredError) break
        // outro erro neste jogo: segue para os outros e tenta este no próximo ciclo
        continue
      }
      const list: AccountAchievement[] = []
      for (const x of r?.achievements ?? []) {
        if (!x.id || !x.name) continue
        const achieved = x.progressState === 'Achieved'
        const at = achieved ? Math.floor(Date.parse(x.progression?.timeUnlocked ?? '') / 1000) : NaN
        list.push({
          apiName: x.id,
          name: x.name,
          description: (achieved ? x.description : x.lockedDescription || x.description) || null,
          iconUrl: x.mediaAssets?.find((m) => m.type === 'Icon')?.url ?? null,
          rarityPct: typeof x.rarity?.currentPercentage === 'number' ? x.rarity.currentPercentage : null,
          unlockedAt: achieved ? (Number.isFinite(at) && at > 0 ? at : 0) : null
        })
      }
      out.set(g.platformGameId, list)
      cache.set(`ach_${t.id}`, stamp)
    }
    return out
  }
}

export const xboxForTests = { CLIENT_ID, REDIRECT }
