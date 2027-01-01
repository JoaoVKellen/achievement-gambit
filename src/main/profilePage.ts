import { unlockDates } from './xp/dates'
import type { Db } from './db/database'
import * as repo from './db/repo'
import { achievements, cards } from './views'
import { genreShare } from './genres'
import {
  MAX_BIO, MAX_SHOWCASE, PROFILE_STATUSES,
  type GameCard, type Platform, type ProfilePageView, type ProfileStatus, type RecentActivity, type ShowcaseEntry, type ShowcaseRef, type LifeMark
} from '../shared/api'

/** Dia local AAAA-MM-DD de um instante em segundos. */
export function dayKey(sec: number): string {
  const d = new Date(sec * 1000)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const DAY = 86_400
/** uma sessão sem fim (a app fechou a meio) conta no máximo um dia */
export const MAX_SESSION = DAY

export function readBio(db: Db): string {
  return repo.getSyncState(db, 'profile_bio') ?? ''
}

export function readStatus(db: Db): ProfileStatus {
  const v = repo.getSyncState(db, 'profile_status')
  return PROFILE_STATUSES.includes(v as ProfileStatus) ? (v as ProfileStatus) : 'auto'
}

/** Bio limpa: sem caracteres de controlo nem quebras de linha, com os espaços juntos. */
export function cleanBio(raw: unknown): string {
  if (typeof raw !== 'string') throw new Error('Bio inválida')
  const s = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  if (s.length > MAX_BIO) throw new Error(`A bio tem no máximo ${MAX_BIO} caracteres`)
  return s
}

export function parseShowcase(raw: string | null): ShowcaseRef[] | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as unknown
    if (!Array.isArray(v)) return null
    return v
      .filter((x): x is ShowcaseRef => !!x && (x.kind === 'game' || x.kind === 'achievement') && Number.isInteger(x.id) && x.id > 0)
      .slice(0, MAX_SHOWCASE)
  } catch {
    return null
  }
}

/** Valida a vitrine pedida: até 5 peças, sem repetidas, jogos que existem e conquistas já desbloqueadas. */
export function checkShowcase(db: Db, items: unknown): ShowcaseRef[] {
  if (!Array.isArray(items) || items.length > MAX_SHOWCASE) throw new Error(`A vitrine tem no máximo ${MAX_SHOWCASE} peças`)
  const out: ShowcaseRef[] = []
  for (const x of items as ShowcaseRef[]) {
    if (!x || (x.kind !== 'game' && x.kind !== 'achievement') || !Number.isInteger(x.id) || x.id <= 0) throw new Error('Peça da vitrine inválida')
    if (out.some((o) => o.kind === x.kind && o.id === x.id)) continue
    const ok = x.kind === 'game'
      ? db.prepare('SELECT 1 FROM games WHERE id = ?').get(x.id)
      : db.prepare('SELECT 1 FROM unlocks WHERE achievement_id = ? AND unlocked_at IS NOT NULL').get(x.id)
    if (!ok) throw new Error(x.kind === 'game' ? 'Jogo não encontrado' : 'Só conquistas desbloqueadas entram na vitrine')
    out.push({ kind: x.kind, id: x.id })
  }
  return out
}

/** Loja a que se somam as horas de um jogo: a das horas oficiais, senão a escolhida, a preferida ou a primeira. */
export function hoursPlatform(g: GameCard): Platform | null {
  if (g.hoursSource !== 'app') return g.hoursSource
  return g.chosenPlatform ?? g.preferredPlatform ?? g.platforms[0] ?? null
}

export interface ProfilePageInput {
  /** segundos */
  now: number
  /** jogo com sessão aberta agora, segundo o vigia de processos */
  running: { gameId: number; startedAt: number } | null
}

/** Junta as listas de atividade sem deixar nenhum tipo de fora: entra o mais recente de cada tipo,
 *  o resto dos lugares vai para os mais recentes no geral, e no fim tudo fica por ordem de data. */
