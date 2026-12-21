import { AccountExpiredError, AccountOfflineError, type Fetch } from '../accounts/types'
import { RA_MEDIA, RA_SITE } from '../../shared/retro'

/** Conta do RetroAchievements: o nome de utilizador e a chave da Web API (nunca a palavra-passe). */
export interface RetroCredentials {
  user: string
  key: string
}

export interface RaGameSummary {
  gameId: number
  title: string
  consoleId: number
  iconUrl: string | null
  maxPossible: number
  numAwarded: number
  numAwardedHardcore: number
}

export interface RaAchievement {
  id: number
  title: string
  description: string | null
  points: number
  badgeUrl: string | null
  /** 0 a 100, pelos jogadores do jogo */
  rarityPct: number | null
  /** segundos desde epoch; null se ainda bloqueada */
  unlockedAt: number | null
  hardcore: boolean
}

export interface RaGame {
  gameId: number
  title: string
  consoleId: number
  boxArtUrl: string | null
  achievements: RaAchievement[]
}

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : 0)
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
/** imagens do site: caminhos relativos ("/Images/042952.png") */
const media = (path: unknown): string | null => {
  const p = str(path)
  return p && /^\/[A-Za-z0-9_\-/.]+$/.test(p) ? `${RA_MEDIA}${p}` : null
}

/** "2016-03-12 17:47:29" (UTC) ou ISO 8601, em segundos desde epoch */
export function raDate(v: unknown): number | null {
  const s = str(v)
  if (!s) return null
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? `${s.replace(' ', 'T')}Z` : s
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null
}

export const validUser = (u: string): boolean => /^[A-Za-z0-9_.-]{2,32}$/.test(u)
export const validKey = (k: string): boolean => /^[A-Za-z0-9]{16,64}$/.test(k)

/** Pedido à API do site. 401/403 = chave recusada; rede em baixo = offline. */
async function call(http: Fetch, c: RetroCredentials, endpoint: string, params: Record<string, string | number>): Promise<unknown> {
  const q = new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), u: c.user, y: c.key })
  let res
  try {
    res = await http(`${RA_SITE}/API/${endpoint}?${q.toString()}`)
  } catch (e) {
    throw new AccountOfflineError(e instanceof Error ? e.message : String(e))
  }
  if (res.status === 401 || res.status === 403) throw new AccountExpiredError(`HTTP ${res.status}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

/** Confirma a conta; devolve o nome como o site o escreve. */
export async function raProfile(http: Fetch, c: RetroCredentials): Promise<{ user: string }> {
  const p = obj(await call(http, c, 'API_GetUserProfile.php', {}))
  const user = str(p.User)
  if (!user) throw new AccountExpiredError('perfil vazio')
  return { user }
}

/** Jogos com progresso na conta (até 2000, em páginas de 500). */
export async function raCompletion(http: Fetch, c: RetroCredentials): Promise<RaGameSummary[]> {
  const out: RaGameSummary[] = []
  for (let offset = 0; offset < 2000; offset += 500) {
    const page = obj(await call(http, c, 'API_GetUserCompletionProgress.php', { c: 500, o: offset }))
    const results = Array.isArray(page.Results) ? page.Results : []
    for (const r of results) {
      const o = obj(r)
      const gameId = num(o.GameID)
      const title = str(o.Title)
      if (!gameId || !title) continue
      out.push({
        gameId, title, consoleId: num(o.ConsoleID), iconUrl: media(o.ImageIcon),
        maxPossible: num(o.MaxPossible), numAwarded: num(o.NumAwarded), numAwardedHardcore: num(o.NumAwardedHardcore)
      })
    }
    if (results.length < 500 || out.length >= num(page.Total)) break
  }
  return out
}

/** As conquistas de um jogo, com as do jogador. */
export async function raGame(http: Fetch, c: RetroCredentials, gameId: number): Promise<RaGame> {
  const g = obj(await call(http, c, 'API_GetGameInfoAndUserProgress.php', { g: gameId }))
  const players = num(g.NumDistinctPlayers) || num(g.NumDistinctPlayersCasual)
  const list = Object.values(obj(g.Achievements)).map(obj)
  const achievements: RaAchievement[] = list
    .filter((a) => num(a.ID) > 0 && str(a.Title))
    .sort((a, b) => num(a.DisplayOrder) - num(b.DisplayOrder) || num(a.ID) - num(b.ID))
    .map((a) => {
      const hard = raDate(a.DateEarnedHardcore)
      const soft = raDate(a.DateEarned)
      const badge = str(a.BadgeName)
      return {
        id: num(a.ID),
        title: str(a.Title) as string,
        description: str(a.Description),
        points: num(a.Points),
        badgeUrl: badge && /^[A-Za-z0-9_]+$/.test(badge) ? `${RA_MEDIA}/Badge/${badge}.png` : null,
        rarityPct: players > 0 ? Math.min(100, Math.round((num(a.NumAwarded) / players) * 1000) / 10) : null,
        unlockedAt: hard ?? soft,
        hardcore: hard !== null
      }
    })
  return { gameId, title: str(g.Title) ?? '', consoleId: num(g.ConsoleID), boxArtUrl: media(g.ImageBoxArt), achievements }
}
