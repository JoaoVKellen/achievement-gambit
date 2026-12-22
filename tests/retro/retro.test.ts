import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import type { Fetch } from '../../src/main/accounts/types'
import { raCompletion, raDate, raGame } from '../../src/main/retro/api'
import { syncRetro, syncRetroGame, retroView, markRetroConnected } from '../../src/main/retro/sync'
import { cleanRaTitle } from '../../src/shared/retro'
import { achievements } from '../../src/main/views'

const creds = { user: 'Dikatra', key: 'a'.repeat(32) }

/** servidor falso do RetroAchievements: lista de jogos e conquistas por jogo */
interface FakeRa { http: Fetch; calls: string[]; games: Record<number, unknown>; list: unknown[]; status: number }
function fakeRa(): FakeRa {
  const s: FakeRa = {
    calls: [] as string[],
    status: 200,
    list: [] as unknown[],
    games: {} as Record<number, unknown>,
    http: (async (url: string) => {
      s.calls.push(url)
      const u = new URL(url)
      if (s.status !== 200) return { ok: false, status: s.status, json: async () => ({}) }
      if (u.pathname.endsWith('API_GetUserCompletionProgress.php')) return { ok: true, status: 200, json: async () => ({ Count: s.list.length, Total: s.list.length, Results: s.list }) }
      if (u.pathname.endsWith('API_GetGameInfoAndUserProgress.php')) return { ok: true, status: 200, json: async () => s.games[Number(u.searchParams.get('g'))] ?? {} }
      return { ok: false, status: 404, json: async () => ({}) }
    }) as Fetch
  }
  return s
}

const summary = (id: number, title: string, consoleId: number, awarded = 1, max = 2) => ({
  GameID: id, Title: title, ImageIcon: '/Images/000001.png', ConsoleID: consoleId, ConsoleName: 'x', MaxPossible: max, NumAwarded: awarded, NumAwardedHardcore: 0
})
const gameInfo = (id: number, title: string, consoleId: number) => ({
  ID: id, Title: title, ConsoleID: consoleId, ImageBoxArt: '/Images/000002.png', NumDistinctPlayers: 200,
  Achievements: {
    '10': { ID: 10, Title: 'Primeira', Description: 'Começa', Points: 5, BadgeName: '12345', NumAwarded: 150, DisplayOrder: 1, DateEarned: '2024-01-02 10:00:00', DateEarnedHardcore: '2024-01-02 10:00:00' },
    '11': { ID: 11, Title: 'Rara', Description: 'Difícil', Points: 25, BadgeName: '12346', NumAwarded: 4, DisplayOrder: 2 }
  }
})

let db: Db
let ra: ReturnType<typeof fakeRa>
const now = 1_800_000_000
beforeEach(() => {
  db = openDatabase(':memory:')
  ra = fakeRa()
})

describe('RetroAchievements: API', () => {
  it('lê datas do site e monta ícones e raridade', async () => {
    expect(raDate('2016-03-12 17:47:29')).toBe(Date.UTC(2016, 2, 12, 17, 47, 29) / 1000)
    expect(raDate('2024-04-23T21:28:49+00:00')).toBe(Date.UTC(2024, 3, 23, 21, 28, 49) / 1000)
    ra.games[1] = gameInfo(1, 'Sonic', 1)
    const g = await raGame(ra.http, creds, 1)
    expect(g.boxArtUrl).toBe('https://media.retroachievements.org/Images/000002.png')
    expect(g.achievements[0]).toMatchObject({ id: 10, badgeUrl: 'https://media.retroachievements.org/Badge/12345.png', rarityPct: 75, hardcore: true })
    expect(g.achievements[1]).toMatchObject({ id: 11, rarityPct: 2, unlockedAt: null, hardcore: false })
    // a chave vai no pedido, nunca noutro sítio
    expect(ra.calls[0]).toContain('y=' + 'a'.repeat(32))
    expect(ra.calls[0]).toContain('u=Dikatra')
  })

  it('a lista vem em páginas e ignora entradas estranhas', async () => {
    ra.list = [summary(1, 'Sonic', 1), { Title: 'sem id' }]
    expect((await raCompletion(ra.http, creds)).map((g) => g.gameId)).toEqual([1])
  })

  it('nomes do site como na Biblioteca', () => {
    expect(cleanRaTitle('Legend of Zelda, The: A Link to the Past')).toBe('The Legend of Zelda: A Link to the Past')
    expect(cleanRaTitle('~Hack~ Super Mario World: Kaizo')).toBe('Super Mario World: Kaizo')
    expect(cleanRaTitle('Sonic the Hedgehog [Subset - Bonus]')).toBe('Sonic the Hedgehog')
  })
})

