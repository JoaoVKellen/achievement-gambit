import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { trackerView } from '../../src/main/overlay/tracker'
import { syncAfterClose } from '../../src/main/cycle'
import type { FileSystem } from '../../src/main/platform/types'
import { createSteamApi, type SteamApi } from '../../src/main/steam/api'
import { parseKeyValues, readBars, readLocalStats, syncSteamProgress, type ProgressDeps } from '../../src/main/steam/progress'

type Kv = { [k: string]: Kv | string | number }
/** KeyValues binário, como a Steam o escreve: textos, inteiros de 32 bits e mapas. */
function encode(kv: Kv): Buffer {
  const parts: Buffer[] = []
  for (const [k, v] of Object.entries(kv)) {
    const key = Buffer.from(`${k}\0`, 'utf8')
    if (typeof v === 'object') parts.push(Buffer.from([0]), key, encode(v))
    else if (typeof v === 'string') parts.push(Buffer.from([1]), key, Buffer.from(`${v}\0`, 'utf8'))
    else { const n = Buffer.alloc(4); n.writeInt32LE(v); parts.push(Buffer.from([2]), key, n) }
  }
  return Buffer.concat([...parts, Buffer.from([8])])
}
const floatBits = (n: number): number => { const b = Buffer.alloc(4); b.writeFloatLE(n); return b.readInt32LE() }
const bar = (name: string, stat: string, max: number): Kv => ({ name, display: { name: { english: 'Descansar à noite' } }, progress: { min_val: 0, max_val: max, value: { operation: 'statvalue', operand1: stat } } })

const SCHEMA = encode({ 570: { stats: {
  1: { type: 'ACHIEVEMENTS', bits: { 0: bar('DESCANSO', 'descansos', 4), 1: bar('LIVROS', 'livros', 100), 2: { name: 'SEM_BARRA' }, 3: bar('UM_SO', 'livros', 1) } },
  2: { type: 'INT', name: 'descansos' }, 3: { type: 'INT', name: 'livros' }, 4: { type: 'FLOAT', name: 'km' }
} } })
const MINE = encode({ cache: { crc: 1, 1: { data: 0 }, 2: { data: 2 }, 3: { data: 15 }, 4: { data: floatBits(2.5) } } })
const STEAM_ID = '76561197960265738'
const DIR = '/steam/appcache/stats'

describe('ficheiros de estatísticas da Steam', () => {
  it('lê as barras (menos as de um só passo) e os valores, com inteiros e decimais', () => {
    const s = readBars(SCHEMA, 570)
    expect(s.bars).toEqual([{ apiName: 'DESCANSO', stat: 'descansos', total: 4 }, { apiName: 'LIVROS', stat: 'livros', total: 100 }])
    expect([...readLocalStats(MINE, s.stats)]).toEqual([['descansos', 2], ['livros', 15], ['km', 2.5]])
    expect(readBars(SCHEMA, 999).bars).toEqual([])
  })
  it('um ficheiro cortado ou que não é da Steam lança', () => {
    expect(() => parseKeyValues(SCHEMA.subarray(0, 60))).toThrow()
    expect(() => parseKeyValues(Buffer.from('isto não é'))).toThrow()
    expect(() => parseKeyValues(Buffer.alloc(0))).toThrow()
  })
})

