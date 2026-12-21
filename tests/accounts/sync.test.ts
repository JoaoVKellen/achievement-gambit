import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { gogProvider } from '../../src/main/accounts/gog'
import { loadCredentials, saveCredentials } from '../../src/main/accounts/credentials'
import { accountView, completeLogin, disconnect, syncAccount, type AccountDeps } from '../../src/main/accounts/sync'
import type { Cipher, SecretStore } from '../../src/main/secrets'
import { libraryView } from '../../src/main/views'
import { fakeHttp, type Route } from './fakeHttp'

const NOW = 1_800_000_000
function memStore(): SecretStore {
  const m = new Map<string, Buffer>()
  return { isAvailable: () => true, write: (n, d) => void m.set(n, d), read: (n) => m.get(n) ?? null, remove: (n) => void m.delete(n) }
}
const cipher: Cipher = { isAvailable: () => true, encrypt: (s) => Buffer.from('enc:' + s), decrypt: (b) => b.toString().slice(4) }

let db: Db
let store: SecretStore
let products: { id: number; title: string; isGame: boolean }[]
let listRoute: Route
let tokenRoute: Route

function deps(): AccountDeps {
  const { http } = fakeHttp({
    'https://auth.gog.com/token': (u, i) => tokenRoute(u, i),
    'https://users.gog.com/users/': () => ({ status: 200, body: { username: 'joao_gamer' } }),
    'https://embed.gog.com/account/getFilteredProducts': (u, i) => listRoute(u, i)
  })
  return { db, store, cipher, http, nowSec: () => NOW, log: () => undefined }
}

beforeEach(() => {
  db = openDatabase(':memory:')
  store = memStore()
  products = [
    { id: 100, title: 'The Witcher 3: Wild Hunt', isGame: true },
    { id: 200, title: 'Hades', isGame: true }
  ]
  listRoute = () => ({ status: 200, body: { totalPages: 1, products } })
  tokenRoute = () => ({ status: 200, body: { access_token: 'AT', refresh_token: 'RT', expires_in: 3600, user_id: '9' } })
})

describe('ligar a GOG', () => {
  it('guarda a autorização cifrada, mostra o nome e junta os jogos sem duplicar os instalados', async () => {
    const installed = repo.upsertGame(db, { name: 'The Witcher 3 Wild Hunt', coverUrl: null, preferredPlatform: 'gog', exePath: 'C:\\w3.exe', installed: true })
    repo.addPlatformLink(db, installed, { platform: 'gog', platformGameId: '100', installDir: 'C:\\w3' })

    expect(await completeLogin(gogProvider, 'CODE', deps())).toBe('joao_gamer')
    expect(loadCredentials('gog', store, cipher)?.accessToken).toBe('AT')
    expect(accountView(db, 'gog', true)).toEqual({ id: 'gog', status: 'ligado', userName: 'joao_gamer', gameCount: 2 })

    const games = repo.listGames(db)
    expect(games).toHaveLength(2)
    const w3 = games.find((g) => g.id === installed)!
    expect(w3.installed).toBe(true)
    expect(w3.platforms[0].installDir).toBe('C:\\w3')
    const hades = games.find((g) => g.name === 'Hades')!
    expect(hades.installed).toBe(false)
    expect(libraryView(db, { notInstalledOnly: true }).map((g) => g.name)).toEqual(['Hades'])
  })

  it('junta pelo nome normalizado a um jogo de outra loja', async () => {
    const steam = repo.upsertGame(db, { name: 'HADES™', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: false })
    repo.addPlatformLink(db, steam, { platform: 'steam', platformGameId: '1145360', installDir: null })
    await completeLogin(gogProvider, 'CODE', deps())
    const hades = repo.listGames(db).find((g) => g.id === steam)!
    expect(hades.platforms.map((p) => p.platform).sort()).toEqual(['gog', 'steam'])
  })
})

