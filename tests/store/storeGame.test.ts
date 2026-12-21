import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { addStoreGame, libraryGameFor, readStoreRef, resetStoreAchievements, storeAchievements } from '../../src/main/store/storeGame'
import { runFallback } from '../../src/main/achievements/fallback'
import { SteamKeyError, SteamOfflineError, type SteamApi } from '../../src/main/steam/api'

const NOW = 1_800_000_000
let db: Db

beforeEach(() => {
  db = openDatabase(':memory:')
  resetStoreAchievements()
})

const api = (over: Partial<SteamApi> = {}, calls: string[] = []): SteamApi =>
  ({
    globalPercentages: async (id: number) => { calls.push(`pct:${id}`); return { A: 50, B: 0.5 } },
    schema: async (id: number) => {
      calls.push(`schema:${id}`)
      return [
        { apiName: 'B', name: 'Rara', description: 'Muito difícil', icon: 'https://i/b.jpg' },
        { apiName: 'A', name: 'Comum', description: '', icon: '' },
        { apiName: 'C', name: 'Nova', description: '', icon: '' }
      ]
    },
    ...over
  }) as unknown as SteamApi

describe('Loja: jogo do catálogo', () => {
  it('lê o jogo que chega do ecrã', () => {
    expect(readStoreRef({ appId: 10, title: '  Hades\n ' })).toEqual({ appId: 10, title: 'Hades' })
    expect(readStoreRef({ appId: 10, title: 'x'.repeat(300) }).title).toHaveLength(200)
    for (const bad of [null, 'x', { appId: 0, title: 'a' }, { appId: 1.5, title: 'a' }, { appId: '10', title: 'a' }]) {
      expect(() => readStoreRef(bad)).toThrow('Jogo inválido')
    }
    expect(() => readStoreRef({ appId: 10, title: ' ' })).toThrow('Jogo sem nome')
  })

  it('reconhece o jogo da biblioteca pela Steam, pela Loja, pelo appid de recurso ou pelo nome', () => {
    const steam = repo.upsertGame(db, { name: 'Portal 2', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: false })
    repo.addPlatformLink(db, steam, { platform: 'steam', platformGameId: '620', installDir: null })
    const epic = repo.upsertGame(db, { name: 'Control', coverUrl: null, preferredPlatform: 'epic', exePath: null, installed: false })
    repo.addPlatformLink(db, epic, { platform: 'epic', platformGameId: 'ctl', installDir: null })
    repo.setSyncState(db, `fallback_appid_${epic}`, '870780')
    expect(libraryGameFor(db, 620, 'Outro nome')).toBe(steam)
    expect(libraryGameFor(db, 870780, 'Control Ultimate Edition')).toBe(epic)
    expect(libraryGameFor(db, 1, 'portal 2')).toBe(steam)
    expect(libraryGameFor(db, 2, 'Nada')).toBeNull()
    // um appid de recurso de um jogo que já não existe não conta
    repo.setSyncState(db, 'fallback_appid_999', '3')
    expect(libraryGameFor(db, 3, 'Nada')).toBeNull()
  })

  it('Adicionar à biblioteca cria o jogo em Nativo, e não o repete', () => {
    const r = addStoreGame(db, { appId: 1145360, title: 'Hades' })
    expect(r.ok).toBe(true)
    const id = r.gameId
    expect(libraryGameFor(db, 1145360, 'x')).toBe(id)
    expect(addStoreGame(db, { appId: 1145360, title: 'Hades' })).toEqual({ ok: false, error: 'existe', gameId: id })
    // pelo nome também
    expect(addStoreGame(db, { appId: 5, title: 'HADES' })).toEqual({ ok: false, error: 'existe', gameId: id })
  })

  it('quando o jogo chega por uma loja, a ligação provisória da Loja sai', () => {
    const r = addStoreGame(db, { appId: 1145360, title: 'Hades' })
    const other = addStoreGame(db, { appId: 7, title: 'Outro' })
    expect(repo.dropStorePlaceholders(db)).toBe(0)
    repo.addPlatformLink(db, r.gameId, { platform: 'steam', platformGameId: '1145360', installDir: null })
    expect(repo.dropStorePlaceholders(db)).toBe(1)
    const g = repo.listGames(db).find((x) => x.id === r.gameId)!
    expect(g.platforms.map((p) => p.platform)).toEqual(['steam'])
    expect(g.preferredPlatform).toBeNull()
    // o outro, só da Loja, fica como estava
    expect(repo.listGames(db).find((x) => x.id === other.gameId)!.platforms).toEqual([{ platform: 'native', platformGameId: 'loja:7', installDir: null }])
  })

  it('o plano de recurso usa o appid da Loja sem procurar pelo nome, e passa à frente', async () => {
    for (let i = 0; i < 3; i++) {
      const g = repo.upsertGame(db, { name: `Velho ${i}`, coverUrl: null, preferredPlatform: 'epic', exePath: null, installed: false })
      repo.addPlatformLink(db, g, { platform: 'epic', platformGameId: `v${i}`, installDir: null })
    }
    const r = addStoreGame(db, { appId: 1145360, title: 'Hades' })
    const urls: string[] = []
    const calls: string[] = []
    const http = async (u: string) => { urls.push(u); return { ok: true, status: 200, json: async () => ({ items: [] }) } }
    const n = await runFallback({ db, http, steam: api({}, calls), nowSec: NOW, log: () => undefined, limit: 1 })
    expect(n).toBe(1)
    expect(urls).toEqual([])
    expect(calls).toEqual(['schema:1145360', 'pct:1145360'])
    const names = db.prepare('SELECT name FROM achievements WHERE game_id = ? AND fallback = 1 ORDER BY name').all(r.gameId) as { name: string }[]
    expect(names.map((x) => x.name)).toEqual(['Comum', 'Nova', 'Rara'])
  })
})

