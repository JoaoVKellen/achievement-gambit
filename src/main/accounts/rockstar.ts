import { getJson, AccountExpiredError, type AccountAchievement, type AccountGame, type AccountProvider, type Credentials, type Fetch } from './types'

/**
 * Rockstar Games (Social Club), não oficial: a Rockstar não tem login para outras apps, por isso a app
 * lê o Social Club como o próprio site faz. O login é feito na página oficial, numa sessão própria que
 * fica guardada (para a página renovar o token sozinha). Os pedidos à API vão pela própria página
 * (ver rockstarPage.ts), com o token de sessão do cookie BearerToken, que nunca sai da página.
 *
 * Lista de conquistas: achievements/all (sem login). Desbloqueios: achievements/awardedAchievements.
 */
export const ROCKSTAR_PARTITION = 'persist:rockstar-socialclub'
export const SOCIAL_CLUB_PAGE = 'https://socialclub.rockstargames.com/games/rdr2/pc/achievements'
const API = 'https://scapi.rockstargames.com/achievements'
const ICON_BASE = 'https://s.rsg.sc/sc/images/react/games/'
/** Pedidos com este cabeçalho levam o token da página (o pedido corre dentro do Social Club). */
export const PAGE_BEARER = 'Bearer pagina'

/**
 * Títulos do Social Club com conquistas no PC, e as chaves dos mesmos jogos no Rockstar Games Launcher
 * (as de platform/rockstar.ts), para juntar aos jogos instalados. A primeira chave é a da biblioteca.
 */
export const ROCKSTAR_TITLES: { title: string; keys: string[]; name: string }[] = [
  { title: 'gtav', keys: ['Grand Theft Auto V', 'GTAV Enhanced'], name: 'Grand Theft Auto V' },
  { title: 'rdr2', keys: ['Red Dead Redemption 2'], name: 'Red Dead Redemption 2' },
  { title: 'gtaiv', keys: ['Grand Theft Auto IV'], name: 'Grand Theft Auto IV' },
  { title: 'mp3', keys: ['Max Payne 3'], name: 'Max Payne 3' },
  { title: 'lan', keys: ['L.A. Noire'], name: 'L.A. Noire' }
]

const titleOfKey = (key: string): string | null => ROCKSTAR_TITLES.find((t) => t.keys.includes(key))?.title ?? null

/** Fetch que corre dentro da página do Social Club; posto pelo processo principal. */
let pageFetch: Fetch | null = null
export function setRockstarFetch(f: Fetch | null): void {
  pageFetch = f
}

interface TokenAccount {
  rockstarId: string
  nickname: string
  exp: number | null
}

/** Dono do token de sessão do Social Club (lido das declarações do token; só para saber de quem é). */
export function tokenAccount(token: string): TokenAccount | null {
  try {
    const part = token.split('.')[1]
    if (!part) return null
    const json = JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')) as Record<string, unknown>
    const id = typeof json.nameid === 'number' ? String(json.nameid) : typeof json.nameid === 'string' ? json.nameid : ''
    const nickname = typeof json['scAuth.Nickname'] === 'string' ? (json['scAuth.Nickname'] as string).trim() : ''
    if (!/^\d+$/.test(id) || !nickname) return null
    return { rockstarId: id, nickname, exp: typeof json.exp === 'number' ? json.exp : null }
  } catch {
    return null
  }
}