describe('recolha', () => {
  it('renova a autorização expirada e guarda a nova', async () => {
    saveCredentials('gog', { accessToken: 'OLD', refreshToken: 'RT', expiresAt: NOW - 10, userId: '9' }, store, cipher)
    tokenRoute = (u) => {
      expect(new URL(u).searchParams.get('grant_type')).toBe('refresh_token')
      return { status: 200, body: { access_token: 'NEW', refresh_token: 'RT2', expires_in: 3600, user_id: '9' } }
    }
    expect(await syncAccount(gogProvider, deps())).toBe('ligado')
    expect(loadCredentials('gog', store, cipher)?.accessToken).toBe('NEW')
  })

  it('autorização recusada: "Ligação expirada" e os jogos já conhecidos ficam', async () => {
    await completeLogin(gogProvider, 'CODE', deps())
    listRoute = () => ({ status: 401 })
    expect(await syncAccount(gogProvider, deps())).toBe('expirada')
    expect(accountView(db, 'gog', loadCredentials('gog', store, cipher) !== null).status).toBe('expirada')
    expect(repo.listGames(db)).toHaveLength(2)
  })

  it('erro inesperado: "Erro na última recolha", sem apagar nada', async () => {
    await completeLogin(gogProvider, 'CODE', deps())
    listRoute = () => ({ status: 500 })
    expect(await syncAccount(gogProvider, deps())).toBe('erro')
    expect(repo.listGames(db)).toHaveLength(2)
  })

  it('sem autorização guardada não faz pedidos', async () => {
    expect(await syncAccount(gogProvider, deps())).toBe('desligado')
  })
})

describe('desligar', () => {
  it('apaga a autorização e marca os não instalados como "conta desligada"', async () => {
    const installed = repo.upsertGame(db, { name: 'Hades', coverUrl: null, preferredPlatform: 'gog', exePath: null, installed: true })
    repo.addPlatformLink(db, installed, { platform: 'gog', platformGameId: '200', installDir: 'C:\\h' })
    await completeLogin(gogProvider, 'CODE', deps())
    disconnect(gogProvider, { db, store })
    expect(loadCredentials('gog', store, cipher)).toBeNull()
    expect(accountView(db, 'gog', false).status).toBe('desligado')
    const lib = libraryView(db, {})
    expect(lib).toHaveLength(2)
    expect(lib.find((g) => g.name === 'Hades')!.accountLost).toBe(false)
    expect(lib.find((g) => g.name.startsWith('The Witcher'))!.accountLost).toBe(true)
  })
})

describe('horas oficiais', () => {
  it('usa o maior valor entre as horas da loja e as medidas pela app', () => {
    const id = repo.upsertGame(db, { name: 'DS3', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: '374320', installDir: null })
    const s = repo.startSession(db, id, 0)
    repo.endSession(db, s, 2 * 3600)
    expect(repo.playTime(db, id)).toEqual({ seconds: 7200, source: 'app' })
    repo.setPlaytimeMinutes(db, 'steam', '374320', 46 * 60)
    expect(repo.playTime(db, id)).toEqual({ seconds: 46 * 3600, source: 'steam' })
    expect(libraryView(db, {})[0]).toMatchObject({ hoursPlayed: 46, hoursSource: 'steam' })
  })
})

describe('conquistas das contas', () => {
  it('grava conquistas oficiais com XP por raridade e conta só os desbloqueios novos', async () => {
    const { mergeAccountAchievements } = await import('../../src/main/accounts/sync')
    const gameId = repo.upsertGame(db, { name: 'Forza', coverUrl: null, preferredPlatform: 'xbox', exePath: null, installed: false })
    repo.addPlatformLink(db, gameId, { platform: 'xbox', platformGameId: 'Forza_pfn', installDir: null })
    const provider = { ...gogProvider, id: 'xbox' as const, platform: 'xbox' as const }
    const list = new Map([
      [
        'Forza_pfn',
        [
          { apiName: '1', name: 'A', description: null, iconUrl: null, rarityPct: 80, unlockedAt: 1000 },
          { apiName: '2', name: 'B', description: 'x', iconUrl: null, rarityPct: 2, unlockedAt: null }
        ]
      ],
      ['desconhecido', [{ apiName: '9', name: 'Z', description: null, iconUrl: null, rarityPct: null, unlockedAt: 5 }]]
    ])
    expect(mergeAccountAchievements(db, provider, list, NOW)).toBe(1)
    expect(mergeAccountAchievements(db, provider, list, NOW)).toBe(0)
    const rows = repo.listAchievements(db, gameId)
    expect(rows.map((r) => [r.apiName, r.platform, r.unlockedAt])).toEqual([
      ['1', 'xbox', 1000],
      ['2', 'xbox', null]
    ])
    expect(rows[1].xp).toBeGreaterThan(rows[0].xp)
  })
})

