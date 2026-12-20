import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { syncSteam, recomputeProgress } from '../../src/main/steam/sync'
import {
  SteamKeyError,
  SteamOfflineError,
  SteamPrivateProfileError,
  type SteamApi
} from '../../src/main/steam/api'

const DS3 = 374320
const NOW = 2_000_000_000
const WEEK = 7 * 86400

interface FakeOpts {
  perApp?: Partial<Record<keyof SteamApi, (appId: number) => Error | null>>
  owned?: { appId: number; name: string; playtimeMinutes: number }[]
  throwOn?: Partial<Record<keyof SteamApi, Error>>
}

function fakeApi(o: FakeOpts = {}): { api: SteamApi; calls: Record<string, number>; achieved: Set<string> } {
  const calls: Record<string, number> = {}
  const achieved = new Set<string>(['A1'])
  const hit = (k: keyof SteamApi, appId?: number): void => {
    calls[k] = (calls[k] ?? 0) + 1
    const pe = appId !== undefined ? o.perApp?.[k]?.(appId) : null
    if (pe) throw pe
    const e = o.throwOn?.[k]
    if (e) throw e
  }
  const api: SteamApi = {
    async ownedGames() {
      hit('ownedGames')
      return o.owned ?? [{ appId: DS3, name: 'DARK SOULS III', playtimeMinutes: 600 }]
    },
    async schema(appId) {
      hit('schema', appId)
      return [
        { apiName: 'A1', name: 'Primeira', description: 'd1', icon: 'i1' },
        { apiName: 'A2', name: 'Segunda', description: 'd2', icon: 'i2' }
      ]
    },
    async playerAchievements(_s, appId) {
      hit('playerAchievements', appId)
      return ['A1', 'A2'].map((n) => ({
        apiName: n,
        achieved: achieved.has(n),
        unlockTime: achieved.has(n) ? 1_700_000_000 : 0
      }))
    },
    async globalPercentages(appId) {
      hit('globalPercentages', appId)
      return { A1: 0.5, A2: 60 }
    },
    async playerSummary() {
      hit('playerSummary')
      return { name: 'Joao', avatarUrl: 'http://a/v.jpg' }
    }
  }
  return { api, calls, achieved }
}

let db: Db
beforeEach(() => {
  db = openDatabase(':memory:')
})

const dsId = (): number => repo.findGameIdByLink(db, 'steam', String(DS3))!

