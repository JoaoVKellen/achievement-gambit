const BASE = 'https://api.steampowered.com'

/** Perfil ou detalhes de jogo privados. */
export class SteamPrivateProfileError extends Error {
  constructor() {
    super('Perfil Steam privado')
    this.name = 'SteamPrivateProfileError'
  }
}

/** Chave inválida ou sem permissão. */
export class SteamKeyError extends Error {
  constructor() {
    super('Chave Steam inválida')
    this.name = 'SteamKeyError'
  }
}

/** Sem rede, limite de pedidos ou erro do servidor: tentar no ciclo seguinte. */
export class SteamOfflineError extends Error {
  /** network: fetch rejeitado/timeout; rate: 429 (limite de pedidos); http: 5xx, 4xx inesperado ou resposta ilegível */
  constructor(public readonly kind: 'network' | 'rate' | 'http' = 'http') {
    super('Steam indisponível')
    this.name = 'SteamOfflineError'
  }
}

export interface OwnedGame {
  appId: number
  name: string
  playtimeMinutes: number
}
export interface SchemaAchievement {
  apiName: string
  name: string
  description: string
  icon: string
  /** a Steam esconde-a até ser feita (pode ter spoilers) */
  hidden?: boolean
}
export interface PlayerAchievement {
  apiName: string
  achieved: boolean
  unlockTime: number
}

export interface SteamApi {
  ownedGames(steamId: string): Promise<OwnedGame[]>
  schema(appId: number, lang?: string): Promise<SchemaAchievement[]>
  playerAchievements(steamId: string, appId: number): Promise<PlayerAchievement[]>
  globalPercentages(appId: number): Promise<Record<string, number>>
  /** estatísticas do jogador neste jogo (os valores das barras); null = a Steam não as deu */
  userStats?(steamId: string, appId: number): Promise<Record<string, number> | null>
  playerSummary(steamId: string): Promise<{ name: string; avatarUrl: string }>
  /** appids da lista de desejos (Descobrir); lista privada dá SteamPrivateProfileError */
  wishlist?(steamId: string): Promise<{ appId: number; addedAt: number }[]>
}

type Json = Record<string, unknown>

function obj(v: unknown): Json {
  return typeof v === 'object' && v !== null ? (v as Json) : {}
}
function arr(v: unknown): Json[] {
  return Array.isArray(v) ? v.map(obj) : []
}

export function createSteamApi(key: string, fetchFn: typeof fetch, timeoutMs = 15000): SteamApi {
  /** Devolve status e JSON (ou null). Nunca inclui o URL (tem a chave) em erros. */
  async function call(
    path: string,
    params: Record<string, string>,
    withKey = true
  ): Promise<{ status: number; json: Json | null }> {
    const q = new URLSearchParams()
    if (withKey) q.set('key', key)
    for (const [k, v] of Object.entries(params)) q.set(k, v)
    q.set('format', 'json')
    let res: Response
    try {
      res = await fetchFn(`${BASE}/${path}?${q.toString()}`, { signal: AbortSignal.timeout(timeoutMs) })
    } catch {
      throw new SteamOfflineError('network')
    }
    if (res.status === 429) throw new SteamOfflineError('rate')
    if (res.status >= 500) throw new SteamOfflineError()
    let json: Json | null = null
    try {
      json = obj(await res.json())
    } catch {
      json = null
    }
    return { status: res.status, json }
  }

  /** Para endpoints sem caso especial: 401/403 = chave; resto não-JSON = offline. */
  async function simple(path: string, params: Record<string, string>, withKey = true): Promise<Json> {
    const { status, json } = await call(path, params, withKey)
    if (status === 401 || status === 403) throw new SteamKeyError()
    if (status < 200 || status >= 300 || json === null) throw new SteamOfflineError()
    return json
  }

  return {
    async ownedGames(steamId) {
      const r = obj((await simple('IPlayerService/GetOwnedGames/v1/', {
        steamid: steamId,
        include_appinfo: '1',
        include_played_free_games: '1'
      })).response)
      if (!Array.isArray(r.games) && typeof r.game_count !== 'number') throw new SteamPrivateProfileError()
      return arr(r.games).map((g) => ({
        appId: Number(g.appid),
        name: String(g.name ?? ''),
        playtimeMinutes: Number(g.playtime_forever ?? 0)
      }))
    },

    async wishlist(steamId) {
      const r = obj((await simple('IWishlistService/GetWishlist/v1/', { steamid: steamId })).response)
      // lista privada: a resposta vem vazia, sem "items"
      if (!Array.isArray(r.items)) {
        if (Object.keys(r).length === 0) throw new SteamPrivateProfileError()
        return []
      }
      return arr(r.items)
        .map((it) => ({ appId: Number(it.appid), addedAt: Number(it.date_added ?? 0) }))
        .filter((it) => Number.isSafeInteger(it.appId) && it.appId > 0)
    },

    async schema(appId, lang = 'portuguese') {
      const j = await simple('ISteamUserStats/GetSchemaForGame/v2/', { appid: String(appId), l: lang })
      const stats = obj(obj(j.game).availableGameStats)
      return arr(stats.achievements).map((a) => ({
        apiName: String(a.name),
        name: String(a.displayName ?? a.name),
        description: String(a.description ?? ''),
        icon: String(a.icon ?? ''),
        ...(Number(a.hidden) === 1 ? { hidden: true } : {})
      }))
    },

    async playerAchievements(steamId, appId) {
      const { status, json } = await call('ISteamUserStats/GetPlayerAchievements/v1/', {
        steamid: steamId,
        appid: String(appId)
      })
      const ps = obj(json?.playerstats)
      if (ps.success === false) {
        const err = String(ps.error ?? '')
        if (/not public/i.test(err)) throw new SteamPrivateProfileError()
        if (/no stats/i.test(err)) return []
      }
      if (status === 401 || status === 403) throw new SteamKeyError()
      if (status < 200 || status >= 300 || json === null || ps.success !== true) throw new SteamOfflineError()
      return arr(ps.achievements).map((a) => ({
        apiName: String(a.apiname),
        achieved: Number(a.achieved) === 1,
        unlockTime: Number(a.unlocktime ?? 0)
      }))
    },

    async userStats(steamId, appId) {
      // jogo sem estatísticas ou perfil privado: 4xx, que aqui só quer dizer "não há valores"
      const { status, json } = await call('ISteamUserStats/GetUserStatsForGame/v2/', { steamid: steamId, appid: String(appId) })
      if (status !== 200 || json === null || !json.playerstats) return null
      const out: Record<string, number> = {}
      for (const s of arr(obj(json.playerstats).stats)) if (typeof s.value === 'number') out[String(s.name)] = s.value
      return out
    },

    async globalPercentages(appId) {
      // Sem chave: 4xx (jogo sem conquistas, gameid inválido) não é erro de chave.
      const { status, json: j } = await call(
        'ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/',
        { gameid: String(appId) },
        false
      )
      if (status >= 400 && status < 500) return {}
      if (status < 200 || status >= 300 || j === null) throw new SteamOfflineError()
      const out: Record<string, number> = {}
      for (const a of arr(obj(j.achievementpercentages).achievements)) {
        const p = Number(a.percent)
        if (Number.isFinite(p)) out[String(a.name)] = p
      }
      return out
    },

    async playerSummary(steamId) {
      const j = await simple('ISteamUser/GetPlayerSummaries/v2/', { steamids: steamId })
      const p = arr(obj(j.response).players)[0]
      if (!p) throw new SteamOfflineError()
      return { name: String(p.personaname ?? ''), avatarUrl: String(p.avatarfull ?? '') }
    }
  }
}