describe('marcas das conquistas', () => {
  it('só ficam guardadas depois de as conquistas entrarem na base de dados', async () => {
    const { stagedCache, providerCache } = await import('../../src/main/accounts/sync')
    const base = providerCache(db, 'gog')
    const staged = stagedCache(base)
    staged.set('ach_1', '3/10')
    expect(staged.get('ach_1')).toBe('3/10')
    expect(base.get('ach_1')).toBeNull()
    staged.commit()
    expect(base.get('ach_1')).toBe('3/10')
  })

  it('uma falha a meio das conquistas não deixa jogos marcados como vistos', async () => {
    const provider = {
      ...gogProvider,
      achievements: async (_c: unknown, _h: unknown, cache: { set(k: string, v: string): void }) => {
        cache.set('seen_100', 'x')
        throw new Error('HTTP 500')
      }
    }
    saveCredentials('gog', { accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 3600, userId: '9' }, store, cipher)
    expect(await syncAccount(provider, deps())).toBe('ligado')
    expect(repo.getSyncState(db, 'account_gog_cache_seen_100')).toBeNull()
  })
})

describe('jogos de subscrição', () => {
  it('ficam com a etiqueta só quando não há compra noutra loja', async () => {
    const { mergeAccountGames } = await import('../../src/main/accounts/sync')
    const ubi = { ...gogProvider, id: 'ubisoft' as const, platform: 'ubisoft' as const }
    mergeAccountGames(db, ubi, [
      { platformGameId: '1', name: 'Far Cry 6', coverUrl: null, playtimeMinutes: null, subscription: true },
      { platformGameId: '2', name: 'Anno 1800', coverUrl: null, playtimeMinutes: null, subscription: true }
    ])
    const anno = repo.findGameIdByName(db, 'Anno 1800') as number
    repo.addPlatformLink(db, anno, { platform: 'steam', platformGameId: '916440', installDir: null })
    const cards = libraryView(db, {})
    expect(cards.find((g) => g.name === 'Far Cry 6')?.subscription).toBe(true)
    expect(cards.find((g) => g.name === 'Anno 1800')?.subscription).toBe(false)
  })
})

describe('conquistas sem ícone', () => {
  it('aproveitam o ícone e a raridade da lista da Steam do mesmo jogo', async () => {
    const { mergeAccountAchievements } = await import('../../src/main/accounts/sync')
    const gameId = repo.upsertGame(db, { name: 'Mass Effect', coverUrl: null, preferredPlatform: 'ea', exePath: null, installed: false })
    repo.addPlatformLink(db, gameId, { platform: 'ea', platformGameId: 'OFR.1', installDir: null })
    repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName: 'S1', name: 'Comandante', description: null, iconUrl: 'https://steam/c.jpg', rarityPct: 4, xp: 1, fallback: true })
    const ea = { ...gogProvider, id: 'ea' as const, platform: 'ea' as const }
    mergeAccountAchievements(db, ea, new Map([['OFR.1', [{ apiName: '1', name: 'Comandante', description: null, iconUrl: null, rarityPct: null, unlockedAt: 100 }]]]), NOW)
    const row = repo.listAchievements(db, gameId).find((a) => a.platform === 'ea')
    expect(row?.iconUrl).toBe('https://steam/c.jpg')
    expect(row?.rarityPct).toBe(4)
    // a lista da Steam sai (o jogo passa a ter as oficiais da EA): o ícone e a raridade ficam
    db.prepare('DELETE FROM achievements WHERE fallback = 1').run()
    mergeAccountAchievements(db, ea, new Map([['OFR.1', [{ apiName: '1', name: 'Comandante', description: null, iconUrl: null, rarityPct: null, unlockedAt: 100 }]]]), NOW)
    const again = repo.listAchievements(db, gameId).find((a) => a.platform === 'ea')
    expect(again?.iconUrl).toBe('https://steam/c.jpg')
    expect(again?.rarityPct).toBe(4)
  })
})
