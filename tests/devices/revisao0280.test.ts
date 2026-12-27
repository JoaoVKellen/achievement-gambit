import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { dropRedundantFallback } from '../../src/main/achievements/fallback'
import { exportData, importData, undoImports } from '../../src/main/devices/merge'
import { mergeDuplicateGames } from '../../src/main/library/duplicates'

/** Bugs da 0.28.0: desfazer a ligação levava coisas que já eram deste aparelho. */
const PC = 'a'.repeat(16)
const DECK = 'b'.repeat(16)
const NOW = 1_798_000_000
let pc: Db
let deck: Db

function add(db: Db, name: string, link: [repo.Platform, string]): number {
  const id = repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: null, exePath: null, installed: false })
  repo.addPlatformLink(db, id, { platform: link[0], platformGameId: link[1], installDir: null })
  return id
}
const official = (db: Db, gameId: number, code: string): number =>
  repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName: code, name: code, description: null, iconUrl: null, rarityPct: 30, xp: 25 })
const toDeck = (): void => void importData(deck, DECK, [{ id: PC, data: JSON.parse(JSON.stringify(exportData(pc, { name: 'PC', kind: 'pc' }))) }], NOW)
const unlockedAt = (db: Db, code: string): number | undefined =>
  (db.prepare('SELECT u.unlocked_at AS at FROM unlocks u JOIN achievements a ON a.id = u.achievement_id WHERE a.api_name = ?').get(code) as { at: number } | undefined)?.at

beforeEach(() => {
  pc = openDatabase(':memory:')
  deck = openDatabase(':memory:')
})

describe('desfazer a ligação não leva o que já é deste aparelho', () => {
  it('uma conquista que a conta deste aparelho confirmou depois fica, com a data da conta', () => {
    const g = add(pc, 'Hades', ['steam', '1145360'])
    repo.unlock(pc, official(pc, g, 'FUGA'), NOW - 5000)
    toDeck()
    const mine = repo.findGameIdByLink(deck, 'steam', '1145360') as number
    // a sincronização da conta neste aparelho
    repo.unlock(deck, official(deck, mine, 'FUGA'), NOW - 4000)
    expect(unlockedAt(deck, 'FUGA')).toBe(NOW - 5000)
    deck.prepare('UPDATE game_platforms SET in_account = 1 WHERE game_id = ?').run(mine)
    undoImports(deck, NOW)
    expect(unlockedAt(deck, 'FUGA')).toBe(NOW - 4000)
  })
  it('voltar a sincronizar o que já é deste aparelho não muda a data', () => {
    const g = add(deck, 'Hades', ['steam', '1145360'])
    repo.unlock(deck, official(deck, g, 'FUGA'), NOW - 5000)
    repo.unlock(deck, official(deck, g, 'FUGA'), NOW)
    expect(unlockedAt(deck, 'FUGA')).toBe(NOW - 5000)
    undoImports(deck, NOW)
    expect(unlockedAt(deck, 'FUGA')).toBe(NOW - 5000)
  })
  it('um jogo deste aparelho junto a um repetido que veio do outro fica, com as conquistas dele', () => {
    const g = add(pc, 'Hades', ['steam', '1145360'])
    repo.unlock(pc, official(pc, g, 'FUGA'), NOW - 5000)
    toDeck()
    const own = Number(deck.prepare("INSERT INTO games (name, installed) VALUES ('Hades', 0)").run().lastInsertRowid)
    repo.addPlatformLink(deck, own, { platform: 'native', platformGameId: '/home/deck/games/hades', installDir: null })
    deck.prepare("INSERT INTO achievements (game_id, origin, platform, api_name, name, xp) VALUES (?, 'platform', 'steam', 'FUGA', 'FUGA', 25)").run(own)
    repo.unlock(deck, (deck.prepare('SELECT id FROM achievements WHERE game_id = ? AND api_name = ?').get(own, 'FUGA') as { id: number }).id, NOW - 3000)
    expect(mergeDuplicateGames(deck, { backupDir: mkdtempSync(join(tmpdir(), 'ourox-')), nowMs: NOW * 1000, log: () => undefined })).toBe(1)
    undoImports(deck, NOW)
    expect(repo.listGames(deck).map((x) => x.name)).toEqual(['Hades'])
    expect(unlockedAt(deck, 'FUGA')).toBe(NOW - 3000)
  })
})

describe('conquistas confirmadas pelo save', () => {
  /** lista da Steam "por confirmar" de um jogo sem loja, com as primeiras `done` confirmadas pelo save */
  function native(db: Db, done: number): number {
    const g = add(db, 'Hades', ['native', '/jogos/hades'])
    for (let i = 0; i < 5; i++) {
      const id = repo.upsertAchievement(db, { gameId: g, origin: 'platform', platform: 'steam', apiName: `C${i}`, name: `C${i}`, description: null, iconUrl: null, rarityPct: 30, xp: 25, fallback: true })
      if (i < done) {
        repo.unlock(db, id, NOW - 5000)
        db.prepare("UPDATE achievements SET save_state = 'confirmed' WHERE id = ?").run(id)
      }
    }
    return g
  }
  const list = (db: Db): { n: number; official: number; done: number } =>
    db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(a.fallback = 0), 0) AS official, COUNT(u.achievement_id) AS done FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id WHERE a.origin = 'platform'").get() as never
  const toPc = (): void => void importData(pc, PC, [{ id: DECK, data: JSON.parse(JSON.stringify(exportData(deck, { name: 'Deck', kind: 'deck' }))) }], NOW)

  it('nos dois aparelhos a lista fica inteira e por confirmar, e não passa a 1 de 1', () => {
    native(pc, 1)
    native(deck, 0)
    toDeck()
    toPc()
    for (const db of [pc, deck]) {
      dropRedundantFallback(db)
      expect(list(db)).toEqual({ n: 5, official: 0, done: 1 })
    }
    undoImports(deck, NOW)
    expect(list(deck)).toEqual({ n: 5, official: 0, done: 0 })
    expect(deck.prepare('SELECT COUNT(*) AS n FROM achievements WHERE save_state IS NOT NULL').get()).toEqual({ n: 0 })
  })
  it('um aparelho sem o jogo recebe a lista inteira', () => {
    native(pc, 1)
    toDeck()
    dropRedundantFallback(deck)
    expect(list(deck)).toEqual({ n: 5, official: 0, done: 1 })
  })
})