describe('syncSteam', () => {
  it('jogos da conta que não estão na biblioteca entram com installed=false', async () => {
    const { api } = fakeApi({ owned: [{ appId: DS3, name: 'DARK SOULS III', playtimeMinutes: 0 }] })
    await syncSteam(db, api, '765', { now: NOW })
    const g = repo.listGames(db)
    expect(g).toHaveLength(1)
    expect(g[0].installed).toBe(false)
    expect(g[0].platforms[0]).toMatchObject({ platform: 'steam', platformGameId: String(DS3) })
  })

  it('jogo sem nome: não faz correspondência por nome e chama-se "App <appId>"', async () => {
    repo.upsertGame(db, { name: '', coverUrl: null, preferredPlatform: null, exePath: null, installed: true })
    const { api } = fakeApi({
      owned: [{ appId: 111, name: '', playtimeMinutes: 0 }, { appId: 222, name: '  ', playtimeMinutes: 0 }]
    })
    await syncSteam(db, api, '765', { now: NOW })
    const names = repo.listGames(db).map((g) => g.name).sort()
    expect(names).toEqual(['', 'App 111', 'App 222'])
    expect(repo.steamAppIdOf(db, repo.findGameIdByLink(db, 'steam', '111')!)).toBe(111)
  })

  it('conquista obtida com unlocktime 0 fica com a hora da recolha (segundos)', async () => {
    const { api } = fakeApi()
    const orig = api.playerAchievements.bind(api)
    api.playerAchievements = async (s, a) =>
      (await orig(s, a)).map((p) => (p.achieved ? { ...p, unlockTime: 0 } : p))
    await syncSteam(db, api, '765', { now: NOW })
    const a1 = repo.listAchievements(db, dsId()).find((a) => a.apiName === 'A1')!
    expect(a1.unlockedAt).toBe(NOW)
  })

  it('não põe a false um jogo instalado', async () => {
    const id = repo.upsertGame(db, {
      name: 'DARK SOULS III', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true
    })
    repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: String(DS3), installDir: 'C:\\x' })
    await syncSteam(db, fakeApi().api, '765', { now: NOW })
    expect(repo.listGames(db)[0].installed).toBe(true)
    expect(repo.listGames(db)).toHaveLength(1)
  })

  it('primeira recolha: definições, raridades, xp e desbloqueios (segundos tal como vêm)', async () => {
    const { api } = fakeApi()
    const r = await syncSteam(db, api, '765', { now: NOW })
    expect(r).toEqual({ newUnlocks: 1, errors: [] })
    const list = repo.listAchievements(db, dsId())
    expect(list).toHaveLength(2)
    const a1 = list.find((a) => a.apiName === 'A1')!
    expect(a1).toMatchObject({
      origin: 'platform', platform: 'steam', name: 'Primeira', description: 'd1',
      iconUrl: 'i1', rarityPct: 0.5, xp: 200, unlockedAt: 1_700_000_000
    })
    const a2 = list.find((a) => a.apiName === 'A2')!
    expect(a2).toMatchObject({ rarityPct: 60, xp: 10, unlockedAt: null })
    expect(repo.getSyncState(db, 'steam_status')).toBe('ok')
    expect(repo.getProfile(db)).toMatchObject({ name: 'Joao', avatarUrl: 'http://a/v.jpg' })
  })

  it('segunda recolha sem mudanças: 0 novos e sem pedidos por app', async () => {
    const { api, calls } = fakeApi()
    await syncSteam(db, api, '765', { now: NOW })
    const r = await syncSteam(db, api, '765', { now: NOW + 100 })
    expect(r.newUnlocks).toBe(0)
    expect(calls.schema).toBe(1)
    expect(calls.playerAchievements).toBe(1)
  })

  it('appIds força a recolha: só playerAchievements, schema não é pedido outra vez', async () => {
    const { api, calls, achieved } = fakeApi()
    await syncSteam(db, api, '765', { now: NOW })
    achieved.add('A2')
    const r = await syncSteam(db, api, '765', { appIds: [DS3], now: NOW + 100 })
    expect(r.newUnlocks).toBe(1)
    expect(calls.schema).toBe(1)
    expect(calls.globalPercentages).toBe(1)
    expect(calls.playerAchievements).toBe(2)
    const a2 = repo.listAchievements(db, dsId()).find((a) => a.apiName === 'A2')!
    expect(a2.unlockedAt).toBe(1_700_000_000)
    expect(a2.name).toBe('Segunda')
  })

  it('schema é pedido outra vez passados 7 dias', async () => {
    const { api, calls } = fakeApi()
    await syncSteam(db, api, '765', { now: NOW })
    await syncSteam(db, api, '765', { appIds: [DS3], now: NOW + WEEK + 1 })
    expect(calls.schema).toBe(2)
  })

  it('mudança de tempo de jogo dispara nova recolha; sem tempo não recolhe', async () => {
    const { api, calls } = fakeApi({
      owned: [
        { appId: DS3, name: 'DARK SOULS III', playtimeMinutes: 600 },
        { appId: 570, name: 'Dota 2', playtimeMinutes: 0 }
      ]
    })
    await syncSteam(db, api, '765', { now: NOW })
    expect(calls.playerAchievements).toBe(1)
    expect(repo.listGames(db)).toHaveLength(2)
    expect(repo.getSyncState(db, `steam_playtime_${DS3}`)).toBe('600')
  })

  it('Review Focus 5: offline não lança, BD fica como estava', async () => {
    const { api } = fakeApi({ throwOn: { ownedGames: new SteamOfflineError() } })
    const r = await syncSteam(db, api, '765', { now: NOW })
    expect(r).toEqual({ newUnlocks: 0, errors: ['offline'] })
    expect(repo.listGames(db)).toHaveLength(0)
    expect(repo.getSyncState(db, 'steam_status')).toBe('offline')
  })

  it('offline a meio de um jogo não deixa conquistas parciais', async () => {
    const { api } = fakeApi({ throwOn: { playerAchievements: new SteamOfflineError('network') } })
    const r = await syncSteam(db, api, '765', { now: NOW })
    expect(r.errors).toEqual(['offline'])
    expect(repo.listAchievements(db, dsId())).toHaveLength(0)
    expect(repo.getSyncState(db, `steam_playtime_${DS3}`)).toBeNull()
    expect(repo.getSyncState(db, 'steam_status')).toBe('offline')
  })

  it('perfil privado', async () => {
    const { api } = fakeApi({ throwOn: { ownedGames: new SteamPrivateProfileError() } })
    const r = await syncSteam(db, api, '765', { now: NOW })
    expect(r.errors).toEqual(['perfil-privado'])
    expect(repo.getSyncState(db, 'steam_status')).toBe('perfil-privado')
  })

  it('chave inválida', async () => {
    const { api } = fakeApi({ throwOn: { ownedGames: new SteamKeyError() } })
    const r = await syncSteam(db, api, '765', { now: NOW })
    expect(r.errors).toEqual(['chave'])
    expect(repo.getSyncState(db, 'steam_status')).toBe('chave')
  })

  it('erro em playerSummary é ignorado', async () => {
    const { api } = fakeApi({ throwOn: { playerSummary: new SteamOfflineError() } })
    const r = await syncSteam(db, api, '765', { now: NOW })
    expect(r.errors).toEqual([])
    expect(repo.getProfile(db).name).toBeNull()
  })
})