describe('progresso das conquistas da Steam', () => {
  let db: Db, game: number, files: Record<string, Buffer>, stats: Record<string, number> | null | Error
  const ids: Record<string, number> = {}
  const fs: FileSystem = {
    exists: async (p) => p in files,
    readText: async () => '',
    readBinary: async (p) => files[p].toString('latin1'),
    list: async () => []
  }
  const userStats: SteamApi['userStats'] = async () => { if (stats instanceof Error) throw stats; return stats }
  const deps = (): ProgressDeps => ({ db, fs, path: '/steam', steamId: STEAM_ID, api: { userStats }, now: 1000, log: () => undefined })
  const progress = (name: string): unknown => db.prepare('SELECT current, total FROM achievement_progress WHERE achievement_id = ?').get(ids[name])
  const follow = (name: string): unknown => db.prepare('INSERT INTO followed_achievements VALUES (?, 1)').run(ids[name])

  beforeEach(() => {
    db = openDatabase(':memory:')
    game = repo.upsertGame(db, { name: 'Jogo', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    repo.addPlatformLink(db, game, { platform: 'steam', platformGameId: '570', installDir: null })
    for (const apiName of ['DESCANSO', 'LIVROS', 'SEM_BARRA']) ids[apiName] = repo.upsertAchievement(db, { gameId: game, origin: 'platform', platform: 'steam', apiName, name: apiName, description: null, iconUrl: null, rarityPct: 10, xp: 10 })
    files = { [`${DIR}/UserGameStatsSchema_570.bin`]: SCHEMA, [`${DIR}/UserGameStats_10_570.bin`]: MINE }
    stats = { descansos: 3 }
  })

  it('usa os valores da API e, nos que ela não traz, os do PC', async () => {
    expect(await syncSteamProgress(deps(), game, 570)).toEqual([])
    expect(progress('DESCANSO')).toEqual({ current: 3, total: 4 })
    expect(progress('LIVROS')).toEqual({ current: 15, total: 100 })
    expect(progress('SEM_BARRA')).toBeUndefined()
    expect(trackerView(db, game).staleAt).toBeNull()
  })

  it('sem resposta da API ficam os do PC, com a hora da leitura; depois de uma resposta, um valor antigo não a apaga', async () => {
    stats = new Error('rede')
    await syncSteamProgress(deps(), game, 570)
    expect(progress('DESCANSO')).toEqual({ current: 2, total: 4 })
    expect(trackerView(db, game).staleAt).toBe(1000)
    stats = { descansos: 3 }
    await syncSteamProgress(deps(), game, 570)
    stats = null
    await syncSteamProgress(deps(), game, 570)
    expect(progress('DESCANSO')).toEqual({ current: 3, total: 4 })
    expect(trackerView(db, game).staleAt).toBeNull()
  })

  it('avisa só quando uma seguida avança', async () => {
    follow('DESCANSO')
    stats = { descansos: 1, livros: 1 }
    expect(await syncSteamProgress(deps(), game, 570)).toEqual([])
    stats = { descansos: 2, livros: 50 }
    expect(await syncSteamProgress(deps(), game, 570)).toEqual([{ name: 'DESCANSO', iconUrl: null, current: 2, total: 4 }])
    expect(await syncSteamProgress(deps(), game, 570)).toEqual([])
    // ao chegar ao fim, quem fala é o aviso da conquista
    stats = { descansos: 9 }
    expect(await syncSteamProgress(deps(), game, 570)).toEqual([])
    expect(progress('DESCANSO')).toEqual({ current: 4, total: 4 })
  })

  it('ficheiros em falta ou estragados não dão erro nem progresso inventado', async () => {
    files[`${DIR}/UserGameStatsSchema_570.bin`] = SCHEMA.subarray(0, 80)
    expect(await syncSteamProgress(deps(), game, 570)).toEqual([])
    files = {}
    expect(await syncSteamProgress(deps(), game, 570)).toEqual([])
    expect(progress('DESCANSO')).toBeUndefined()
    // só o ficheiro do jogador estragado: chega a API
    files = { [`${DIR}/UserGameStatsSchema_570.bin`]: SCHEMA, [`${DIR}/UserGameStats_10_570.bin`]: Buffer.from('x') }
    await syncSteamProgress(deps(), game, 570)
    expect(progress('DESCANSO')).toEqual({ current: 3, total: 4 })
  })

  it('a recolha durante o jogo também o lê', async () => {
    const api = { ownedGames: async () => [], playerAchievements: async () => [], schema: async () => [], globalPercentages: async () => ({}), playerSummary: async () => ({ name: '', avatarUrl: '' }), userStats } as SteamApi
    follow('DESCANSO')
    const run = () => syncAfterClose({ db, now: () => 5000, steam: { api, steamId: STEAM_ID, path: '/steam' }, fs, log: () => undefined }, game)
    await run()
    stats = { descansos: 3.5 }
    expect((await run()).map((s) => s.current)).toEqual([3.5])
  })
})

it('estatísticas da API: valores por nome, e null quando a Steam não os dá', async () => {
  let res = new Response(JSON.stringify({ playerstats: { stats: [{ name: 'livros', value: 15 }] } }))
  const api = createSteamApi('k', (async () => res) as unknown as typeof fetch)
  expect(await api.userStats!('1', 570)).toEqual({ livros: 15 })
  res = new Response('{}', { status: 400 })
  expect(await api.userStats!('1', 570)).toBeNull()
  res = new Response('{}', { status: 403 })
  expect(await api.userStats!('1', 570)).toBeNull()
})
