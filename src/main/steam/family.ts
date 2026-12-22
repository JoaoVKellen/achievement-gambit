import type { LoginTarget } from '../accounts/loginWindow'
import { AccountExpiredError, AccountOfflineError, getJson, type Fetch } from '../accounts/types'
import type { Db } from '../db/database'
import * as repo from '../db/repo'

/**
 * Steam Family: jogos que a família partilha contigo. A Steam só os dá a quem tem sessão iniciada
 * no site (a chave da Steam não serve), por isso o login é feito na página oficial da loja, numa
 * sessão do navegador guardada só neste PC. O acesso (dura cerca de 24 h) é lido da própria sessão,
 * do cookie da loja; quando acaba, a sessão renova-se sozinha (storeSession.ts). A app nunca o copia
 * para a base de dados nem para os registos.
 * Até dezembro de 2026 vinha de pointssummary/ajaxgetasyncconfig, que deixou de devolver JSON.
 */
export const STEAM_STORE_PARTITION = 'persist:steam-store'
export const STEAM_STORE_URL = 'https://store.steampowered.com/'
export const STEAM_SESSION_COOKIE = 'steamLoginSecure'
const API = 'https://api.steampowered.com/IFamilyGroupsService'

/** Login na página da Steam: acaba assim que a loja tem a sessão aberta, seja qual for a página onde pára. */
export const steamFamilyLogin: LoginTarget = {
  id: 'steamfamily',
  loginUrl: 'https://store.steampowered.com/login/?redir=about',
  allowedHosts: ['steampowered.com', 'steamcommunity.com'],
  partition: STEAM_STORE_PARTITION,
  captureCode: () => null,
  sessionCookie: { url: STEAM_STORE_URL, name: STEAM_SESSION_COOKIE, parse: (value) => parseSessionCookie(value) }
}

/** O cookie da sessão é "SteamID||acesso"; null se não for isso ou se o acesso já acabou (ou está a acabar). */
export function parseSessionCookie(value: string, nowMs = Date.now()): string | null {
  let text: string
  try {
    text = decodeURIComponent(value)
  } catch {
    return null
  }
  const [id, token] = text.split('||')
  if (!token || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token) || tokenSteamId(token) !== id) return null
  const exp = claims(token)?.exp
  return typeof exp === 'number' && exp * 1000 > nowMs + 60_000 ? token : null
}

function claims(token: string): { sub?: unknown; exp?: unknown } | null {
  try {
    const part = token.split('.')[1]
    return part ? (JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as { sub?: unknown; exp?: unknown }) : null
  } catch {
    return null
  }
}

/** SteamID64 de quem tem a sessão (vem dentro do próprio acesso). */
export function tokenSteamId(token: string): string | null {
  const sub = claims(token)?.sub
  return typeof sub === 'string' && /^\d{17}$/.test(sub) ? sub : null
}

export interface FamilyApp {
  appId: number
  name: string
  /** SteamID64 de quem tem o jogo na família */
  owners: string[]
}

export type FamilyResult =
  | { kind: 'familia'; name: string | null; members: number; apps: FamilyApp[] }
  | { kind: 'sem-familia' }

const q = (o: Record<string, string>): string => new URLSearchParams(o).toString()

/** Família e jogos partilhados (sem os teus, sem os que a família exclui, sem os grátis). */
export async function fetchFamily(token: string, http: Fetch): Promise<FamilyResult> {
  const steamid = tokenSteamId(token)
  if (!steamid) throw new Error('Acesso da Steam sem SteamID')
  const g = (await getJson(
    http,
    `${API}/GetFamilyGroupForUser/v1/?${q({ access_token: token, steamid, include_family_group_response: 'true' })}`
  )) as { response?: { family_groupid?: unknown; is_not_member_of_any_group?: unknown; family_group?: { name?: unknown; members?: unknown[] } } }
  const r = g?.response
  const groupId = typeof r?.family_groupid === 'string' || typeof r?.family_groupid === 'number' ? String(r.family_groupid) : ''
  if (!r || r.is_not_member_of_any_group === true || !/^\d+$/.test(groupId) || groupId === '0') return { kind: 'sem-familia' }
  const lib = (await getJson(
    http,
    `${API}/GetSharedLibraryApps/v1/?${q({
      access_token: token,
      family_groupid: groupId,
      steamid,
      include_own: 'false',
      include_excluded: 'false',
      include_free: 'false',
      include_non_games: 'false',
      language: 'portuguese'
    })}`
  )) as { response?: { apps?: unknown[] } }
  const apps: FamilyApp[] = []
  const seen = new Set<number>()
  for (const raw of lib?.response?.apps ?? []) {
    const a = raw as { appid?: unknown; name?: unknown; owner_steamids?: unknown; exclude_reason?: unknown }
    if (typeof a.appid !== 'number' || !Number.isInteger(a.appid) || a.appid <= 0 || seen.has(a.appid)) continue
    if (typeof a.exclude_reason === 'number' && a.exclude_reason !== 0) continue
    const owners = Array.isArray(a.owner_steamids) ? a.owner_steamids.map(String).filter((s) => /^\d{17}$/.test(s)) : []
    // os teus jogos já vêm da tua conta
    if (owners.includes(steamid)) continue
    const name = typeof a.name === 'string' ? a.name.trim() : ''
    seen.add(a.appid)
    apps.push({ appId: a.appid, name: name || `App ${a.appid}`, owners })
  }
  const name = typeof r.family_group?.name === 'string' && r.family_group.name.trim() ? r.family_group.name.trim() : null
  const members = Array.isArray(r.family_group?.members) ? r.family_group.members.length : 0
  return { kind: 'familia', name, members, apps }
}

