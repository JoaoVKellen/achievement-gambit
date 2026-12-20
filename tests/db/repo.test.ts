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