const ENTITIES: Record<string, string> = { '&amp;': '&', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' }
export function decodeEntities(s: string): string {
  return s.replace(/&(amp|quot|#39|apos|lt|gt|nbsp);/g, (m) => ENTITIES[m] ?? m).replace(/&#(\d+);/g, (_m, n: string) => String.fromCharCode(Number(n)))
}

export function iconUrl(title: string, id: string): string | null {
  return /^\d+$/.test(id) ? `${ICON_BASE}${title}/achievements/achievement${id.padStart(2, '0')}.png` : null
}

function apiUrl(path: string, q: Record<string, string>): string {
  return `${API}/${path}?${new URLSearchParams(q).toString()}`
}

/** A API responde {status: true} quando correu bem. */
function checked(body: unknown): Record<string, unknown> | null {
  const b = body as { status?: unknown } | null
  return b && b.status === true ? (b as Record<string, unknown>) : null
}

interface SchemaRow {
  id: string
  name: string
  description: string | null
}

export function parseSchema(body: unknown): SchemaRow[] {
  const b = checked(body)
  const rows = Array.isArray(b?.achievements) ? (b?.achievements as Record<string, unknown>[]) : []
  const out: SchemaRow[] = []
  for (const r of rows) {
    const id = typeof r.id === 'number' ? String(r.id) : typeof r.id === 'string' ? r.id : ''
    if (!id) continue
    const name = typeof r.name === 'string' && r.name.trim() ? decodeEntities(r.name.trim()) : id
    const description = typeof r.description === 'string' && r.description.trim() ? decodeEntities(r.description.trim()) : null
    out.push({ id, name, description })
  }
  return out
}

/** Desbloqueios: id → segundos (0 se a data não vier). Entradas só com progresso ("achieved": false) não contam. */
export function parseAwarded(body: unknown): { played: boolean; unlocked: Map<string, number> } | null {
  const b = checked(body)
  if (!b) return null
  const awarded = b.awardedAchievements
  const unlocked = new Map<string, number>()
  if (!awarded || typeof awarded !== 'object') return { played: false, unlocked }
  const entries = Object.entries(awarded as Record<string, { achieved?: boolean; dateAchieved?: string }>)
  for (const [id, a] of entries) {
    if (a?.achieved === false) continue
    const t = a?.dateAchieved ? Date.parse(a.dateAchieved) : NaN
    unlocked.set(id, Number.isFinite(t) && t > 0 ? Math.floor(t / 1000) : 0)
  }
  return { played: entries.length > 0, unlocked }
}

const MONTH = 30 * 24 * 3600

export const rockstarProvider: AccountProvider = {
  id: 'rockstar',
  platform: 'rockstar',
  partition: ROCKSTAR_PARTITION,
  get http(): Fetch | undefined {
    return pageFetch ?? undefined
  },
  loginUrl: SOCIAL_CLUB_PAGE,
  allowedHosts: ['rockstargames.com'],
  captureCode: () => null,
  codePage: {
    matches: (url) => {
      try {
        return new URL(url).hostname === 'socialclub.rockstargames.com'
      } catch {
        return false
      }
    },
    // o cookie de sessão do Social Club, que a página também lê
    script: `(document.cookie.match(/(?:^|;\\s*)BearerToken=([^;]+)/) || [])[1] || ''`,
    parse: (text) => {
      const token = decodeURIComponent(text.trim())
      return tokenAccount(token) ? token : null
    }
  },

  async exchange(code, _http, nowSec): Promise<Credentials> {
    const who = tokenAccount(code)
    if (!who) throw new AccountExpiredError('Sessão do Social Club inválida')
    // o token é renovado pela própria página; a "validade" aqui só marca quando voltar a confirmar a sessão
    return { accessToken: 'socialclub', refreshToken: null, expiresAt: nowSec + MONTH, userId: who.rockstarId, extra: { name: who.nickname } }
  },

  async refresh(c, _http, nowSec) {
    return { ...c, expiresAt: nowSec + MONTH }
  },

  async userName(c) {
    return c.extra?.name || 'Rockstar'
  },

  /** A Rockstar não tem biblioteca: entram os jogos com conquistas do Social Club em que já jogaste. */
  async listGames(c, http, cache) {
    const out: AccountGame[] = []
    for (const t of ROCKSTAR_TITLES) {
      const body = await getJson(http, apiUrl('awardedAchievements', { title: t.title, platform: 'pc', rockstarId: c.userId }), {
        headers: { Authorization: PAGE_BEARER, 'X-Requested-With': 'XMLHttpRequest' }
      })
      const a = parseAwarded(body)
      if (!a) continue
      cache.set(`awarded_${t.title}`, JSON.stringify([...a.unlocked]))
      if (a.played) out.push({ platformGameId: t.keys[0], name: t.name, coverUrl: null, playtimeMinutes: null })
    }
    return out
  },

  async achievements(_c, http, cache, games) {
    const out = new Map<string, AccountAchievement[]>()
    const titles = new Set(games.map((g) => titleOfKey(g.platformGameId)).filter((t): t is string => t !== null))
    for (const t of ROCKSTAR_TITLES.filter((x) => titles.has(x.title))) {
      let schema: SchemaRow[] = []
      const saved = cache.get(`schema_${t.title}`)
      if (saved) {
        try {
          schema = JSON.parse(saved) as SchemaRow[]
        } catch {
          schema = []
        }
      }
      if (!schema.length) {
        try {
          schema = parseSchema(await getJson(http, apiUrl('all', { title: t.title, platform: 'pc' }), { headers: { 'X-Requested-With': 'XMLHttpRequest' } }))
          if (schema.length) cache.set(`schema_${t.title}`, JSON.stringify(schema))
        } catch (e) {
          if (e instanceof AccountExpiredError) break
          continue
        }
      }
      if (!schema.length) continue
      let unlocked = new Map<string, number>()
      try {
        unlocked = new Map(JSON.parse(cache.get(`awarded_${t.title}`) ?? '[]') as [string, number][])
      } catch {
        unlocked = new Map()
      }
      const list: AccountAchievement[] = schema.map((s) => ({
        apiName: s.id,
        name: s.name,
        description: s.description,
        iconUrl: iconUrl(t.title, s.id),
        rarityPct: null,
        unlockedAt: unlocked.has(s.id) ? (unlocked.get(s.id) as number) : null
      }))
      // o mesmo título serve as duas edições do GTA V instaladas pelo launcher
      for (const key of t.keys) out.set(key, list)
    }
    return out
  }
}

export const rockstarForTests = { API, ICON_BASE }
