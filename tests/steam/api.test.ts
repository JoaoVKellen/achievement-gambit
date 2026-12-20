import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  createSteamApi,
  SteamKeyError,
  SteamOfflineError,
  SteamPrivateProfileError
} from '../../src/main/steam/api'

const fx = (n: string): string => readFileSync(join(__dirname, '..', 'fixtures', 'steam-api', n), 'utf8')

function fake(routes: Record<string, { body?: string; status?: number } | 'reject'>): {
  fetch: typeof fetch
  urls: string[]
} {
  const urls: string[] = []
  const f = (async (input: RequestInfo | URL) => {
    const url = String(input)
    urls.push(url)
    const key = Object.keys(routes).find((k) => url.includes(k))
    if (!key) throw new Error('rota inesperada ' + url)
    const r = routes[key]
    if (r === 'reject') throw new TypeError('fetch failed')
    return new Response(r.body ?? '{}', { status: r.status ?? 200 })
  }) as typeof fetch
  return { fetch: f, urls }
}

const KEY = 'SEGREDO123'

describe('steam api', () => {
  it('ownedGames usa o URL certo e mapeia', async () => {
    const f = fake({ 'GetOwnedGames/v1': { body: fx('owned-games.json') } })
    const games = await createSteamApi(KEY, f.fetch).ownedGames('765')
    expect(games).toEqual([
      { appId: 570, name: 'Dota 2', playtimeMinutes: 120 },
      { appId: 374320, name: 'DARK SOULS III', playtimeMinutes: 4500 }
    ])
    const u = new URL(f.urls[0])
    expect(u.origin + u.pathname).toBe('https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/')
    expect(u.searchParams.get('key')).toBe(KEY)
    expect(u.searchParams.get('steamid')).toBe('765')
    expect(u.searchParams.get('include_appinfo')).toBe('1')
    expect(u.searchParams.get('include_played_free_games')).toBe('1')
    expect(u.searchParams.get('format')).toBe('json')
  })

  it('ownedGames com response vazio é perfil privado', async () => {
    const f = fake({ GetOwnedGames: { body: fx('owned-games-private.json') } })
    await expect(createSteamApi(KEY, f.fetch).ownedGames('765')).rejects.toBeInstanceOf(SteamPrivateProfileError)
  })

  it('ownedGames com biblioteca pública vazia devolve []', async () => {
    const f = fake({ GetOwnedGames: { body: fx('owned-games-empty.json') } })
    expect(await createSteamApi(KEY, f.fetch).ownedGames('765')).toEqual([])
  })

  it('globalPercentages com 403 devolve {} (sem chave, não é SteamKeyError)', async () => {
    const f = fake({ GetGlobalAchievementPercentagesForApp: { status: 403 } })
    expect(await createSteamApi(KEY, f.fetch).globalPercentages(10)).toEqual({})
    const g = fake({ GetGlobalAchievementPercentagesForApp: { status: 500 } })
    await expect(createSteamApi(KEY, g.fetch).globalPercentages(10)).rejects.toBeInstanceOf(SteamOfflineError)
  })

  it('passa um sinal de timeout e um timeout é SteamOfflineError', async () => {
    let signal: AbortSignal | null | undefined
    const hang = (async (_u: RequestInfo | URL, init?: RequestInit) => {
      signal = init?.signal
      return new Promise<Response>((_res, rej) =>
        init?.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')))
      )
    }) as typeof fetch
    await expect(createSteamApi(KEY, hang, 20).ownedGames('1')).rejects.toBeInstanceOf(SteamOfflineError)
    expect(signal).toBeInstanceOf(AbortSignal)
  })

  it('schema mapeia e usa lang', async () => {
    const f = fake({ GetSchemaForGame: { body: fx('schema.json') } })
    const s = await createSteamApi(KEY, f.fetch).schema(10)
    expect(s).toEqual([
      { apiName: 'ACH_1', name: 'Primeira', description: 'Faz algo', icon: 'http://i/1.jpg' },
      { apiName: 'ACH_HIDDEN', name: 'Secreta', description: '', icon: 'http://i/2.jpg' }
    ])
    const u = new URL(f.urls[0])
    expect(u.pathname).toBe('/ISteamUserStats/GetSchemaForGame/v2/')
    expect(u.searchParams.get('appid')).toBe('10')
    expect(u.searchParams.get('l')).toBe('portuguese')
    expect(u.searchParams.get('key')).toBe(KEY)
  })

  it('schema sem availableGameStats devolve []', async () => {
    const f = fake({ GetSchemaForGame: { body: fx('schema-no-stats.json') } })
    expect(await createSteamApi(KEY, f.fetch).schema(10, 'english')).toEqual([])
    expect(new URL(f.urls[0]).searchParams.get('l')).toBe('english')
  })

  it('playerAchievements mapeia', async () => {
    const f = fake({ GetPlayerAchievements: { body: fx('player-achievements.json') } })
    const a = await createSteamApi(KEY, f.fetch).playerAchievements('765', 10)
    expect(a).toEqual([
      { apiName: 'ACH_1', achieved: true, unlockTime: 1700000000 },
      { apiName: 'ACH_HIDDEN', achieved: false, unlockTime: 0 }
    ])
    const u = new URL(f.urls[0])
    expect(u.pathname).toBe('/ISteamUserStats/GetPlayerAchievements/v1/')
    expect(u.searchParams.get('steamid')).toBe('765')
    expect(u.searchParams.get('appid')).toBe('10')
  })

  it('perfil privado em playerAchievements (200 ou 403)', async () => {
    const a = fake({ GetPlayerAchievements: { body: fx('player-achievements-private.json') } })
    await expect(createSteamApi(KEY, a.fetch).playerAchievements('765', 10)).rejects.toBeInstanceOf(
      SteamPrivateProfileError
    )
    const b = fake({ GetPlayerAchievements: { body: fx('player-achievements-private.json'), status: 403 } })
    await expect(createSteamApi(KEY, b.fetch).playerAchievements('765', 10)).rejects.toBeInstanceOf(
      SteamPrivateProfileError
    )
  })

  it('jogo sem estatísticas devolve []', async () => {
    const f = fake({ GetPlayerAchievements: { body: fx('player-achievements-no-stats.json') } })
    expect(await createSteamApi(KEY, f.fetch).playerAchievements('765', 10)).toEqual([])
  })

  it('globalPercentages usa gameid, sem chave, e devolve números', async () => {
    const f = fake({ GetGlobalAchievementPercentagesForApp: { body: fx('global-percentages.json') } })
    const p = await createSteamApi(KEY, f.fetch).globalPercentages(10)
    expect(p).toEqual({ ACH_1: 42.5, ACH_HIDDEN: 3.2 })
    const u = new URL(f.urls[0])
    expect(u.pathname).toBe('/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/')
    expect(u.searchParams.get('gameid')).toBe('10')
    expect(u.searchParams.has('key')).toBe(false)
  })

  it('playerSummary mapeia', async () => {
    const f = fake({ GetPlayerSummaries: { body: fx('player-summary.json') } })
    expect(await createSteamApi(KEY, f.fetch).playerSummary('765')).toEqual({
      name: 'Joao',
      avatarUrl: 'http://a/full.jpg'
    })
    const u = new URL(f.urls[0])
    expect(u.pathname).toBe('/ISteamUser/GetPlayerSummaries/v2/')
    expect(u.searchParams.get('steamids')).toBe('765')
  })

  it('wishlist lê os appids da lista de desejos; resposta vazia é lista privada ou vazia', async () => {
    const f = fake({ 'IWishlistService/GetWishlist': { body: JSON.stringify({ response: { items: [{ appid: 620, priority: 1, date_added: 1700000000 }, { appid: 'x' }] } }) } })
    expect(await createSteamApi(KEY, f.fetch).wishlist!('765')).toEqual([{ appId: 620, addedAt: 1700000000 }])
    const u = new URL(f.urls[0])
    expect(u.pathname).toBe('/IWishlistService/GetWishlist/v1/')
    expect(u.searchParams.get('steamid')).toBe('765')
    const empty = fake({ 'IWishlistService/GetWishlist': { body: JSON.stringify({ response: {} }) } })
    await expect(createSteamApi(KEY, empty.fetch).wishlist!('765')).rejects.toBeInstanceOf(SteamPrivateProfileError)
  })

  it('401 e 403 são SteamKeyError', async () => {
    for (const status of [401, 403]) {
      const f = fake({ GetOwnedGames: { status } })
      await expect(createSteamApi(KEY, f.fetch).ownedGames('765')).rejects.toBeInstanceOf(SteamKeyError)
    }
  })

  it('fetch que rejeita, 5xx e 429 são SteamOfflineError', async () => {
    await expect(createSteamApi(KEY, fake({ Get: 'reject' }).fetch).ownedGames('1')).rejects.toBeInstanceOf(
      SteamOfflineError
    )
    for (const status of [500, 503, 429]) {
      const f = fake({ GetOwnedGames: { status } })
      await expect(createSteamApi(KEY, f.fetch).ownedGames('1')).rejects.toBeInstanceOf(SteamOfflineError)
    }
  })

  it('kind: fetch rejeitado/timeout = network; 5xx = http', async () => {
    const f = fake({ GetOwnedGames: 'reject' })
    await expect(createSteamApi(KEY, f.fetch).ownedGames('1')).rejects.toMatchObject({ kind: 'network' })
    const g = fake({ GetOwnedGames: { status: 503 } })
    await expect(createSteamApi(KEY, g.fetch).ownedGames('1')).rejects.toMatchObject({ kind: 'http' })
    const h = fake({ GetOwnedGames: { status: 429 } })
    await expect(createSteamApi(KEY, h.fetch).ownedGames('1')).rejects.toMatchObject({ kind: 'rate' })
  })

  it('JSON inválido é SteamOfflineError', async () => {
    const f = fake({ GetOwnedGames: { body: '<html>' } })
    await expect(createSteamApi(KEY, f.fetch).ownedGames('1')).rejects.toBeInstanceOf(SteamOfflineError)
  })

  it('as mensagens de erro nunca contêm a chave', async () => {
    const msgs: string[] = []
    for (const r of ['reject', { status: 403 }, { status: 500 }, { body: '<html>' }] as const) {
      try {
        await createSteamApi(KEY, fake({ GetOwnedGames: r }).fetch).ownedGames('1')
      } catch (e) {
        msgs.push(String((e as Error).message))
      }
    }
    expect(msgs).toHaveLength(4)
    for (const m of msgs) expect(m).not.toContain(KEY)
  })
})