describe('RetroAchievements: leitura da conta', () => {
  it('junta ao jogo de emulação da mesma consola; os que faltam entram por instalar', async () => {
    const sonic = repo.upsertGame(db, { name: 'Sonic the Hedgehog', coverUrl: null, preferredPlatform: 'emulacao', exePath: null, installed: true })
    repo.addPlatformLink(db, sonic, { platform: 'emulacao', platformGameId: 'md|D:\\ROMs\\MD\\Sonic.md', installDir: 'D:\\ROMs\\MD' })
    // jogo de PC com o mesmo nome não é tocado
    const pc = repo.upsertGame(db, { name: 'Doom', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    repo.addPlatformLink(db, pc, { platform: 'steam', platformGameId: '2280', installDir: null })
    ra.list = [summary(1, 'Sonic the Hedgehog', 1), summary(2, 'Doom', 3), summary(3, 'Xbox thing', 999)]
    ra.games[1] = gameInfo(1, 'Sonic the Hedgehog', 1)
    ra.games[2] = gameInfo(2, 'Doom', 3)
    expect(await syncRetro({ db, http: ra.http, creds, nowSec: now, log: () => undefined, force: true })).toBe('ligado')
    const sonicAch = achievements(db, 'WHERE a.game_id = ?', [sonic])
    expect(sonicAch.map((a) => [a.name, a.unlockedAt !== null, a.hardcore ?? false])).toEqual([['Primeira', true, true], ['Rara', false, false]])
    expect(achievements(db, 'WHERE a.game_id = ?', [pc])).toHaveLength(0)
    const doom = repo.findGameIdByLink(db, 'emulacao', 'snes|ra:2')
    expect(doom).not.toBeNull()
    expect(doom).not.toBe(pc)
    const g = repo.listGames(db).find((x) => x.id === doom)!
    expect(g.installed).toBe(false)
    expect(achievements(db, 'WHERE a.game_id = ?', [doom!])).toHaveLength(2)
    markRetroConnected(db, 'Dikatra')
    repo.setSyncState(db, 'ra_last', String(now))
    expect(retroView(db, true)).toMatchObject({ status: 'ligado', user: 'Dikatra', games: 2, withFile: 1 })
  })

  it('no máximo a cada 30 min, e só relê os jogos que mudaram', async () => {
    ra.list = [summary(1, 'Sonic', 1)]
    ra.games[1] = gameInfo(1, 'Sonic', 1)
    await syncRetro({ db, http: ra.http, creds, nowSec: now, log: () => undefined, force: true })
    const n = ra.calls.length
    await syncRetro({ db, http: ra.http, creds, nowSec: now + 60, log: () => undefined })
    expect(ra.calls.length).toBe(n)
    await syncRetro({ db, http: ra.http, creds, nowSec: now + 31 * 60, log: () => undefined })
    expect(ra.calls.filter((c) => c.includes('GameInfo'))).toHaveLength(1)
    ra.list = [summary(1, 'Sonic', 1, 2, 2)]
    await syncRetro({ db, http: ra.http, creds, nowSec: now + 62 * 60, log: () => undefined })
    expect(ra.calls.filter((c) => c.includes('GameInfo'))).toHaveLength(2)
  })

  it('chave recusada passa a expirada; com o jogo aberto relê só esse', async () => {
    ra.list = [summary(1, 'Sonic', 1)]
    ra.games[1] = gameInfo(1, 'Sonic', 1)
    await syncRetro({ db, http: ra.http, creds, nowSec: now, log: () => undefined, force: true })
    const id = repo.findGameIdByLink(db, 'emulacao', 'md|ra:1')!
    const before = ra.calls.length
    await syncRetroGame({ db, http: ra.http, creds, nowSec: now, log: () => undefined }, id)
    expect(ra.calls.slice(before).every((c) => c.includes('g=1'))).toBe(true)
    expect(await syncRetroGame({ db, http: ra.http, creds, nowSec: now, log: () => undefined }, 9999)).toBe(0)
    ra.status = 401
    expect(await syncRetro({ db, http: ra.http, creds, nowSec: now, log: () => undefined, force: true })).toBe('expirada')
  })
})

describe('RetroAchievements: falhas', () => {
  it('com a API em erro não volta a pedir antes de 30 min', async () => {
    markRetroConnected(db, 'Dikatra')
    ra.status = 500
    expect(await syncRetro({ db, http: ra.http, creds, nowSec: now, log: () => undefined })).toBe('erro')
    const calls = ra.calls.length
    await syncRetro({ db, http: ra.http, creds, nowSec: now + 120, log: () => undefined })
    expect(ra.calls.length).toBe(calls)
    ra.status = 200
    expect(await syncRetro({ db, http: ra.http, creds, nowSec: now + 31 * 60, log: () => undefined })).toBe('ligado')
  })
})
