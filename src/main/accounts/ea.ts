import { createHmac, randomBytes } from 'node:crypto'
import { getJson, AccountExpiredError, type AccountGame, type AccountProvider, type Credentials, type Fetch } from './types'

/**
 * EA app: o mesmo login e os mesmos serviços da EA app (não oficiais), como na integração EA do GOG Galaxy.
 */
const CLIENT_ID = 'JUNO_PC_CLIENT'
const CLIENT_SECRET = '4mRLtYMb6vq9qglomWEaT4ChxsXWcyqbQpuBNfMPOYOiDmYYQmjuaBsF2Zp0RyVeWkfqhE9TuGgAw7te'
const REDIRECT = 'qrc:///html/login_successful.html'
const TOKEN = 'https://accounts.ea.com/connect/token'
const API = 'https://service-aggregation-layer.juno.ea.com/graphql'
const SIGN_KEY = 'ISa3dpGOc8wW7Adn4auACSQmaccrOyR2'

const b64url = (b: Buffer | string): string => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** Assinatura do PC que a página de login da EA app pede (sem dados reais do computador). */
export function pcSign(now = new Date()): string {
  const ts = `${now.getUTCFullYear()}-${now.getUTCMonth() + 1}-${now.getUTCDate()} ${now.getUTCHours()}:${now.getUTCMinutes()}:${now.getUTCSeconds()}:${now.getUTCMilliseconds()}`
  const payload = b64url(
    JSON.stringify({ av: 'v1', bsn: 'None', gid: 0, hsn: 'None', mac: '$000000000000', mid: '14695981039346656037', msn: 'None', sv: 'v1', ts })
  )
  return `${payload}.${b64url(createHmac('sha256', SIGN_KEY).update(payload).digest())}`
}

interface TokenResponse {
  access_token?: string
  refresh_token?: string
  expires_in?: number
}

async function token(http: Fetch, form: Record<string, string>, nowSec: number, previous?: Credentials): Promise<Credentials> {
  let t: TokenResponse
  try {
    t = (await getJson(http, TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...form }).toString()
    })) as TokenResponse
  } catch (e) {
    if (e instanceof Error && /HTTP 4\d\d/.test(e.message)) throw new AccountExpiredError(e.message)
    throw e
  }
  if (!t || typeof t.access_token !== 'string') throw new AccountExpiredError('Resposta de autorização inválida')
  const c: Credentials = {
    accessToken: t.access_token,
    refreshToken: typeof t.refresh_token === 'string' ? t.refresh_token : previous?.refreshToken ?? null,
    expiresAt: nowSec + (typeof t.expires_in === 'number' ? t.expires_in : 3600),
    userId: previous?.userId ?? '',
    extra: previous?.extra
  }
  if (!c.userId) {
    const me = await identity(c, http)
    c.userId = me.pd
    c.extra = { displayName: me.displayName }
  }
  return c
}

const headers = (c: Credentials): Record<string, string> => ({
  Authorization: `Bearer ${c.accessToken}`,
  'x-client-id': 'EAX-JUNO-CLIENT',
  Referer: 'https://pc.ea.com/'
})

async function gql(c: Credentials, http: Fetch, query: string): Promise<Record<string, unknown>> {
  const r = (await getJson(http, `${API}?query=${encodeURIComponent(query)}`, { headers: headers(c) })) as { data?: Record<string, unknown> }
  return r?.data ?? {}
}

async function identity(c: Credentials, http: Fetch): Promise<{ pd: string; displayName: string }> {
  const d = (await gql(c, http, 'query{me{player{pd psd displayName}}}')) as { me?: { player?: { pd?: string | number; displayName?: string } } }
  const p = d.me?.player
  if (!p?.pd) throw new Error('Conta EA sem perfil')
  return { pd: String(p.pd), displayName: p.displayName || 'EA' }
}

export const OWNED_QUERY =
  'query{me{ownedGameProducts(storefronts:[EA] locale:"DEFAULT" paging:{limit:9999,next:null} productFound:true ' +
  'downloadableOnly:false entitlementEnabled:true platforms:[PC]){items{id:originOfferId status ' +
  'product{name gameSlug baseItem(availabilities:[VISIBLE]){gameType} gameProductUser(storefronts:[EA]){ownershipMethods}}}}}}'

interface OwnedItem {
  id?: string
  status?: string
  product?: {
    name?: string
    gameSlug?: string
    baseItem?: { gameType?: string } | null
    gameProductUser?: { ownershipMethods?: string[] } | null
  } | null
}

