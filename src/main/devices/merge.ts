import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type { Origin, Platform } from '../db/repo'
import { mergeNote, sharedNotes, undoNotes, type SharedNote } from '../notes'
import { normalizeName } from '../library/normalize'
import { recomputeProgress } from '../steam/sync'
import { levelFromXp } from '../xp/rules'
import type { SharedPrefs } from './prefs'
import { emuLinkId, isSystemId, parseEmuLinkId, type SystemId } from '../../shared/emulation'

/**
 * O histórico que passa de um aparelho para o outro (PC e Steam Deck) e a maneira de o juntar.
 *
 * Cada aparelho envia sempre tudo o que sabe, e juntar duas vezes dá o mesmo que juntar uma. O que chega fica
 * marcado com o aparelho (coluna device), para se poder desfazer. Nunca seguem chaves, contas, pastas nem ficheiros.
 */
export const DATA_VERSION = 1
/** a mesma sessão, vista por dois lados, pode diferir uns segundos */
const SAME_SESSION_S = 60

/** '1' = o nome e a fotografia do perfil vieram de outro aparelho */
const PROFILE_KEY = 'profile_from_device'

export type DeviceKind = 'pc' | 'deck'

/** aparelho onde nasceu ('' = o que envia), número da sessão nele, início e fim em segundos */
type SessionRow = [origin: string, id: number, start: number, end: number]
interface SharedAchievement {
  origin: Origin
  platform: Platform | null
  code: string
  name: string
  text: string | null
  icon: string | null
  rarity: number | null
  xp: number
  save: string | null
  /** da lista "por confirmar" (jogo sem loja, confirmada pelo save): não conta para a percentagem do jogo */
  fallback?: true
  /** quando, progresso (atual e total) e hardcore; null = por desbloquear */
  unlock: [at: number, current: number | null, total: number | null, hardcore: number] | null
}
interface SharedGame {
  name: string
  cover: string | null
  /** lojas: id na loja e minutos oficiais */
  links: [platform: Platform, id: string, minutes: number | null][]
  /** jogo sem loja */
  native: boolean
  /** consola, nos jogos de emulação */
  system: SystemId | null
  /** está numa conta de loja do aparelho que envia: entra mesmo sem nunca se ter jogado */
  account?: true
  sessions: SessionRow[]
  achievements: SharedAchievement[]
  /** a lista de conquistas não coube: só vão as desbloqueadas */
  partial?: true
  /** a nota "Onde fiquei" */
  note?: SharedNote
}
interface SharedChallenge {
  period: string; key: string; slot: number; kind: string; target: number
  createdAt: number; completedAt: number; xp: number; title: string | null; endsAt: number
}
export interface DeviceData {
  v: number
  name: string
  kind: DeviceKind
  games: SharedGame[]
  challenges: SharedChallenge[]
  /** nome e fotografia da conta Steam, para o aparelho que não a tem ligada */
  profile?: { name: string; avatar: string | null }
  /** escolhas do perfil e da aparência (prefs.ts) */
  prefs?: SharedPrefs
}

/** Um jogo dito de maneira que outro aparelho o reconheça. */
export type GameRef = Pick<SharedGame, 'name' | 'system'> & { links: [platform: Platform, id: string][] }
export function gameRef(g: repo.GameWithPlatforms): GameRef {
  const emu = g.platforms.find((p) => p.platform === 'emulacao')
  return {
    name: g.name,
    system: emu ? parseEmuLinkId(emu.platformGameId)?.system ?? null : null,
    links: g.platforms.filter((p) => p.platform !== 'native' && p.platform !== 'emulacao').map((p) => [p.platform, p.platformGameId])
  }
}

