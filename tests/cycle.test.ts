import { describe, it, expect, beforeEach, vi } from 'vitest'
import { openDatabase, type Db } from '../src/main/db/database'
import * as repo from '../src/main/db/repo'
import { runSyncCycle, syncAfterClose } from '../src/main/cycle'
import type { Detector } from '../src/main/platform/types'
import { SteamOfflineError, type SteamApi } from '../src/main/steam/api'
import { fakeFs, fakeRegistry } from './platform/fakes'

let db: Db
beforeEach(() => {
  db = openDatabase(':memory:')
})

const detector: Detector = async () => [
  { platform: 'steam', platformGameId: '374320', steamAppId: 374320, name: 'DARK SOULS III',
    installDir: 'C:\\DS3', exePath: null, installed: true }
]
const api = (fail = false): SteamApi => ({
  ownedGames: async () => {
    if (fail) throw new SteamOfflineError()
    return [{ appId: 374320, name: 'DARK SOULS III', playtimeMinutes: 60 }]
  },
  schema: async () => [{ apiName: 'A1', name: 'N', description: '', icon: '' }],
  playerAchievements: async () => [{ apiName: 'A1', achieved: true, unlockTime: 1_700_000_000 }],
  globalPercentages: async () => ({ A1: 0.1 }),
  playerSummary: async () => ({ name: 'J', avatarUrl: 'u' })
})
const base = () => ({
  db,
  detectors: [detector],
  fs: fakeFs({}),
  reg: fakeRegistry({}),
  log: () => {},
  now: () => 2_000_000_000_000
})

describe('runSyncCycle', () => {
  it('refresh + sync + recompute', async () => {
    const r = await runSyncCycle({ ...base(), steam: { api: api(), steamId: '765' } })
    expect(r.errors).toEqual([])
    expect(repo.listGames(db)).toHaveLength(1)
    expect(repo.getProfile(db).xpTotal).toBeGreaterThan(200)
    expect(db.prepare("SELECT tier FROM badges WHERE id='completista'").get()).toEqual({ tier: 1 })
  })

  it('onStep é chamado depois do refresh e depois da recolha Steam (e com biblioteca já visível)', async () => {
    const seen: number[] = []
    const onStep = vi.fn(() => seen.push(repo.listGames(db).length))
    await runSyncCycle({ ...base(), steam: { api: api(), steamId: '765' }, onStep })
    expect(onStep).toHaveBeenCalledTimes(2)
    expect(seen).toEqual([1, 1])
  })

  it('onStep que lança não estraga o ciclo', async () => {
    const r = await runSyncCycle({
      ...base(), steam: { api: api(), steamId: '765' },
      onStep: () => { throw new Error('x') }
    })
    expect(r.errors).toEqual([])
    expect(repo.getProfile(db).xpTotal).toBeGreaterThan(200)
  })

  it('sem chave: steam_status sem-chave, biblioteca continua', async () => {
    const r = await runSyncCycle({ ...base(), steam: null })
    expect(r.errors).toEqual([])
    expect(repo.getSyncState(db, 'steam_status')).toBe('sem-chave')
    expect(repo.listGames(db)).toHaveLength(1)
  })

  it('offline: biblioteca e progresso guardados mantêm-se, sem lançar', async () => {
    const r = await runSyncCycle({ ...base(), steam: { api: api(true), steamId: '765' } })
    expect(r.errors).toEqual(['offline'])
    expect(repo.getSyncState(db, 'steam_status')).toBe('offline')
    expect(repo.listGames(db)).toHaveLength(1)
  })

  it('falha do refresh não impede o resto', async () => {
    const bad: Detector = async () => { throw new Error('x') }
    const r = await runSyncCycle({ ...base(), detectors: [bad], steam: { api: api(), steamId: '765' } })
    expect(r.errors).toEqual([])
    expect(repo.getSyncState(db, 'steam_status')).toBe('ok')
  })
})

describe('syncAfterClose', () => {
  it('sincroniza o appid do jogo e recalcula', async () => {
    await runSyncCycle({ ...base(), steam: null })
    const id = repo.listGames(db)[0].id
    const a = api()
    const spy = vi.spyOn(a, 'playerAchievements')
    await syncAfterClose({ db, now: () => 2_000_000_000_000, steam: { api: a, steamId: '765' } }, id)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(repo.getProfile(db).xpTotal).toBeGreaterThan(0)
  })

  it('jogo sem appid steam: só recalcula', async () => {
    const id = repo.upsertGame(db, { name: 'X', coverUrl: null, preferredPlatform: null, exePath: null, installed: true })
    const a = api()
    const spy = vi.spyOn(a, 'ownedGames')
    await syncAfterClose({ db, now: () => 1_000_000, steam: { api: a, steamId: '765' } }, id)
    expect(spy).not.toHaveBeenCalled()
  })
})
