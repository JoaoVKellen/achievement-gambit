import { beforeEach, describe, expect, it, vi } from 'vitest'
import { achievementsDue, ACH_REFRESH_S } from '../../src/main/accounts/due'
import { epicProvider } from '../../src/main/accounts/epic'
import { saveCredentials } from '../../src/main/accounts/credentials'
import { mergeAccountGames, syncAccount, syncAccountGame, type AccountDeps } from '../../src/main/accounts/sync'
import type { AccountGame, AccountProvider } from '../../src/main/accounts/types'
import { syncAfterClose } from '../../src/main/cycle'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import type { Cipher, SecretStore } from '../../src/main/secrets'
import { fakeHttp, memCache } from './fakeHttp'

const NOW = Math.floor(Date.now() / 1000)
const ID = 'ns1:i1:App'
const cipher: Cipher = { isAvailable: () => true, encrypt: (s) => Buffer.from(s), decrypt: (b) => b.toString() }
const game = (id: string, minutes: number | null = null): AccountGame => ({ platformGameId: id, name: id, coverUrl: null, playtimeMinutes: minutes })
let db: Db, store: SecretStore, done: string[], reply: 'ok' | 'erro' | 'sem-jogador'

const epic = () => fakeHttp({
  'https://launcher.store.epicgames.com/graphql': (_u, init) => {
    const v = JSON.parse(init?.body as string).variables
    if (reply === 'erro') return { status: 200, body: { data: null, errors: [{ message: 'timeout' }] } }
    if (v.SandboxId) return { status: 200, body: { data: { Achievement: { productAchievementsRecordBySandbox: { productId: 'p', achievements: ['A1', 'A2'].map((name) => ({ achievement: { name, unlockedDisplayName: name, rarity: { percent: 20 } } })) } } } } }
    if (reply === 'sem-jogador') return { status: 200, body: { data: { PlayerProfile: { playerProfile: null } } } }
    return { status: 200, body: { data: { PlayerProfile: { playerProfile: { productAchievements: { data: { playerAchievements: done.map((achievementName) => ({ playerAchievement: { achievementName, unlocked: true, unlockDate: new Date((NOW - 5) * 1000).toISOString() } })) } } } } } } }
  }
})
const deps = (http = epic().http): AccountDeps => ({ db, store, cipher, http, nowSec: () => NOW, log: () => undefined })
const unlocked = (): string[] => repo.listAchievements(db, 1).filter((a) => a.origin === 'platform' && a.unlockedAt !== null).map((a) => a.apiName)

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  db = openDatabase(':memory:')
  const files = new Map<string, Buffer>()
  store = { isAvailable: () => true, write: (n, d) => void files.set(n, d), read: (n) => files.get(n) ?? null, remove: (n) => void files.delete(n) }
  saveCredentials('epic', { accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 7200, userId: 'acc1' }, store, cipher)
  mergeAccountGames(db, epicProvider, [game(ID)])
  done = []
  reply = 'ok'
})

describe('Epic: conquistas durante o jogo', () => {
  it('a conquista feita aparece na leitura seguinte, mesmo com o jogo lido há pouco', async () => {
    const live = () => syncAfterClose({ db, now: () => NOW * 1000, steam: null, live: true, accounts: { providers: [epicProvider], deps: { store, cipher, http: epic().http } } }, 1)
    await live()
    expect(unlocked()).toEqual([])
    done = ['A1']
    await live()
    expect(unlocked()).toEqual(['A1'])
  })
  it('um erro da Epic não fica 14 dias como "sem conquistas"', async () => {
    for (const r of ['erro', 'sem-jogador'] as const) {
      reply = r
      const cache = memCache()
      await epicProvider.achievements!({ accessToken: 'AT', refreshToken: null, expiresAt: NOW + 7200, userId: 'acc1' }, epic().http, cache, [game(ID)])
      expect(achievementsDue([game(ID)], cache, NOW + 3600)).toHaveLength(0)
      expect(achievementsDue([game(ID)], cache, NOW + 25 * 3600)).toHaveLength(1)
    }
  })
  it('numa conta grande, os jogos jogados leem-se primeiro', () => {
    const many = [...Array.from({ length: 200 }, (_, i) => game(`oferta${i}`)), game('jogado', 90)]
    expect(achievementsDue(many, memCache(), NOW)[0].platformGameId).toBe('jogado')
    expect(ACH_REFRESH_S).toBeGreaterThan(24 * 3600)
  })
})

describe('uma recolha de cada vez por loja', () => {
  it('a autorização só se renova uma vez, e durante o jogo não se espera pelo ciclo', async () => {
    let refreshes = 0
    let free = (): void => undefined
    const gate = new Promise<void>((r) => { free = r })
    const provider: AccountProvider = {
      ...epicProvider,
      refresh: async (c) => { refreshes++; return { ...c, expiresAt: NOW + 7200 } },
      listGames: async () => { await gate; return [game(ID)] }
    }
    saveCredentials('epic', { accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW, userId: 'acc1' }, store, cipher)
    done = ['A1']
    const full = syncAccount(provider, deps())
    const closing = syncAccountGame(provider, deps(), ID)
    expect(await syncAccountGame(provider, deps(), ID, true)).toBe(0)
    free()
    expect(await full).toBe('ligado')
    await closing
    expect(refreshes).toBe(1)
    expect(unlocked()).toEqual(['A1'])
  })
})
