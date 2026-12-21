import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import {
  MONTH_XP,
  WEEK_XP,
  challengesView,
  challengesXp,
  earnedTitles,
  ensureChallenges,
  evaluateChallenges,
  refreshChallenges,
  swapChallenge,
  takeNewlyCompleted,
  weekBounds,
  weekKey
} from '../../src/main/challenges'
import { recomputeProgress } from '../../src/main/steam/sync'

let db: Db
let alfa: number
const DAY = 86_400
const H = 3600
// segunda-feira, 14 dez 2026, 12:00 (hora local)
const NOW = Math.floor(new Date(2026, 11, 14, 12).getTime() / 1000)
const locked: number[] = []
const lockedRare: number[] = []

beforeEach(() => {
  db = openDatabase(':memory:')
  locked.length = 0
  lockedRare.length = 0
  alfa = repo.upsertGame(db, { name: 'Alfa', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, alfa, { platform: 'steam', platformGameId: '10', installDir: null })
  const mk = (api: string, pct: number): number =>
    repo.upsertAchievement(db, { gameId: alfa, origin: 'platform', platform: 'steam', apiName: api, name: api, description: null, iconUrl: null, rarityPct: pct, xp: 10 })
  for (let i = 0; i < 3; i++) repo.unlock(db, mk(`old${i}`, 50), NOW - 60 * DAY)
  for (let i = 0; i < 15; i++) (i < 4 ? lockedRare : locked).push(mk(`l${i}`, i < 4 ? 3 : 40))
})

describe('datas', () => {
  it('semanas ISO de segunda a domingo, na hora local', () => {
    expect(weekKey(NOW)).toBe('2026-W51')
    expect(weekKey(Math.floor(new Date(2026, 11, 20, 23).getTime() / 1000))).toBe('2026-W51')
    expect(weekKey(Math.floor(new Date(2026, 11, 21, 1).getTime() / 1000))).toBe('2026-W52')
    expect(weekKey(Math.floor(new Date(2027, 0, 1, 12).getTime() / 1000))).toBe('2026-W53')
    const b = weekBounds(NOW)
    expect(new Date(b.start * 1000)).toEqual(new Date(2026, 11, 14))
    expect(new Date((b.end + 1) * 1000)).toEqual(new Date(2026, 11, 21))
  })
})

describe('desafios', () => {
  it('cria 3 da semana e 1 do mês, uma só vez', () => {
    ensureChallenges(db, NOW)
    ensureChallenges(db, NOW + 60)
    const v = challengesView(db, NOW)
    expect(v.week).toHaveLength(3)
    expect(new Set(v.week.map((c) => c.kind)).size).toBe(3)
    expect(v.week.every((c) => c.xp === WEEK_XP && c.canSwap)).toBe(true)
    expect(v.month).toMatchObject({ kind: 'mes-backlog', title: 'Mestre do Gambit', xp: MONTH_XP, rewardTitle: 'Grão-Mestre', target: 10 })
    expect((db.prepare('SELECT COUNT(*) AS n FROM challenges').get() as { n: number }).n).toBe(4)
  })

  it('só conta o que acontece depois de o desafio aparecer', () => {
    ensureChallenges(db, NOW)
    const raras = challengesView(db, NOW).week.find((c) => c.kind === 'raras')
    expect(raras).toMatchObject({ target: 2, progress: 0, title: '2 conquistas raras' })
    // uma rara de antes não conta (data de desbloqueio anterior)
    repo.unlock(db, lockedRare[0], NOW - 10)
    repo.unlock(db, lockedRare[1], NOW + 100)
    evaluateChallenges(db, NOW + 200)
    expect(challengesView(db, NOW + 200).week.find((c) => c.kind === 'raras')?.progress).toBe(1)
    repo.unlock(db, lockedRare[2], NOW + 300)
    evaluateChallenges(db, NOW + 400)
    const done = challengesView(db, NOW + 400).week.find((c) => c.kind === 'raras')
    expect(done?.completedAt).toBe(NOW + 400)
    expect(done?.canSwap).toBe(false)
    expect(challengesXp(db)).toBe(WEEK_XP)
  })

  it('horas e dias seguidos vêm das sessões da app', () => {
    ensureChallenges(db, NOW)
    const s = (start: number, secs: number): void => repo.endSession(db, repo.startSession(db, alfa, start), start + secs)
    s(NOW + H, 3 * H) // 3 h na segunda
    s(NOW + DAY, 40 * 60) // terça
    s(NOW + 2 * DAY, 40 * 60) // quarta
    evaluateChallenges(db, NOW + 3 * DAY)
    const v = challengesView(db, NOW + 3 * DAY)
    expect(v.week.find((c) => c.kind === 'horas')).toMatchObject({ target: 3, progress: 3, unit: 'h' })
    expect(v.week.find((c) => c.kind === 'horas')?.completedAt).not.toBeNull()
    expect(v.week.find((c) => c.kind === 'dias-seguidos')).toMatchObject({ target: 3, progress: 3 })
  })

  it('o que acontece depois de a semana acabar já não conta', () => {
    ensureChallenges(db, NOW)
    const end = weekBounds(NOW).end
    repo.unlock(db, lockedRare[0], end + 60)
    repo.unlock(db, lockedRare[1], end + 120)
    evaluateChallenges(db, end + 200)
    const row = db.prepare("SELECT progress, completed_at AS c FROM challenges WHERE kind = 'raras'").get() as { progress: number; c: number | null }
    expect(row).toEqual({ progress: 0, c: null })
    // a semana nova tem desafios novos
    ensureChallenges(db, end + 200)
    expect(challengesView(db, end + 200).week).toHaveLength(3)
  })

  it('troca um desafio por semana', () => {
    ensureChallenges(db, NOW)
    const before = challengesView(db, NOW)
    const first = before.week[0]
    swapChallenge(db, first.id, NOW + 10)
    const after = challengesView(db, NOW + 10)
    expect(after.week).toHaveLength(3)
    expect(after.swapUsed).toBe(true)
    expect(after.week.every((c) => !c.canSwap)).toBe(true)
    expect(after.week.map((c) => c.kind)).not.toContain(first.kind)
    expect(() => swapChallenge(db, after.week[1].id, NOW + 20)).toThrow(/esta semana/)
  })

  it('o desafio do mês dá XP e um título que entra no perfil', () => {
    ensureChallenges(db, NOW)
    for (let i = 0; i < 10; i++) repo.unlock(db, locked[i], NOW + 10 + i)
    evaluateChallenges(db, NOW + 100)
    expect(challengesView(db, NOW + 100).month?.completedAt).not.toBeNull()
    expect(earnedTitles(db)).toEqual(['Grão-Mestre'])
    // os pop-ups saem uma só vez
    const shown = takeNewlyCompleted(db)
    expect(shown.map((c) => c.title)).toContain('Mestre do Gambit')
    expect(shown.find((c) => c.title === 'Mestre do Gambit')?.rewardTitle).toBe('Grão-Mestre')
    expect(takeNewlyCompleted(db)).toEqual([])
  })

  it('o XP dos desafios entra no total do perfil', () => {
    const unlockedXp = (): number =>
      (db.prepare('SELECT SUM(a.xp) AS n FROM achievements a JOIN unlocks u ON u.achievement_id = a.id').get() as { n: number }).n
    recomputeProgress(db, NOW)
    expect(challengesXp(db)).toBe(0)
    // sem horas de jogo: XP = conquistas desbloqueadas + desafios cumpridos
    expect(repo.getProfile(db).xpTotal).toBe(unlockedXp())
    for (let i = 0; i < 4; i++) repo.unlock(db, lockedRare[i], NOW + 200 + i)
    recomputeProgress(db, NOW + 300)
    expect(challengesXp(db)).toBe(WEEK_XP)
    expect(repo.getProfile(db).xpTotal).toBe(unlockedXp() + WEEK_XP)
  })

  it('acabar um jogo do backlog depois de a semana acabar não cumpre o desafio antigo', () => {
    const end = weekBounds(NOW).end
    db.prepare(
      `INSERT INTO challenges (period, period_key, slot, kind, target, baseline, created_at, xp, reward_title, ends_at)
       VALUES ('semana', ?, 9, 'acabar-backlog', 1, ?, ?, ?, NULL, ?)`
    ).run(weekKey(NOW), JSON.stringify({ games: [alfa] }), NOW, WEEK_XP, end)
    for (const id of [...locked, ...lockedRare]) repo.unlock(db, id, end + 3600)
    evaluateChallenges(db, end + 7200)
    const late = db.prepare("SELECT progress, completed_at AS c FROM challenges WHERE kind = 'acabar-backlog'").get()
    expect(late).toEqual({ progress: 0, c: null })
    // acabado dentro da semana conta
    db.prepare('DELETE FROM unlocks WHERE unlocked_at = ?').run(end + 3600)
    for (const id of [...locked, ...lockedRare]) repo.unlock(db, id, end - 3600)
    evaluateChallenges(db, end + 7200)
    const inTime = db.prepare("SELECT progress, completed_at AS c FROM challenges WHERE kind = 'acabar-backlog'").get()
    expect(inTime).toEqual({ progress: 1, c: end })
  })

  it('sem backlog nem conquistas por fazer, os desafios que dependem deles não aparecem', () => {
    db = openDatabase(':memory:')
    refreshChallenges(db, NOW)
    const v = challengesView(db, NOW)
    expect(v.week.map((c) => c.kind).sort()).toEqual(['dias-seguidos', 'horas'])
    expect(v.month).toBeNull()
  })
})
