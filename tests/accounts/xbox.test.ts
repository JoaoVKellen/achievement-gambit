import { describe, it, expect, beforeEach } from 'vitest'
import { xboxProvider, isPcGame, resetXboxAuthForTests } from '../../src/main/accounts/xbox'
import { AccountExpiredError, type AccountGame } from '../../src/main/accounts/types'
import { fakeHttp, memCache, type Route } from './fakeHttp'

const NOW = 1_800_000_000
const ms = { access_token: 'MS', refresh_token: 'MR', expires_in: 3600 }
const auth: Record<string, Route> = {
  'https://login.live.com/oauth20_token.srf': () => ({ status: 200, body: ms }),
  'https://user.auth.xboxlive.com/': () => ({ status: 200, body: { Token: 'UT' } }),
  'https://xsts.auth.xboxlive.com/': () => ({
    status: 200,
    body: { Token: 'XT', NotAfter: '2099-01-01T00:00:00Z', DisplayClaims: { xui: [{ uhs: 'UHS', xid: '2535', gtg: 'JoaoGT' }] } }
  })
}
const c = { accessToken: 'MS', refreshToken: 'MR', expiresAt: NOW + 3600, userId: '2535', extra: { gamertag: 'JoaoGT' } }

beforeEach(() => resetXboxAuthForTests())

describe('Xbox: login', () => {
  it('login oficial da Microsoft e código só no endereço final', () => {
    const u = new URL(xboxProvider.loginUrl)
    expect(u.hostname).toBe('login.live.com')
    expect(u.searchParams.get('scope')).toBe('Xboxlive.signin Xboxlive.offline_access')
    expect(xboxProvider.captureCode('https://login.live.com/oauth20_desktop.srf?code=M.C1&lc=2070')).toBe('M.C1')
    expect(xboxProvider.captureCode('https://evil.example/oauth20_desktop.srf?code=x')).toBeNull()
    expect(xboxProvider.captureCode('https://login.live.com/oauth20_authorize.srf?code=x')).toBeNull()
  })
  it('troca o código e passa pelo Xbox Live até ao gamertag', async () => {
    const { http, calls } = fakeHttp(auth)
    const cr = await xboxProvider.exchange('CODE', http, NOW)
    expect(cr).toEqual(c)
    expect(await xboxProvider.userName(cr, http)).toBe('JoaoGT')
    expect(JSON.parse(calls[1].body as string).Properties.RpsTicket).toBe('d=MS')
    expect(JSON.parse(calls[2].body as string).Properties.UserTokens).toEqual(['UT'])
  })
  it('renovar recusado = ligação expirada', async () => {
    const { http } = fakeHttp({ 'https://login.live.com/oauth20_token.srf': () => ({ status: 400 }) })
    await expect(xboxProvider.refresh(c, http, NOW)).rejects.toBeInstanceOf(AccountExpiredError)
  })
})

describe('Xbox: biblioteca e conquistas', () => {
  const titles = [
    { titleId: '100', pfn: 'Forza_8wekyb', name: 'Forza Horizon 5 (PC)', type: 'Game', devices: ['PC', 'XboxSeries'], displayImage: 'https://store-images.s-microsoft.com/fh5', achievement: { currentAchievements: 3, totalAchievements: 10 } },
    { titleId: '200', pfn: 'Console_only', name: 'Halo 3', type: 'Game', devices: ['Xbox360'] },
    { titleId: '300', pfn: 'XboxApp', name: 'Xbox', type: 'App', devices: ['PC'] },
    { titleId: '400', pfn: null, name: 'Sem pacote', type: 'Game', devices: ['PC'] }
  ]
  const routes: Record<string, Route> = {
    ...auth,
    'https://titlehub.xboxlive.com/': () => ({ status: 200, body: { titles } }),
    'https://userstats.xboxlive.com/batch': () => ({ status: 200, body: { statlistscollection: [{ stats: [{ titleid: '100', value: '754' }] }] } }),
    'https://achievements.xboxlive.com/': () => ({
      status: 200,
      body: {
        achievements: [
          { id: '1', name: 'Bem-vindo', description: 'Feito', progressState: 'Achieved', progression: { timeUnlocked: '2026-01-02T03:04:05Z' }, mediaAssets: [{ type: 'Icon', url: 'https://images-eds-ssl.xboxlive.com/i1' }], rarity: { currentPercentage: 80.5 } },
          { id: '2', name: 'Secreta', description: 'Revelada', lockedDescription: 'Continua a jogar', progressState: 'NotStarted', rarity: { currentPercentage: 3 } }
        ]
      }
    })
  }

  it('só jogos de PC com pacote, sem o sufixo (PC), com horas oficiais', async () => {
    expect(isPcGame(titles[0])).toBe(true)
    expect(titles.slice(1).some(isPcGame)).toBe(false)
    const { http, calls } = fakeHttp(routes)
    const games = await xboxProvider.listGames(c, http, memCache())
    expect(games).toEqual([{ platformGameId: 'Forza_8wekyb', name: 'Forza Horizon 5', coverUrl: 'https://store-images.s-microsoft.com/fh5', playtimeMinutes: 754 }])
    const hub = calls.find((x) => x.url.startsWith('https://titlehub'))
    expect(hub?.auth).toBe('XBL3.0 x=UHS;XT')
    expect(hub?.url).toContain('xuid(2535)')
  })

  it('conquistas com raridade, data e descrição bloqueada; só volta a pedir quando o progresso muda', async () => {
    const cache = memCache()
    const { http, calls } = fakeHttp(routes)
    const games: AccountGame[] = await xboxProvider.listGames(c, http, cache)
    const byGame = await xboxProvider.achievements!(c, http, cache, games)
    expect(byGame.get('Forza_8wekyb')).toEqual([
      { apiName: '1', name: 'Bem-vindo', description: 'Feito', iconUrl: 'https://images-eds-ssl.xboxlive.com/i1', rarityPct: 80.5, unlockedAt: Date.parse('2026-01-02T03:04:05Z') / 1000 },
      { apiName: '2', name: 'Secreta', description: 'Continua a jogar', iconUrl: null, rarityPct: 3, unlockedAt: null }
    ])
    expect(calls.filter((x) => x.url.includes('titleId=100'))).toHaveLength(1)
    const again = await xboxProvider.achievements!(c, http, cache, games)
    expect(again.size).toBe(0)
  })

  it('conquistas de um jogo recusadas (403) não desligam a conta nem marcam o jogo como visto', async () => {
    const cache = memCache()
    const { http } = fakeHttp({ ...routes, 'https://achievements.xboxlive.com/': () => ({ status: 403 }) })
    const games: AccountGame[] = await xboxProvider.listGames(c, http, cache)
    const byGame = await xboxProvider.achievements!(c, http, cache, games)
    expect(byGame.size).toBe(0)
    expect([...cache.data.keys()].some((k) => k.startsWith('ach_'))).toBe(false)
  })
})