const SUBSCRIPTION = /VAULT|SUBSCRIPTION|EA_?PLAY|XGP/i
const INACTIVE = new Set(['DISABLED', 'EXPIRED', 'REVOKED', 'DELETED'])

/** Jogo base ativo (não DLC nem conteúdo extra). */
export function isBaseGame(i: OwnedItem): boolean {
  if (!i.id || !i.product?.name) return false
  if (i.status && INACTIVE.has(i.status.toUpperCase())) return false
  const type = (i.product.baseItem?.gameType ?? 'BASE_GAME').toUpperCase()
  return type === 'BASE_GAME' || type === 'COLLECTION'
}

/** Só por subscrição: todas as formas de posse são do EA Play. */
export function isSubscription(i: OwnedItem): boolean {
  const m = i.product?.gameProductUser?.ownershipMethods ?? []
  return m.length > 0 && m.every((x) => SUBSCRIPTION.test(x))
}

export const eaProvider: AccountProvider = {
  id: 'ea',
  platform: 'ea',
  get loginUrl() {
    return (
      'https://accounts.ea.com/connect/auth?' +
      new URLSearchParams({ response_type: 'code', client_id: CLIENT_ID, pc_sign: pcSign(), display: 'junoClient/login', locale: 'pt_PT', redirect_uri: REDIRECT }).toString()
    )
  },
  allowedHosts: ['ea.com', 'eacdn.com', 'origin.com', 'google.com', 'gstatic.com', 'recaptcha.net', 'hcaptcha.com', 'arkoselabs.com', 'facebook.com', 'apple.com', 'live.com', 'microsoft.com', 'playstation.com', 'nintendo.com', 'steamcommunity.com', 'epicgames.com'],

  captureCode(url) {
    const m = /^qrc:\/*html\/login_successful\.html\?(.*)$/.exec(url)
    return m ? new URLSearchParams(m[1]).get('code') : null
  },

  exchange(code, http, nowSec) {
    return token(
      http,
      { grant_type: 'authorization_code', code, redirect_uri: REDIRECT, token_format: 'JWS', code_verifier: b64url(randomBytes(24)) },
      nowSec
    )
  },

  refresh(c, http, nowSec) {
    if (!c.refreshToken) return Promise.reject(new AccountExpiredError('Sem autorização renovável'))
    return token(http, { grant_type: 'refresh_token', refresh_token: c.refreshToken }, nowSec, c)
  },

  async userName(c) {
    return c.extra?.displayName || 'EA'
  },

  async listGames(c, http) {
    const d = (await gql(c, http, OWNED_QUERY)) as { me?: { ownedGameProducts?: { items?: OwnedItem[] } } }
    const items = (d.me?.ownedGameProducts?.items ?? []).filter(isBaseGame)

    // horas oficiais (recentGames), em lotes por gameSlug
    const seconds = new Map<string, number>()
    const slugs = [...new Set(items.map((i) => i.product?.gameSlug).filter((s): s is string => !!s))]
    for (let i = 0; i < slugs.length; i += 50) {
      try {
        const r = (await gql(c, http, `query{me{recentGames(gameSlugs:${JSON.stringify(slugs.slice(i, i + 50))}){items{gameSlug totalPlayTimeSeconds}}}}`)) as {
          me?: { recentGames?: { items?: { gameSlug?: string; totalPlayTimeSeconds?: number }[] } }
        }
        for (const g of r.me?.recentGames?.items ?? []) {
          if (g.gameSlug && typeof g.totalPlayTimeSeconds === 'number') seconds.set(g.gameSlug, g.totalPlayTimeSeconds)
        }
      } catch (e) {
        if (e instanceof AccountExpiredError) throw e
      }
    }

    const out: AccountGame[] = []
    const seen = new Set<string>()
    for (const i of items) {
      const id = i.id as string
      if (seen.has(id)) continue
      seen.add(id)
      const s = i.product?.gameSlug ? seconds.get(i.product.gameSlug) : undefined
      out.push({
        platformGameId: id,
        name: (i.product?.name as string).trim(),
        coverUrl: null,
        playtimeMinutes: s === undefined ? null : Math.round(s / 60),
        subscription: isSubscription(i)
      })
    }
    return out
  }
}

export const eaForTests = { CLIENT_ID, REDIRECT }
