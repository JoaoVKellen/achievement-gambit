import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../src/main/db/database'
import { recomputeProgress } from '../src/main/steam/sync'
import * as repo from '../src/main/db/repo'
import { createHandlers, registerIpc, themeSource, type Handlers, type IpcDeps } from '../src/main/ipc'
import type { Cipher, SecretStore } from '../src/main/secrets'
import { loadSteamKey } from '../src/main/secrets'
import { SteamKeyError, SteamOfflineError, SteamPrivateProfileError, type SteamApi } from '../src/main/steam/api'

const KEY = 'a'.repeat(32)

function memStore(): SecretStore {
  const m = new Map<string, Buffer>()
  return {
    isAvailable: () => true,
    write: (n, d) => void m.set(n, d),
    read: (n) => m.get(n) ?? null,
    remove: (n) => void m.delete(n)
  }
}
const cipher: Cipher = {
  isAvailable: () => true,
  encrypt: (s) => Buffer.from('enc:' + s),
  decrypt: (b) => b.toString().slice(4)
}

let db: Db
let h: Handlers
let deps: IpcDeps
let store: SecretStore
let opened: string[]
let watched: [number, string][]
let triggered: number
let summary: () => Promise<{ name: string; avatarUrl: string }>
let steamId: string | null
let themes: string[]
let gameId: number
let changed: number

beforeEach(() => {
  db = openDatabase(':memory:')
  store = memStore()
  opened = []
  watched = []
  triggered = 0
  themes = []
  changed = 0
  steamId = '7656'
  summary = async () => ({ name: 'Joao', avatarUrl: 'http://av' })
  gameId = repo.upsertGame(db, { name: 'DS3', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, gameId, { platform: 'steam', platformGameId: '374320', installDir: 'C:\\ds3' })
  repo.addPlatformLink(db, gameId, { platform: 'epic', platformGameId: 'abc', installDir: null })
  deps = {
    db,
    opener: {
      openExternal: async (u) => void opened.push(u),
      spawnDetached: async () => undefined
    },
    watcher: { watch: (id, dir) => void watched.push([id, dir]) },
    store,
    cipher,
    createApi: () => ({ playerSummary: () => summary() }) as unknown as SteamApi,
    resolveSteamId: async () => steamId,
    triggerCycle: async () => void triggered++,
    applyTheme: (s) => void themes.push(s),
    onChanged: () => void changed++,
    now: () => 2_000_000_000_000
  }
  h = createHandlers(deps)
})

describe('getGame', () => {
  it('devolve 2 listas separadas por origin', async () => {
    const a = repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName: 'A', name: 'A', description: null, iconUrl: null, rarityPct: 3, xp: 100 })
    repo.unlock(db, a, 10)
    repo.upsertAchievement(db, { gameId, origin: 'app', platform: null, apiName: 'primeira-sessao', name: 'P', description: null, iconUrl: null, rarityPct: null, xp: 25 })
    const g = await h.getGame(gameId)
    expect(g.official.map((x) => x.origin)).toEqual(['platform'])
    expect(g.app.map((x) => x.origin)).toEqual(['app'])
  })
})