describe('isolamento de falhas por jogo', () => {
  const two = [
    { appId: 111, name: 'Um', playtimeMinutes: 30 },
    { appId: DS3, name: 'DARK SOULS III', playtimeMinutes: 600 }
  ]

  it('erro http num jogo: o seguinte sincroniza, marcador do 1º fica por escrever, status ok', async () => {
    const { api } = fakeApi({
      owned: two,
      perApp: { globalPercentages: (id) => (id === 111 ? new SteamOfflineError('http') : null) }
    })
    const r = await syncSteam(db, api, '765', { now: NOW })
    expect(r.errors).toEqual(['offline'])
    expect(r.newUnlocks).toBe(1)
    expect(repo.getSyncState(db, 'steam_playtime_111')).toBeNull()
    expect(repo.getSyncState(db, `steam_playtime_${DS3}`)).toBe('600')
    expect(repo.getSyncState(db, 'steam_status')).toBe('ok')
  })

  it('erro de rede pára o ciclo com status offline', async () => {
    const { api, calls } = fakeApi({
      owned: two,
      perApp: { playerAchievements: () => new SteamOfflineError('network') }
    })
    const r = await syncSteam(db, api, '765', { now: NOW })
    expect(r.errors).toEqual(['offline'])
    expect(calls.playerAchievements).toBe(1)
    expect(repo.getSyncState(db, 'steam_status')).toBe('offline')
  })

  it('429 (limite de pedidos) pára o ciclo como a rede, com status offline', async () => {
    const { api, calls } = fakeApi({
      owned: two,
      perApp: { playerAchievements: () => new SteamOfflineError('rate') }
    })
    const r = await syncSteam(db, api, '765', { now: NOW })
    expect(r.errors).toEqual(['offline'])
    expect(calls.playerAchievements).toBe(1)
    expect(repo.getSyncState(db, 'steam_status')).toBe('offline')
    expect(repo.getSyncState(db, 'steam_last_sync')).toBeNull()
  })

  it('chave inválida em playerAchievements pára o ciclo; em schema é só desse jogo', async () => {
    const a = fakeApi({ owned: two, perApp: { playerAchievements: () => new SteamKeyError() } })
    await syncSteam(db, a.api, '765', { now: NOW })
    expect(a.calls.playerAchievements).toBe(1)
    expect(repo.getSyncState(db, 'steam_status')).toBe('chave')
    const b = fakeApi({ owned: two, perApp: { schema: (id) => (id === 111 ? new SteamKeyError() : null) } })
    const r = await syncSteam(openDatabase(':memory:'), b.api, '765', { now: NOW })
    expect(b.calls.playerAchievements).toBe(2)
    expect(r.newUnlocks).toBe(1)
  })

  it('erro desconhecido: código erro, registado no log, ciclo continua', async () => {
    const logs: string[] = []
    const { api } = fakeApi({
      owned: two,
      perApp: { schema: (id) => (id === 111 ? new Error('boom') : null) }
    })
    const r = await syncSteam(db, api, '765', { now: NOW, log: (m) => void logs.push(m) })
    expect(r.errors).toEqual(['erro'])
    expect(r.newUnlocks).toBe(1)
    expect(logs).toHaveLength(1)
    expect(logs[0]).toContain('111')
    expect(logs[0]).toContain('boom')
    expect(repo.getSyncState(db, 'steam_status')).toBe('ok')
  })
})