const https = (u: string | null): string | null => (u && /^https:\/\//.test(u) ? u : null)

function groupBy<T extends { gameId: number }>(rows: T[]): Map<number, T[]> {
  const out = new Map<number, T[]>()
  for (const r of rows) {
    const list = out.get(r.gameId)
    if (list) list.push(r)
    else out.set(r.gameId, [r])
  }
  return out
}

/** Tudo o que este aparelho sabe: o que nasceu nele e o que já recebeu. Só jogos com sessões, conquistas ou de uma conta ligada. */
export function exportData(db: Db, me: { name: string; kind: DeviceKind }): DeviceData {
  const sessions = groupBy(db.prepare(
    `SELECT game_id AS gameId, COALESCE(device, '') AS origin, COALESCE(remote_id, id) AS id, started_at AS s, ended_at AS e
     FROM sessions WHERE ended_at IS NOT NULL ORDER BY started_at, id`
  ).all() as { gameId: number; origin: string; id: number; s: number; e: number }[])
  type A = Omit<SharedAchievement, 'unlock' | 'fallback'> & { gameId: number; fallback: number; at: number | null; current: number | null; total: number | null; hardcore: number | null }
  const achievements = groupBy(db.prepare(
    `SELECT a.game_id AS gameId, a.origin, a.platform, a.api_name AS code, a.name, a.description AS text, a.icon_url AS icon,
            a.rarity_pct AS rarity, a.xp, a.save_state AS save, a.fallback, u.unlocked_at AS at, u.progress_current AS current, u.progress_total AS total, u.hardcore
     FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
     WHERE a.fallback = 0 OR a.game_id IN (SELECT game_id FROM achievements WHERE fallback = 1 AND save_state = 'confirmed') ORDER BY a.api_name, a.origin`
  ).all() as A[])
  const minutes = new Map((db.prepare('SELECT platform, platform_game_id AS id, playtime_minutes AS m FROM game_platforms').all() as { platform: string; id: string; m: number | null }[])
    .map((r) => [`${r.platform}:${r.id}`, r.m]))
  const inAccount = new Set((db.prepare('SELECT DISTINCT game_id AS id FROM game_platforms WHERE in_account = 1').all() as { id: number }[]).map((r) => r.id))
  const notes = sharedNotes(db)
  const games: SharedGame[] = []
  for (const g of repo.listGames(db)) {
    const played = sessions.get(g.id) ?? []
    const list = achievements.get(g.id) ?? []
    // conquistas da app por fazer: cada aparelho cria as suas
    const official = list.some((a) => a.origin !== 'app' && a.at !== null)
    const sent = list.filter((a) => a.at !== null || (official && a.origin !== 'app'))
    const account = inAccount.has(g.id)
    const note = notes.get(g.id)
    if (played.length === 0 && sent.length === 0 && !account && !note) continue
    const emu = g.platforms.find((p) => p.platform === 'emulacao')
    games.push({
      name: g.name,
      cover: https(g.coverUrl),
      links: g.platforms.filter((p) => p.platform !== 'native' && p.platform !== 'emulacao').map((p) => [p.platform, p.platformGameId, minutes.get(`${p.platform}:${p.platformGameId}`) ?? null]),
      native: g.platforms.some((p) => p.platform === 'native'),
      system: emu ? parseEmuLinkId(emu.platformGameId)?.system ?? null : null,
      ...(account && { account: true as const }),
      ...(note && { note }),
      sessions: played.map((s) => [s.origin, s.id, s.s, s.e]),
      achievements: sent.map((a) => ({
        origin: a.origin, platform: a.platform, code: a.code, name: a.name, text: a.text, icon: https(a.icon), rarity: a.rarity, xp: a.xp, save: a.save, ...(a.fallback === 1 && { fallback: true as const }),
        unlock: a.at === null ? null : [a.at, a.current, a.total, a.hardcore ?? 0]
      }))
    })
  }
  const challenges = db.prepare(
    `SELECT period, period_key AS key, slot, kind, target, created_at AS createdAt, completed_at AS completedAt, xp, reward_title AS title, ends_at AS endsAt
     FROM challenges WHERE completed_at IS NOT NULL AND replaced = 0 ORDER BY period, period_key, slot`
  ).all() as SharedChallenge[]
  const p = repo.getProfile(db)
  const profile = p.name && (p.steamId || repo.getSyncState(db, PROFILE_KEY) !== '1') ? { name: p.name, avatar: https(p.avatarUrl) } : undefined
  return { v: DATA_VERSION, ...me, games, challenges, ...(profile && { profile }) }
}

/** O jogo deste aparelho que é o mesmo: pelo id em qualquer loja; sem loja, pelo nome entre jogos do mesmo tipo. */
export function createMatcher(db: Db): (g: GameRef | SharedGame) => number | null {
  const pc = new Map<string, number>()
  const emulated = new Map<string, number>()
  for (const g of repo.listGames(db)) {
    const key = normalizeName(g.name)
    const systems = g.platforms.flatMap((p) => (p.platform === 'emulacao' ? [parseEmuLinkId(p.platformGameId)?.system] : []))
    for (const s of systems) if (s && !emulated.has(`${s}:${key}`)) emulated.set(`${s}:${key}`, g.id)
    if (systems.length < Math.max(1, g.platforms.length) && !pc.has(key)) pc.set(key, g.id)
  }
  return (g) => {
    for (const [platform, id] of g.links) {
      const hit = repo.findGameIdByLink(db, platform, id)
      if (hit !== null) return hit
    }
    if (g.links.length > 0) return null
    const key = normalizeName(g.name)
    return (g.system ? emulated.get(`${g.system}:${key}`) : pc.get(key)) ?? null
  }
}

/** Jogo que este aparelho não tinha: entra por instalar. Sem loja, fica uma ligação sem pasta. */
function createGame(db: Db, g: SharedGame, device: string): number {
  const id = Number(db.prepare('INSERT INTO games (name, cover_url, preferred_platform, exe_path, installed, device) VALUES (?, ?, ?, NULL, 0, ?)')
    .run(g.name, https(g.cover), g.system && g.links.length === 0 ? 'emulacao' : null, device).lastInsertRowid)
  for (const [platform, platformGameId] of g.links) repo.addPlatformLink(db, id, { platform, platformGameId, installDir: null })
  const place = `aparelho:${normalizeName(g.name)}`
  if (g.system) repo.addPlatformLink(db, id, { platform: 'emulacao', platformGameId: emuLinkId(g.system, place), installDir: null })
  else if (g.links.length === 0) repo.addPlatformLink(db, id, { platform: 'native', platformGameId: place, installDir: null })
  return id
}

export interface MergeResult { games: number; sessions: number; seconds: number; appUnlocks: number; unlocks: number }

function mergeOne(db: Db, from: string, me: string, data: DeviceData, sum: MergeResult): void {
  const match = createMatcher(db)
  const addSession = db.prepare('INSERT OR IGNORE INTO sessions (game_id, started_at, ended_at, device, remote_id) VALUES (?, ?, ?, ?, ?)')
  const setMinutes = db.prepare(
    `UPDATE game_platforms SET own_minutes = CASE WHEN minutes_device IS NULL THEN playtime_minutes ELSE own_minutes END, playtime_minutes = ?, minutes_device = ?
     WHERE platform = ? AND platform_game_id = ? AND game_id = ? AND in_account = 0 AND COALESCE(playtime_minutes, 0) < ?`
  )
  for (const g of data.games) {
    if (g.system !== null && !isSystemId(g.system)) continue
    const theirs = g.sessions.filter(([origin, , s, e]) => (origin || from) !== me && e >= s)
    let id = match(g)
    if (id === null) {
      // só tem coisas que saíram daqui: foi apagado neste aparelho e não volta
      if (theirs.length === 0 && !g.account && !g.achievements.some((a) => a.origin !== 'app' && a.unlock)) continue
      id = createGame(db, g, from)
      sum.games++
    }
    const gameId = id
    // horas oficiais: a conta ligada neste aparelho manda; sem ela, valem as que o outro recebeu da loja
    for (const [platform, pid, m] of g.links) if (m) setMinutes.run(m, from, platform, pid, gameId, m)

    const have = db.prepare('SELECT started_at AS s, COALESCE(ended_at, last_seen, started_at) AS e FROM sessions WHERE game_id = ?').all(gameId) as { s: number; e: number }[]
    for (const [origin, remote, s, e] of theirs) {
      if (have.some((h) => Math.abs(s - h.s) <= SAME_SESSION_S && Math.abs(e - h.e) <= SAME_SESSION_S)) continue
      if (addSession.run(gameId, s, e, origin || from, remote).changes === 0) continue
      have.push({ s, e })
      sum.sessions++
      sum.seconds += e - s
    }
    mergeAchievements(db, gameId, g, from, sum)
    if (g.note) mergeNote(db, gameId, g.note, from)
  }
  mergeChallenges(db, data.challenges, from)
  const mine = repo.getProfile(db)
  // com a conta Steam ligada aqui, o perfil é o dela
  if (data.profile && !mine.steamId && (!mine.name || repo.getSyncState(db, PROFILE_KEY) === '1')) {
    repo.saveProfile(db, { name: data.profile.name, avatarUrl: https(data.profile.avatar) })
    repo.setSyncState(db, PROFILE_KEY, '1')
  }
}

function mergeAchievements(db: Db, gameId: number, g: SharedGame, from: string, sum: MergeResult): void {
  type Mine = { id: number; origin: string; code: string; fallback: number; device: string | null; at: number | null }
  const mine = db.prepare(
    `SELECT a.id, a.origin, a.api_name AS code, a.fallback, a.device, u.unlocked_at AS at
     FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id WHERE a.game_id = ?`
  ).all(gameId) as Mine[]
  const byCode = new Map(mine.map((a) => [`${a.origin}\u0000${a.code}`, a]))
  // com a lista da loja já cá, manda essa; uma lista cortada também não serve, porque o jogo parecia acabado
  const ownList = g.partial || mine.some((a) => a.origin !== 'app' && a.fallback === 0 && a.device === null)
  for (const a of g.achievements) {
    const twin = byCode.get(`${a.origin}\u0000${a.code}`)
    let id = twin?.id
    if (id === undefined) {
      if (a.origin !== 'app' && ownList) continue
      id = repo.upsertAchievement(db, { gameId, origin: a.origin, platform: a.platform, apiName: a.code, name: a.name, description: a.text, iconUrl: https(a.icon), rarityPct: a.rarity, xp: a.xp, fallback: a.fallback })
      db.prepare('UPDATE achievements SET device = ?, save_state = ? WHERE id = ?').run(from, a.save, id)
    }
    // estava "por confirmar" e no outro aparelho já é a lista da loja: passa toda, também o que falta desbloquear
    if (twin?.fallback === 1 && !a.fallback) db.prepare('UPDATE achievements SET fallback = 0, platform = ? WHERE id = ?').run(a.platform, id)
    if (!a.unlock) continue
    const [at, current, total, hardcore] = a.unlock
    // confirmada pelo save no outro aparelho: aqui também conta como confirmada
    if (twin?.fallback === 1 && a.fallback && a.save === 'confirmed') db.prepare("UPDATE achievements SET save_state = 'confirmed' WHERE id = ?").run(id)
    if (twin && twin.at !== null) {
      // vale a data mais antiga; a de cá fica guardada para se poder desfazer
      if (at < twin.at) db.prepare('UPDATE unlocks SET own_at = CASE WHEN device IS NULL THEN COALESCE(own_at, unlocked_at) END, unlocked_at = ? WHERE achievement_id = ?').run(at, id)
      continue
    }
    db.prepare('INSERT INTO unlocks (achievement_id, unlocked_at, progress_current, progress_total, hardcore, device) VALUES (?, ?, ?, ?, ?, ?)').run(id, at, current, total, hardcore, from)
    if (a.origin === 'app') sum.appUnlocks++
    else sum.unlocks++
  }
}

/** Um desafio por lugar em cada semana e mês: o cumprido fica no lugar do que estava por cumprir, e nunca dá XP duas vezes. */
function mergeChallenges(db: Db, list: SharedChallenge[], from: string): void {
  for (const c of list) {
    const where = 'period = ? AND period_key = ? AND slot = ? AND replaced = 0'
    if (db.prepare(`SELECT 1 FROM challenges WHERE ${where} AND completed_at IS NOT NULL`).get(c.period, c.key, c.slot)) continue
    db.prepare(`DELETE FROM challenges WHERE ${where}`).run(c.period, c.key, c.slot)
    db.prepare(
      `INSERT INTO challenges (period, period_key, slot, kind, target, baseline, created_at, progress, completed_at, xp, reward_title, ends_at, notified, device)
       VALUES (?, ?, ?, ?, ?, '{}', ?, ?, ?, ?, ?, ?, 1, ?)`
    ).run(c.period, c.key, c.slot, c.kind, c.target, c.createdAt, c.target, c.completedAt, c.xp, c.title, c.endsAt, from)
  }
}

const lastFeed = (db: Db): number => (db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM unlock_feed').get() as { m: number }).m

/** Uma conquista feita há menos do que isto no outro aparelho também se avisa neste. */
export const FRESH_UNLOCK_S = 15 * 60

/** Junta o que os outros aparelhos enviaram e recalcula tudo. Ou entra tudo, ou nada. */
export function importData(db: Db, me: string, from: { id: string; data: DeviceData }[], nowSec: number): MergeResult {
  const sum: MergeResult = { games: 0, sessions: 0, seconds: 0, appUnlocks: 0, unlocks: 0 }
  db.transaction(() => {
    const feed = lastFeed(db)
    for (const f of from) mergeOne(db, f.id, me, f.data, sum)
    const arrived = lastFeed(db)
    const had = new Set((db.prepare('SELECT achievement_id AS id FROM unlocks').all() as { id: number }[]).map((r) => r.id))
    recomputeProgress(db, nowSec)
    // o que só se ganhou por juntar as horas dos dois também sai ao desfazer
    const tag = db.prepare('UPDATE unlocks SET device = ? WHERE achievement_id = ?')
    for (const { id } of db.prepare('SELECT achievement_id AS id FROM unlocks WHERE device IS NULL').all() as { id: number }[]) if (!had.has(id)) tag.run(from[0]?.id ?? null, id)
    // só as acabadas de fazer no outro aparelho são novidade: as antigas, e as que saem das contas de cá, não dão aviso
    db.prepare('DELETE FROM unlock_feed WHERE id > ? AND (id > ? OR achievement_id IN (SELECT achievement_id FROM unlocks WHERE unlocked_at < ?))').run(feed, arrived, nowSec - FRESH_UNLOCK_S)
  })()
  return sum
}

export interface MergePreview extends MergeResult { levelNow: number; levelAfter: number }

const level = (db: Db): number => levelFromXp(repo.getProfile(db).xpTotal).level

/** O que mudava se se juntasse: faz a conta a sério e volta atrás. */
export function previewImport(db: Db, me: string, from: { id: string; data: DeviceData }[], nowSec: number): MergePreview {
  const undo = new Error('só para ver')
  let out: MergePreview | null = null
  try {
    db.transaction(() => {
      const levelNow = level(db)
      const sum = importData(db, me, from, nowSec)
      out = { ...sum, levelNow, levelAfter: level(db) }
      throw undo
    })()
  } catch (e) {
    if (e !== undo) throw e
  }
  return out as unknown as MergePreview
}

/** Tira tudo o que veio de outros aparelhos. O que nasceu neste fica, também o que se jogou depois de ligar. */
export function undoImports(db: Db, nowSec: number): void {
  db.transaction(() => {
    const feed = lastFeed(db)
    db.prepare('DELETE FROM sessions WHERE device IS NOT NULL').run()
    undoNotes(db)
    db.prepare('DELETE FROM unlocks WHERE device IS NOT NULL').run()
    // o que só o save do outro aparelho confirmou volta a estar por confirmar
    db.prepare("UPDATE achievements SET save_state = NULL WHERE fallback = 1 AND save_state = 'confirmed' AND id NOT IN (SELECT achievement_id FROM unlocks)").run()
    db.prepare('UPDATE unlocks SET unlocked_at = own_at, own_at = NULL WHERE own_at IS NOT NULL').run()
    db.prepare('DELETE FROM challenges WHERE device IS NOT NULL').run()
    db.prepare('UPDATE game_platforms SET playtime_minutes = own_minutes, own_minutes = NULL, minutes_device = NULL WHERE minutes_device IS NOT NULL').run()
    db.prepare('DELETE FROM achievements WHERE device IS NOT NULL AND id NOT IN (SELECT achievement_id FROM unlocks)').run()
    // um jogo que entretanto se instalou, se jogou ou apareceu numa conta deste aparelho já é dele
    db.prepare(
      `DELETE FROM games WHERE device IS NOT NULL AND installed = 0
         AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.game_id = games.id)
         AND NOT EXISTS (SELECT 1 FROM game_notes n WHERE n.game_id = games.id AND n.text != '')
         AND NOT EXISTS (SELECT 1 FROM game_platforms p WHERE p.game_id = games.id AND (p.in_account = 1 OR p.family = 1 OR p.install_dir IS NOT NULL))`
    ).run()
    for (const t of ['games', 'achievements']) db.prepare(`UPDATE ${t} SET device = NULL WHERE device IS NOT NULL`).run()
    if (repo.getSyncState(db, PROFILE_KEY) === '1') {
      if (!repo.getProfile(db).steamId) repo.saveProfile(db, { name: null, avatarUrl: null })
      repo.setSyncState(db, PROFILE_KEY, '0')
    }
    if (repo.getSyncState(db, 'title_auto') === '1' && repo.getSyncState(db, 'title_chosen') !== '1') {
      repo.saveProfile(db, { title: null })
      repo.setSyncState(db, 'title_auto', '0')
    }
    recomputeProgress(db, nowSec)
    db.prepare('DELETE FROM unlock_feed WHERE id > ?').run(feed)
  })()
}
