import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { backlogView, setBacklogHidden } from '../../src/main/backlog'

let db: Db
const NOW = Math.floor(new Date(2026, 11, 20, 12).getTime() / 1000)
const DAY = 86_400

function game(name: string, appId: string, minutes: number | null): number {
  const id = repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: appId, installDir: null })
  if (minutes !== null) repo.setPlaytimeMinutes(db, 'steam', appId, minutes)
  return id
}
function achs(gameId: number, unlocked: number, locked: number, lockedRare = 0): void {
  let n = 0
  for (let i = 0; i < unlocked; i++) repo.unlock(db, repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName: `u${n++}`, name: 'x', description: null, iconUrl: null, rarityPct: 50, xp: 10 }), NOW - DAY)
  for (let i = 0; i < locked; i++) repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName: `l${n++}`, name: 'x', description: null, iconUrl: null, rarityPct: i < lockedRare ? 4 : 40, xp: 25 })
}

beforeEach(() => {
  db = openDatabase(':memory:')
})

describe('backlogView', () => {
  it('só mostra jogos começados e por acabar, com horas ao ritmo do jogador (raras a dobrar)', () => {
    const a = game('Alfa', '1', 600) // 10 h, 5 desbloqueadas → 2 h por conquista
    achs(a, 5, 3, 1) // faltam 3, 1 rara → 2 × (3 + 1) = 8 h
    const done = game('Feito', '2', 60)
    achs(done, 4, 0)
    const virgin = game('Por começar', '3', 0)
    achs(virgin, 0, 10)
    const v = backlogView(db)
    expect(v.items.map((i) => i.name)).toEqual(['Alfa'])
    expect(v.items[0]).toMatchObject({ left: 3, leftRare: 1, unlocked: 5, total: 8, hoursLeft: 8 })
    expect(v.totals).toEqual({ games: 1, left: 3, hoursLeft: 8, xpLeft: 75 })
  })

  it('sem ritmo próprio usa a mediana dos outros jogos; sem nenhum, não estima', () => {
    const a = game('Alfa', '1', 600)
    achs(a, 5, 1) // 2 h/conquista
    const b = game('Beta', '2', 60)
    achs(b, 1, 2) // 1 desbloqueada só: usa a mediana (2 h) → 4 h
    const v = backlogView(db)
    expect(v.items.find((i) => i.name === 'Beta')?.hoursLeft).toBe(4)

    db = openDatabase(':memory:')
    const c = game('Gama', '3', null)
    achs(c, 1, 2)
    expect(backlogView(db).items[0].hoursLeft).toBeNull()
  })

  it('conquistas "não verificáveis" e da app não contam', () => {
    const a = game('Alfa', '1', 600)
    achs(a, 3, 1)
    const bad = repo.upsertAchievement(db, { gameId: a, origin: 'platform', platform: 'steam', apiName: 'nv', name: 'x', description: null, iconUrl: null, rarityPct: 1, xp: 200 })
    db.prepare("UPDATE achievements SET save_state = 'unverifiable' WHERE id = ?").run(bad)
    repo.upsertAchievement(db, { gameId: a, origin: 'app', platform: null, apiName: 'app1', name: 'x', description: null, iconUrl: null, rarityPct: null, xp: 50 })
    expect(backlogView(db).items[0]).toMatchObject({ left: 1, total: 4 })
  })

  it('tirar do backlog esconde o jogo e lista-o para voltar a pôr', () => {
    const a = game('Alfa', '1', 600)
    achs(a, 3, 1)
    setBacklogHidden(db, a, true)
    let v = backlogView(db)
    expect(v.items).toEqual([])
    expect(v.hidden).toEqual([{ gameId: a, name: 'Alfa' }])
    setBacklogHidden(db, a, false)
    v = backlogView(db)
    expect(v.items).toHaveLength(1)
    expect(v.hidden).toEqual([])
  })
})