describe('setSteamKey', () => {
  it("'abc' → formato e nada guardado", async () => {
    expect(await h.setSteamKey('abc')).toEqual({ ok: false, error: 'formato' })
    expect(loadSteamKey(store, cipher)).toBeNull()
  })

  it('sem SteamID: mantém a chave, estado sem-conta', async () => {
    steamId = null
    expect(await h.setSteamKey(KEY)).toEqual({ ok: false, error: 'sem-conta' })
    expect(loadSteamKey(store, cipher)).toBe(KEY)
    expect(repo.getSyncState(db, 'steam_status')).toBe('sem-conta')
  })

  it('chave rejeitada pela Steam: remove a chave', async () => {
    summary = async () => { throw new SteamKeyError() }
    expect(await h.setSteamKey(KEY)).toEqual({ ok: false, error: 'chave' })
    expect(loadSteamKey(store, cipher)).toBeNull()
    expect(triggered).toBe(0)
  })

  it('perfil privado: mantém a chave', async () => {
    summary = async () => { throw new SteamPrivateProfileError() }
    expect(await h.setSteamKey(KEY)).toEqual({ ok: false, error: 'perfil-privado' })
    expect(loadSteamKey(store, cipher)).toBe(KEY)
    expect(repo.getSyncState(db, 'steam_status')).toBe('perfil-privado')
  })

  it('offline: mantém a chave', async () => {
    summary = async () => { throw new SteamOfflineError('network') }
    expect(await h.setSteamKey(KEY)).toEqual({ ok: false, error: 'offline' })
    expect(loadSteamKey(store, cipher)).toBe(KEY)
  })

  it('sucesso: guarda perfil, dispara ciclo e devolve o nome', async () => {
    expect(await h.setSteamKey(`  ${KEY} `)).toEqual({ ok: true, name: 'Joao' })
    expect(repo.getProfile(db)).toMatchObject({ name: 'Joao', avatarUrl: 'http://av' })
    expect(triggered).toBe(1)
  })
})

describe('setFeaturedBadges', () => {
  it('rejeita mais de 3', async () => {
    for (const id of ['completista', 'multiplataforma', 'cacador-lendarias', 'maratonista']) repo.setBadge(db, id, 1, 1)
    await expect(h.setFeaturedBadges(['completista', 'multiplataforma', 'cacador-lendarias', 'maratonista'])).rejects.toThrow()
  })
  it('rejeita distintivos sem grau', async () => {
    repo.setBadge(db, 'completista', 0, 0)
    await expect(h.setFeaturedBadges(['completista'])).rejects.toThrow()
    await expect(h.setFeaturedBadges(['inexistente'])).rejects.toThrow()
  })
  it('guarda JSON', async () => {
    repo.setBadge(db, 'completista', 1, 1)
    await h.setFeaturedBadges(['completista'])
    expect(repo.getProfile(db).featuredBadges).toBe('["completista"]')
  })
})

describe('setTitle', () => {
  it('só títulos disponíveis ou null', async () => {
    repo.setBadge(db, 'completista', 3, 10)
    await h.setTitle('Completista')
    expect(repo.getProfile(db).title).toBe('Completista')
    await expect(h.setTitle('Fénix')).rejects.toThrow()
    await h.setTitle(null)
    expect(repo.getProfile(db).title).toBeNull()
  })

  it('setTitle regista a escolha (também null): recomputeProgress não volta a atribuir', async () => {
    const id = repo.upsertGame(db, { name: 'G', coverUrl: null, preferredPlatform: null, exePath: null, installed: true })
    for (let i = 0; i < 14; i++) {
      const start = Math.floor(new Date(2026, 0, 1 + i, 12, 0, 0).getTime() / 1000)
      repo.endSession(db, repo.startSession(db, id, start), start + 60)
    }
    recomputeProgress(db, 2_000_000_000)
    expect(repo.getProfile(db).title).toBe('Maratonista')
    await h.setTitle(null)
    expect(repo.getSyncState(db, 'title_chosen')).toBe('1')
    recomputeProgress(db, 2_000_000_000)
    expect(repo.getProfile(db).title).toBeNull()
  })
})

