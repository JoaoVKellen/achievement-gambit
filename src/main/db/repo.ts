import { normalizeName } from '../library/normalize'
import type { Db } from './database'

export type Platform = 'steam' | 'epic' | 'ea' | 'ubisoft' | 'gog' | 'xbox' | 'battlenet' | 'rockstar' | 'psn' | 'nintendo' | 'native' | 'emulacao'
export type Origin = 'platform' | 'save' | 'app'

export interface PlatformLink {
  platform: Platform
  platformGameId: string
  installDir: string | null
}

export interface GameRow {
  name: string
  coverUrl: string | null
  preferredPlatform: Platform | null
  exePath: string | null
  installed: boolean
}

export interface GameWithPlatforms extends GameRow {
  id: number
  platforms: PlatformLink[]
  /** loja escolhida com "Lembrar a escolha" (null = perguntar quando houver várias) */
  chosenPlatform: Platform | null
}

export interface AchievementRow {
  gameId: number
  origin: Origin
  platform: Platform | null
  apiName: string
  name: string
  description: string | null
  iconUrl: string | null
  rarityPct: number | null
  xp: number
  /** veio do plano de recurso (lista de outra loja): fica "por confirmar" até desbloquear */
  fallback?: boolean
  /** a loja esconde-a até ser feita; sem dizer, fica como estava */
  hidden?: boolean
}

export interface AchievementWithUnlock extends AchievementRow {
  id: number
  unlockedAt: number | null
  progressCurrent: number | null
  progressTotal: number | null
}

export interface Profile {
  name: string | null
  avatarUrl: string | null
  title: string | null
  featuredBadges: string | null
  steamId: string | null
  xpTotal: number
}

export function upsertGame(db: Db, g: GameRow): number {
  const existing = db.prepare('SELECT id FROM games WHERE name = ?').get(g.name) as
    | { id: number }
    | undefined
  const params = {
    name: g.name,
    coverUrl: g.coverUrl,
    preferredPlatform: g.preferredPlatform,
    exePath: g.exePath,
    installed: g.installed ? 1 : 0
  }
  if (existing) {
    db.prepare(
      `UPDATE games SET cover_url=@coverUrl, preferred_platform=@preferredPlatform,
       exe_path=@exePath, installed=@installed WHERE id=@id`
    ).run({ ...params, id: existing.id })
    return existing.id
  }
  const r = db
    .prepare(
      `INSERT INTO games (name, cover_url, preferred_platform, exe_path, installed)
       VALUES (@name, @coverUrl, @preferredPlatform, @exePath, @installed)`
    )
    .run(params)
  return Number(r.lastInsertRowid)
}

export function addPlatformLink(db: Db, gameId: number, link: PlatformLink): void {
  db.prepare(
    `INSERT INTO game_platforms (game_id, platform, platform_game_id, install_dir)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(platform, platform_game_id) DO UPDATE SET
       game_id = excluded.game_id, install_dir = excluded.install_dir`
  ).run(gameId, link.platform, link.platformGameId, link.installDir)
}

export function removePlatformLink(db: Db, platform: Platform, platformGameId: string): void {
  db.prepare('DELETE FROM game_platforms WHERE platform = ? AND platform_game_id = ?').run(platform, platformGameId)
}

/** Ligação dos jogos juntados pela Loja (sem loja nem pasta): "loja:<appid da Steam>". */
export const STORE_LINK_PREFIX = 'loja:'

/**
 * Jogos juntados pela Loja que depois chegaram por uma loja (comprados, instalados): a ligação provisória
 * sai e o jogo passa a abrir pela loja. Devolve quantas saíram.
 */
export function dropStorePlaceholders(db: Db): number {
  const n = db
    .prepare(
      `DELETE FROM game_platforms WHERE platform = 'native' AND platform_game_id LIKE 'loja:%' AND install_dir IS NULL
         AND game_id IN (SELECT game_id FROM game_platforms WHERE platform <> 'native')`
    )
    .run().changes
  if (n > 0) {
    db.prepare(
      `UPDATE games SET preferred_platform = NULL WHERE preferred_platform = 'native'
         AND NOT EXISTS (SELECT 1 FROM game_platforms p WHERE p.game_id = games.id AND p.platform = 'native')`
    ).run()
  }
  return n
}