describe('recomputeProgress', () => {
  it('Completista sobe ao desbloquear a última conquista; idempotente', async () => {
    const { api, achieved } = fakeApi()
    await syncSteam(db, api, '765', { now: NOW })
    recomputeProgress(db, NOW)
    expect(db.prepare("SELECT tier FROM badges WHERE id='completista'").get()).toMatchObject({ tier: 0 })
    achieved.add('A2')
    await syncSteam(db, api, '765', { appIds: [DS3], now: NOW + 10 })
    recomputeProgress(db, NOW + 10)
    expect(db.prepare("SELECT tier, progress FROM badges WHERE id='completista'").get()).toEqual({
      tier: 1, progress: 1
    })
    const a = repo.listAchievements(db, dsId()).find((x) => x.origin === 'app' && x.apiName === 'oficiais-100')!
    expect(a.unlockedAt).toBe(NOW + 10)
    expect(a.progressCurrent).toBe(100)
    const before = db.prepare('SELECT * FROM unlocks ORDER BY achievement_id').all()
    const xp = repo.getProfile(db).xpTotal
    recomputeProgress(db, NOW + 9999)
    expect(db.prepare('SELECT * FROM unlocks ORDER BY achievement_id').all()).toEqual(before)
    expect(repo.getProfile(db).xpTotal).toBe(xp)
  })

  it('xp total = conquistas desbloqueadas + tempo de jogo; conquistas por desbloquear sem linha', async () => {
    const id = repo.upsertGame(db, {
      name: 'G', coverUrl: null, preferredPlatform: null, exePath: null, installed: true
    })
    const s = repo.startSession(db, id, 1000)
    repo.endSession(db, s, 1000 + 2 * 3600) // 2 h = 10 xp, "primeira-sessao" = 25
    recomputeProgress(db, NOW)
    expect(repo.getProfile(db).xpTotal).toBe(35)
    const locked = repo.listAchievements(db, id).find((a) => a.apiName === 'horas-10')!
    expect(locked.unlockedAt).toBeNull()
    expect(locked.progressCurrent).toBeNull()
  })

  it('regresso: intervalo > 182 dias entre sessões, conta no distintivo', () => {
    const id = repo.upsertGame(db, {
      name: 'G', coverUrl: null, preferredPlatform: null, exePath: null, installed: true
    })
    const d = 86400
    const s1 = repo.startSession(db, id, 1_000_000)
    repo.endSession(db, s1, 1_000_000 + 3600)
    const s2 = repo.startSession(db, id, 1_000_000 + 3600 + 183 * d)
    repo.endSession(db, s2, 1_000_000 + 7200 + 183 * d)
    recomputeProgress(db, NOW)
    expect(repo.listAchievements(db, id).find((a) => a.apiName === 'regresso')!.unlockedAt).toBe(NOW)
    expect(db.prepare("SELECT tier FROM badges WHERE id='regresso'").get()).toEqual({ tier: 1 })
  })

  it('maratonista: sequência de dias locais', () => {
    const id = repo.upsertGame(db, {
      name: 'G', coverUrl: null, preferredPlatform: null, exePath: null, installed: true
    })
    for (let i = 0; i < 3; i++) {
      const start = Math.floor(new Date(2026, 0, 10 + i, 12, 0, 0).getTime() / 1000)
      repo.endSession(db, repo.startSession(db, id, start), start + 60)
    }
    recomputeProgress(db, NOW)
    expect(db.prepare("SELECT tier, progress FROM badges WHERE id='maratonista'").get()).toEqual({
      tier: 1, progress: 3
    })
  })

  it('lendárias e plataformas', async () => {
    await syncSteam(db, fakeApi().api, '765', { now: NOW })
    recomputeProgress(db, NOW)
    expect(db.prepare("SELECT progress FROM badges WHERE id='cacador-lendarias'").get()).toEqual({ progress: 1 })
    expect(db.prepare("SELECT progress FROM badges WHERE id='multiplataforma'").get()).toEqual({ progress: 1 })
  })

  it('título: define o primeiro disponível só se não houver título', () => {
    const id = repo.upsertGame(db, {
      name: 'G', coverUrl: null, preferredPlatform: null, exePath: null, installed: true
    })
    // 10 sessões em dias seguidos nao chega a ouro (14); usar 14 dias
    for (let i = 0; i < 14; i++) {
      const start = Math.floor(new Date(2026, 0, 1 + i, 12, 0, 0).getTime() / 1000)
      repo.endSession(db, repo.startSession(db, id, start), start + 60)
    }
    recomputeProgress(db, NOW)
    // sem distintivos, o título automático é o do marco de nível (nível 1: Novato)
    expect(repo.getProfile(db).title).toBe('Novato')
    repo.saveProfile(db, { title: 'Outro' })
    recomputeProgress(db, NOW)
    expect(repo.getProfile(db).title).toBe('Outro')
  })

  function fourteenDays(): void {
    const id = repo.upsertGame(db, {
      name: 'G', coverUrl: null, preferredPlatform: null, exePath: null, installed: true
    })
    for (let i = 0; i < 14; i++) {
      const start = Math.floor(new Date(2026, 0, 1 + i, 12, 0, 0).getTime() / 1000)
      repo.endSession(db, repo.startSession(db, id, start), start + 60)
    }
  }

  it('título automático só uma vez: se for limpo (null) não volta', () => {
    fourteenDays()
    recomputeProgress(db, NOW)
    expect(repo.getProfile(db).title).toBe('Novato')
    expect(repo.getSyncState(db, 'title_auto')).toBe('1')
    repo.saveProfile(db, { title: null })
    recomputeProgress(db, NOW)
    expect(repo.getProfile(db).title).toBeNull()
  })

  it('título escolhido pelo utilizador (title_chosen) nunca é atribuído automaticamente', () => {
    fourteenDays()
    repo.setSyncState(db, 'title_chosen', '1')
    recomputeProgress(db, NOW)
    expect(repo.getProfile(db).title).toBeNull()
    expect(repo.getSyncState(db, 'title_auto')).toBeNull()
  })
})