describe('tema e definições', () => {
  it('setTheme guarda e aplica', async () => {
    await h.setTheme('escuro')
    await h.setTheme('sistema')
    expect(repo.getSyncState(db, 'theme')).toBe('sistema')
    expect(themes).toEqual(['dark', 'system'])
    await expect(h.setTheme('rosa' as never)).rejects.toThrow()
    expect(themeSource('claro')).toBe('light')
  })

  it('getSettings', async () => {
    expect(await h.getSettings()).toEqual({ theme: 'sistema', steamStatus: 'sem-chave', steamErrors: [], hasKey: false, steamName: null, accounts: ['gog', 'epic', 'xbox', 'ubisoft', 'ea'].map((id) => ({ id, status: 'desligado', userName: null, gameCount: null })), autoDetected: [{ platform: 'battlenet', installed: 0 }, { platform: 'rockstar', installed: 0 }], appVersion: null })
    await h.setSteamKey(KEY)
    repo.setSyncState(db, 'steam_status', 'perfil-privado')
    repo.setSyncState(db, 'steam_errors', JSON.stringify(['perfil-privado']))
    expect(await h.getSettings()).toMatchObject({ steamStatus: 'perfil-privado', steamErrors: ['perfil-privado'], hasKey: true, steamName: 'Joao' })
  })
})

describe('play e install', () => {
  it('play usa a preferida e vigia a pasta', async () => {
    expect(await h.play(gameId)).toEqual({ ok: true })
    expect(opened).toEqual(['steam://rungameid/374320'])
    expect(watched).toEqual([[gameId, 'C:\\ds3']])
  })
  it('play com plataforma indicada; sem installDir não vigia', async () => {
    expect(await h.play(gameId, 'epic')).toEqual({ ok: true })
    expect(opened[0]).toContain('com.epicgames.launcher')
    expect(watched).toEqual([])
  })
  it('nao-encontrado', async () => {
    expect(await h.play(999)).toEqual({ ok: false, error: 'nao-encontrado' })
    expect(await h.play(gameId, 'gog')).toEqual({ ok: false, error: 'nao-encontrado' })
    expect(await h.install(gameId, 'gog')).toEqual({ ok: false, error: 'nao-encontrado' })
  })
  it('sem-executavel para nativo sem exe', async () => {
    const n = repo.upsertGame(db, { name: 'N', coverUrl: null, preferredPlatform: 'native', exePath: null, installed: true })
    repo.addPlatformLink(db, n, { platform: 'native', platformGameId: 'n', installDir: null })
    expect(await h.play(n)).toEqual({ ok: false, error: 'sem-executavel' })
    expect(await h.install(n, 'native')).toEqual({ ok: false, error: 'sem-executavel' })
  })
  it('launcher quando o opener rejeita; nunca rejeita', async () => {
    deps.opener.openExternal = async () => { throw new Error('x') }
    expect(await h.play(gameId)).toEqual({ ok: false, error: 'launcher' })
    expect(await h.install(gameId, 'steam')).toEqual({ ok: false, error: 'launcher' })
    expect(watched).toEqual([])
  })
  it('install abre o URI de instalação', async () => {
    expect(await h.install(gameId, 'steam')).toEqual({ ok: true })
    expect(opened).toEqual(['steam://install/374320'])
  })
})

describe('refresh e registo', () => {
  it('refresh dispara o ciclo', async () => {
    await h.refresh()
    expect(triggered).toBe(1)
  })
  it('registerIpc regista gambit:<método>', async () => {
    const reg = new Map<string, (e: unknown, ...a: unknown[]) => unknown>()
    registerIpc(h, { handle: (c, fn) => void reg.set(c, fn) })
    expect(reg.has('gambit:getHome')).toBe(true)
    expect(reg.has('gambit:setSteamKey')).toBe(true)
    expect(await reg.get('gambit:setSteamKey')!({}, 'abc')).toEqual({ ok: false, error: 'formato' })
  })
})

describe('onChanged', () => {
  it('é chamado depois de guardar tema, título e distintivos, e não quando falha', async () => {
    await h.setTheme('escuro')
    expect(changed).toBe(1)
    await h.setTitle(null)
    expect(changed).toBe(2)
    await h.setFeaturedBadges([])
    expect(changed).toBe(3)
    await expect(h.setTitle('Fénix')).rejects.toThrow()
    await expect(h.setTheme('rosa' as never)).rejects.toThrow()
    expect(changed).toBe(3)
  })
})