export function pickRecent(groups: RecentActivity[][], max: number): RecentActivity[] {
  const byDate = (a: RecentActivity, b: RecentActivity): number => b.at - a.at
  const firsts = groups.map((g) => [...g].sort(byDate)[0]).filter((x): x is RecentActivity => x !== undefined)
    .sort(byDate).slice(0, max)
  const rest = groups.flat().filter((x) => !firsts.includes(x)).sort(byDate)
  return [...firsts, ...rest.slice(0, Math.max(0, max - firsts.length))].sort(byDate)
}

const COUNT_MARKS = [100, 500, 1000, 2500, 5000, 10_000]
const PERFECT_MARKS = [10, 25, 50, 100]
const TIMELINE_MAX = 8

/** Linha da vida: a primeira conquista, o primeiro jogo a 100% e os números redondos, com a data de cada um. */
export function timeline(db: Db, completed: ProfilePageView['completed']): LifeMark[] {
  const dated = unlockDates(db)
  const rows = (db.prepare(
    `SELECT u.unlocked_at AS at, g.name AS gameName FROM unlocks u JOIN achievements a ON a.id = u.achievement_id JOIN games g ON g.id = a.game_id
     WHERE a.origin <> 'app' AND u.unlocked_at > 0 ORDER BY u.unlocked_at, a.id`
  ).all() as { at: number; gameName: string }[]).filter((r) => dated(r.at))
  const out: LifeMark[] = []
  const mark = (kind: 'first' | 'count', n: number): void => {
    const r = rows[n - 1]
    if (r) out.push({ kind, at: r.at, gameName: r.gameName, n })
  }
  mark('first', 1)
  COUNT_MARKS.forEach((n) => mark('count', n))
  const perfect = completed.filter((c): c is { game: GameCard; at: number } => dated(c.at)).sort((a, b) => a.at - b.at)
  for (const n of [1, ...PERFECT_MARKS]) {
    const c = perfect[n - 1]
    if (c) out.push({ kind: n === 1 ? 'complete' : 'perfect', at: c.at, gameName: c.game.name, n })
  }
  out.sort((a, b) => a.at - b.at)
  // com marcos a mais ficam os dois primeiros e os mais recentes
  return out.length <= TIMELINE_MAX ? out : [...out.slice(0, 2), ...out.slice(-(TIMELINE_MAX - 2))]
}

/** Quantos jogos "quase a 100%" a página recebe (o ecrã mostra os que couberem). */
const NEAR_MAX = 24

