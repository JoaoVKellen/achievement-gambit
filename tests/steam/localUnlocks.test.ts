import { beforeEach, describe, expect, it } from 'vitest'
import { syncAfterClose } from '../../src/main/cycle'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import type { FileSystem } from '../../src/main/platform/types'
import { readLocalList, readLocalUnlocks } from '../../src/main/steam/localUnlocks'

type Kv = { [k: string]: Kv | string | number }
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
const NOW = 1_798_000_000
const ICON = 'a'.repeat(40)
const SCHEMA = encode({ 570: { stats: {
  1: { type: 'ACHIEVEMENTS', bits: {
    0: { name: 'A', display: { name: { english: 'First', portuguese: 'Primeira' }, desc: { english: 'Do it' }, icon: `${ICON}.jpg`, hidden: '0' } },
    1: { name: 'B', display: { name: { english: 'Second' }, hidden: '1' } },
    31: { name: 'C' }
  } },
  2: { type: 'INT', name: 'mortes' }
} } })
const mine = (data: number, times: Kv): Buffer => encode({ cache: { crc: 1, 1: { data, AchievementTimes: times }, 2: { data: 7 } } })
const DIR = '/steam/appcache/stats'

describe('conquistas que a Steam já registou neste aparelho', () => {
  let db: Db, game: number, files: Record<string, Buffer>
  const fs: FileSystem = { exists: async (p) => p in files, readText: async () => '', readBinary: async (p) => files[p].toString('latin1'), list: async () => [] }
  let rarity: () => Promise<Record<string, number>>
  // sem chave: a conta só está ligada no outro aparelho
  const read = (): Promise<unknown> => syncAfterClose({ db, now: () => NOW * 1000, steam: null, fs, live: true, steamLocal: { path: '/steam', steamId: '76561197960265738', rarity: () => rarity() } }, game)
  const done = (): unknown => repo.listAchievements(db, game).filter((a) => a.origin === 'platform').map((a) => [a.apiName, a.unlockedAt, a.rarityPct])

  beforeEach(() => {
    db = openDatabase(':memory:')
    game = repo.upsertGame(db, { name: 'Jogo', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    repo.addPlatformLink(db, game, { platform: 'steam', platformGameId: '570', installDir: null })
    files = { [`${DIR}/UserGameStatsSchema_570.bin`]: SCHEMA, [`${DIR}/UserGameStats_10_570.bin`]: mine(1, { 0: NOW - 5 }) }
    rarity = async () => ({ A: 12.5, B: 3 })
  })

  it('lê a lista e as já feitas, também no último bit; sem hora não conta', () => {
    expect(readLocalList(SCHEMA, 570)).toEqual([
      { apiName: 'A', name: 'Primeira', description: 'Do it', iconUrl: `https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/570/${ICON}.jpg`, hidden: false },
      { apiName: 'B', name: 'Second', description: null, iconUrl: null, hidden: true },
      { apiName: 'C', name: 'C', description: null, iconUrl: null, hidden: false }
    ])
    expect(readLocalUnlocks(SCHEMA, mine(-2147483648 | 3, { 0: 100, 31: 200 }), 570)).toEqual([{ apiName: 'A', at: 100 }, { apiName: 'C', at: 200 }])
  })
  it('sem chave da Steam, um jogo novo ganha a lista e a conquista acabada de fazer', async () => {
    await read()
    expect(done()).toEqual([['A', NOW - 5, 12.5], ['B', null, 3], ['C', null, null]])
    files[`${DIR}/UserGameStats_10_570.bin`] = mine(3, { 0: NOW - 5, 1: NOW - 1 })
    await read()
    expect(done()).toEqual([['A', NOW - 5, 12.5], ['B', NOW - 1, 3], ['C', null, null]])
  })
  it('as conquistas de um DLC entram num jogo que já tinha a lista', async () => {
    await read()
    const bits = { 0: { name: 'A' }, 1: { name: 'B' }, 31: { name: 'C' }, 2: { name: 'DLC', display: { name: { english: 'New' } } } }
    files[`${DIR}/UserGameStatsSchema_570.bin`] = encode({ 570: { stats: { 1: { type: 'ACHIEVEMENTS', bits } } } })
    files[`${DIR}/UserGameStats_10_570.bin`] = mine(7, { 0: NOW - 5, 1: NOW - 3, 2: NOW - 1 })
    rarity = async () => { throw new Error('rede') }
    await read()
    expect(done()).toEqual([['A', NOW - 5, 12.5], ['B', NOW - 3, 3], ['C', null, null]])
    rarity = async () => ({ DLC: 4 })
    await read()
    expect(done()).toContainEqual(['DLC', NOW - 1, 4])
  })
  it('sem rede para as percentagens não cria a lista; um ficheiro estragado não lança', async () => {
    rarity = async () => { throw new Error('rede') }
    await read()
    expect(done()).toEqual([])
    files[`${DIR}/UserGameStats_10_570.bin`] = Buffer.from('lixo')
    await read()
    expect(done()).toEqual([])
  })
})