export function listGames(db: Db): GameWithPlatforms[] {
  const games = db
    .prepare(
      `SELECT id, name, cover_url AS coverUrl, preferred_platform AS preferredPlatform,
              chosen_platform AS chosenPlatform, exe_path AS exePath, installed
       FROM games ORDER BY name COLLATE NOCASE, id`
    )
    .all() as (Omit<GameWithPlatforms, 'installed' | 'platforms'> & { installed: number })[]
  const links = db
    .prepare(
      `SELECT game_id AS gameId, platform, platform_game_id AS platformGameId,
              install_dir AS installDir FROM game_platforms ORDER BY rowid`
    )
    .all() as (PlatformLink & { gameId: number })[]
  // agrupadas por jogo de uma vez (antes, cada jogo percorria todas as ligações)
  const byGame = new Map<number, PlatformLink[]>()
  for (const { gameId, platform, platformGameId, installDir } of links) {
    const list = byGame.get(gameId)
    if (list) list.push({ platform, platformGameId, installDir })
    else byGame.set(gameId, [{ platform, platformGameId, installDir }])
  }
  return games.map((g) => ({ ...g, installed: g.installed === 1, platforms: byGame.get(g.id) ?? [] }))
}

export function isInstalled(db: Db, gameId: number): boolean {
  const r = db.prepare('SELECT installed FROM games WHERE id = ?').get(gameId) as { installed: number } | undefined
  return r?.installed === 1
}

/** Pastas dos jogos instalados (uma por loja), para reconhecer jogos abertos fora do Ourox. */
export function installedGameDirs(db: Db): { gameId: number; dir: string }[] {
  return db.prepare(
    `SELECT gp.game_id AS gameId, gp.install_dir AS dir FROM game_platforms gp JOIN games g ON g.id = gp.game_id
     WHERE g.installed = 1 AND gp.install_dir IS NOT NULL AND gp.install_dir <> '' ORDER BY gp.game_id`
  ).all() as { gameId: number; dir: string }[]
}

/** Guarda (ou esquece, com null) a loja escolhida para jogar e instalar este jogo. */
export function setChosenPlatform(db: Db, gameId: number, platform: Platform | null): void {
  db.prepare('UPDATE games SET chosen_platform = ? WHERE id = ?').run(platform, gameId)
}

export function startSession(db: Db, gameId: number, startedAt: number): number {
  const r = db
    .prepare('INSERT INTO sessions (game_id, started_at) VALUES (?, ?)')
    .run(gameId, startedAt)
  return Number(r.lastInsertRowid)
}

export function endSession(db: Db, sessionId: number, endedAt: number): void {
  db.prepare('UPDATE sessions SET ended_at = ? WHERE id = ?').run(endedAt, sessionId)
}

export function totalSeconds(db: Db, gameId: number): number {
  const r = db
    .prepare(
      `SELECT COALESCE(SUM(ended_at - started_at), 0) AS total
       FROM sessions WHERE game_id = ? AND ended_at IS NOT NULL`
    )
    .get(gameId) as { total: number }
  return r.total
}

