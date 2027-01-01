import { DAY_MIN_SECONDS } from './challenges'
import type { Db } from './db/database'
import * as repo from './db/repo'
import { genreShare } from './genres'
import { MAX_SESSION, dayKey, hoursPlatform, pickRecent, profilePageView } from './profilePage'
import { achievements, cards } from './views'
import { unlockDates } from './xp/dates'
import type { GameCard, Platform, ProfilePageView, RecentActivity } from '../shared/api'
import { BLOCK_PERIODS, factKey, sourceGame, sourceStore, type BlockFacts, type BlockPeriod, type ProfileBlock } from '../shared/profileBlocks'
import { MAX_SHELF, parseProfileCustom, shelfOrder } from '../shared/profileCustom'

/** quantos jogos e linhas leva um bloco, no máximo (o ecrã mostra os que couberem) */
const GAMES_MAX = 12
const RECENT_MAX = 12
/** colunas do calendário */
const WEEKS = 53

interface Session { gameId: number; at: number; seconds: number }
interface Unlock { id: number; gameId: number; platform: Platform | null; at: number }

/** meia-noite (hora local) de há n dias */
function midnight(now: number, daysAgo: number): number {
  const d = new Date(now * 1000)
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysAgo).getTime() / 1000)
}

/** O princípio de cada barra do gráfico: um dia, seis dias ou um mês. */
function barStarts(now: number, period: BlockPeriod): number[] {
  if (period === 'semana') return Array.from({ length: 7 }, (_, i) => midnight(now, 6 - i))
  if (period === 'mes') return Array.from({ length: 5 }, (_, i) => midnight(now, 29 - i * 6))
  const d = new Date(now * 1000)
  return Array.from({ length: 12 }, (_, i) => Math.floor(new Date(d.getFullYear(), d.getMonth() - 11 + i, 1).getTime() / 1000))
}

/** Dias seguidos (hora local) com pelo menos 30 min de jogo: os de agora e o recorde. Hoje ainda não conta como falha. */
function streaks(sessions: Session[], now: number): { now: number; best: number } {
  const perDay = new Map<string, number>()
  for (const s of sessions) perDay.set(dayKey(s.at), (perDay.get(dayKey(s.at)) ?? 0) + s.seconds)
  const days = [...perDay].filter(([, sec]) => sec >= DAY_MIN_SECONDS).map(([day]) => day).sort()
  // dias do calendário em UTC: a mudança da hora não parte a conta
  const index = (day: string): number => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000)
  let best = 0
  let run = 0
  let last = Number.NEGATIVE_INFINITY
  for (const day of days) {
    const i = index(day)
    run = i === last + 1 ? run + 1 : 1
    best = Math.max(best, run)
    last = i
  }
  return { now: index(dayKey(now)) - last <= 1 ? run : 0, best }
}

const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/**
 * O que cada bloco mostra, por factKey. As lojas dão as horas sem datas: um período, o gráfico e o calendário só
 * contam as sessões que o Ourox mediu; "desde sempre" soma tudo. Conquistas sem data de confiança só contam em "desde sempre".
 */
