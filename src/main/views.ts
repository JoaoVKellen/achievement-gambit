import { unlockDates } from './xp/dates'
import { readExtraArt } from './library/extraArt'
import { matchesSearch } from '../shared/search'
import { mainGenre } from './genres'
import { emulationLabel, emulationLinks } from './emulation/config'
import type { SystemId } from '../shared/emulation'
import type { Db } from './db/database'
import { parseProfileCustom } from '../shared/profileCustom'
import * as repo from './db/repo'
import { buildAllGameStats, buildGameStats, type GameStatsBundle } from './steam/sync'
import { evaluateAppAchievements } from './xp/appAchievements'
import { petUnlocks, pieceUnlocks } from './pet/unlocks'
import { earnedTags, tagProgress, unseenTags } from './xp/tags'
import { evaluateBadges, titlesFor, type BadgeInput, type BadgeState } from './xp/badges'
import { levelFromXp, rarityTier } from './xp/rules'
import type {
  AchievementFilter,
  AchievementView,
  BadgeView,
  ElsewhereView,
  GameCard,
  GameView,
  HomeView,
  OnThisDayItem,
  LibraryFilter,
  ProfileView,
  TimelineItem
} from '../shared/api'

const BADGE_INPUT_KEY: Record<string, keyof BadgeInput> = {
  completista: 'completedGames',
  multiplataforma: 'platformsWithAchievements',
  'cacador-lendarias': 'legendaryCount',
  maratonista: 'longestStreakDays',
  regresso: 'returns'
}

/** Distintivos atuais, reconstruídos a partir do progresso guardado na tabela badges. */
export function currentBadges(db: Db): BadgeState[] {
  const rows = db.prepare('SELECT id, progress FROM badges').all() as { id: string; progress: number }[]
  const input: BadgeInput = {
    completedGames: 0,
    platformsWithAchievements: 0,
    legendaryCount: 0,
    longestStreakDays: 0,
    returns: 0
  }
  for (const r of rows) {
    const key = BADGE_INPUT_KEY[r.id]
    if (key) input[key] = r.progress
  }
  return evaluateBadges(input)
}

function badgeView(b: BadgeState): BadgeView {
  return { id: b.id, name: b.name, tier: b.tier, progress: b.progress }
}