export function upsertAchievement(db: Db, a: AchievementRow): number {
  db.prepare(
    `INSERT INTO achievements
       (game_id, origin, platform, api_name, name, description, icon_url, rarity_pct, xp, fallback, hidden)
     VALUES (@gameId, @origin, @platform, @apiName, @name, @description, @iconUrl, @rarityPct, @xp, @fallback, COALESCE(@hidden, 0))
     ON CONFLICT(game_id, origin, api_name) DO UPDATE SET
       platform=excluded.platform, name=excluded.name, description=excluded.description,
       icon_url=excluded.icon_url, rarity_pct=excluded.rarity_pct, xp=excluded.xp, fallback=excluded.fallback,
       hidden=COALESCE(@hidden, hidden),
       -- a loja deste aparelho também a tem: deixa de ser só do outro (as da app recalculam-se)
       device = CASE WHEN excluded.origin = 'app' THEN device END`
  ).run({ ...a, fallback: a.fallback ? 1 : 0, hidden: a.hidden === undefined ? null : a.hidden ? 1 : 0 })
  const row = db
    .prepare('SELECT id FROM achievements WHERE game_id=? AND origin=? AND api_name=?')
    .get(a.gameId, a.origin, a.apiName) as { id: number }
  return row.id
}

export function unlock(
  db: Db,
  achievementId: number,
  at: number,
  progress?: { current: number; total: number },
  hardcore = false
): void {
  db.prepare(
    `INSERT INTO unlocks (achievement_id, unlocked_at, progress_current, progress_total, hardcore)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(achievement_id) DO UPDATE SET
       progress_current = COALESCE(excluded.progress_current, progress_current),
       progress_total = COALESCE(excluded.progress_total, progress_total),
       hardcore = MAX(hardcore, excluded.hardcore)`
  ).run(achievementId, at, progress?.current ?? null, progress?.total ?? null, hardcore ? 1 : 0)
  // tinha vindo de outro aparelho e a conta deste confirmou-a: passa a ser daqui, com a data daqui guardada para quando se desfizer
  db.prepare(
    `UPDATE unlocks SET device = NULL, own_at = CASE WHEN ? > unlocked_at THEN ? END, unlocked_at = MIN(unlocked_at, ?)
     WHERE achievement_id = ? AND device IS NOT NULL AND (SELECT origin FROM achievements WHERE id = achievement_id) <> 'app'`
  ).run(at, at, at, achievementId)
}

export function listAchievements(db: Db, gameId: number): AchievementWithUnlock[] {
  return db
    .prepare(
      `SELECT a.id, a.game_id AS gameId, a.origin, a.platform, a.api_name AS apiName, a.name,
              a.description, a.icon_url AS iconUrl, a.rarity_pct AS rarityPct, a.xp,
              u.unlocked_at AS unlockedAt, u.progress_current AS progressCurrent,
              u.progress_total AS progressTotal
       FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
       WHERE a.game_id = ? ORDER BY a.id`
    )
    .all(gameId) as AchievementWithUnlock[]
}

export function getProfile(db: Db): Profile {
  const row = db
    .prepare(
      `SELECT name, avatar_url AS avatarUrl, title, featured_badges AS featuredBadges,
              steam_id AS steamId, xp_total AS xpTotal FROM profile WHERE id = 1`
    )
    .get() as Profile | undefined
  return row ?? { name: null, avatarUrl: null, title: null, featuredBadges: null, steamId: null, xpTotal: 0 }
}

export function saveProfile(db: Db, p: Partial<Profile>): void {
  const merged = { ...getProfile(db), ...p }
  db.prepare(
    `INSERT INTO profile (id, name, avatar_url, title, featured_badges, steam_id, xp_total)
     VALUES (1, @name, @avatarUrl, @title, @featuredBadges, @steamId, @xpTotal)
     ON CONFLICT(id) DO UPDATE SET name=excluded.name, avatar_url=excluded.avatar_url,
       title=excluded.title, featured_badges=excluded.featured_badges, steam_id=excluded.steam_id,
       xp_total=excluded.xp_total`
  ).run(merged)
}

export function setBadge(db: Db, badgeId: string, tier: 0 | 1 | 2 | 3 | 4, progress: number): void {
  db.prepare(
    `INSERT INTO badges (id, tier, progress) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET tier=excluded.tier, progress=excluded.progress`
  ).run(badgeId, tier, progress)
}

