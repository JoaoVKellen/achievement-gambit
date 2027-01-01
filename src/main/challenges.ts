import type { Db } from './db/database'
import { backlogView, RARE_PCT } from './backlog'
import type { ChallengeKind, ChallengesView, ChallengeView } from '../shared/api'

/**
 * Desafios do Início: 3 por semana (renovam à segunda, +150 XP cada, 1 troca por semana)
 * e 1 por mês (renova no dia 1, dá XP e um título). Gerados a partir do histórico do jogador
 * e do backlog. Só conta o que acontece depois de o desafio aparecer e antes de o período acabar.
 * As datas seguem a hora do PC.
 */

export const WEEK_XP = 150
export const MONTH_XP = 1000
const WEEK_SLOTS = 3
/** dias em que se jogou pelo menos isto contam para "dias seguidos" */
export const DAY_MIN_SECONDS = 30 * 60
/** jogo "esquecido": a última sessão foi há mais de 3 meses */
const FORGOTTEN_SEC = 90 * 86400
const DAY = 86400

const WEEK_KINDS: ChallengeKind[] = ['raras', 'dias-seguidos', 'acabar-backlog', 'esquecido', 'conquistas', 'horas']
const MONTH_KINDS: ChallengeKind[] = ['mes-backlog', 'mes-conquistas']
/** títulos dados pelo desafio do mês, um por mês, em rotação */
export const MONTH_TITLES = ['Grão-Mestre', 'Arquivista', 'Caçador de Platinas', 'Sentinela', 'Estratega', 'Imparável']

// ---------- datas (hora local) ----------

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** segunda-feira às 00:00 da semana do instante dado */
function weekStart(nowSec: number): Date {
  const d = startOfDay(new Date(nowSec * 1000))
  const back = (d.getDay() + 6) % 7
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back)
}

/** semana ISO 8601: "2026-W52" */
export function weekKey(nowSec: number): string {
  const monday = weekStart(nowSec)
  const thursday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 3)
  const year = thursday.getFullYear()
  const jan4 = new Date(year, 0, 4)
  const week1 = new Date(year, 0, 4 - ((jan4.getDay() + 6) % 7))
  const n = Math.round((monday.getTime() - week1.getTime()) / (7 * DAY * 1000)) + 1
  return `${year}-W${String(n).padStart(2, '0')}`
}

export function weekBounds(nowSec: number): { start: number; end: number } {
  const m = weekStart(nowSec)
  const next = new Date(m.getFullYear(), m.getMonth(), m.getDate() + 7)
  return { start: Math.floor(m.getTime() / 1000), end: Math.floor(next.getTime() / 1000) - 1 }
}

