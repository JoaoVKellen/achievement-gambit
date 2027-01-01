import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { mergeDuplicateGames, planDuplicates } from '../../src/main/library/duplicates'
import { recomputeProgress } from '../../src/main/steam/sync'

let db: Db
let dir: string
const logs: string[] = []
const NOW = Date.UTC(2026, 11, 22, 17, 0, 0)

/** Jogo inserido diretamente, como ficou guardado pelas versões antigas (sem procurar pelo nome comparável). */
function game(name: string, links: [repo.Platform, string, string?][] = [], o: { installed?: boolean; exe?: string; cover?: string } = {}): number {
  const id = Number(
    db
      .prepare('INSERT INTO games (name, cover_url, preferred_platform, exe_path, installed) VALUES (?, ?, ?, ?, ?)')
      .run(name, o.cover ?? null, links[0]?.[0] ?? null, o.exe ?? null, o.installed ? 1 : 0).lastInsertRowid
  )
  for (const [platform, platformGameId, installDir] of links) repo.addPlatformLink(db, id, { platform, platformGameId, installDir: installDir ?? null })
  return id
}
function session(id: number, from: number, to: number): void {
  repo.endSession(db, repo.startSession(db, id, from), to)
}
function ach(gameId: number, apiName: string, o: { platform?: repo.Platform | null; origin?: repo.Origin; fallback?: boolean; at?: number } = {}): number {
  const id = repo.upsertAchievement(db, {
    gameId, origin: o.origin ?? 'platform', platform: o.platform === undefined ? 'steam' : o.platform, apiName,
    name: apiName, description: null, iconUrl: null, rarityPct: 50, xp: 10, fallback: o.fallback
  })
  if (o.at !== undefined) repo.unlock(db, id, o.at)
  return id
}
const run = (): number => mergeDuplicateGames(db, { backupDir: join(dir, 'copias'), nowMs: NOW, log: (m) => void logs.push(m) })
const backups = (): string[] => { try { return readdirSync(join(dir, 'copias')) } catch { return [] } }

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ourox-dup-'))
  db = openDatabase(join(dir, 'gambit.db'))
  logs.length = 0
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('que jogos se juntam', () => {
  it('nomes iguais a menos de ™, apóstrofos e acentos ficam num só jogo, com as duas lojas', () => {
    const u = game('Assassin’s Creed® Origins', [['ubisoft', 'u1']])
    const s = game("Assassin's Creed Origins", [['steam', '582160']])
    expect(run()).toBe(1)
    const games = repo.listGames(db)
    expect(games.map((g) => g.id)).toEqual([s])
    expect(games[0].name).toBe("Assassin's Creed Origins")
    expect(games[0].platforms.map((p) => p.platform).sort()).toEqual(['steam', 'ubisoft'])
    expect(u).not.toBe(s)
  })

  it('as conquistas que se seguem e o progresso delas passam para o jogo que fica', () => {
    const a = game('Hades', [['steam', '1145360']], { installed: true })
    const b = game('Hades™', [['epic', 'Min']])
    const ids = [ach(a, 'X'), ach(b, 'X')]
    for (const id of ids) db.prepare('INSERT INTO achievement_progress VALUES (?, 2, 4)').run(id)
    db.prepare('INSERT INTO followed_achievements VALUES (?, 5), (?, 6)').run(...ids)
    expect(run()).toBe(1)
    const left = (db.prepare('SELECT id FROM achievements').all() as { id: number }[]).map((r) => r.id)
    expect(left).toHaveLength(1)
    expect(db.prepare('SELECT achievement_id AS id FROM followed_achievements').all()).toEqual([{ id: left[0] }])
    expect(db.prepare('SELECT achievement_id AS id, current FROM achievement_progress').all()).toEqual([{ id: left[0], current: 2 }])
  })

  it('dois jogos com ids diferentes na mesma loja ficam separados (Prey de 2006 e de 2017)', () => {
    game('Prey', [['steam', '3970']])
    game('PREY™', [['steam', '480490']])
    expect(run()).toBe(0)
    expect(repo.listGames(db)).toHaveLength(2)
  })

  it('um terceiro que serve aos dois separados também fica como está', () => {
    game('Prey', [['steam', '3970']])
    game('PREY™', [['steam', '480490']])
    game('Prey®', [['epic', 'e1']])
    expect(run()).toBe(0)
    expect(repo.listGames(db)).toHaveLength(3)
  })

  it('um jogo só de emulação não se junta ao de PC', () => {
    game('DOOM', [['steam', '2280']])
    game('Doom™', [['emulacao', 'snes|C:\\roms\\Doom.sfc']])
    expect(run()).toBe(0)
  })

  it('lojas diferentes com o mesmo código de conquista: não se juntam, para não perder nenhuma', () => {
    ach(game('Jogo', [['xbox', 'x1']]), '1', { platform: 'xbox', at: 100 })
    ach(game('Jogo™', [['psn', 'p1']]), '1', { platform: 'psn', at: 200 })
    expect(run()).toBe(0)
    expect(repo.listGames(db)).toHaveLength(2)
  })

  it('junta o que ficou sem loja nenhuma (as ligações já tinham passado para o outro)', () => {
    const a = game('Far Cry 5', [['steam', '552520'], ['ubisoft', 'u5']])
    const b = game('Far Cry® 5')
    session(b, 1000, 4600)
    expect(planDuplicates(db)).toEqual([{ keep: a, drop: b, name: 'Far Cry 5' }])
    expect(run()).toBe(1)
    expect(repo.totalSeconds(db, a)).toBe(3600)
  })
})