// ---------------------------------------------------------------------------------------------
// Recolha e estado

export type FamilyStatus = 'desligado' | 'ligado' | 'sem-familia' | 'expirada' | 'erro'
const KEY = { on: 'steam_family_on', status: 'steam_family_status', name: 'steam_family_name', count: 'steam_family_count', members: 'steam_family_members' }

export interface FamilyView {
  status: FamilyStatus
  /** nome da família na Steam */
  name: string | null
  /** jogos partilhados contigo */
  gameCount: number | null
  members: number | null
}

export function familyView(db: Db): FamilyView {
  if (repo.getSyncState(db, KEY.on) !== '1') return { status: 'desligado', name: null, gameCount: null, members: null }
  const s = repo.getSyncState(db, KEY.status) as FamilyStatus | null
  const status: FamilyStatus = s === 'sem-familia' || s === 'expirada' || s === 'erro' ? s : 'ligado'
  const n = (k: string): number | null => {
    const v = repo.getSyncState(db, k)
    return v !== null && /^\d+$/.test(v) ? Number(v) : null
  }
  return { status, name: repo.getSyncState(db, KEY.name) || null, gameCount: n(KEY.count), members: n(KEY.members) }
}

/** Junta os jogos partilhados à biblioteca, como jogos da Steam marcados "Família". */
export function mergeFamilyGames(db: Db, apps: FamilyApp[]): void {
  db.transaction(() => {
    const shared = new Set<string>()
    for (const a of apps) {
      const pid = String(a.appId)
      shared.add(pid)
      if (repo.findGameIdByLink(db, 'steam', pid) !== null) continue
      const id =
        (a.name.startsWith('App ') ? null : repo.findGameIdByName(db, a.name)) ??
        repo.upsertGame(db, { name: a.name, coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: false })
      repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: pid, installDir: null })
    }
    repo.setFamilyLinks(db, shared)
  })()
}

export interface FamilySyncDeps {
  db: Db
  http: Fetch
  /** acesso da sessão guardada (renew: pede um novo, porque a Steam recusou o atual); null se a sessão acabou */
  token(renew?: boolean): Promise<string | null>
  log: (msg: string) => void
}

async function renewed(d: FamilySyncDeps): Promise<string | null> {
  try {
    return await d.token(true)
  } catch (e) {
    throw new AccountOfflineError(e instanceof Error ? e.message : String(e))
  }
}

/** Recolha da Steam Family (só com a ligação feita). Nunca lança. */
export async function syncSteamFamily(d: FamilySyncDeps): Promise<boolean> {
  const { db } = d
  if (repo.getSyncState(db, KEY.on) !== '1') return false
  let token: string | null
  try {
    token = await d.token()
  } catch (e) {
    d.log(`Steam Family: sem ligação à loja (${e instanceof Error ? e.message : String(e)})`)
    return false
  }
  if (!token) {
    repo.setSyncState(db, KEY.status, 'expirada')
    return true
  }
  try {
    let r: FamilyResult
    try {
      r = await fetchFamily(token, d.http)
    } catch (e) {
      if (!(e instanceof AccountExpiredError)) throw e
      // recusado antes do prazo: tenta uma vez com um acesso novo, antes de pedir ao João para entrar outra vez
      const fresh = await renewed(d)
      if (!fresh || fresh === token) throw e
      r = await fetchFamily(fresh, d.http)
    }
    if (r.kind === 'sem-familia') {
      mergeFamilyGames(db, [])
      repo.setSyncState(db, KEY.status, 'sem-familia')
      repo.setSyncState(db, KEY.count, '0')
      return true
    }
    mergeFamilyGames(db, r.apps)
    repo.setSyncState(db, KEY.status, 'ligado')
    repo.setSyncState(db, KEY.count, String(r.apps.length))
    repo.setSyncState(db, KEY.members, String(r.members))
    if (r.name) repo.setSyncState(db, KEY.name, r.name)
    return true
  } catch (e) {
    if (e instanceof AccountExpiredError) repo.setSyncState(db, KEY.status, 'expirada')
    else if (!(e instanceof AccountOfflineError)) {
      repo.setSyncState(db, KEY.status, 'erro')
      d.log(`Steam Family falhou: ${e instanceof Error ? e.message : String(e)}`)
    }
    return true
  }
}

/** Ligação feita (o acesso foi lido depois do login). */
export function setFamilyConnected(db: Db): void {
  repo.setSyncState(db, KEY.on, '1')
  repo.setSyncState(db, KEY.status, 'ligado')
}

/** Desligar: os jogos que só estavam cá pela família (e nunca jogados) saem da biblioteca. */
export function disconnectFamily(db: Db): void {
  repo.setSyncState(db, KEY.on, '0')
  for (const k of [KEY.status, KEY.name, KEY.count, KEY.members]) repo.setSyncState(db, k, '')
  mergeFamilyGames(db, [])
}