export function profilePageView(db: Db, { now, running }: ProfilePageInput): ProfilePageView {
  const all = cards(db)
  const byId = new Map(all.map((g) => [g.id, g]))
  const d = new Date(now * 1000)
  const monthStart = Math.floor(new Date(d.getFullYear(), d.getMonth(), 1).getTime() / 1000)
  const since = now - 371 * DAY

  // números
  const withAch = all.filter((g) => g.achievementsTotal > 0 && g.achievementsUnlocked > 0)
  const completedGames = all.filter((g) => g.achievementsTotal > 0 && g.achievementsUnlocked === g.achievementsTotal)
  // as conquistas contadas são as oficiais das lojas, como no ecrã Conquistas (as da app só dão XP)
  const OFFICIAL = `FROM unlocks u JOIN achievements a ON a.id = u.achievement_id WHERE a.origin <> 'app'`
  const unlockCount = (db.prepare(`SELECT COUNT(*) AS n ${OFFICIAL} AND u.unlocked_at IS NOT NULL`).get() as { n: number }).n
  const unlocksMonth = (db.prepare(`SELECT COUNT(*) AS n ${OFFICIAL} AND u.unlocked_at >= ?`).get(monthStart) as { n: number }).n
  const sessionRows = db.prepare(
    `SELECT game_id AS gameId, started_at AS startedAt, ended_at AS endedAt FROM sessions WHERE COALESCE(ended_at, started_at) >= ?`
  ).all(Math.min(since, monthStart)) as { gameId: number; startedAt: number; endedAt: number | null }[]
  const length = (s: { startedAt: number; endedAt: number | null }): number =>
    Math.max(0, Math.min(MAX_SESSION, (s.endedAt ?? now) - s.startedAt))
  const monthSeconds = sessionRows.filter((s) => s.startedAt >= monthStart).reduce((n, s) => n + length(s), 0)
  const stores = new Set(all.flatMap((g) => g.platforms).filter((p) => p !== 'native'))

  // mapa de atividade
  const days = new Map<string, { day: string; seconds: number; unlocks: number }>()
  const at = (day: string): { day: string; seconds: number; unlocks: number } => {
    let e = days.get(day)
    if (!e) { e = { day, seconds: 0, unlocks: 0 }; days.set(day, e) }
    return e
  }
  for (const s of sessionRows) if (s.startedAt >= since) at(dayKey(s.startedAt)).seconds += length(s)
  const unlockTimes = db.prepare(`SELECT u.unlocked_at AS t ${OFFICIAL} AND u.unlocked_at >= ?`).all(since) as { t: number }[]
  for (const u of unlockTimes) at(dayKey(u.t)).unlocks++

  // horas e conquistas por loja
  const perStore = new Map<Platform, { platform: Platform; hours: number; achievements: number }>()
  const store = (p: Platform): { platform: Platform; hours: number; achievements: number } => {
    let e = perStore.get(p)
    if (!e) { e = { platform: p, hours: 0, achievements: 0 }; perStore.set(p, e) }
    return e
  }
  for (const g of all) {
    const p = hoursPlatform(g)
    if (p && g.hoursPlayed > 0) store(p).hours += g.hoursPlayed
  }
  const achByStore = db.prepare(
    `SELECT a.platform AS platform, COUNT(*) AS n FROM unlocks u JOIN achievements a ON a.id = u.achievement_id
     WHERE u.unlocked_at IS NOT NULL AND a.origin <> 'app' AND a.platform IS NOT NULL GROUP BY a.platform`
  ).all() as { platform: Platform; n: number }[]
  for (const r of achByStore) store(r.platform).achievements += r.n

  // conquista mais rara e vitrine
  const rare = achievements(
    db, "WHERE u.unlocked_at IS NOT NULL AND a.origin <> 'app' AND a.rarity_pct IS NOT NULL", [],
    'ORDER BY a.rarity_pct ASC, u.unlocked_at DESC LIMIT 3'
  )
  const mostPlayed = [...all].filter((g) => g.hoursPlayed > 0).sort((a, b) => b.hoursPlayed - a.hoursPlayed || (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0))
  const saved = parseShowcase(repo.getSyncState(db, 'profile_showcase'))
  let showcase: ShowcaseEntry[]
  if (saved) {
    const achIds = saved.filter((x) => x.kind === 'achievement').map((x) => x.id)
    const achs = achIds.length
      ? achievements(db, `WHERE u.unlocked_at IS NOT NULL AND a.id IN (${achIds.map(() => '?').join(',')})`, achIds)
      : []
    showcase = saved.flatMap((x): ShowcaseEntry[] => {
      if (x.kind === 'game') { const g = byId.get(x.id); return g ? [{ kind: 'game', game: g }] : [] }
      const a = achs.find((y) => y.id === x.id)
      return a ? [{ kind: 'achievement', achievement: a }] : []
    })
  } else {
    showcase = [
      ...mostPlayed.slice(0, 3).map((g): ShowcaseEntry => ({ kind: 'game', game: g })),
      ...rare.slice(1, 3).map((a): ShowcaseEntry => ({ kind: 'achievement', achievement: a }))
    ]
  }

  // jogo favorito e jogo aberto
  const favId = Number(repo.getSyncState(db, 'profile_favorite'))
  const chosen = Number.isInteger(favId) && favId > 0 ? byId.get(favId) ?? null : null
  const playingGame = running ? byId.get(running.gameId) ?? null : null

  // jogos a 100%, com a data do último desbloqueio oficial
  const lastUnlock = new Map(
    (db.prepare(
      `SELECT a.game_id AS id, MAX(u.unlocked_at) AS t FROM unlocks u JOIN achievements a ON a.id = u.achievement_id
       WHERE a.origin <> 'app' GROUP BY a.game_id`
    ).all() as { id: number; t: number | null }[]).map((r) => [r.id, r.t])
  )
  const completed = completedGames
    .map((g) => ({ game: g, at: lastUnlock.get(g.id) ?? null }))
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))

  // a seguir aos 100%: os que estão mais perto (maior percentagem; empate: menos conquistas em falta)
  const nearComplete = all
    .filter((g) => g.achievementsTotal > 0 && g.achievementsUnlocked > 0 && g.achievementsUnlocked < g.achievementsTotal)
    .map((g) => ({ game: g, left: g.achievementsTotal - g.achievementsUnlocked, pct: g.achievementsUnlocked / g.achievementsTotal }))
    .sort((a, b) => b.pct - a.pct || a.left - b.left || (b.game.lastPlayedAt ?? 0) - (a.game.lastPlayedAt ?? 0))
    .slice(0, NEAR_MAX)
    .map(({ game, left }) => ({ game, left }))

  // atividade recente: um pouco de cada tipo, do mais recente para o mais antigo
  const recentUnlocks = achievements(db, 'WHERE u.unlocked_at IS NOT NULL', [], 'ORDER BY u.unlocked_at DESC, a.id DESC LIMIT 3')
    .map((a): RecentActivity => ({ kind: 'unlock', at: a.unlockedAt as number, achievement: a }))
  const recentSessions = (db.prepare(
    `SELECT s.game_id AS gameId, g.name AS gameName, s.started_at AS startedAt, s.ended_at AS endedAt
     FROM sessions s JOIN games g ON g.id = s.game_id
     WHERE s.ended_at IS NOT NULL AND s.ended_at - s.started_at >= 300 ORDER BY s.ended_at DESC LIMIT 3`
  ).all() as { gameId: number; gameName: string; startedAt: number; endedAt: number }[])
    .map((s): RecentActivity => ({ kind: 'session', at: s.endedAt, gameId: s.gameId, gameName: s.gameName, seconds: length(s) }))
  const recentComplete = completed.filter((c) => c.at !== null).slice(0, 2)
    .map((c): RecentActivity => ({ kind: 'complete', at: c.at as number, gameId: c.game.id, gameName: c.game.name }))
  const recentStarts = (db.prepare(
    `SELECT s.game_id AS gameId, g.name AS gameName, MIN(s.started_at) AS t FROM sessions s JOIN games g ON g.id = s.game_id
     GROUP BY s.game_id HAVING MIN(s.started_at) >= ? ORDER BY t DESC LIMIT 2`
  ).all(now - 90 * DAY) as { gameId: number; gameName: string; t: number }[])
    .map((s): RecentActivity => ({ kind: 'start', at: s.t, gameId: s.gameId, gameName: s.gameName }))
  const recent = pickRecent([recentUnlocks, recentSessions, recentComplete, recentStarts], 6)

  const totalHours = all.reduce((n, g) => n + g.hoursPlayed, 0)
  return {
    bio: readBio(db),
    status: readStatus(db),
    playing: playingGame && running ? { game: playingGame, startedAt: running.startedAt } : null,
    favorite: chosen ?? mostPlayed[0] ?? all[0] ?? null,
    favoriteChosen: chosen !== null,
    numbers: {
      games: all.length,
      stores: stores.size,
      hours: Math.round(totalHours),
      hoursThisMonth: Math.round((monthSeconds / 3600) * 10) / 10,
      achievements: unlockCount,
      achievementsThisMonth: unlocksMonth,
      completionPct: withAch.length
        ? Math.round(withAch.reduce((n, g) => n + g.achievementsUnlocked / g.achievementsTotal, 0) / withAch.length * 100)
        : 0,
      complete: completedGames.length
    },
    rarest: rare[0] ?? null,
    showcase,
    showcaseChosen: saved !== null,
    activity: { today: dayKey(now), days: [...days.values()].sort((a, b) => (a.day < b.day ? -1 : 1)) },
    stores: [...perStore.values()]
      .map((s) => ({ ...s, hours: Math.round(s.hours) }))
      .filter((s) => s.hours > 0 || s.achievements > 0)
      .sort((a, b) => b.hours - a.hours || b.achievements - a.achievements),
    recent,
    completed,
    nearComplete,
    genres: genreShare(db, all),
    timeline: timeline(db, completed)
  }
}
