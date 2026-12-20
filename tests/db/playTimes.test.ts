import { describe, it, expect } from 'vitest'
import { openDatabase } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'

describe('otimizações da base de dados', () => {
  it('playTimes dá o mesmo que playTime jogo a jogo', () => {
    const db = openDatabase(':memory:')
    const a = repo.upsertGame(db, { name: 'A', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    const b = repo.upsertGame(db, { name: 'B', coverUrl: null, preferredPlatform: 'epic', exePath: null, installed: true })
    const c = repo.upsertGame(db, { name: 'C', coverUrl: null, preferredPlatform: 'gog', exePath: null, installed: true })
    repo.addPlatformLink(db, a, { platform: 'steam', platformGameId: '1', installDir: null })
    repo.addPlatformLink(db, a, { platform: 'epic', platformGameId: 'e', installDir: null })
    repo.addPlatformLink(db, b, { platform: 'epic', platformGameId: 'e2', installDir: null })
    db.prepare("UPDATE game_platforms SET playtime_minutes = 120 WHERE platform_game_id = '1'").run()
    db.prepare("UPDATE game_platforms SET playtime_minutes = 300 WHERE platform_game_id = 'e'").run()
    db.prepare('INSERT INTO sessions (game_id, started_at, ended_at) VALUES (?, 0, 50000), (?, 0, 7200), (?, 100, NULL)').run(a, b, c)
    const all = repo.playTimes(db)
    for (const id of [a, b, c]) expect(all.get(id) ?? { seconds: 0, source: 'app' }).toEqual(repo.playTime(db, id))
    expect(all.get(a)).toEqual({ seconds: 50000, source: 'app' })
  })

  it('as frases SQL preparadas reutilizam-se', () => {
    const db = openDatabase(':memory:')
    expect(db.prepare('SELECT 1 AS x')).toBe(db.prepare('SELECT 1 AS x'))
    expect(db.prepare('SELECT 1 AS x').get()).toEqual({ x: 1 })
  })
})