export function blockFacts(db: Db, blocks: readonly ProfileBlock[], now: number, known?: ProfilePageView): Record<string, BlockFacts> {
  const out: Record<string, BlockFacts> = {}
  if (blocks.length === 0) return out
  const page = known ?? profilePageView(db, { now, running: null })
  const custom = parseProfileCustom(repo.getSyncState(db, 'profile_custom'))
  const all = cards(db)
  const byId = new Map(all.map((g) => [g.id, g]))
  const dated = unlockDates(db)
  const sessions = (db.prepare('SELECT game_id AS gameId, started_at AS at, ended_at AS end FROM sessions ORDER BY started_at').all() as { gameId: number; at: number; end: number | null }[])
    .map((s): Session => ({ gameId: s.gameId, at: s.at, seconds: Math.max(0, Math.min(MAX_SESSION, (s.end ?? now) - s.at)) }))
  const unlocks = db.prepare(
    `SELECT a.id AS id, a.game_id AS gameId, a.platform AS platform, u.unlocked_at AS at FROM unlocks u JOIN achievements a ON a.id = u.achievement_id
     WHERE a.origin <> 'app' AND u.unlocked_at IS NOT NULL ORDER BY u.unlocked_at`
  ).all() as Unlock[]

  const since = (p: BlockPeriod): number | null => {
    const days = BLOCK_PERIODS.find((x) => x.key === p)?.days ?? null
    return days === null ? null : midnight(now, days - 1)
  }
  /** horas de cada jogo no período */
  const hoursIn = (p: BlockPeriod): Map<number, number> => {
    const from = since(p)
    if (from === null) return new Map(all.map((g) => [g.id, g.hoursPlayed]))
    const m = new Map<number, number>()
    for (const s of sessions) if (s.at >= from) m.set(s.gameId, (m.get(s.gameId) ?? 0) + s.seconds / 3600)
    return m
  }

  const one = (b: ProfileBlock): BlockFacts => {
    const store = sourceStore(b.source)
    const only = sourceGame(b.source)
    const from = since(b.period)
    const f: BlockFacts = {}
    if (only !== null) {
      const g = byId.get(only)
      if (!g) return { gone: true }
      f.where = g.name
    }
    if (b.material === 'arte') f.art = (only !== null ? byId.get(only) : undefined) ?? page.favorite ?? undefined
    const hoursHere = (id: number): boolean => only !== null ? id === only : store === null || (byId.has(id) && hoursPlatform(byId.get(id) as GameCard) === store)
    const unlockHere = (u: Unlock): boolean => only !== null ? u.gameId === only : store === null || u.platform === store
    switch (b.kind) {
      case 'horas':
      case 'conquistas': {
        const hours = b.kind === 'horas'
        if (b.form === 'numero' || b.form === 'frase') {
          f.value = hours
            ? Math.round([...hoursIn(b.period)].reduce((n, [id, h]) => (hoursHere(id) ? n + h : n), 0) * 10) / 10
            : unlocks.filter((u) => unlockHere(u) && (from === null || (u.at >= from && dated(u.at)))).length
          break
        }
        const events = hours
          ? sessions.filter((s) => hoursHere(s.gameId)).map((s) => ({ at: s.at, v: s.seconds / 3600 }))
          : unlocks.filter((u) => unlockHere(u) && dated(u.at)).map((u) => ({ at: u.at, v: 1 }))
        const round = (n: number): number => Math.round(n * 100) / 100
        f.today = dayKey(now)
        if (b.form === 'grafico') {
          const starts = barStarts(now, b.period)
          const sums = starts.map(() => 0)
          for (const e of events) {
            const i = starts.filter((s) => e.at >= s).length - 1
            if (i >= 0) sums[i] += e.v
          }
          f.bars = starts.map((s, i) => ({ day: dayKey(s), v: round(sums[i]) }))
        } else {
          const first = midnight(now, WEEKS * 7)
          const perDay = new Map<string, number>()
          for (const e of events) if (e.at >= first) perDay.set(dayKey(e.at), (perDay.get(dayKey(e.at)) ?? 0) + e.v)
          f.days = [...perDay].map(([day, v]) => ({ day, v: round(v) }))
        }
        break
      }
      case 'jogos': f.value = page.numbers.games; break
      case 'media': f.value = page.numbers.completionPct; break
      case 'jogo': {
        const g = b.game === 0 ? page.favorite : byId.get(b.game)
        if (!g) return b.game === 0 ? f : { gone: true }
        f.game = g
        break
      }
      case 'rara': {
        const ok = new Set(unlocks.filter((u) => unlockHere(u) && (from === null || (u.at >= from && dated(u.at)))).map((u) => u.id))
        // da mais rara para a mais comum; a primeira que conte é a deste bloco
        const ids = db.prepare(
          `SELECT a.id AS id FROM unlocks u JOIN achievements a ON a.id = u.achievement_id WHERE u.unlocked_at IS NOT NULL AND a.origin <> 'app' AND a.rarity_pct IS NOT NULL
           ORDER BY a.rarity_pct, u.unlocked_at DESC`
        ).all() as { id: number }[]
        const id = ids.find((x) => ok.has(x.id))?.id
        if (id !== undefined) f.achievement = achievements(db, 'WHERE a.id = ?', [id])[0]
        break
      }
      case 'vitrine': f.showcase = page.showcase; break
      case 'lojas': {
        const sum = new Map<Platform, number>()
        for (const [id, h] of hoursIn(b.period)) {
          const g = byId.get(id)
          const p = g && hoursPlatform(g)
          if (p && h > 0) sum.set(p, (sum.get(p) ?? 0) + h)
        }
        f.stores = [...sum].map(([platform, h]) => ({ platform, hours: Math.round(h * 10) / 10 })).filter((x) => x.hours > 0).sort((x, y) => y.hours - x.hours)
        break
      }
      case 'completos': {
        const done = page.completed.filter((c) => (store === null || c.game.platforms.includes(store)) && (from === null || (c.at !== null && c.at >= from && dated(c.at))))
        f.value = done.length
        if (b.form === 'numero') break
        f.games = (b.form === 'estante' ? shelfOrder(done, custom.shelf).slice(0, MAX_SHELF) : done).slice(0, GAMES_MAX).map((c) => c.game)
        break
      }
      case 'atividade': {
        const here = (id: number): boolean => only !== null ? id === only : store === null || (byId.get(id)?.platforms.includes(store) ?? false)
        const wanted = unlocks.filter(unlockHere).slice(-RECENT_MAX).map((u) => u.id)
        const won = wanted.length === 0 ? [] : achievements(db, `WHERE a.id IN (${wanted.map(() => '?').join(',')})`, wanted)
          .map((a): RecentActivity => ({ kind: 'unlock', at: a.unlockedAt as number, achievement: a }))
        const name = (id: number): string => byId.get(id)?.name ?? ''
        const played = sessions.filter((s) => s.seconds >= 300 && here(s.gameId) && byId.has(s.gameId)).slice(-RECENT_MAX)
          .map((s): RecentActivity => ({ kind: 'session', at: s.at + s.seconds, gameId: s.gameId, gameName: name(s.gameId), seconds: s.seconds }))
        const done = page.completed.filter((c) => c.at !== null && here(c.game.id)).slice(0, 2)
          .map((c): RecentActivity => ({ kind: 'complete', at: c.at as number, gameId: c.game.id, gameName: c.game.name }))
        f.recent = pickRecent([won, played, done], RECENT_MAX)
        const ids = new Set(f.recent.map((r) => (r.kind === 'unlock' ? r.achievement.gameId : r.gameId)))
        f.games = [...ids].flatMap((id) => byId.get(id) ?? [])
        break
      }
      case 'dias': f.streak = streaks(sessions, now); break
      case 'adn': {
        const h = hoursIn(b.period)
        f.genres = from === null ? page.genres : genreShare(db, all.map((g) => ({ ...g, hoursPlayed: h.get(g.id) ?? 0 })))
        break
      }
      case 'linha': f.marks = page.timeline; break
      case 'som': if (custom.song) f.song = custom.song; break
      case 'cinco': {
        f.top = custom.topFive
        // os nomes são escritos à mão: a capa aparece nos que existem na biblioteca
        if (b.form === 'podio') f.games = [...new Set(custom.topFive.items.flatMap((n) => (n ? all.find((g) => plain(g.name) === plain(n)) ?? [] : [])))]
        break
      }
      case 'cartao': case 'casa': break
    }
    return f
  }
  for (const b of blocks) out[factKey(b)] ??= one(b)
  return out
}