export function findGameIdByLink(db: Db, platform: Platform, platformGameId: string): number | null {
  const r = db
    .prepare('SELECT game_id AS id FROM game_platforms WHERE platform = ? AND platform_game_id = ?')
    .get(platform, platformGameId) as { id: number } | undefined
  return r ? r.id : null
}

export function findGameIdByName(db: Db, name: string): number | null {
  const key = normalizeName(name)
  const rows = db.prepare('SELECT id, name FROM games ORDER BY id').all() as { id: number; name: string }[]
  return rows.find((r) => normalizeName(r.name) === key)?.id ?? null
}

/** Jogos instalados com ligação a esta loja. */
export function installedCount(db: Db, platform: Platform): number {
  const r = db
    .prepare(
      `SELECT COUNT(DISTINCT p.game_id) AS n FROM game_platforms p JOIN games g ON g.id = p.game_id
       WHERE p.platform = ? AND g.installed = 1`
    )
    .get(platform) as { n: number }
  return r.n
}

export function setInstalled(db: Db, gameId: number, installed: boolean): void {
  db.prepare('UPDATE games SET installed = ? WHERE id = ?').run(installed ? 1 : 0, gameId)
}

export function setExePath(db: Db, gameId: number, exePath: string | null): void {
  db.prepare('UPDATE games SET exe_path = ? WHERE id = ?').run(exePath, gameId)
}

/** Executável escolhido pelo jogador: fica gravado e a deteção automática deixa de o trocar. */
export function setManualExe(db: Db, gameId: number, exePath: string): void {
  db.prepare('UPDATE games SET exe_path = ?, exe_manual = 1, installed = 1 WHERE id = ?').run(exePath, gameId)
}

/** Jogos com o executável escolhido à mão. */
export function manualExeGames(db: Db): { id: number; exePath: string }[] {
  return db.prepare("SELECT id, exe_path AS exePath FROM games WHERE exe_manual = 1 AND exe_path IS NOT NULL AND exe_path <> ''").all() as {
    id: number
    exePath: string
  }[]
}

/** Opções de um jogo sem loja: executável escolhido à mão e argumentos de arranque. */
export function nativeOptions(db: Db, gameId: number): { exeManual: boolean; launchArgs: string | null } {
  const r = db.prepare('SELECT exe_manual AS m, launch_args AS a FROM games WHERE id = ?').get(gameId) as { m: number; a: string | null } | undefined
  return { exeManual: r?.m === 1, launchArgs: r?.a ?? null }
}

export function setLaunchArgs(db: Db, gameId: number, args: string | null): void {
  db.prepare('UPDATE games SET launch_args = ? WHERE id = ?').run(args, gameId)
}

export function renameGame(db: Db, gameId: number, name: string): void {
  db.prepare('UPDATE games SET name = ? WHERE id = ?').run(name, gameId)
}

/** Apaga o jogo e tudo o que é dele (ligações, sessões, conquistas). */
export function deleteGame(db: Db, gameId: number): void {
  db.prepare('DELETE FROM games WHERE id = ?').run(gameId)
}

/** Fecha sessões abertas (app terminou a meio): ended_at = started_at. Devolve quantas. */
/**
 * Fecha as sessões que ficaram abertas (a app ou o PC foram abaixo a meio do jogo). Contam até à
 * última vez que o vigia viu o jogo aberto; sem isso, a sessão fica com zero.
 */
export function closeOrphanSessions(db: Db): number {
  return db
    .prepare('UPDATE sessions SET ended_at = MAX(started_at, COALESCE(last_seen, started_at)) WHERE ended_at IS NULL')
    .run().changes
}

/** O vigia viu o jogo da sessão aberto agora (segundos). */
export function touchSession(db: Db, sessionId: number, at: number): void {
  db.prepare('UPDATE sessions SET last_seen = ? WHERE id = ? AND ended_at IS NULL').run(at, sessionId)
}

/** Fecha as sessões ainda abertas no instante dado (segundos), nunca antes do início. */
export function endOpenSessions(db: Db, endedAt: number): number {
  return db
    .prepare('UPDATE sessions SET ended_at = MAX(started_at, ?) WHERE ended_at IS NULL')
    .run(endedAt).changes
}

