import { describe, it, expect } from 'vitest'
import { openDatabase } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { buildAllGameStats, buildGameStats, recomputeProgress } from '../../src/main/steam/sync'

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

describe('estatísticas de todos os jogos de uma vez', () => {
  function library() {
    const db = openDatabase(':memory:')
    const ids: number[] = []
    for (let g = 0; g < 12; g++) {
      const id = repo.upsertGame(db, { name: `J${g}`, coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
      repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: String(g), installDir: null })
      ids.push(id)
      for (let a = 0; a < g; a++) {
        const aid = repo.upsertAchievement(db, { gameId: id, origin: 'platform', platform: 'steam', apiName: `A${a}`, name: `A${a}`, description: null, iconUrl: null, rarityPct: 50, xp: 10, fallback: a === 3 })
        if (a % 2 === 0) repo.unlock(db, aid, 1_700_000_000)
      }
      // sessões fora de ordem, uma pausa longa e uma sessão aberta (não conta)
      for (const s of g % 3 === 0 ? [] : [5, 1, 400]) {
        db.prepare('INSERT INTO sessions (game_id, started_at, ended_at) VALUES (?, ?, ?)').run(id, 1_700_000_000 + s * 86400, 1_700_000_000 + s * 86400 + 3600 * g)
      }
      db.prepare('INSERT INTO sessions (game_id, started_at, ended_at) VALUES (?, ?, NULL)').run(id, 1_800_000_000)
      if (g === 4) db.prepare("UPDATE game_platforms SET playtime_minutes = 9000 WHERE game_id = ?").run(id)
    }
    return { db, ids }
  }

  it('buildAllGameStats dá o mesmo que buildGameStats jogo a jogo', () => {
    const { db, ids } = library()
    const all = buildAllGameStats(db)
    for (const id of [...ids, 999]) expect(all(id)).toEqual(buildGameStats(db, id))
  })

  it('o recálculo não reescreve as conquistas da app que não mudaram, e atualiza as que mudaram', () => {
    const { db, ids } = library()
    recomputeProgress(db, 1_900_000_000)
    const snapshot = () =>
      db
        .prepare(
          `SELECT a.id, a.game_id, a.api_name, a.name, a.xp, u.unlocked_at, u.progress_current, u.progress_total
           FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id WHERE a.origin = 'app' ORDER BY a.id`
        )
        .all()
    const before = snapshot()
    expect(before.length).toBeGreaterThan(0)
    recomputeProgress(db, 2_000_000_000)
    expect(snapshot()).toEqual(before)

    // mais 20 horas no jogo 1: "10 horas" desbloqueia com a data do novo recálculo e "50 horas" avança
    db.prepare('INSERT INTO sessions (game_id, started_at, ended_at) VALUES (?, ?, ?)').run(ids[1], 1_750_000_000, 1_750_000_000 + 20 * 3600)
    recomputeProgress(db, 2_100_000_000)
    const row = (api: string) =>
      db
        .prepare(
          `SELECT u.unlocked_at AS at, u.progress_current AS cur FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
           WHERE a.game_id = ? AND a.origin = 'app' AND a.api_name = ?`
        )
        .get(ids[1], api) as { at: number | null; cur: number | null }
    expect(row('horas-10')).toEqual({ at: 2_100_000_000, cur: 10 })
    expect(row('primeira-sessao').at).toBe(1_900_000_000)
  })
})