describe('o que passa para o jogo que fica', () => {
  it('sessões: somam-se, mas a mesma sessão medida nos dois conta uma vez', () => {
    const a = game('Jogo', [['steam', '1']])
    const b = game('Jogo™', [['ea', 'e']])
    session(a, 10_000, 13_600)
    session(b, 10_005, 13_600) // o mesmo jogo aberto, visto pelas duas entradas
    session(b, 50_000, 51_800)
    session(a, 80_100, 80_200) // a do jogo que fica cabe dentro da outra
    session(b, 80_000, 81_000)
    run()
    expect(repo.totalSeconds(db, a)).toBe(3600 + 1800 + 1000)
  })

  it('conquistas: passam todas, com a data mais antiga nas que estavam nos dois', () => {
    const a = game('Jogo', [['steam', '1']])
    const b = game('Jogo™', [['gog', 'g']])
    ach(a, 'so-steam', { at: 500 })
    ach(b, 'so-gog', { platform: 'gog', at: 600 })
    ach(a, 'app-1h', { origin: 'app', platform: null, at: 900 })
    ach(b, 'app-1h', { origin: 'app', platform: null, at: 300 })
    ach(a, 'app-10h', { origin: 'app', platform: null })
    ach(b, 'app-10h', { origin: 'app', platform: null, at: 700 })
    run()
    expect(Object.fromEntries(repo.listAchievements(db, a).map((x) => [x.apiName, x.unlockedAt]))).toEqual({
      'so-steam': 500, 'so-gog': 600, 'app-1h': 300, 'app-10h': 700
    })
  })

  it('a conquista oficial ganha à da lista "por confirmar" com o mesmo código', () => {
    const a = game('Jogo', [['steam', '1']])
    const b = game('Jogo™', [['ubisoft', 'u']])
    const real = ach(a, 'ACH_1')
    ach(b, 'ACH_1', { fallback: true, at: 400 })
    run()
    const list = repo.listAchievements(db, a)
    expect(list.map((x) => [x.id, x.unlockedAt])).toEqual([[real, null]])
  })

  it('não volta a avisar de conquistas antigas', () => {
    const a = game('Jogo', [['steam', '1']])
    ach(game('Jogo™', [['gog', 'g']]), 'x', { platform: 'gog', at: 600 })
    db.exec('DELETE FROM unlock_feed')
    run()
    expect(repo.listAchievements(db, a)).toHaveLength(1)
    expect(db.prepare('SELECT COUNT(*) AS n FROM unlock_feed').get()).toEqual({ n: 0 })
  })

  it('instalação, executável à mão, argumentos, loja lembrada e capa', () => {
    const a = game('Jogo', [['epic', 'e']], { cover: 'https://loja/capa.jpg' })
    const b = game('Jogo™', [['native', 'd:\\jogos\\jogo', 'D:\\Jogos\\Jogo']], { cover: 'ourox-capa://jogo/2?v=1' })
    repo.setManualExe(db, b, 'D:\\Jogos\\Jogo\\j.exe')
    repo.setLaunchArgs(db, b, '-dx11')
    repo.setChosenPlatform(db, b, 'native')
    run()
    const g = repo.listGames(db)[0]
    expect(g).toMatchObject({
      id: a, installed: true, exePath: 'D:\\Jogos\\Jogo\\j.exe', preferredPlatform: 'native', chosenPlatform: 'native', coverUrl: 'ourox-capa://jogo/2?v=1'
    })
    expect(repo.nativeOptions(db, a)).toEqual({ exeManual: true, launchArgs: '-dx11' })
  })

  it('favorito, vitrine, backlog escondido, desafios e chaves por jogo apontam para o que fica', () => {
    const a = game('Jogo', [['steam', '1']])
    const b = game('Jogo™', [['gog', 'g']])
    const outro = game('Outro', [['steam', '2']])
    const keptAch = ach(a, 'app-1h', { origin: 'app', platform: null, at: 900 })
    const dropAch = ach(b, 'app-1h', { origin: 'app', platform: null, at: 300 })
    repo.setSyncState(db, 'profile_favorite', String(b))
    repo.setSyncState(db, 'profile_custom', JSON.stringify({ shelf: [b], cardFree: { platinum: b, game: a } }))
    repo.setSyncState(db, 'profile_showcase', JSON.stringify([{ kind: 'game', id: b }, { kind: 'game', id: a }, { kind: 'achievement', id: dropAch }]))
    repo.setSyncState(db, 'backlog_hidden', JSON.stringify([b, outro]))
    repo.setSyncState(db, 'ra_map', JSON.stringify({ '55': b }))
    repo.setSyncState(db, `fallback_appid_${b}`, '777')
    repo.setSyncState(db, `art_tall_${b}`, 'https://x/t.jpg')
    repo.setSyncState(db, `art_tall_${a}`, 'https://x/a.jpg')
    db.prepare(
      "INSERT INTO challenges (period, period_key, slot, kind, target, baseline, created_at, xp, ends_at) VALUES ('semana', 'k', 0, 'acabar-backlog', 1, ?, 0, 1, 1)"
    ).run(JSON.stringify({ games: [a, b, outro] }))
    run()
    expect(repo.getSyncState(db, 'profile_favorite')).toBe(String(a))
    expect(JSON.parse(repo.getSyncState(db, 'profile_custom')!)).toEqual({ shelf: [a], cardFree: { platinum: a, game: a } })
    expect(JSON.parse(repo.getSyncState(db, 'profile_showcase')!)).toEqual([{ kind: 'game', id: a }, { kind: 'achievement', id: keptAch }])
    expect(JSON.parse(repo.getSyncState(db, 'backlog_hidden')!)).toEqual([a, outro])
    expect(JSON.parse(repo.getSyncState(db, 'ra_map')!)).toEqual({ '55': a })
    expect(repo.getSyncState(db, `fallback_appid_${a}`)).toBe('777')
    expect(repo.getSyncState(db, `art_tall_${a}`)).toBe('https://x/a.jpg')
    expect(repo.getSyncState(db, `art_tall_${b}`)).toBeNull()
    expect(db.prepare('SELECT baseline FROM challenges').get()).toEqual({ baseline: JSON.stringify({ games: [a, outro] }) })
  })

  it('horas oficiais e marcas da conta seguem com a ligação, e o recálculo corre bem depois', () => {
    const a = game('Jogo', [['steam', '1']])
    game('Jogo™', [['epic', 'e']])
    repo.markInAccount(db, 'epic', 'e')
    repo.setPlaytimeMinutes(db, 'epic', 'e', 90)
    run()
    expect(repo.playTime(db, a)).toEqual({ seconds: 5400, source: 'epic' })
    expect(repo.linkAccountStates(db).find((l) => l.platform === 'epic')).toMatchObject({ gameId: a, inAccount: true })
    expect(() => recomputeProgress(db, NOW / 1000)).not.toThrow()
    expect(db.pragma('foreign_key_check')).toEqual([])
  })
})

