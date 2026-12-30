import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { setFollowed, trackerList, trackerView } from '../../src/main/overlay/tracker'
import { achievements } from '../../src/main/views'

describe('seguidor de conquistas', () => {
  let db: Db, game: number
  const add = (name: string, o: { rarity?: number | null; hidden?: boolean; bar?: [number, number]; origin?: 'platform' | 'app'; gameId?: number } = {}): number => {
    const id = repo.upsertAchievement(db, { gameId: o.gameId ?? game, origin: o.origin ?? 'platform', platform: 'steam', apiName: name, name, description: null, iconUrl: null, rarityPct: o.rarity ?? null, xp: 10, hidden: o.hidden })
    if (o.bar) db.prepare('INSERT INTO achievement_progress VALUES (?, ?, ?)').run(id, ...o.bar)
    return id
  }
  const newGame = (name: string): number => repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  const suggested = (): (string | null)[][] => trackerView(db, game).suggestions.map((s) => [s.why, s.item.name])
  beforeEach(() => { db = openDatabase(':memory:'); game = newGame('Jogo') })

  it('sugere a mais adiantada e a mais comum, nunca uma escondida', () => {
    add('livros', { rarity: 38, bar: [15, 100] })
    add('descanso', { rarity: 64, bar: [2, 4] })
    add('zero', { rarity: 5, bar: [0, 3] })
    add('pensar', { rarity: 61 })
    add('segredo', { rarity: 90, hidden: true, bar: [9, 10] })
    expect(suggested()).toEqual([['perto', 'descanso'], ['comum', 'pensar']])
    expect(trackerList(db, game).map((a) => a.name)).toEqual(['segredo', 'descanso', 'livros', 'pensar', 'zero'])
  })

  it('sem progresso nem raridade sugere uma sem dizer que é a mais fácil', () => {
    add('a'); add('b')
    expect(suggested()).toEqual([[null, 'a']])
  })

  it('seguir: sai das sugestões, fica pela ordem, e sai sozinha quando é feita', () => {
    const a = add('a', { rarity: 50 }), b = add('b', { rarity: 40 })
    expect(setFollowed(db, b, true, 1)).toEqual({ ok: true })
    expect(setFollowed(db, a, true, 2)).toEqual({ ok: true })
    expect(trackerView(db, game).followed.map((x) => x.name)).toEqual(['b', 'a'])
    expect(trackerView(db, game).suggestions).toEqual([])
    expect(achievements(db, 'WHERE a.id = ?', [a])[0].followed).toBe(true)
    repo.unlock(db, b, 100)
    expect(trackerView(db, game).followed.map((x) => x.name)).toEqual(['a'])
    setFollowed(db, a, false, 3)
    expect(trackerView(db, game).followed).toEqual([])
  })

  it('até 5 por jogo; as feitas não ocupam lugar e outro jogo tem as dele', () => {
    const ids = Array.from({ length: 6 }, (_, i) => add(`c${i}`))
    for (const id of ids.slice(0, 5)) expect(setFollowed(db, id, true, id)).toEqual({ ok: true })
    expect(setFollowed(db, ids[5], true, 9)).toEqual({ ok: false, error: 'limite' })
    expect(setFollowed(db, ids[0], true, 9)).toEqual({ ok: true })
    expect(setFollowed(db, add('outro', { gameId: newGame('Outro') }), true, 9)).toEqual({ ok: true })
    repo.unlock(db, ids[0], 100)
    expect(setFollowed(db, ids[5], true, 9)).toEqual({ ok: true })
  })

  it('recusa as feitas, as da app, as que o save não regista e as que não existem', () => {
    const feita = add('feita'), app = add('app', { origin: 'app' }), cega = add('cega')
    repo.unlock(db, feita, 1)
    db.prepare("UPDATE achievements SET save_state = 'unverifiable' WHERE id = ?").run(cega)
    for (const id of [feita, app, cega, 999]) expect(setFollowed(db, id, true, 1)).toEqual({ ok: false, error: 'indisponivel' })
  })

  it('uma recolha que não diz se é escondida não a destapa', () => {
    const id = add('x', { hidden: true })
    add('x')
    expect(trackerList(db, game).find((a) => a.id === id)?.hidden).toBe(true)
  })
})
