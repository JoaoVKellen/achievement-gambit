import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { checkShowcase, cleanBio, dayKey, parseShowcase, profilePageView } from '../../src/main/profilePage'

let db: Db
let ds3: number
let hades: number
let celeste: number
const DAY = 86_400
// 20 dez 2026, 12:00 na hora local
const NOW = Math.floor(new Date(2026, 11, 20, 12, 0, 0).getTime() / 1000)

function ach(gameId: number, apiName: string, pct: number | null, platform: 'steam' | 'epic' | null = 'steam', origin: 'platform' | 'app' = 'platform'): number {
  return repo.upsertAchievement(db, { gameId, origin, platform: origin === 'app' ? null : platform, apiName, name: apiName, description: null, iconUrl: null, rarityPct: pct, xp: 10 })
}
function session(gameId: number, start: number, seconds: number): void {
  repo.endSession(db, repo.startSession(db, gameId, start), start + seconds)
}

beforeEach(() => {
  db = openDatabase(':memory:')
  ds3 = repo.upsertGame(db, { name: 'Dark Souls III', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, ds3, { platform: 'steam', platformGameId: '374320', installDir: 'C:\\g\\ds3' })
  repo.setPlaytimeMinutes(db, 'steam', '374320', 6000) // 100 h oficiais
  hades = repo.upsertGame(db, { name: 'Hades', coverUrl: null, preferredPlatform: 'epic', exePath: null, installed: false })
  repo.addPlatformLink(db, hades, { platform: 'epic', platformGameId: 'h', installDir: null })
  celeste = repo.upsertGame(db, { name: 'Celeste', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: false })
  repo.addPlatformLink(db, celeste, { platform: 'steam', platformGameId: '504230', installDir: null })

  // Dark Souls: 1 de 2, a mais rara do perfil
  repo.unlock(db, ach(ds3, 'A1', 0.4), NOW - 2 * DAY)
  ach(ds3, 'A2', 60)
  // Hades: 2 de 2 (100%)
  repo.unlock(db, ach(hades, 'H1', 30, 'epic'), NOW - 40 * DAY)
  repo.unlock(db, ach(hades, 'H2', 5, 'epic'), NOW - 10 * DAY)
  // conquista da app não conta para a mais rara nem para os 100%
  repo.unlock(db, ach(ds3, 'primeira-sessao', null, null, 'app'), NOW - DAY)

  session(hades, NOW - 10 * DAY - 3600, 3 * 3600) // 3 h
  session(hades, NOW - 3 * DAY, 5400) // 1h30
  session(ds3, NOW - 2 * DAY, 1800) // 30 m
})

describe('perfil (v6)', () => {
  it('os mais perto dos 100%: maior percentagem primeiro; empate, menos conquistas em falta', () => {
    // Celeste: 3 de 4 (75%) fica à frente do Dark Souls (50%)
    for (const k of ['C1', 'C2', 'C3']) repo.unlock(db, ach(celeste, k, 20), NOW - DAY)
    ach(celeste, 'C4', 2)
    const p = profilePageView(db, { now: NOW, running: null })
    expect(p.nearComplete.map((c) => [c.game.name, c.left])).toEqual([['Celeste', 1], ['Dark Souls III', 1]])
  })

  it('conta jogos, lojas, horas, conquistas e a conclusão média', () => {
    const p = profilePageView(db, { now: NOW, running: null })
    // só as oficiais, como no ecrã Conquistas: a primeira-sessao da app não conta
    expect(p.numbers).toMatchObject({ games: 3, stores: 2, achievements: 3, complete: 1 })
    expect(p.numbers.hours).toBe(105) // 100 h oficiais + 4h30 medidas no Hades
    // Dark Souls 50% e Hades 100%: o Celeste não tem conquistas
    expect(p.numbers.completionPct).toBe(75)
    // este mês: as sessões de dezembro (todas) e os desbloqueios de dezembro
    expect(p.numbers.hoursThisMonth).toBe(5)
    expect(p.numbers.achievementsThisMonth).toBe(2)
  })

  it('a conquista mais rara é oficial e desbloqueada; os jogos a 100% trazem a data', () => {
    const p = profilePageView(db, { now: NOW, running: null })
    expect(p.rarest?.name).toBe('A1')
    expect(p.completed.map((c) => [c.game.name, c.at])).toEqual([['Hades', NOW - 10 * DAY]])
    // os mais perto dos 100%: só o Dark Souls (1 de 2); o Celeste não tem conquistas e o Hades já está feito
    expect(p.nearComplete.map((c) => [c.game.name, c.left])).toEqual([['Dark Souls III', 1]])
  })

  it('mapa de atividade por dia, com horas e desbloqueios', () => {
    const p = profilePageView(db, { now: NOW, running: null })
    expect(p.activity.today).toBe('2026-12-20')
    const two = p.activity.days.find((d) => d.day === dayKey(NOW - 2 * DAY))
    expect(two).toEqual({ day: dayKey(NOW - 2 * DAY), seconds: 1800, unlocks: 1 })
    expect(p.activity.days.find((d) => d.day === dayKey(NOW - 3 * DAY))?.seconds).toBe(5400)
    expect(p.activity.days.map((d) => d.day)).toEqual([...p.activity.days.map((d) => d.day)].sort())
  })

  it('horas por loja vêm da loja das horas oficiais, senão da loja do jogo', () => {
    const p = profilePageView(db, { now: NOW, running: null })
    expect(p.stores).toEqual([
      { platform: 'steam', hours: 100, achievements: 1 },
      { platform: 'epic', hours: 5, achievements: 2 }
    ])
  })

  it('favorito: o mais jogado até escolheres; o jogo aberto vem à parte', () => {
    let p = profilePageView(db, { now: NOW, running: null })
    expect(p.favorite?.name).toBe('Dark Souls III')
    expect(p.favoriteChosen).toBe(false)
    expect(p.playing).toBeNull()
    repo.setSyncState(db, 'profile_favorite', String(hades))
    p = profilePageView(db, { now: NOW, running: { gameId: celeste, startedAt: NOW - 600 } })
    expect(p.favorite?.name).toBe('Hades')
    expect(p.favoriteChosen).toBe(true)
    expect(p.playing).toMatchObject({ game: { name: 'Celeste' }, startedAt: NOW - 600 })
  })

  it('vitrine automática: mais jogados e conquistas raras; escolhida: pela ordem guardada', () => {
    let p = profilePageView(db, { now: NOW, running: null })
    expect(p.showcaseChosen).toBe(false)
    expect(p.showcase.map((s) => (s.kind === 'game' ? s.game.name : s.achievement.name))).toEqual(['Dark Souls III', 'Hades', 'H2', 'H1'])
    const h1 = (db.prepare("SELECT id FROM achievements WHERE api_name = 'H1'").get() as { id: number }).id
    repo.setSyncState(db, 'profile_showcase', JSON.stringify([{ kind: 'achievement', id: h1 }, { kind: 'game', id: celeste }, { kind: 'game', id: 9999 }]))
    p = profilePageView(db, { now: NOW, running: null })
    expect(p.showcaseChosen).toBe(true)
    expect(p.showcase.map((s) => (s.kind === 'game' ? s.game.name : s.achievement.name))).toEqual(['H1', 'Celeste'])
  })

  it('atividade recente mistura desbloqueios, sessões, 100% e jogos novos, do mais recente', () => {
    const p = profilePageView(db, { now: NOW, running: null })
    expect(p.recent.length).toBeLessThanOrEqual(6)
    expect(p.recent.map((r) => r.at)).toEqual([...p.recent.map((r) => r.at)].sort((a, b) => b - a))
    expect(p.recent[0]).toMatchObject({ kind: 'unlock', achievement: { name: 'primeira-sessao' } })
    expect(p.recent.some((r) => r.kind === 'complete' && r.gameName === 'Hades')).toBe(true)
    expect(p.recent.some((r) => r.kind === 'session' && r.gameName === 'Hades' && r.seconds === 5400)).toBe(true)
    expect(p.recent.some((r) => r.kind === 'start')).toBe(true)
  })

  it('bio limpa e vitrine validada', () => {
    expect(cleanBio('  Olá\n  mundo\u0007 ')).toBe('Olá mundo')
    expect(() => cleanBio('x'.repeat(121))).toThrow()
    expect(() => cleanBio(3)).toThrow()
    expect(parseShowcase('lixo')).toBeNull()
    expect(parseShowcase('[{"kind":"game","id":1},{"kind":"x","id":2}]')).toEqual([{ kind: 'game', id: 1 }])
    const a2 = (db.prepare("SELECT id FROM achievements WHERE api_name = 'A2'").get() as { id: number }).id
    expect(() => checkShowcase(db, [{ kind: 'achievement', id: a2 }])).toThrow('Só conquistas desbloqueadas')
    expect(() => checkShowcase(db, [{ kind: 'game', id: 9999 }])).toThrow('Jogo não encontrado')
    expect(() => checkShowcase(db, Array.from({ length: 6 }, () => ({ kind: 'game', id: ds3 })))).toThrow()
    expect(checkShowcase(db, [{ kind: 'game', id: ds3 }, { kind: 'game', id: ds3 }])).toEqual([{ kind: 'game', id: ds3 }])
  })
})
