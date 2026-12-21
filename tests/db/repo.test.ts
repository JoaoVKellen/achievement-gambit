import { describe, it, expect, beforeEach } from 'vitest'
import type { Db as Database } from '../../src/main/db/database'
import { openDatabase } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'

let db: Database
const game = (name = 'Dark Souls'): repo.GameRow => ({
  name,
  coverUrl: null,
  preferredPlatform: null,
  exePath: null,
  installed: true
})

beforeEach(() => {
  db = openDatabase(':memory:')
})

describe('jogos', () => {
  it('upsertGame repetido e addPlatformLink igual dão 1 jogo com 1 plataforma', () => {
    const link: repo.PlatformLink = { platform: 'steam', platformGameId: '211420', installDir: 'C:\\x' }
    const a = repo.upsertGame(db, game())
    repo.addPlatformLink(db, a, link)
    const b = repo.upsertGame(db, game())
    repo.addPlatformLink(db, b, link)
    expect(b).toBe(a)
    const games = repo.listGames(db)
    expect(games).toHaveLength(1)
    expect(games[0].platforms).toHaveLength(1)
    expect(games[0].platforms[0]).toEqual(link)
  })
})

describe('sessões', () => {
  it('totalSeconds soma a duração', () => {
    const id = repo.upsertGame(db, game())
    const s = repo.startSession(db, id, 1000)
    repo.endSession(db, s, 4600)
    expect(repo.totalSeconds(db, id)).toBe(3600)
  })
})

describe('conquistas', () => {
  it('unlock repetido mantém o primeiro unlocked_at', () => {
    const gid = repo.upsertGame(db, game())
    const aid = repo.upsertAchievement(db, {
      gameId: gid, origin: 'platform', platform: 'steam', apiName: 'ACH_1',
      name: 'Um', description: null, iconUrl: null, rarityPct: 3.2, xp: 100
    })
    repo.unlock(db, aid, 500)
    repo.unlock(db, aid, 900, { current: 1, total: 1 })
    const list = repo.listAchievements(db, gid)
    expect(list).toHaveLength(1)
    expect(list[0].unlockedAt).toBe(500)
  })
})

describe('perfil e distintivos', () => {
  it('saveProfile parcial preserva o resto', () => {
    repo.saveProfile(db, { name: 'João', steamId: '123' })
    repo.saveProfile(db, { title: 'Novato' })
    const p = repo.getProfile(db)
    expect(p.name).toBe('João')
    expect(p.title).toBe('Novato')
    expect(p.steamId).toBe('123')
  })
  it('setBadge faz upsert', () => {
    repo.setBadge(db, 'completista', 1, 1)
    repo.setBadge(db, 'completista', 2, 5)
    const row = db.prepare('SELECT tier, progress FROM badges WHERE id=?').get('completista')
    expect(row).toEqual({ tier: 2, progress: 5 })
  })
})

describe('auxiliares da biblioteca', () => {
  it('findGameIdByLink, setInstalled e setExePath', () => {
    const id = repo.upsertGame(db, game('H'))
    repo.addPlatformLink(db, id, { platform: 'gog', platformGameId: 'x', installDir: null })
    expect(repo.findGameIdByLink(db, 'gog', 'x')).toBe(id)
    expect(repo.findGameIdByLink(db, 'gog', 'y')).toBeNull()
    repo.setInstalled(db, id, false)
    repo.setExePath(db, id, 'C:\\h.exe')
    const g = repo.listGames(db)[0]
    expect(g.installed).toBe(false)
    expect(g.exePath).toBe('C:\\h.exe')
  })
})

describe('Tarefa 11: helpers', () => {
  it('perfil guarda xpTotal (por defeito 0)', () => {
    expect(repo.getProfile(db).xpTotal).toBe(0)
    repo.saveProfile(db, { xpTotal: 350 })
    expect(repo.getProfile(db).xpTotal).toBe(350)
    repo.saveProfile(db, { name: 'Ana' })
    expect(repo.getProfile(db).xpTotal).toBe(350)
  })

  it('closeOrphanSessions conta até à última vez que o jogo foi visto aberto', () => {
    const id = repo.upsertGame(db, game())
    const seen = repo.startSession(db, id, 1000)
    repo.touchSession(db, seen, 1600)
    repo.touchSession(db, seen, 2800)
    const done = repo.startSession(db, id, 100)
    repo.endSession(db, done, 160)
    repo.touchSession(db, done, 9999) // sessão já fechada não muda
    expect(repo.closeOrphanSessions(db)).toBe(1)
    expect(repo.totalSeconds(db, id)).toBe(60 + 1800)
  })

  it('closeOrphanSessions fecha sessões abertas com ended_at = started_at', () => {
    const id = repo.upsertGame(db, game())
    const open = repo.startSession(db, id, 500)
    const done = repo.startSession(db, id, 100)
    repo.endSession(db, done, 160)
    expect(repo.closeOrphanSessions(db)).toBe(1)
    expect(repo.totalSeconds(db, id)).toBe(60)
    const r = db.prepare('SELECT ended_at AS e FROM sessions WHERE id = ?').get(open) as { e: number }
    expect(r.e).toBe(500)
  })

  it('endOpenSessions fecha sessões abertas no instante dado (nunca antes do início)', () => {
    const id = repo.upsertGame(db, game())
    const open = repo.startSession(db, id, 500)
    const future = repo.startSession(db, id, 900)
    const done = repo.startSession(db, id, 100)
    repo.endSession(db, done, 160)
    expect(repo.endOpenSessions(db, 800)).toBe(2)
    const e = (sid: number): number => (db.prepare('SELECT ended_at AS e FROM sessions WHERE id = ?').get(sid) as { e: number }).e
    expect(e(open)).toBe(800)
    expect(e(future)).toBe(900)
    expect(e(done)).toBe(160)
  })

  it('findGameIdByName compara nomes normalizados', () => {
    const id = repo.upsertGame(db, { ...game(), name: 'ELDEN RING™' })
    expect(repo.findGameIdByName(db, 'Elden Ring')).toBe(id)
    expect(repo.findGameIdByName(db, 'elden  ring:')).toBe(id)
    expect(repo.findGameIdByName(db, 'Outro')).toBeNull()
  })

  it('sync_state get/set e steamAppId do jogo', () => {
    expect(repo.getSyncState(db, 'k')).toBeNull()
    repo.setSyncState(db, 'k', 'v')
    repo.setSyncState(db, 'k', 'w')
    expect(repo.getSyncState(db, 'k')).toBe('w')
    const id = repo.upsertGame(db, game())
    expect(repo.steamAppIdOf(db, id)).toBeNull()
    repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: '374320', installDir: null })
    expect(repo.steamAppIdOf(db, id)).toBe(374320)
  })
})