describe('Loja: conquistas', () => {
  it('com a chave: a lista, das mais comuns para as mais raras, com XP; guardada 6 horas', async () => {
    const calls: string[] = []
    const v = await storeAchievements(10, { api: api({}, calls), hasKey: true, nowSec: NOW })
    expect(v.status).toBe('ok')
    expect(v.total).toBe(3)
    expect(v.list.map((a) => [a.name, a.rarityPct])).toEqual([['Comum', 50], ['Rara', 0.5], ['Nova', null]])
    expect(v.list[1]).toMatchObject({ description: 'Muito difícil', iconUrl: 'https://i/b.jpg' })
    expect(v.list[2]).toMatchObject({ description: null, iconUrl: null })
    expect(v.list[1].xp).toBeGreaterThan(v.list[0].xp)
    await storeAchievements(10, { api: api({}, calls), hasKey: true, nowSec: NOW + 60 })
    expect(calls).toEqual(['pct:10', 'schema:10'])
    await storeAchievements(10, { api: api({}, calls), hasKey: true, nowSec: NOW + 7 * 3600 })
    expect(calls).toHaveLength(4)
  })

  it('sem a chave: só quantas são', async () => {
    const calls: string[] = []
    expect(await storeAchievements(11, { api: api({}, calls), hasKey: false, nowSec: NOW })).toEqual({ status: 'sem-chave', total: 2, list: [] })
    expect(calls).toEqual(['pct:11'])
  })

  it('erros: chave recusada ou Steam em baixo; não fica guardado', async () => {
    expect(await storeAchievements(12, { api: api({ schema: async () => { throw new SteamKeyError() } }), hasKey: true, nowSec: NOW })).toEqual({ status: 'sem-chave', total: 0, list: [] })
    expect(await storeAchievements(13, { api: api({ globalPercentages: async () => { throw new SteamOfflineError('network') } }), hasKey: true, nowSec: NOW })).toEqual({ status: 'erro', total: 0, list: [] })
    expect((await storeAchievements(13, { api: api(), hasKey: true, nowSec: NOW })).status).toBe('ok')
  })
})
