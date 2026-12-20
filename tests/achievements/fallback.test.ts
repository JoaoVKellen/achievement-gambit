import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { fallbackCandidates, findSteamApp, runFallback, FALLBACK_RETRY_S } from '../../src/main/achievements/fallback'
import type { SteamApi } from '../../src/main/steam/api'
import { allAchievementsView } from '../../src/main/views'
import { fakeHttp } from '../accounts/fakeHttp'

const NOW = 1_800_000_000
let db: Db

const steam = (calls: number[] = []): SteamApi => ({
  ownedGames: async () => [],
  playerAchievements: async () => [],
  playerSummary: async () => ({ name: '', avatarUrl: '' }),
  schema: async (appId) => {
    calls.push(appId)
    return appId === 2208920
      ? [
          { apiName: 'A1', name: 'Primeiro passo', description: 'x', icon: 'https://cdn/a1.jpg' },
          { apiName: 'A2', name: 'Lenda', description: '', icon: '' }
        ]
      : []
  },
  globalPercentages: async () => ({ A1: 70, A2: 1.2 })
})

const search = fakeHttp({
  'https://store.steampowered.com/api/storesearch/': (url) => {
    const term = new URL(url).searchParams.get('term')
    return term === "Assassin's Creed Valhalla"
      ? { status: 200, body: { items: [{ id: 1, name: "Assassin's Creed Valhalla Complete Edition" }, { id: 2208920, name: "Assassin's Creed® Valhalla" }] } }
      : { status: 200, body: { items: [{ id: 9, name: 'Outro jogo' }] } }
  }
})

function game(name: string, platform: repo.Platform, id: string): number {
  const g = repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: platform, exePath: null, installed: false })
  repo.addPlatformLink(db, g, { platform, platformGameId: id, installDir: null })
  return g
}

beforeEach(() => {
  db = openDatabase(':memory:')
})

describe('plano de recurso', () => {
  it('encontra o jogo na Steam só pelo mesmo nome normalizado', async () => {
    expect(await findSteamApp(search.http, "Assassin's Creed Valhalla")).toBe(2208920)
    expect(await findSteamApp(search.http, 'Sem par')).toBeNull()
  })

  it('jogos da Steam ou com conquistas próprias não são candidatos; os nativos (sem loja) são', () => {
    const ubi = game("Assassin's Creed Valhalla", 'ubisoft', '13504')
    game('Hades', 'steam', '1145360')
    const old = game('Jogo antigo', 'native', 'x')
    const x = game('Forza', 'xbox', 'pfn')
    repo.upsertAchievement(db, { gameId: x, origin: 'platform', platform: 'xbox', apiName: '1', name: 'a', description: null, iconUrl: null, rarityPct: null, xp: 10 })
    expect(fallbackCandidates(db, NOW).map((g) => g.id)).toEqual([ubi, old])
  })

  it('guarda o AppID da Steam encontrado, para as regras de save', async () => {
    const ubi = game("Assassin's Creed Valhalla", 'ubisoft', '13504')
    await runFallback({ db, http: search.http, steam: steam(), nowSec: NOW, log: () => undefined })
    expect(repo.getSyncState(db, `fallback_appid_${ubi}`)).toBe('2208920')
  })

  it('traz a lista da Steam como "por confirmar", com XP pela raridade da Steam, e não repete antes de 7 dias', async () => {
    const ubi = game("Assassin's Creed Valhalla", 'ubisoft', '13504')
    const other = game('Sem par', 'ea', 'OFR.1')
    const calls: number[] = []
    expect(await runFallback({ db, http: search.http, steam: steam(calls), nowSec: NOW, log: () => undefined })).toBe(1)
    const list = allAchievementsView(db, {}).filter((a) => a.gameId === ubi)
    expect(list.map((a) => [a.name, a.platform, a.pending, a.unlockedAt])).toEqual([
      ['Primeiro passo', 'steam', true, null],
      ['Lenda', 'steam', true, null]
    ])
    expect(list[1].xp).toBeGreaterThan(list[0].xp)
    expect(allAchievementsView(db, {}).some((a) => a.gameId === other)).toBe(false)
    // o jogo sem par fica marcado e só volta a ser procurado ao fim de 7 dias
    expect(fallbackCandidates(db, NOW + 60)).toEqual([])
    expect(fallbackCandidates(db, NOW + FALLBACK_RETRY_S).map((g) => g.id)).toEqual([other])
  })

  it('uma conquista confirmada deixa de estar por confirmar; conquistas próprias substituem a lista', async () => {
    const ubi = game("Assassin's Creed Valhalla", 'ubisoft', '13504')
    await runFallback({ db, http: search.http, steam: steam(), nowSec: NOW, log: () => undefined })
    const a1 = allAchievementsView(db, {}).find((a) => a.name === 'Primeiro passo')!
    repo.unlock(db, a1.id, NOW)
    expect(allAchievementsView(db, {}).find((a) => a.id === a1.id)?.pending).toBe(false)

    repo.addPlatformLink(db, ubi, { platform: 'xbox', platformGameId: 'ac_pfn', installDir: null })
    repo.upsertAchievement(db, { gameId: ubi, origin: 'platform', platform: 'xbox', apiName: 'x1', name: 'Xbox', description: null, iconUrl: null, rarityPct: 5, xp: 50 })
    await runFallback({ db, http: search.http, steam: steam(), nowSec: NOW + 10, log: () => undefined })
    expect(allAchievementsView(db, {}).filter((a) => a.gameId === ubi).map((a) => a.name)).toEqual(['Xbox'])
  })

  it('sem rede, regista e tenta no próximo ciclo', async () => {
    game("Assassin's Creed Valhalla", 'ubisoft', '13504')
    const off = fakeHttp({ 'https://store.steampowered.com/': () => new Error('ENOTFOUND') })
    const logs: string[] = []
    expect(await runFallback({ db, http: off.http, steam: steam(), nowSec: NOW, log: (m) => logs.push(m) })).toBe(0)
    expect(logs[0]).toContain('falhou')
    expect(fallbackCandidates(db, NOW + 1)).toHaveLength(1)
  })
})
