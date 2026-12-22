import { describe, expect, it } from 'vitest'
import { openDatabase } from '../src/main/db/database'
import * as repo from '../src/main/db/repo'
import { genreShare, parseGenres, refreshGenres } from '../src/main/genres'
import { timeline } from '../src/main/profilePage'
import { card } from './renderer/fakeApi'

const item = (appid: number, tagids: number[]): object => ({ appid, tagids })

describe('ADN de jogador', () => {
  it('fica com os dois géneros mais votados de cada jogo', () => {
    // Hades e Portal 2, como a Steam os devolve
    expect(parseGenres({ response: { store_items: [item(1145360, [42804, 3959, 1646, 492, 16094, 19, 1716, 4182]), item(620, [4182, 1625, 1664])] } }))
      .toEqual({ 1145360: ['acao', 'roguelike'], 620: ['plataformas', 'puzzle'] })
    expect(parseGenres(null)).toEqual({})
  })

  it('pede só o que falta, em grupos de 50, e não repete jogos sem página', async () => {
    const db = openDatabase(':memory:')
    const urls: string[] = []
    const http = async (u: string): Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }> => { urls.push(u); return { ok: true, status: 200, json: async () => ({ response: { store_items: [item(1, [122])] } }) } }
    const ids = Array.from({ length: 60 }, (_, i) => i + 1)
    expect(await refreshGenres(db, http, ids)).toBe(true)
    expect(urls).toHaveLength(2)
    expect(await refreshGenres(db, http, ids)).toBe(false)
    expect(urls).toHaveLength(2)
  })

  it('reparte as horas e ignora jogos sem horas ou sem géneros', async () => {
    const db = openDatabase(':memory:')
    repo.setSyncState(db, 'game_genres', JSON.stringify({ 1: ['rpg'], 2: ['acao', 'rpg'], 3: ['luta'], 4: [] }))
    const g = (id: number, hoursPlayed: number): ReturnType<typeof card> => card({ id, name: `Jogo ${id}`, steamAppId: id, hoursPlayed })
    expect(genreShare(db, [g(1, 50), g(2, 50), g(3, 0), g(4, 900)])).toEqual([{ key: 'rpg', pct: 75 }, { key: 'acao', pct: 25 }])
  })
})

describe('Linha da vida', () => {
  it('primeira conquista, número 100 e primeiro jogo a 100%, por data e sem as conquistas da app', () => {
    const db = openDatabase(':memory:')
    db.prepare("INSERT INTO games (id, name) VALUES (1, 'Celeste')").run()
    const ach = db.prepare("INSERT INTO achievements (id, game_id, origin, api_name, name) VALUES (?, 1, ?, ?, 'x')")
    const unlock = db.prepare('INSERT INTO unlocks (achievement_id, unlocked_at) VALUES (?, ?)')
    ach.run(500, 'app', 'app'); unlock.run(500, 5)
    // sem data conhecida: não conta
    ach.run(501, 'platform', 'sem-data'); unlock.run(501, 0)
    for (let i = 1; i <= 100; i++) { ach.run(i, 'platform', `a${i}`); unlock.run(i, i * 1000) }
    const line = timeline(db, [{ game: card({ id: 1, name: 'Celeste' }), at: 50_000 }, { game: card({ id: 2, name: 'Sem data' }), at: null }])
    expect(line).toEqual([
      { kind: 'first', at: 1000, gameName: 'Celeste', n: 1 },
      { kind: 'complete', at: 50_000, gameName: 'Celeste', n: 1 },
      { kind: 'count', at: 100_000, gameName: 'Celeste', n: 100 }
    ])
  })
})
