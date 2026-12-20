import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { createHandlers, type IpcDeps } from '../../src/main/ipc'
import { syncSteam } from '../../src/main/steam/sync'
import type { SteamApi } from '../../src/main/steam/api'
import type { Cipher, SecretStore } from '../../src/main/secrets'
import { fakeHttp } from './fakeHttp'

function memStore(): SecretStore {
  const m = new Map<string, Buffer>()
  return { isAvailable: () => true, write: (n, d) => void m.set(n, d), read: (n) => m.get(n) ?? null, remove: (n) => void m.delete(n) }
}
const cipher: Cipher = { isAvailable: () => true, encrypt: (s) => Buffer.from('enc:' + s), decrypt: (b) => b.toString().slice(4) }

let db: Db
let deps: IpcDeps
let loginCode: string | null

beforeEach(() => {
  db = openDatabase(':memory:')
  loginCode = 'CODE'
  const { http } = fakeHttp({
    'https://auth.gog.com/token': () => ({ status: 200, body: { access_token: 'AT', refresh_token: 'RT', expires_in: 3600, user_id: '9' } }),
    'https://users.gog.com/users/': () => ({ status: 200, body: { username: 'joao_gamer' } }),
    'https://embed.gog.com/account/getFilteredProducts': () => ({ status: 200, body: { totalPages: 1, products: [{ id: 1, title: 'Hades', isGame: true }] } })
  })
  deps = {
    db,
    opener: { openExternal: async () => undefined, spawnDetached: async () => undefined },
    watcher: { watch: () => undefined },
    store: memStore(),
    cipher,
    createApi: () => ({}) as SteamApi,
    resolveSteamId: async () => null,
    triggerCycle: async () => undefined,
    applyAppearance: () => undefined,
    now: () => 1_800_000_000_000,
    http,
    openLogin: async () => loginCode
  }
})

describe('contas pela interface', () => {
  it('ligar e desligar a GOG', async () => {
    const h = createHandlers(deps)
    expect(await h.connectAccount('gog')).toEqual({ ok: true, name: 'joao_gamer' })
    expect((await h.getSettings()).accounts).toEqual([
      { id: 'gog', status: 'ligado', userName: 'joao_gamer', gameCount: 1 },
      { id: 'epic', status: 'desligado', userName: null, gameCount: null },
      { id: 'xbox', status: 'desligado', userName: null, gameCount: null },
      { id: 'ubisoft', status: 'desligado', userName: null, gameCount: null },
      { id: 'ea', status: 'desligado', userName: null, gameCount: null },
      { id: 'rockstar', status: 'desligado', userName: null, gameCount: null },
      { id: 'psn', status: 'desligado', userName: null, gameCount: null },
      { id: 'nintendo', status: 'desligado', userName: null, gameCount: null }
    ])
    await h.disconnectAccount('gog')
    expect((await h.getSettings()).accounts[0].status).toBe('desligado')
    expect(repo.listGames(db)).toHaveLength(1)
  })
  it('janela fechada = cancelado, nada guardado', async () => {
    loginCode = null
    const h = createHandlers(deps)
    expect(await h.connectAccount('gog')).toEqual({ ok: false, error: 'cancelado' })
    expect((await h.getSettings()).accounts[0].status).toBe('desligado')
  })
  it('desligar a Rockstar apaga também a sessão do Social Club guardada na app', async () => {
    const cleared: string[] = []
    const h = createHandlers({ ...deps, clearSession: async (p) => void cleared.push(p) })
    await h.disconnectAccount('rockstar')
    expect(cleared).toEqual(['persist:rockstar-socialclub'])
    await h.disconnectAccount('gog')
    expect(cleared).toHaveLength(1)
  })
  it('recusa contas desconhecidas', async () => {
    const h = createHandlers(deps)
    await expect(h.connectAccount('origin' as never)).rejects.toThrow()
  })
})

describe('horas oficiais da Steam', () => {
  it('a recolha guarda as horas da conta e entram no XP de tempo de jogo', async () => {
    const api = {
      ownedGames: async () => [{ appId: 374320, name: 'DARK SOULS III', playtimeMinutes: 600 }],
      playerAchievements: async () => [],
      schema: async () => [],
      globalPercentages: async () => ({}),
      playerSummary: async () => ({ name: 'J', avatarUrl: '' })
    } as unknown as SteamApi
    await syncSteam(db, api, '1', { now: 1 })
    const id = repo.findGameIdByLink(db, 'steam', '374320')!
    expect(repo.playTime(db, id)).toEqual({ seconds: 36000, source: 'steam' })
    const { recomputeProgress } = await import('../../src/main/steam/sync')
    recomputeProgress(db, 1)
    expect(repo.getProfile(db).xpTotal).toBeGreaterThanOrEqual(50)
  })
})