export function getSyncState(db: Db, key: string): string | null {
  const r = db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key) as
    | { value: string | null }
    | undefined
  return r?.value ?? null
}

export function setSyncState(db: Db, key: string, value: string): void {
  db.prepare(
    `INSERT INTO sync_state (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(key, value)
}

export function steamAppIdOf(db: Db, gameId: number): number | null {
  const r = db
    .prepare("SELECT platform_game_id AS id FROM game_platforms WHERE game_id = ? AND platform = 'steam'")
    .get(gameId) as { id: string } | undefined
  return r ? Number(r.id) : null
}

/** Marca uma ligação como vinda da conta da loja (e já não "conta desligada"). */
export function markInAccount(db: Db, platform: Platform, platformGameId: string, subscription = false): void {
  db.prepare(
    'UPDATE game_platforms SET in_account = 1, account_lost = 0, subscription = ? WHERE platform = ? AND platform_game_id = ?'
  ).run(subscription ? 1 : 0, platform, platformGameId)
}

/** Ligações desta loja que vinham da conta e já não aparecem nela. */
export function clearMissingFromAccount(db: Db, platform: Platform, keep: Set<string>): void {
  const rows = db
    .prepare('SELECT platform_game_id AS id FROM game_platforms WHERE platform = ? AND in_account = 1')
    .all(platform) as { id: string }[]
  const stmt = db.prepare('UPDATE game_platforms SET in_account = 0 WHERE platform = ? AND platform_game_id = ?')
  for (const r of rows) if (!keep.has(r.id)) stmt.run(platform, r.id)
}

/**
 * Jogos da Steam Family: marca os partilhados agora (appids da Steam) e desmarca os que deixaram de
 * estar. Um jogo que só existia por vir da família, sem instalação, sem conta e nunca jogado, sai da
 * biblioteca. Devolve quantos saíram.
 */
export function setFamilyLinks(db: Db, shared: Set<string>): number {
  let removed = 0
  const mark = db.prepare("UPDATE game_platforms SET family = 1 WHERE platform = 'steam' AND platform_game_id = ?")
  for (const id of shared) mark.run(id)
  const was = db
    .prepare("SELECT game_id AS gameId, platform_game_id AS id, in_account AS inAccount, install_dir AS dir FROM game_platforms WHERE platform = 'steam' AND family = 1")
    .all() as { gameId: number; id: string; inAccount: number; dir: string | null }[]
  const unmark = db.prepare("UPDATE game_platforms SET family = 0 WHERE platform = 'steam' AND platform_game_id = ?")
  for (const r of was) {
    if (shared.has(r.id)) continue
    unmark.run(r.id)
    if (r.inAccount === 1 || r.dir !== null) continue
    const links = (db.prepare('SELECT COUNT(*) AS n FROM game_platforms WHERE game_id = ?').get(r.gameId) as { n: number }).n
    const played = db.prepare('SELECT 1 FROM sessions WHERE game_id = ? LIMIT 1').get(r.gameId) !== undefined
    const installed = isInstalled(db, r.gameId)
    const noted = db.prepare("SELECT 1 FROM game_notes WHERE game_id = ? AND text != ''").get(r.gameId) !== undefined
    if (links === 1 && !played && !installed && !noted) {
      db.prepare('DELETE FROM games WHERE id = ?').run(r.gameId)
      removed++
    }
  }
  return removed
}

/** Ao desligar a conta: os jogos dessa loja ficam marcados como "conta desligada". */
export function markAccountLost(db: Db, platform: Platform): void {
  db.prepare('UPDATE game_platforms SET account_lost = 1 WHERE platform = ? AND in_account = 1').run(platform)
}

/** Horas oficiais da loja (minutos), guardadas na ligação. */
export function setPlaytimeMinutes(db: Db, platform: Platform, platformGameId: string, minutes: number | null): void {
  db.prepare('UPDATE game_platforms SET playtime_minutes = ?, minutes_device = NULL, own_minutes = NULL WHERE platform = ? AND platform_game_id = ?').run(
    minutes,
    platform,
    platformGameId
  )
}

/** Muda a capa de um jogo (null tira-a). */
export function setCover(db: Db, gameId: number, coverUrl: string | null): void {
  db.prepare('UPDATE games SET cover_url = ? WHERE id = ?').run(coverUrl, gameId)
}

export function setCoverIfMissing(db: Db, gameId: number, coverUrl: string): void {
  db.prepare('UPDATE games SET cover_url = ? WHERE id = ? AND cover_url IS NULL').run(coverUrl, gameId)
}

export interface PlayTime {
  seconds: number
  /** loja das horas oficiais quando estas ganham às medidas pela app; 'app' caso contrário */
  source: Platform | 'app'
}

/**
 * Horas de um jogo: o maior valor entre as horas oficiais (soma das lojas) e as medidas pela app.
 * Nada conta a dobrar e nada se perde se a loja estiver desatualizada.
 */
export function playTime(db: Db, gameId: number): PlayTime {
  const measured = totalSeconds(db, gameId)
  const rows = db
    .prepare(
      `SELECT platform, playtime_minutes AS m FROM game_platforms
       WHERE game_id = ? AND playtime_minutes IS NOT NULL AND playtime_minutes > 0 ORDER BY playtime_minutes DESC`
    )
    .all(gameId) as { platform: Platform; m: number }[]
  const official = rows.reduce((n, r) => n + r.m * 60, 0)
  if (official > measured) return { seconds: official, source: rows[0].platform }
  return { seconds: measured, source: 'app' }
}

/** O mesmo que playTime, para todos os jogos de uma vez (duas leituras em vez de duas por jogo). */
export function playTimes(db: Db): Map<number, PlayTime> {
  const measured = new Map(
    (db.prepare('SELECT game_id AS id, SUM(ended_at - started_at) AS s FROM sessions WHERE ended_at IS NOT NULL GROUP BY game_id').all() as { id: number; s: number }[]).map((r) => [r.id, r.s ?? 0])
  )
  const official = new Map<number, { seconds: number; top: Platform; topM: number }>()
  for (const r of db
    .prepare('SELECT game_id AS id, platform, playtime_minutes AS m FROM game_platforms WHERE playtime_minutes IS NOT NULL AND playtime_minutes > 0')
    .all() as { id: number; platform: Platform; m: number }[]) {
    const o = official.get(r.id)
    if (!o) official.set(r.id, { seconds: r.m * 60, top: r.platform, topM: r.m })
    else {
      o.seconds += r.m * 60
      if (r.m > o.topM) {
        o.top = r.platform
        o.topM = r.m
      }
    }
  }
  const out = new Map<number, PlayTime>()
  for (const id of new Set([...measured.keys(), ...official.keys()])) {
    const m = measured.get(id) ?? 0
    const o = official.get(id)
    out.set(id, o && o.seconds > m ? { seconds: o.seconds, source: o.top } : { seconds: m, source: 'app' })
  }
  return out
}

export interface LinkAccountState {
  gameId: number
  platform: Platform
  inAccount: boolean
  accountLost: boolean
  /** na conta só por subscrição (Ubisoft+, EA Play) */
  subscription: boolean
  /** partilhado pela Steam Family */
  family: boolean
}

export function linkAccountStates(db: Db): LinkAccountState[] {
  return (
    db
      .prepare(
        `SELECT game_id AS gameId, platform, in_account AS inAccount, account_lost AS accountLost, subscription, family FROM game_platforms`
      )
      .all() as { gameId: number; platform: Platform; inAccount: number; accountLost: number; subscription: number; family: number }[]
  ).map((r) => ({ ...r, inAccount: r.inAccount === 1, accountLost: r.accountLost === 1, subscription: r.subscription === 1, family: r.family === 1 }))
}
