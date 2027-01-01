import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { exportData, importData, previewImport, undoImports, type DeviceData } from '../../src/main/devices/merge'
import { recomputeProgress } from '../../src/main/steam/sync'

const PC = 'a'.repeat(16)
const DECK = 'b'.repeat(16)
const NOW = 1_798_000_000
const H = 3600
let pc: Db
let deck: Db

type Link = [repo.Platform, string]
function add(db: Db, name: string, links: Link[], over: Partial<repo.GameRow> = {}): number {
  const id = repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: null, exePath: null, installed: true, ...over })
  for (const [platform, platformGameId] of links) repo.addPlatformLink(db, id, { platform, platformGameId, installDir: 'D:\\Segredo' })
  return id
}
function play(db: Db, game: number, start: number, seconds: number): void {
  repo.endSession(db, repo.startSession(db, game, start), start + seconds)
}
const official = (db: Db, gameId: number, code: string, at: number | null = null): number => {
  const id = repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName: code, name: code, description: null, iconUrl: null, rarityPct: 30, xp: 25 })
  if (at !== null) repo.unlock(db, id, at)
  return id
}
const out = (db: Db, name: string): DeviceData => JSON.parse(JSON.stringify(exportData(db, { name, kind: db === pc ? 'pc' : 'deck' })))
const toDeck = (): ReturnType<typeof importData> => importData(deck, DECK, [{ id: PC, data: out(pc, 'PC') }], NOW)
const toPc = (): ReturnType<typeof importData> => importData(pc, PC, [{ id: DECK, data: out(deck, 'Deck') }], NOW)
const total = (db: Db): number => (db.prepare('SELECT COALESCE(SUM(ended_at - started_at), 0) AS n FROM sessions').get() as { n: number }).n
const xp = (db: Db): number => repo.getProfile(db).xpTotal
const names = (db: Db): string[] => repo.listGames(db).map((g) => g.name)
const count = (db: Db, table: string): number => (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n

beforeEach(() => {
  pc = openDatabase(':memory:')
  deck = openDatabase(':memory:')
})

describe('juntar o histórico de dois aparelhos', () => {
  it('soma as horas dos dois, uma só vez, e os dois ficam iguais', () => {
    play(pc, add(pc, 'Hades', [['steam', '1145360']]), NOW - 20 * H, 6 * H)
    play(deck, add(deck, 'Hades', [['steam', '1145360']]), NOW - 5 * H, 5 * H)
    for (const db of [pc, deck]) recomputeProgress(db, NOW)
    expect(toDeck()).toMatchObject({ games: 0, sessions: 1, seconds: 6 * H })
    expect(toPc()).toMatchObject({ sessions: 1, seconds: 5 * H })
    for (let i = 0; i < 3; i++) {
      expect(toDeck()).toEqual({ games: 0, sessions: 0, seconds: 0, appUnlocks: 0, unlocks: 0 })
      expect(toPc()).toEqual({ games: 0, sessions: 0, seconds: 0, appUnlocks: 0, unlocks: 0 })
    }
    expect([total(pc), total(deck)]).toEqual([11 * H, 11 * H])
    expect(xp(pc)).toBe(xp(deck))
    // 6 + 5 horas: a conquista das 10 h só existe com as duas juntas
    expect(pc.prepare("SELECT COUNT(*) AS n FROM unlocks u JOIN achievements a ON a.id = u.achievement_id WHERE a.api_name = 'horas-10'").get()).toEqual({ n: 1 })
    // o que se envia deixa de mudar
    const before = JSON.stringify(out(pc, 'PC'))
    toPc()
    expect(JSON.stringify(out(pc, 'PC'))).toBe(before)
  })
  it('uma sessão por acabar só segue depois de acabar', () => {
    const g = add(pc, 'Hades', [['steam', '1']])
    const s = repo.startSession(pc, g, NOW - H)
    toDeck()
    expect(total(deck)).toBe(0)
    repo.endSession(pc, s, NOW)
    toDeck()
    expect(total(deck)).toBe(H)
  })
  it('o mesmo jogo reconhece-se pelo id da loja; nomes iguais em lojas diferentes não se misturam', () => {
    play(pc, add(pc, 'Prey (2017)', [['steam', '480490']]), NOW - 9 * H, H)
    play(pc, add(pc, 'Prey', [['steam', '3970']]), NOW - 5 * H, H)
    const g = add(deck, 'Prey', [['steam', '480490']])
    toDeck()
    expect(repo.totalSeconds(deck, g)).toBe(H)
    expect(count(deck, 'games')).toBe(2)
    expect(repo.totalSeconds(deck, repo.findGameIdByLink(deck, 'steam', '3970') as number)).toBe(H)
  })
  it('jogos sem loja juntam-se pelo nome, e os de consola só com a mesma consola', () => {
    play(pc, add(pc, 'Celeste', [['native', 'd:\\games\\celeste']]), NOW - 9 * H, H)
    play(pc, add(pc, 'Okami', [['emulacao', 'ps2|D:\\Roms\\okami.iso']]), NOW - 5 * H, H)
    const celeste = add(deck, 'Celeste™', [['steam', '504230']])
    const okami = add(deck, 'Okami', [['steam', '587620']])
    toDeck()
    expect(repo.totalSeconds(deck, celeste)).toBe(H)
    expect(repo.totalSeconds(deck, okami)).toBe(0)
    expect(count(deck, 'games')).toBe(3)
    toDeck()
    expect(count(deck, 'games')).toBe(3)
  })
  it('a biblioteca e as horas da conta Steam chegam a um aparelho sem a conta ligada', () => {
    const account = (db: Db, id: string, minutes: number): void => { repo.markInAccount(db, 'steam', id); repo.setPlaytimeMinutes(db, 'steam', id, minutes) }
    const hades = add(pc, 'Hades', [['steam', '1']])
    official(pc, hades, 'um', NOW - 100)
    account(pc, '1', 6000)
    add(pc, 'Portal', [['steam', '2']], { installed: false })
    account(pc, '2', 600)
    add(pc, 'Por jogar', [['steam', '3']], { installed: false })
    account(pc, '3', 0)
    // já instalado na Deck, sem chave da Steam
    const mine = add(deck, 'Hades', [['steam', '1']])
    play(deck, mine, NOW - 9 * H, H)
    for (const db of [pc, deck]) recomputeProgress(db, NOW)
    const alone = xp(deck)
    toDeck()
    toPc()
    expect(names(deck)).toEqual(['Hades', 'Por jogar', 'Portal'])
    expect(repo.playTime(deck, mine).seconds).toBe(100 * H)
    expect(xp(deck)).toBe(xp(pc))
    // voltar a juntar não muda nada, e as horas novas da loja chegam
    account(pc, '1', 6060)
    toDeck()
    toDeck()
    expect(repo.playTime(deck, mine).seconds).toBe(101 * H)
    // com a conta ligada aqui, manda a daqui
    account(deck, '2', 660)
    toDeck()
    expect(repo.playTime(deck, repo.findGameIdByLink(deck, 'steam', '2')!).seconds).toBe(11 * H)
    undoImports(deck, NOW)
    expect(names(deck)).toEqual(['Hades', 'Portal'])
    expect(repo.playTime(deck, mine).seconds).toBe(H)
    deck.prepare("DELETE FROM games WHERE name = 'Portal'").run()
    recomputeProgress(deck, NOW)
    expect(xp(deck)).toBe(alone)
  })
  it('o nome e a fotografia da conta Steam aparecem no aparelho que não a tem, e saem ao desfazer', () => {
    repo.saveProfile(pc, { name: 'Rita', avatarUrl: 'https://a/b.jpg', steamId: '1' })
    toDeck()
    expect(repo.getProfile(deck)).toMatchObject({ name: 'Rita', avatarUrl: 'https://a/b.jpg', steamId: null })
    expect(out(deck, 'Deck').profile).toBeUndefined()
    undoImports(deck, NOW)
    expect(repo.getProfile(deck)).toMatchObject({ name: null, avatarUrl: null })
    repo.saveProfile(deck, { name: 'Outra', steamId: '2' })
    toDeck()
    expect(repo.getProfile(deck).name).toBe('Outra')
  })
  it('o mesmo jogo aberto ao mesmo tempo nos dois conta o mesmo nos dois', () => {
    play(pc, add(pc, 'Hades', [['steam', '1']]), NOW - 9 * H, 5 * H)
    play(deck, add(deck, 'Hades', [['steam', '1']]), NOW - 8 * H, H)
    toDeck()
    toPc()
    expect(total(pc)).toBe(total(deck))
  })
  it('um jogo que o outro não tem entra por instalar, sem pastas nem ficheiros', () => {
    play(pc, add(pc, 'Balatro', [['native', 'd:\\games\\balatro']], { exePath: 'D:\\Segredo\\b.exe' }), NOW - 9 * H, H)
    play(pc, add(pc, 'Okami', [['emulacao', 'ps2|D:\\Roms\\okami.iso']]), NOW - 5 * H, H)
    expect(JSON.stringify(out(pc, 'PC'))).not.toMatch(/Segredo|Roms|D:|games.balatro/)
    toDeck()
    expect(repo.listGames(deck).map((g) => [g.name, g.installed, g.exePath, g.platforms[0].installDir])).toEqual([['Balatro', false, null, null], ['Okami', false, null, null]])
  })
  it('as conquistas ficam com a data mais antiga e a percentagem certa, sem avisos', () => {
    const a = add(pc, 'Hades', [['steam', '1']])
    official(pc, a, 'um', NOW - 100)
    official(pc, a, 'dois')
    const b = add(deck, 'Hades', [['steam', '1']])
    official(deck, b, 'um', NOW - 50)
    official(deck, b, 'dois')
    deck.prepare('DELETE FROM unlock_feed').run()
    toDeck()
    expect(repo.listAchievements(deck, b).filter((x) => x.origin === 'platform').map((x) => [x.apiName, x.unlockedAt])).toEqual([['um', NOW - 100], ['dois', null]])
    expect(count(deck, 'unlock_feed')).toBe(0)
    // sem o jogo do outro lado, vai a lista toda: 1 de 2 não pode parecer 100%
    const other = openDatabase(':memory:')
    importData(other, 'c'.repeat(16), [{ id: PC, data: out(pc, 'PC') }], NOW)
    expect(repo.listAchievements(other, 1).filter((x) => x.origin === 'platform')).toHaveLength(2)
    expect(other.prepare("SELECT tier FROM badges WHERE tier > 0 AND id LIKE '%complet%'").all()).toEqual([])
  })
  it('um desafio cumprido nos dois aparelhos só dá XP uma vez', () => {
    for (const db of [pc, deck]) recomputeProgress(db, NOW)
    const slot = (db: Db): { id: number; xp: number } | undefined => db.prepare("SELECT id, xp FROM challenges WHERE period = 'semana' AND slot = 0 AND replaced = 0").get() as never
    pc.prepare('UPDATE challenges SET completed_at = ? WHERE id = ?').run(NOW, slot(pc)!.id)
    recomputeProgress(pc, NOW)
    toDeck()
    expect(xp(deck)).toBe(xp(pc))
    toPc()
    expect(xp(pc)).toBe(150)
    expect(deck.prepare("SELECT COUNT(*) AS n FROM challenges WHERE period = 'semana' AND replaced = 0 AND slot = 0").get()).toEqual({ n: 1 })
  })
  it('com três aparelhos, o que passa por outro não conta a dobrar', () => {
    const third = openDatabase(':memory:')
    const id = 'c'.repeat(16)
    play(pc, add(pc, 'Hades', [['steam', '1']]), NOW - 9 * H, H)
    toDeck()
    play(deck, 1, NOW - 5 * H, H)
    importData(third, id, [{ id: DECK, data: out(deck, 'Deck') }, { id: PC, data: out(pc, 'PC') }], NOW)
    expect(total(third)).toBe(2 * H)
    importData(pc, PC, [{ id, data: out(third, 'Outro') }, { id: DECK, data: out(deck, 'Deck') }], NOW)
    expect(total(pc)).toBe(2 * H)
  })
  it('um jogo sem loja apagado aqui não volta só por causa do outro aparelho', () => {
    play(pc, add(pc, 'Balatro', [['native', 'x']]), NOW - 9 * H, H)
    recomputeProgress(pc, NOW)
    toDeck()
    repo.deleteGame(pc, 1)
    toPc()
    expect(names(pc)).toEqual([])
  })
  it('a pré-visualização diz o que muda e não mexe em nada', () => {
    play(pc, add(pc, 'Hades', [['steam', '1']]), NOW - 60 * H, 30 * H)
    recomputeProgress(pc, NOW)
    recomputeProgress(deck, NOW)
    const dump = (): unknown => ['games', 'sessions', 'unlocks', 'achievements', 'profile', 'challenges'].map((t) => deck.prepare(`SELECT * FROM ${t}`).all())
    const before = JSON.stringify(dump())
    const p = previewImport(deck, DECK, [{ id: PC, data: out(pc, 'PC') }], NOW)
    expect(p).toMatchObject({ games: 1, sessions: 1, seconds: 30 * H, levelNow: 1 })
    expect(p.appUnlocks).toBeGreaterThan(0)
    expect(p.levelAfter).toBeGreaterThan(1)
    expect(JSON.stringify(dump())).toBe(before)
  })
})

describe('desfazer', () => {
  it('sai tudo o que veio do outro e fica o que é deste, também o que se jogou depois', () => {
    const mine = add(deck, 'Hades', [['steam', '1']])
    official(deck, mine, 'um', NOW - 50)
    play(deck, mine, NOW - 30 * H, 6 * H)
    recomputeProgress(deck, NOW)
    const xpBefore = xp(deck)
    const a = add(pc, 'Hades', [['steam', '1']])
    official(pc, a, 'um', NOW - 100)
    play(pc, a, NOW - 60 * H, 30 * H)
    play(pc, add(pc, 'Balatro', [['steam', '2']]), NOW - 20 * H, H)
    play(pc, add(pc, 'Celeste', [['steam', '3']]), NOW - 18 * H, H)
    recomputeProgress(pc, NOW)
    toDeck()
    expect(xp(deck)).toBeGreaterThan(xpBefore)
    // depois de ligar, jogou-se um dos que vieram
    play(deck, repo.findGameIdByLink(deck, 'steam', '3') as number, NOW - 2 * H, 600)
    undoImports(deck, NOW)
    expect(names(deck)).toEqual(['Celeste', 'Hades'])
    expect(total(deck)).toBe(6 * H + 600)
    expect(repo.listAchievements(deck, mine).find((x) => x.apiName === 'um')?.unlockedAt).toBe(NOW - 50)
    expect(repo.listAchievements(deck, mine).find((x) => x.apiName === 'horas-10')?.unlockedAt ?? null).toBeNull()
    for (const t of ['games', 'sessions', 'achievements', 'unlocks', 'challenges']) expect(deck.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE device IS NOT NULL`).get()).toEqual({ n: 0 })
    // voltar a ligar dá o mesmo que da primeira vez
    toDeck()
    toPc()
    expect(total(deck)).toBe(38 * H + 600)
    expect(total(pc)).toBe(38 * H + 600)
  })

  it('desfazer devolve as horas da loja que este aparelho já tinha', () => {
    const g = add(deck, 'Hades', [['steam', '1145360']])
    repo.setPlaytimeMinutes(deck, 'steam', '1145360', 50)
    play(pc, add(pc, 'Hades', [['steam', '1145360']]), NOW - 9 * H, H)
    repo.setPlaytimeMinutes(pc, 'steam', '1145360', 900)
    const minutes = (): unknown => deck.prepare('SELECT playtime_minutes AS m FROM game_platforms WHERE game_id = ?').get(g)
    toDeck(); toDeck()
    expect(minutes()).toEqual({ m: 900 })
    undoImports(deck, NOW)
    expect(minutes()).toEqual({ m: 50 })
  })
})