function parseIds(raw: string | null): string[] {
  if (!raw) return []
  try {
    const v: unknown = JSON.parse(raw)
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

interface AchRow {
  id: number
  gameId: number
  gameName: string
  origin: AchievementView['origin']
  platform: AchievementView['platform']
  name: string
  description: string | null
  iconUrl: string | null
  rarityPct: number | null
  xp: number
  apiName: string
  unlockedAt: number | null
  progressCurrent: number | null
  progressTotal: number | null
  fallback: number
  saveState: string | null
  hardcore: number | null
  barCurrent: number | null
  barTotal: number | null
  followed: number | null
}

const ACH_SELECT = `SELECT a.id, a.game_id AS gameId, g.name AS gameName, a.origin, a.platform,
    a.api_name AS apiName, a.name, a.description, a.icon_url AS iconUrl, a.rarity_pct AS rarityPct,
    a.xp, a.fallback, a.save_state AS saveState, u.unlocked_at AS unlockedAt, u.progress_current AS progressCurrent,
    u.progress_total AS progressTotal, u.hardcore, p.current AS barCurrent, p.total AS barTotal, f.achievement_id AS followed
  FROM achievements a JOIN games g ON g.id = a.game_id
  LEFT JOIN unlocks u ON u.achievement_id = a.id
  LEFT JOIN achievement_progress p ON p.achievement_id = a.id
  LEFT JOIN followed_achievements f ON f.achievement_id = a.id`

const BULK_AFTER = 8

/** Progresso das conquistas da app por desbloquear é calculado na leitura (uma vez por jogo). */
function makeAchievementMapper(db: Db): (r: AchRow) => AchievementView {
  const cache = new Map<number, Map<string, { current: number; total: number } | null>>()
  // poucos jogos: lê jogo a jogo; a partir de BULK_AFTER jogos lê todos de uma vez (lista de todas as conquistas)
  let all: ((gameId: number) => GameStatsBundle) | null = null
  const statsOf = (gameId: number): GameStatsBundle => {
    if (!all && cache.size >= BULK_AFTER) all = buildAllGameStats(db)
    return all ? all(gameId) : buildGameStats(db, gameId)
  }
  const lockedProgress = (gameId: number, apiName: string): { current: number; total: number } | null => {
    let m = cache.get(gameId)
    if (!m) {
      m = new Map()
      for (const r of evaluateAppAchievements(statsOf(gameId).stats)) m.set(r.id, r.progress)
      cache.set(gameId, m)
    }
    return m.get(apiName) ?? null
  }
  return (r) => {
    let progress: AchievementView['progress'] = null
    if (r.origin === 'app') {
      if (r.unlockedAt !== null) {
        if (r.progressCurrent !== null && r.progressTotal !== null) {
          progress = { current: r.progressCurrent, total: r.progressTotal }
        }
      } else {
        progress = lockedProgress(r.gameId, r.apiName)
      }
    } else if (r.unlockedAt === null && r.barCurrent !== null && r.barTotal !== null) {
      progress = { current: r.barCurrent, total: r.barTotal }
    }
    return {
      id: r.id,
      gameId: r.gameId,
      gameName: r.gameName,
      origin: r.origin,
      platform: r.platform,
      name: r.name,
      description: r.description,
      iconUrl: r.iconUrl,
      rarityPct: r.rarityPct,
      rarityTier: rarityTier(r.rarityPct),
      xp: r.xp,
      unlockedAt: r.unlockedAt,
      progress,
      pending: r.fallback === 1 && r.unlockedAt === null,
      saveState: r.saveState === 'confirmed' || r.saveState === 'unverifiable' ? r.saveState : null,
      ...(r.hardcore === 1 ? { hardcore: true } : {}),
      ...(r.followed !== null && r.unlockedAt === null ? { followed: true } : {})
    }
  }
}

export function achievements(db: Db, where = '', params: unknown[] = [], tail = 'ORDER BY a.id'): AchievementView[] {
  const map = makeAchievementMapper(db)
  const rows = db.prepare(`${ACH_SELECT} ${where} ${tail}`).all(...params) as AchRow[]
  return rows.map(map)
}

export function cards(db: Db): GameCard[] {
  const last = new Map(
    (
      db.prepare('SELECT game_id AS id, MAX(started_at) AS t FROM sessions GROUP BY game_id').all() as {
        id: number
        t: number
      }[]
    ).map((r) => [r.id, r.t])
  )
  const counts = new Map(
    (
      db
        .prepare(
          `SELECT a.game_id AS id, COUNT(*) AS total, COUNT(u.achievement_id) AS unlocked
           FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
           WHERE a.origin != 'app' GROUP BY a.game_id`
        )
        .all() as { id: number; total: number; unlocked: number }[]
    ).map((r) => [r.id, r])
  )
  const steamAppIds = new Map(
    (
      db.prepare("SELECT game_id AS id, platform_game_id AS appId FROM game_platforms WHERE platform = 'steam'").all() as {
        id: number
        appId: string
      }[]
    ).map((r) => [r.id, Number(r.appId)])
  )
  // jogos não instalados cujas ligações vinham de uma conta entretanto desligada (e de nenhuma ligada)
  const states = repo.linkAccountStates(db)
  // ligações agrupadas por jogo (antes, cada ligação percorria todas as outras)
  const byGame = new Map<number, repo.LinkAccountState[]>()
  for (const l of states) {
    const list = byGame.get(l.gameId)
    if (list) list.push(l)
    else byGame.set(l.gameId, [l])
  }
  const lost = new Set<number>()
  const subscription = new Set<number>()
  const family = new Set<number>()
  for (const [gameId, links] of byGame) {
    // da Steam Family: partilhado pela família e sem nenhuma cópia tua numa loja
    if (links.some((l) => l.family) && !links.some((o) => o.inAccount && !o.subscription)) family.add(gameId)
    if (links.some((l) => l.accountLost) && !links.some((o) => o.inAccount && !o.accountLost)) lost.add(gameId)
    // só de subscrição: tem uma ligação de subscrição e nenhuma compra (nem Steam ou nativo)
    if (links.some((l) => l.subscription && l.inAccount) && !links.some((o) => o.platform === 'steam' || o.platform === 'native' || (o.inAccount && !o.subscription))) subscription.add(gameId)
  }
  const times = repo.playTimes(db)
  // jogos de emulação: sistema e emulador do cartão ("PS2 · PCSX2")
  const emu = emulationLinks(db)
  const labels = new Map<SystemId, { systemShort: string; emulator: string | null }>()
  const labelOf = (system: SystemId): { systemShort: string; emulator: string | null } => {
    let l = labels.get(system)
    if (!l) {
      l = emulationLabel(db, system)
      labels.set(system, l)
    }
    return l
  }
  const art = readExtraArt(db)
  const genreOf = mainGenre(db)
  return repo.listGames(db).map((g) => {
    const c = counts.get(g.id)
    const e = emu.get(g.id)?.[0]
    const a = art.get(g.id)
    const steamAppId = steamAppIds.get(g.id) ?? null
    const genre = genreOf(steamAppId)
    const time = times.get(g.id) ?? { seconds: 0, source: 'app' as const }
    return {
      id: g.id,
      name: g.name,
      coverUrl: g.coverUrl,
      steamAppId,
      platforms: g.platforms.map((p) => p.platform),
      preferredPlatform: g.preferredPlatform,
      chosenPlatform: g.chosenPlatform,
      installedPlatforms: g.installed
        ? [...new Set(g.platforms.filter((p) => p.installDir !== null && p.platform !== 'native').map((p) => p.platform))]
        : [],
      installed: g.installed,
      hoursPlayed: Math.round((time.seconds / 3600) * 10) / 10,
      hoursSource: time.source,
      accountLost: !g.installed && lost.has(g.id),
      subscription: subscription.has(g.id),
      family: family.has(g.id),
      lastPlayedAt: last.get(g.id) ?? null,
      achievementsUnlocked: c?.unlocked ?? 0,
      achievementsTotal: c?.total ?? 0,
      ...(e ? { emulation: { system: e.system, path: e.path, ...labelOf(e.system) } } : {}),
      ...(a ? { art: a } : {}),
      ...(genre ? { genre } : {})
    }
  })
}

export function libraryView(db: Db, filter: LibraryFilter): GameCard[] {
  const q = filter.search?.trim() ?? ''
  return cards(db).filter(
    (g) =>
      (!q || matchesSearch(q, g.name)) &&
      (!filter.platform || g.platforms.includes(filter.platform)) &&
      (!filter.installedOnly || g.installed) &&
      (!filter.notInstalledOnly || !g.installed)
  )
}

/** Opções de um jogo só sem loja (null se tiver alguma loja). */
function nativeView(db: Db, id: number): GameView['native'] {
  const g = repo.listGames(db).find((x) => x.id === id)
  if (!g || g.platforms.some((p) => p.platform !== 'native')) return null
  const o = repo.nativeOptions(db, id)
  const link = g.platforms.find((p) => p.platform === 'native')
  return { exePath: g.exePath, exeManual: o.exeManual, launchArgs: o.launchArgs, folder: link?.installDir ?? null }
}

export function gameView(db: Db, id: number): GameView {
  const card = cards(db).find((g) => g.id === id)
  if (!card) throw new Error(`Jogo ${id} não encontrado`)
  const all = achievements(db, 'WHERE a.game_id = ?', [id])
  return {
    ...card,
    official: all.filter((a) => a.origin !== 'app'),
    app: all.filter((a) => a.origin === 'app'),
    native: nativeView(db, id)
  }
}

export function profileView(db: Db): ProfileView {
  const p = repo.getProfile(db)
  const badges = currentBadges(db)
  const featuredIds = parseIds(p.featuredBadges)
  const lvl = levelFromXp(p.xpTotal)
  const stats = db
    .prepare(
      `SELECT COUNT(*) AS achievements,
              COALESCE(SUM(CASE WHEN a.rarity_pct IS NOT NULL AND a.rarity_pct < 1 THEN 1 ELSE 0 END), 0) AS legendary
       FROM unlocks u JOIN achievements a ON a.id = u.achievement_id
       WHERE a.origin <> 'app'`
    )
    .get() as { achievements: number; legendary: number }
  const games = repo.listGames(db)
  const times = repo.playTimes(db)
  const seconds = games.reduce((n, g) => n + (times.get(g.id)?.seconds ?? 0), 0)
  const custom = parseProfileCustom(repo.getSyncState(db, 'profile_custom'))
  return {
    // o nome escolhido em Editar perfil vale em todo o lado (Início, Big Picture); vazio = o da Steam
    name: custom.displayName || p.name,
    avatarUrl: p.avatarUrl,
    title: p.title,
    level: lvl.level,
    xpTotal: p.xpTotal,
    xpIntoLevel: lvl.xpIntoLevel,
    xpForNext: lvl.xpForNext,
    featuredBadges: featuredIds
      .map((id) => badges.find((b) => b.id === id))
      .filter((b): b is BadgeState => b !== undefined)
      .map(badgeView),
    badges: badges.map(badgeView),
    availableTitles: titlesFor(badges),
    emblem: repo.getSyncState(db, 'profile_emblem') || null,
    tags: parseIds(repo.getSyncState(db, 'profile_tags')),
    earnedTags: earnedTags(db),
    tagProgress: tagProgress(db),
    newTags: unseenTags(db),
    pets: petUnlocks(db),
    pieces: pieceUnlocks(db),
    titleCustom: repo.getSyncState(db, 'title_custom') === '1',
    titleEffect: repo.getSyncState(db, 'title_effect') || 'liso',
    banner: { kind: 'preset', key: 'montanhas' },
    customAvatarUrl: null,
    steamName: p.name,
    custom,
    backgroundUrl: null,
    plateUrl: null,
    hasStrip: false,
    cardImages: {},
    stats: {
      games: games.length,
      hoursPlayed: Math.round((seconds / 3600) * 10) / 10,
      achievements: stats.achievements,
      legendary: stats.legendary
    }
  }
}

/** Quase a cair: nos jogos dados, as conquistas da app com pelo menos metade feita, a mais perto primeiro. */
function closestUnlocks(db: Db, gameIds: number[]): AchievementView[] {
  if (gameIds.length === 0) return []
  const done = (a: AchievementView): number => (a.progress && a.progress.total > 0 ? a.progress.current / a.progress.total : 0)
  return achievements(db, `WHERE a.origin = 'app' AND u.unlocked_at IS NULL AND a.game_id IN (${gameIds.map(() => '?').join(',')})`, gameIds)
    .filter((a) => done(a) >= 0.5)
    .sort((a, b) => done(b) - done(a))
    .slice(0, 3)
}

/** Neste dia: 100%, primeiras sessões e a conquista mais rara de cada jogo, neste dia de anos anteriores. */
export function onThisDay(db: Db, now: number, games: GameCard[]): OnThisDayItem[] {
  const today = new Date(now * 1000)
  const sameDay = (column: string): string => `strftime('%m-%d', ${column}, 'unixepoch', 'localtime') = strftime('%m-%d', ?, 'unixepoch', 'localtime')`
  const years = (at: number): number => today.getFullYear() - new Date(at * 1000).getFullYear()
  const out: OnThisDayItem[] = []
  // sem data da loja fica a hora da leitura, que não é o dia em que se ganhou
  const dated = unlockDates(db)
  const complete = new Set(games.filter((g) => g.achievementsTotal > 0 && g.achievementsUnlocked >= g.achievementsTotal).map((g) => g.id))
  const last = db.prepare(
    `SELECT a.game_id AS gameId, g.name AS gameName, MAX(u.unlocked_at) AS at FROM unlocks u JOIN achievements a ON a.id = u.achievement_id
     JOIN games g ON g.id = a.game_id WHERE a.origin <> 'app' GROUP BY a.game_id HAVING ${sameDay('MAX(u.unlocked_at)')}`
  ).all(now) as { gameId: number; gameName: string; at: number }[]
  for (const r of last) if (complete.has(r.gameId) && dated(r.at)) out.push({ kind: 'complete', ...r, years: years(r.at), name: null })
  const first = db.prepare(
    `SELECT s.game_id AS gameId, g.name AS gameName, MIN(s.started_at) AS at FROM sessions s JOIN games g ON g.id = s.game_id
     GROUP BY s.game_id HAVING ${sameDay('MIN(s.started_at)')}`
  ).all(now) as { gameId: number; gameName: string; at: number }[]
  for (const r of first) out.push({ kind: 'first', ...r, years: years(r.at), name: null })
  const unlocks = db.prepare(
    `SELECT a.game_id AS gameId, g.name AS gameName, a.name, u.unlocked_at AS at FROM unlocks u JOIN achievements a ON a.id = u.achievement_id
     JOIN games g ON g.id = a.game_id WHERE a.origin <> 'app' AND ${sameDay('u.unlocked_at')}
     ORDER BY a.rarity_pct IS NULL, a.rarity_pct, u.unlocked_at DESC`
  ).all(now) as { gameId: number; gameName: string; name: string; at: number }[]
  for (const r of unlocks) {
    if (dated(r.at) && !out.some((o) => o.gameId === r.gameId && o.years === years(r.at))) out.push({ kind: 'unlock', ...r, years: years(r.at) })
  }
  const weight = { complete: 0, first: 1, unlock: 2 }
  return out.filter((o) => o.years > 0).sort((a, b) => weight[a.kind] - weight[b.kind] || b.years - a.years).slice(0, 4)
}

/** Ao fim deste tempo, o que se abriu no outro aparelho já não é para continuar. */
const ELSEWHERE_MAX_S = 30 * 86_400

/** O último jogo aberto num dos aparelhos ligados (others: nome por id); null se entretanto se abriu esse jogo neste. */
function lastElsewhere(db: Db, now: number, games: GameCard[], others: ReadonlyMap<string, string>): ElsewhereView | null {
  if (others.size === 0) return null
  const s = db.prepare(
    `SELECT game_id AS id, device, started_at AS at FROM sessions
     WHERE device IN (${[...others].map(() => '?').join(', ')}) AND started_at > ? ORDER BY started_at DESC, id DESC LIMIT 1`
  ).get(...others.keys(), now - ELSEWHERE_MAX_S) as { id: number; device: string; at: number } | undefined
  const game = s && games.find((g) => g.id === s.id)
  return game && (game.lastPlayedAt ?? 0) <= s.at ? { game, device: others.get(s.device) as string } : null
}

/** o do destaque e mais oito: duas filas de quatro em Continuar a jogar */
const HOME_RECENT = 9

export function homeView(db: Db, now = Math.floor(Date.now() / 1000), others: ReadonlyMap<string, string> = new Map()): HomeView {
  const games = cards(db)
  const recentGames = games
    .filter((g) => g.lastPlayedAt !== null)
    .sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0))
    .slice(0, HOME_RECENT)
  const ratio = (b: BadgeView): number => (b.progress.next ? b.progress.current / b.progress.next : 1)
  const badgesInProgress = currentBadges(db)
    .filter((b) => b.tier < 4)
    .map(badgeView)
    .sort((a, b) => ratio(b) - ratio(a))
  return {
    recentGames,
    recentUnlocks: achievements(db, 'WHERE u.unlocked_at IS NOT NULL', [], 'ORDER BY u.unlocked_at DESC, a.id DESC LIMIT 10'),
    badgesInProgress,
    closest: closestUnlocks(db, recentGames.slice(0, 6).map((g) => g.id)),
    onThisDay: onThisDay(db, now, games),
    elsewhere: lastElsewhere(db, now, games, others),
    profile: profileView(db)
  }
}

export function timelineView(db: Db, limit: number): TimelineItem[] {
  const n = Math.max(0, Math.min(Math.floor(limit) || 0, 500))
  if (n === 0) return []
  return achievements(db, 'WHERE u.unlocked_at IS NOT NULL', [n], 'ORDER BY u.unlocked_at DESC, a.id DESC LIMIT ?').map(
    (a) => ({ kind: 'unlock' as const, at: a.unlockedAt as number, achievement: a })
  )
}

export function allAchievementsView(db: Db, f: AchievementFilter): AchievementView[] {
  const where: string[] = []
  const params: unknown[] = []
  if (f.gameId !== undefined) (where.push('a.game_id = ?'), params.push(f.gameId))
  if (f.origin) (where.push('a.origin = ?'), params.push(f.origin))
  if (f.platform) (where.push('a.platform = ?'), params.push(f.platform))
  if (f.unlockedOnly) where.push('u.unlocked_at IS NOT NULL')
  const list = achievements(db, where.length ? `WHERE ${where.join(' AND ')}` : '', params)
  return f.rarityTier ? list.filter((a) => a.rarityTier === f.rarityTier) : list
}