describe('cópia de segurança', () => {
  it('guarda a base de dados como estava, antes de juntar', () => {
    game('Jogo', [['steam', '1']])
    session(game('Jogo™', [['gog', 'g']]), 0, 60)
    run()
    expect(backups()).toEqual(['ourox-antes-de-juntar-2026-12-22T17-00-00-000Z.db'])
    const old = openDatabase(join(dir, 'copias', backups()[0]))
    expect(repo.listGames(old).map((g) => g.name)).toEqual(['Jogo', 'Jogo™'])
    old.close()
  })

  it('sem repetidos não faz cópia; a segunda passagem não faz nada', () => {
    game('Outro', [['steam', '9']])
    expect(run()).toBe(0)
    expect(backups()).toEqual([])
    game('Jogo', [['steam', '1']])
    game('Jogo™', [['gog', 'g']])
    expect(run()).toBe(1)
    expect(run()).toBe(0)
    expect(backups()).toHaveLength(1)
  })

  it('se a cópia falhar, não junta nada e não lança', () => {
    game('Jogo', [['steam', '1']])
    game('Jogo™', [['gog', 'g']])
    writeFileSync(join(dir, 'copias'), 'um ficheiro no lugar da pasta')
    expect(run()).toBe(0)
    expect(repo.listGames(db)).toHaveLength(2)
    expect(logs.join()).toContain('Jogos repetidos')
  })

  it('se a junção falhar a meio, fica tudo como estava', () => {
    game('Jogo', [['steam', '1']])
    const b = game('Jogo™', [['gog', 'g']])
    db.exec("CREATE TRIGGER falha BEFORE DELETE ON games BEGIN SELECT RAISE(ABORT, 'falha'); END")
    expect(run()).toBe(0)
    expect(repo.findGameIdByLink(db, 'gog', 'g')).toBe(b)
  })
})
