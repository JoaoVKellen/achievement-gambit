import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { EARNED_TAGS, type TagMetric } from '../../shared/profileTags'
import { RARE_PCT } from '../backlog'
import { longestStreakDays } from './badges'

/**
 * Etiquetas ganhas a jogar. Mede tudo a partir das conquistas confirmadas, das horas e dos desafios;
 * o que se ganha fica guardado para sempre (sync_state tags_earned), mesmo que os números desçam.
 * As horas e os dias seguem o relógio do PC.
 */

export type TagMetrics = Record<TagMetric, number>

/** de fora ficam as da app e as "por confirmar" */
const CONFIRMED = "a.origin != 'app' AND (a.fallback = 0 OR a.save_state = 'confirmed')"
const DAY = 86400
/** jogos com muito poucas conquistas não contam para "De Rajada" nem "Por um Fio" */
const MIN_LIST = 5
/** tantas conquistas no mesmo segundo só acontecem quando a loja não dá a data */
const SAME_SECOND = 5

const K = { earned: 'tags_earned', progress: 'tags_progress', unseen: 'tags_unseen', toast: 'tags_toast' } as const

interface Row { gameId: number; platform: string | null; at: number; pct: number | null; hc: number; dated: number }

function dayKey(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function measureTags(db: Db): TagMetrics {
  const rows = db
    .prepare(
      `SELECT a.game_id AS gameId, a.platform, u.unlocked_at AS at, a.rarity_pct AS pct, u.hardcore AS hc, a.fallback = 0 AS dated
       FROM unlocks u JOIN achievements a ON a.id = u.achievement_id WHERE ${CONFIRMED}`
    )
    .all() as Row[]

  // sem data da loja, a recolha grava a hora a que leu: muitas (ou de jogos diferentes) no mesmo segundo
  const seconds = new Map<number, { n: number; game: number; mixed: boolean }>()
  for (const r of rows) {
    const s = seconds.get(r.at)
    if (!s) seconds.set(r.at, { n: 1, game: r.gameId, mixed: false })
    else { s.n++; if (s.game !== r.gameId) s.mixed = true }
  }
  const hasDate = (r: Row): boolean => {
    const s = seconds.get(r.at)!
    return r.dated === 1 && r.at > 0 && !s.mixed && s.n < SAME_SECOND
  }

  const m: TagMetrics = {
    completos: 0, rajada: 0, 'falta-uma': 0, raras: 0, lendarias: 0, 'completo-lendario': 0, 'melhor-dia': 0, madrugada: 0, manha: 0,
    'fim-de-semana': 0, 'horas-jogo': 0, 'dias-seguidos': 0, regresso: 0, jogos: 0, lojas: 0, conquistas: rows.length, hardcore: 0,
    'semana-limpa': 0, meses: 0, 'meia-noite': 0, 'ano-novo': 0
  }
  const stores = new Set<string>()
  const perDay = new Map<string, number>()
  const games = new Map<number, { undated: boolean; first: number; last: number; legendary: boolean }>()
  /** momentos em que se jogou, por jogo: [início, fim] */
  const spans = new Map<number, [number, number][]>()
  const played = (id: number, s: number, e: number): void => {
    const l = spans.get(id)
    if (l) l.push([s, e])
    else spans.set(id, [[s, e]])
  }
  for (const r of rows) {
    const g = games.get(r.gameId) ?? { undated: false, first: Infinity, last: 0, legendary: false }
    games.set(r.gameId, g)
    if (r.platform && r.platform !== 'emulacao') stores.add(r.platform)
    if (r.hc === 1) m.hardcore++
    if (r.pct !== null && r.pct <= RARE_PCT) m.raras++
    if (r.pct !== null && r.pct < 1) { m.lendarias++; g.legendary = true }
    if (!hasDate(r)) { g.undated = true; continue }
    g.first = Math.min(g.first, r.at)
    g.last = Math.max(g.last, r.at)
    played(r.gameId, r.at, r.at)
    const d = new Date(r.at * 1000)
    const k = dayKey(d)
    perDay.set(k, (perDay.get(k) ?? 0) + 1)
    const h = d.getHours()
    if (h < 5) m.madrugada++
    else if (h < 8) m.manha++
    if (h === 0 && d.getMinutes() === 0) m['meia-noite']++
    if (d.getDay() === 0 || d.getDay() === 6) m['fim-de-semana']++
    if (d.getMonth() === 0 && d.getDate() === 1) m['ano-novo']++
  }
  m.jogos = games.size
  m.lojas = stores.size
  for (const n of perDay.values()) m['melhor-dia'] = Math.max(m['melhor-dia'], n)

  // jogos a 100%: a mesma conta do resto da app (só a lista oficial da loja)
  const lists = db
    .prepare(
      `SELECT a.game_id AS id, COUNT(*) AS total, COUNT(u.achievement_id) AS done
       FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
       WHERE a.origin = 'platform' AND a.fallback = 0 GROUP BY a.game_id`
    )
    .all() as { id: number; total: number; done: number }[]
  for (const l of lists) {
    const g = games.get(l.id)
    if (l.total >= MIN_LIST && l.total - l.done === 1) m['falta-uma']++
    if (!g || l.done < l.total) continue
    m.completos++
    if (g.legendary) m['completo-lendario']++
    if (l.total >= MIN_LIST && !g.undated && g.last - g.first <= 7 * DAY) m.rajada++
  }

  const sessions = db.prepare('SELECT game_id AS id, started_at AS s, ended_at AS e FROM sessions WHERE ended_at IS NOT NULL').all() as { id: number; s: number; e: number }[]
  for (const s of sessions) played(s.id, s.s, s.e)
  // dias a jogar: sessões vistas pela app e dias com conquistas (para contar o que é de antes da app)
  const days = new Set(perDay.keys())
  for (const s of sessions) days.add(dayKey(new Date(s.s * 1000)))
  m['dias-seguidos'] = longestStreakDays([...days])
  for (const list of spans.values()) {
    list.sort((a, b) => a[0] - b[0])
    let end = list[0][1]
    for (const [s, e] of list) {
      if (s - end > 365 * DAY) m.regresso++
      end = Math.max(end, e)
    }
  }

  let longest = 0
  for (const t of repo.playTimes(db).values()) longest = Math.max(longest, t.seconds)
  m['horas-jogo'] = Math.floor(longest / 3600)

  const done = (sql: string): number => (db.prepare(sql).get() as { n: number | null }).n ?? 0
  m['semana-limpa'] = done(
    `SELECT MAX(c) AS n FROM (SELECT COUNT(*) AS c FROM challenges
     WHERE period = 'semana' AND replaced = 0 AND completed_at IS NOT NULL GROUP BY period_key)`
  )
  m.meses = done("SELECT COUNT(*) AS n FROM challenges WHERE period = 'mes' AND replaced = 0 AND completed_at IS NOT NULL")
  return m
}

function readJson(db: Db, key: string): unknown {
  try { return JSON.parse(repo.getSyncState(db, key) || 'null') } catch { return null }
}
const readList = (db: Db, key: string): string[] => {
  const v = readJson(db, key)
  return Array.isArray(v) ? v.filter((x): x is string => EARNED_TAGS.some((t) => t.key === x)) : []
}
function write(db: Db, key: string, value: unknown): void {
  const s = JSON.stringify(value)
  if (repo.getSyncState(db, key) !== s) repo.setSyncState(db, key, s)
}

/** Etiquetas já ganhas. */
export const earnedTags = (db: Db): string[] => readList(db, K.earned)
/** Ganhas e ainda por mostrar no perfil. */
export const unseenTags = (db: Db): string[] => readList(db, K.unseen)
export const markTagsSeen = (db: Db): void => write(db, K.unseen, [])

/** Quanto falta para cada etiqueta (até ao alvo), da última recolha. */
export function tagProgress(db: Db): Record<string, number> {
  const v = readJson(db, K.progress)
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  return Object.fromEntries(EARNED_TAGS.map((t) => [t.key, typeof o[t.key] === 'number' ? (o[t.key] as number) : 0]))
}

/** Mede outra vez e guarda as etiquetas ganhas de novo. */
export function refreshTags(db: Db): void {
  const m = measureTags(db)
  const had = earnedTags(db)
  const fresh = EARNED_TAGS.filter((t) => !had.includes(t.key) && m[t.metric] >= t.target).map((t) => t.key)
  write(db, K.progress, Object.fromEntries(EARNED_TAGS.map((t) => [t.key, Math.min(m[t.metric], t.target)])))
  if (fresh.length === 0) return
  write(db, K.earned, [...had, ...fresh])
  write(db, K.unseen, [...unseenTags(db), ...fresh])
  write(db, K.toast, [...readList(db, K.toast), ...fresh])
}

/** Etiquetas por avisar. Antes de a primeira recolha acabar ficam à espera, para saírem num só aviso. */
export function takeNewTags(db: Db): string[] {
  if (repo.getSyncState(db, 'notif_primed') !== '1') return []
  const keys = readList(db, K.toast)
  if (keys.length > 0) write(db, K.toast, [])
  return keys
}