export function monthKey(nowSec: number): string {
  const d = new Date(nowSec * 1000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function monthBounds(nowSec: number): { start: number; end: number } {
  const d = new Date(nowSec * 1000)
  const a = new Date(d.getFullYear(), d.getMonth(), 1)
  const b = new Date(d.getFullYear(), d.getMonth() + 1, 1)
  return { start: Math.floor(a.getTime() / 1000), end: Math.floor(b.getTime() / 1000) - 1 }
}

function dayKeyOf(sec: number): string {
  const d = new Date(sec * 1000)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

// ---------- medidas ----------

function officialUnlocks(db: Db, from: number, to: number, opts: { rare?: boolean; games?: number[] } = {}): number {
  const games = opts.games
  if (games && games.length === 0) return 0
  const where = [
    "a.origin != 'app'",
    'u.unlocked_at >= ?',
    'u.unlocked_at <= ?',
    ...(opts.rare ? ['a.rarity_pct IS NOT NULL AND a.rarity_pct < ?'] : []),
    ...(games ? [`a.game_id IN (${games.map(() => '?').join(',')})`] : [])
  ]
  const args: number[] = [from, to, ...(opts.rare ? [RARE_PCT] : []), ...(games ?? [])]
  return (
    db
      .prepare(`SELECT COUNT(*) AS n FROM unlocks u JOIN achievements a ON a.id = u.achievement_id WHERE ${where.join(' AND ')}`)
      .get(...args) as { n: number }
  ).n
}

/** segundos de jogo por dia (hora local) entre from e to, medidos pelas sessões da app */
function secondsByDay(db: Db, from: number, to: number, nowSec: number, games?: number[]): Map<string, number> {
  const out = new Map<string, number>()
  if (games && games.length === 0) return out
  const rows = db
    .prepare(
      `SELECT game_id AS gameId, started_at AS s, COALESCE(ended_at, ?) AS e FROM sessions
       WHERE COALESCE(ended_at, ?) > ? AND started_at < ?`
    )
    .all(nowSec, nowSec, from, to) as { gameId: number; s: number; e: number }[]
  const only = games ? new Set(games) : null
  for (const r of rows) {
    if (only && !only.has(r.gameId)) continue
    let s = Math.max(r.s, from)
    const e = Math.min(r.e, to)
    while (s < e) {
      const d = new Date(s * 1000)
      const midnight = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() / 1000)
      const cut = Math.min(e, midnight)
      const k = dayKeyOf(s)
      out.set(k, (out.get(k) ?? 0) + (cut - s))
      s = cut
    }
  }
  return out
}

function totalSeconds(m: Map<string, number>): number {
  let n = 0
  for (const v of m.values()) n += v
  return n
}

/** maior número de dias seguidos (hora local) com pelo menos 30 min de jogo */
function longestRun(db: Db, from: number, to: number, nowSec: number): number {
  const days = secondsByDay(db, from, to, nowSec)
  let best = 0
  let run = 0
  let d = startOfDay(new Date(from * 1000))
  const last = startOfDay(new Date(Math.min(to, nowSec) * 1000))
  while (d.getTime() <= last.getTime()) {
    const k = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
    run = (days.get(k) ?? 0) >= DAY_MIN_SECONDS ? run + 1 : 0
    best = Math.max(best, run)
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
  }
  return best
}

/** jogos (com conquistas oficiais) e quantas faltam a cada um */
/** conquistas por fazer em cada jogo; com upTo, conta só os desbloqueios até esse instante */
function leftByGame(db: Db, ids: number[], upTo = Number.MAX_SAFE_INTEGER): Map<number, number> {
  if (ids.length === 0) return new Map()
  const rows = db
    .prepare(
      `SELECT a.game_id AS id, COUNT(*) - COUNT(CASE WHEN u.unlocked_at <= ? THEN 1 END) AS left
       FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
       WHERE a.origin != 'app' AND COALESCE(a.save_state, '') != 'unverifiable'
         AND a.game_id IN (${ids.map(() => '?').join(',')})
       GROUP BY a.game_id`
    )
    .all(upTo, ...ids) as { id: number; left: number }[]
  return new Map(rows.map((r) => [r.id, r.left]))
}

function forgottenGames(db: Db, nowSec: number): number[] {
  return (
    db
      .prepare('SELECT game_id AS id FROM sessions GROUP BY game_id HAVING MAX(started_at) < ?')
      .all(nowSec - FORGOTTEN_SEC) as { id: number }[]
  ).map((r) => r.id)
}

function lockedLeft(db: Db, rare: boolean): number {
  return (
    db
      .prepare(
        `SELECT COUNT(*) AS n FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
         WHERE a.origin != 'app' AND u.achievement_id IS NULL AND COALESCE(a.save_state, '') != 'unverifiable'
         ${rare ? 'AND a.rarity_pct IS NOT NULL AND a.rarity_pct < ?' : ''}`
      )
      .get(...(rare ? [RARE_PCT] : [])) as { n: number }
  ).n
}

const clamp = (n: number, a: number, b: number): number => Math.max(a, Math.min(b, n))
const up5 = (n: number): number => Math.ceil(n / 5) * 5

// ---------- geração ----------

interface Plan {
  kind: ChallengeKind
  target: number
  baseline: { games?: number[] }
}

/** metas à medida do jogador, a partir das últimas 4 semanas */
function planFor(db: Db, kind: ChallengeKind, nowSec: number, backlogIds: number[]): Plan | null {
  const from = nowSec - 28 * DAY
  switch (kind) {
    case 'raras': {
      if (lockedLeft(db, true) === 0) return null
      const perWeek = officialUnlocks(db, from, nowSec, { rare: true }) / 4
      return { kind, target: clamp(Math.round(perWeek) + 1, 2, 5), baseline: {} }
    }
    case 'conquistas': {
      if (lockedLeft(db, false) === 0) return null
      const perWeek = officialUnlocks(db, from, nowSec) / 4
      return { kind, target: clamp(up5(perWeek * 1.2), 5, 40), baseline: {} }
    }
    case 'dias-seguidos': {
      const played = [...secondsByDay(db, from, nowSec, nowSec).values()].filter((s) => s >= DAY_MIN_SECONDS).length
      return { kind, target: played >= 12 ? 5 : 3, baseline: {} }
    }
    case 'horas': {
      const perWeek = totalSeconds(secondsByDay(db, from, nowSec, nowSec)) / 3600 / 4
      return { kind, target: clamp(Math.round(perWeek * 1.1), 3, 20), baseline: {} }
    }
    case 'acabar-backlog':
      return backlogIds.length > 0 ? { kind, target: 1, baseline: { games: backlogIds } } : null
    case 'esquecido': {
      const games = forgottenGames(db, nowSec)
      return games.length > 0 ? { kind, target: 2, baseline: { games } } : null
    }
    case 'mes-backlog': {
      if (backlogIds.length === 0) return null
      const last = officialUnlocks(db, nowSec - 30 * DAY, nowSec, { games: backlogIds })
      return { kind, target: clamp(up5(last * 1.1), 10, 40), baseline: { games: backlogIds } }
    }
    case 'mes-conquistas': {
      if (lockedLeft(db, false) === 0) return null
      const last = officialUnlocks(db, nowSec - 30 * DAY, nowSec)
      return { kind, target: clamp(up5(last * 1.1), 20, 150), baseline: {} }
    }
  }
}

interface Row {
  id: number
  period: 'semana' | 'mes'
  periodKey: string
  slot: number
  kind: ChallengeKind
  target: number
  baseline: string
  createdAt: number
  progress: number
  completedAt: number | null
  xp: number
  rewardTitle: string | null
  replaced: number
  endsAt: number
}

const COLS = `id, period, period_key AS periodKey, slot, kind, target, baseline, created_at AS createdAt, progress,
  completed_at AS completedAt, xp, reward_title AS rewardTitle, replaced, ends_at AS endsAt`

function activeRows(db: Db, period: 'semana' | 'mes', key: string): Row[] {
  return db
    .prepare(`SELECT ${COLS} FROM challenges WHERE period = ? AND period_key = ? AND replaced = 0 ORDER BY slot`)
    .all(period, key) as Row[]
}

function insert(db: Db, period: 'semana' | 'mes', key: string, slot: number, plan: Plan, nowSec: number, endsAt: number, rewardTitle: string | null): void {
  db.prepare(
    `INSERT INTO challenges (period, period_key, slot, kind, target, baseline, created_at, xp, reward_title, ends_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(period, key, slot, plan.kind, plan.target, JSON.stringify(plan.baseline), nowSec, period === 'mes' ? MONTH_XP : WEEK_XP, rewardTitle, endsAt)
}

function weekNumber(key: string): number {
  const m = /^(\d+)-W(\d+)$/.exec(key)
  return m ? Number(m[1]) * 53 + Number(m[2]) : 0
}

/** cria os desafios que faltam na semana e no mês atuais */
export function ensureChallenges(db: Db, nowSec: number): void {
  db.transaction(() => {
    const wk = weekKey(nowSec)
    const week = activeRows(db, 'semana', wk)
    const mk = monthKey(nowSec)
    const month = activeRows(db, 'mes', mk)
    if (week.length >= WEEK_SLOTS && month.length >= 1) return
    const backlogIds = backlogView(db).items.map((i) => i.gameId)
    if (week.length < WEEK_SLOTS) {
      const used = new Set(week.map((r) => r.kind))
      const freeSlots = [0, 1, 2].filter((s) => !week.some((r) => r.slot === s))
      const start = weekNumber(wk) % WEEK_KINDS.length
      const order = [...WEEK_KINDS.slice(start), ...WEEK_KINDS.slice(0, start)]
      const { end } = weekBounds(nowSec)
      for (const kind of order) {
        if (freeSlots.length === 0) break
        if (used.has(kind)) continue
        const plan = planFor(db, kind, nowSec, backlogIds)
        if (!plan) continue
        insert(db, 'semana', wk, freeSlots.shift() as number, plan, nowSec, end, null)
        used.add(kind)
      }
    }
    if (month.length === 0) {
      const [y, m] = mk.split('-').map(Number)
      const n = y * 12 + m
      const first = MONTH_KINDS[n % MONTH_KINDS.length]
      const plan =
        planFor(db, first, nowSec, backlogIds) ??
        planFor(db, MONTH_KINDS.find((k) => k !== first) as ChallengeKind, nowSec, backlogIds)
      if (plan) insert(db, 'mes', mk, 0, plan, nowSec, monthBounds(nowSec).end, MONTH_TITLES[n % MONTH_TITLES.length])
    }
  })()
}

function parseGames(baseline: string): number[] {
  try {
    const v = JSON.parse(baseline) as { games?: unknown }
    return Array.isArray(v.games) ? v.games.filter((n): n is number => Number.isInteger(n)) : []
  } catch {
    return []
  }
}

function measure(db: Db, r: Row, nowSec: number): number {
  const from = r.createdAt
  const to = Math.min(r.endsAt, nowSec)
  switch (r.kind) {
    case 'raras':
      return officialUnlocks(db, from, to, { rare: true })
    case 'conquistas':
    case 'mes-conquistas':
      return officialUnlocks(db, from, to)
    case 'mes-backlog':
      return officialUnlocks(db, from, to, { games: parseGames(r.baseline) })
    case 'dias-seguidos':
      return longestRun(db, from, to, nowSec)
    case 'horas':
      return Math.floor(totalSeconds(secondsByDay(db, from, to, nowSec)) / 3600)
    case 'esquecido':
      return Math.floor(totalSeconds(secondsByDay(db, from, to, nowSec, parseGames(r.baseline))) / 3600)
    case 'acabar-backlog': {
      // só conta o que ficou acabado dentro da semana (acabar o jogo depois já não cumpre o desafio antigo)
      const left = leftByGame(db, parseGames(r.baseline), to)
      return [...left.values()].filter((n) => n === 0).length
    }
  }
}

/** atualiza o progresso dos desafios por cumprir (os de períodos acabados param no fim do período) */
export function evaluateChallenges(db: Db, nowSec: number): void {
  const rows = db
    .prepare(`SELECT ${COLS} FROM challenges WHERE completed_at IS NULL AND replaced = 0 AND ends_at > ?`)
    .all(nowSec - 40 * DAY) as Row[]
  const upd = db.prepare('UPDATE challenges SET progress = ?, completed_at = ? WHERE id = ?')
  db.transaction(() => {
    for (const r of rows) {
      const p = Math.min(r.target, measure(db, r, nowSec))
      const done = p >= r.target ? Math.min(nowSec, r.endsAt) : null
      if (p !== r.progress || done !== null) upd.run(p, done, r.id)
    }
  })()
}

/** XP de todos os desafios cumpridos */
export function challengesXp(db: Db): number {
  return (
    db
      .prepare('SELECT COALESCE(SUM(xp), 0) AS n FROM challenges WHERE completed_at IS NOT NULL AND replaced = 0')
      .get() as { n: number }
  ).n
}

/** títulos ganhos nos desafios do mês */
export function earnedTitles(db: Db): string[] {
  return (
    db
      .prepare(
        `SELECT DISTINCT reward_title AS t FROM challenges
         WHERE completed_at IS NOT NULL AND replaced = 0 AND reward_title IS NOT NULL ORDER BY completed_at`
      )
      .all() as { t: string }[]
  ).map((r) => r.t)
}

/** desafios cumpridos que ainda não mostraram o pop-up (e marca-os como mostrados) */
export function takeNewlyCompleted(db: Db): { title: string; xp: number; rewardTitle: string | null }[] {
  const rows = db
    .prepare(`SELECT ${COLS} FROM challenges WHERE completed_at IS NOT NULL AND replaced = 0 AND notified = 0 ORDER BY completed_at`)
    .all() as Row[]
  if (rows.length === 0) return []
  const mark = db.prepare('UPDATE challenges SET notified = 1 WHERE id = ?')
  db.transaction(() => rows.forEach((r) => mark.run(r.id)))()
  return rows.map((r) => ({ title: texts(r.kind, r.target, null).title, xp: r.xp, rewardTitle: r.rewardTitle }))
}

function swapUsed(db: Db, wk: string): boolean {
  return (
    (db.prepare("SELECT COUNT(*) AS n FROM challenges WHERE period = 'semana' AND period_key = ? AND replaced = 1").get(wk) as {
      n: number
    }).n > 0
  )
}

/** troca um desafio da semana por outro tipo (uma vez por semana, só se ainda não estiver cumprido) */
export function swapChallenge(db: Db, id: number, nowSec: number): void {
  const wk = weekKey(nowSec)
  const r = db.prepare(`SELECT ${COLS} FROM challenges WHERE id = ?`).get(id) as Row | undefined
  if (!r || r.period !== 'semana' || r.periodKey !== wk || r.replaced || r.completedAt !== null) {
    throw new Error('Este desafio já não se pode trocar')
  }
  if (swapUsed(db, wk)) throw new Error('Já trocaste um desafio esta semana')
  db.transaction(() => {
    const week = db
      .prepare("SELECT kind FROM challenges WHERE period = 'semana' AND period_key = ?")
      .all(wk) as { kind: ChallengeKind }[]
    const tried = new Set(week.map((w) => w.kind))
    const backlogIds = backlogView(db).items.map((i) => i.gameId)
    const start = (WEEK_KINDS.indexOf(r.kind) + 1) % WEEK_KINDS.length
    const order = [...WEEK_KINDS.slice(start), ...WEEK_KINDS.slice(0, start)]
    let plan: Plan | null = null
    for (const kind of order) {
      if (tried.has(kind)) continue
      plan = planFor(db, kind, nowSec, backlogIds)
      if (plan) break
    }
    if (!plan) throw new Error('Não há outro desafio possível esta semana')
    db.prepare('UPDATE challenges SET replaced = 1 WHERE id = ?').run(r.id)
    insert(db, 'semana', wk, r.slot, plan, nowSec, r.endsAt, null)
  })()
}

function texts(kind: ChallengeKind, target: number, hint: string | null): { title: string; description: string; unit: string | null } {
  switch (kind) {
    case 'raras':
      return {
        title: `${target} conquistas raras`,
        description: `Desbloqueia ${target} conquistas que menos de 10% dos jogadores têm.`,
        unit: null
      }
    case 'conquistas':
      return { title: `${target} conquistas`, description: `Desbloqueia ${target} conquistas em qualquer jogo.`, unit: null }
    case 'dias-seguidos':
      return { title: `${target} dias seguidos`, description: `Joga pelo menos 30 min em ${target} dias seguidos.`, unit: null }
    case 'horas':
      return { title: `${target} horas de jogo`, description: `Joga ${target} horas esta semana, em qualquer jogo.`, unit: 'h' }
    case 'acabar-backlog':
      return {
        title: 'Acaba um jogo do backlog',
        description: hint ?? 'Chega aos 100% num jogo do teu backlog.',
        unit: null
      }
    case 'esquecido':
      return {
        title: 'Volta a um esquecido',
        description: `Joga ${target} h de um jogo que não abres há mais de 3 meses.`,
        unit: 'h'
      }
    case 'mes-backlog':
      return { title: 'Mestre do Ourox', description: `Desbloqueia ${target} conquistas em jogos do teu backlog.`, unit: null }
    case 'mes-conquistas':
      return { title: 'Maratona do mês', description: `Desbloqueia ${target} conquistas este mês.`, unit: null }
  }
}

function toView(db: Db, r: Row, canSwap: boolean): ChallengeView {
  let hintGameId: number | null = null
  let hint: string | null = null
  if (r.kind === 'acabar-backlog' && r.completedAt === null) {
    const left = [...leftByGame(db, parseGames(r.baseline)).entries()].filter(([, n]) => n > 0).sort((a, b) => a[1] - b[1])
    if (left.length > 0) {
      hintGameId = left[0][0]
      const g = db.prepare('SELECT name FROM games WHERE id = ?').get(hintGameId) as { name: string } | undefined
      if (g) hint = `O ${g.name} está a ${left[0][1]} ${left[0][1] === 1 ? 'conquista' : 'conquistas'} dos 100%.`
    }
  }
  const t = texts(r.kind, r.target, hint)
  return {
    id: r.id,
    period: r.period,
    kind: r.kind,
    title: t.title,
    description: t.description,
    progress: r.progress,
    target: r.target,
    unit: t.unit,
    xp: r.xp,
    rewardTitle: r.rewardTitle,
    completedAt: r.completedAt,
    hintGameId,
    canSwap: canSwap && r.period === 'semana' && r.completedAt === null
  }
}

/** há outro tipo de desafio possível esta semana (senão o "Trocar" não aparece) */
function hasAlternative(db: Db, wk: string, nowSec: number): boolean {
  const tried = new Set(
    (db.prepare("SELECT kind FROM challenges WHERE period = 'semana' AND period_key = ?").all(wk) as { kind: ChallengeKind }[]).map((r) => r.kind)
  )
  const left = WEEK_KINDS.filter((k) => !tried.has(k))
  if (left.length === 0) return false
  const backlogIds = left.some((k) => k === 'acabar-backlog') ? backlogView(db).items.map((i) => i.gameId) : []
  return left.some((k) => planFor(db, k, nowSec, backlogIds) !== null)
}

export function challengesView(db: Db, nowSec: number): ChallengesView {
  const wk = weekKey(nowSec)
  const used = swapUsed(db, wk)
  const canSwap = !used && hasAlternative(db, wk, nowSec)
  const week = activeRows(db, 'semana', wk).map((r) => toView(db, r, canSwap))
  const month = activeRows(db, 'mes', monthKey(nowSec))[0]
  return {
    week,
    month: month ? toView(db, month, false) : null,
    weekEndsAt: weekBounds(nowSec).end,
    monthEndsAt: monthBounds(nowSec).end,
    swapUsed: used
  }
}

/** usado pelo ciclo: cria os que faltam e atualiza o progresso */
export function refreshChallenges(db: Db, nowSec: number): void {
  ensureChallenges(db, nowSec)
  evaluateChallenges(db, nowSec)
}
