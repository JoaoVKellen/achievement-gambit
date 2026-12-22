import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { RECAP_EXPIRES_S, RecapHolder, sessionRecap } from '../../src/main/launch/recap'

describe('resumo da sessão', () => {
  let db: Db
  let gameId: number
  const ach = (apiName: string, rarityPct: number | null, xp: number): number =>
    repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName, name: apiName, description: null, iconUrl: null, rarityPct, xp })
  const session = (from: number, to: number | null): void => {
    db.prepare('INSERT INTO sessions (game_id, started_at, ended_at) VALUES (?, ?, ?)').run(gameId, from, to)
  }
  beforeEach(() => {
    db = openDatabase(':memory:')
    gameId = repo.upsertGame(db, { name: 'Ashen Keep', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    repo.addPlatformLink(db, gameId, { platform: 'steam', platformGameId: '570', installDir: null })
  })

  it('conta o tempo, as conquistas e o XP só da última sessão, com as mais raras primeiro', () => {
    repo.unlock(db, ach('antiga', 1, 500), 1500)
    session(1000, 2000)
    for (const [n, r, xp] of [['a', 40, 10], ['b', 3, 90], ['c', null, 5], ['d', 12, 20]] as const) repo.unlock(db, ach(n, r, xp), 5100)
    session(5000, 8600)
    const r = sessionRecap(db, gameId)
    expect(r).toMatchObject({ gameId, gameName: 'Ashen Keep', steamAppId: 570, seconds: 3600, unlocks: 4, xp: 125 })
    expect(r?.top.map((x) => x.name)).toEqual(['b', 'd', 'a'])
  })
  it('sem sessão acabada, ou com menos de um minuto, não há resumo', () => {
    expect(sessionRecap(db, gameId)).toBeNull()
    session(1000, null)
    expect(sessionRecap(db, gameId)).toBeNull()
    session(3000, 3030)
    expect(sessionRecap(db, gameId)).toBeNull()
  })
  it('fica guardado até ser visto ou passar o prazo', () => {
    let now = 9000
    session(5000, 8600)
    const h = new RecapHolder(() => now)
    h.set(sessionRecap(db, gameId))
    h.set(null)
    expect(h.get()?.seconds).toBe(3600)
    now = 8600 + RECAP_EXPIRES_S + 1
    expect(h.get()).toBeNull()
  })
})
