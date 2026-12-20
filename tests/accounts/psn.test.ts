import { describe, it, expect } from 'vitest'
import { PSN_SSO_URL, isoDurationMinutes, psnProvider } from '../../src/main/accounts/psn'
import { AccountExpiredError, AccountOfflineError, hostAllowed } from '../../src/main/accounts/types'
import { consoleStoreUrl } from '../../src/main/launch/launcher'
import { fakeHttp, memCache } from './fakeHttp'

const NOW = 1_800_000_000
const AUTH = 'https://ca.account.sony.com/api/authz/v3/oauth'
const API = 'https://m.np.playstation.com/api'
const tokens = { access_token: 'AT', refresh_token: 'RT', expires_in: 3600, refresh_token_expires_in: 5_000_000 }
const c = { accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 3600, userId: 'me' }

describe('PlayStation: login', () => {
  it('entra na página oficial da Sony e, com a sessão aberta, vai buscar o NPSSO', () => {
    expect(new URL(psnProvider.loginUrl).hostname).toBe('web.np.playstation.com')
    expect(psnProvider.afterLogin?.matches('https://www.playstation.com/pt-pt/home/')).toBe(true)
    expect(psnProvider.afterLogin?.matches('https://my.account.sony.com/central/signin/')).toBe(false)
    expect(psnProvider.afterLogin?.matches('http://www.playstation.com/')).toBe(false)
    expect(psnProvider.afterLogin?.next).toBe(PSN_SSO_URL)
    expect(psnProvider.codePage?.matches(PSN_SSO_URL)).toBe(true)
    expect(psnProvider.codePage?.matches('https://evil.example/api/v1/ssocookie')).toBe(false)
    expect(psnProvider.codePage?.parse('{"npsso":"abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123"}')).toMatch(/^abc/)
    expect(psnProvider.codePage?.parse('{"error":"invalid_grant"}')).toBeNull()
    expect(psnProvider.codePage?.parse('<html>')).toBeNull()
    expect(hostAllowed('https://my.account.sony.com/x', psnProvider.allowedHosts)).toBe(true)
    expect(hostAllowed('https://sony.com.evil.example/', psnProvider.allowedHosts)).toBe(false)
  })

  it('troca o NPSSO pelo código (sem seguir o redirecionamento) e o código por tokens', async () => {
    const { http, calls } = fakeHttp({
      [`${AUTH}/authorize`]: () => ({ status: 302, headers: { location: 'com.scee.psxandroid.scecompcall://redirect/?code=v3.ABC&cid=1' } }),
      [`${AUTH}/token`]: () => ({ status: 200, body: tokens })
    })
    const cred = await psnProvider.exchange('NPSSO123', http, NOW)
    expect(cred).toEqual({ accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 3600, userId: 'me' })
    expect(calls[0].headers?.Cookie).toBe('npsso=NPSSO123')
    expect(new URL(calls[0].url).searchParams.get('client_id')).toBe('09515159-7237-4370-9b40-3806e67c0891')
    const body = new URLSearchParams(calls[1].body)
    expect([body.get('grant_type'), body.get('code'), body.get('token_format')]).toEqual(['authorization_code', 'v3.ABC', 'jwt'])
    expect(calls[1].auth).toMatch(/^Basic /)
  })

  it('NPSSO recusado ou renovação recusada = ligação expirada; sem rede = offline', async () => {
    const bad = fakeHttp({ [`${AUTH}/authorize`]: () => ({ status: 302, headers: { location: 'https://my.account.sony.com/signin?error=login_required' } }) })
    await expect(psnProvider.exchange('X', bad.http, NOW)).rejects.toBeInstanceOf(AccountExpiredError)
    const expired = fakeHttp({ [`${AUTH}/token`]: () => ({ status: 400, body: { error: 'invalid_grant' } }) })
    await expect(psnProvider.refresh(c, expired.http, NOW)).rejects.toBeInstanceOf(AccountExpiredError)
    const off = fakeHttp({ [`${AUTH}/token`]: () => new Error('ENOTFOUND') })
    await expect(psnProvider.refresh(c, off.http, NOW)).rejects.toBeInstanceOf(AccountOfflineError)
    const ok = fakeHttp({ [`${AUTH}/token`]: () => ({ status: 200, body: { access_token: 'AT2', expires_in: 60 } }) })
    expect(await psnProvider.refresh(c, ok.http, NOW)).toEqual({ accessToken: 'AT2', refreshToken: 'RT', expiresAt: NOW + 60, userId: 'me' })
  })

  it('o nome é o ID online', async () => {
    const { http } = fakeHttp({ [`${API}/userProfile/v1/internal/users/me/profiles`]: () => ({ status: 200, body: { onlineId: 'joao_ps' } }) })
    expect(await psnProvider.userName(c, http)).toBe('joao_ps')
  })
})

describe('PlayStation: jogos e troféus', () => {
  const routes = {
    [`${API}/gamelist/v2/users/me/titles`]: () => ({
      status: 200,
      body: {
        titles: [
          { titleId: 'PPSA01284_00', name: 'Ghost of Tsushima', localizedName: 'Ghost of Tsushima', localizedImageUrl: 'https://image.api.playstation.com/g.png', playDuration: 'PT10H30M' },
          { titleId: 'CUSA13323_00', name: 'Ghost of Tsushima', playDuration: 'PT2H' },
          { titleId: 'CUSA00001_00', name: 'Sem horas', imageUrl: 'http://inseguro/x.png' }
        ],
        totalItemCount: 3
      }
    }),
    [`${API}/trophy/v1/users/me/trophyTitles`]: () => ({
      status: 200,
      body: {
        trophyTitles: [
          { npServiceName: 'trophy2', npCommunicationId: 'NPWR20188_00', trophyTitleName: 'Ghost of Tsushima', lastUpdatedDateTime: '2026-12-01T10:00:00Z' },
          { npServiceName: 'trophy', npCommunicationId: 'NPWR00001_00', trophyTitleName: 'Uncharted 2: Among Thieves™', trophyTitleIconUrl: 'https://image.api.playstation.com/u.png', lastUpdatedDateTime: '2020-01-01T00:00:00Z' }
        ],
        totalItemCount: 2
      }
    }),
    [`${API}/trophy/v1/npCommunicationIds/NPWR20188_00/trophyGroups/all/trophies`]: () => ({
      status: 200,
      body: { trophies: [{ trophyId: 0, trophyType: 'platinum', trophyName: 'Lenda', trophyDetail: 'Todos os troféus', trophyIconUrl: 'https://image.api.playstation.com/t0.png' }, { trophyId: 1, trophyType: 'bronze', trophyName: 'Primeiro', trophyIconUrl: 'https://image.api.playstation.com/t1.png' }] }
    }),
    [`${API}/trophy/v1/users/me/npCommunicationIds/NPWR20188_00/trophyGroups/all/trophies`]: () => ({
      status: 200,
      body: { trophies: [{ trophyId: 0, earned: false, trophyEarnedRate: '9.8' }, { trophyId: 1, earned: true, earnedDateTime: '2026-11-30T20:00:00Z', trophyEarnedRate: '87.1' }] }
    })
  }

  it('junta PS4 e PS5 do mesmo jogo, soma as horas e cria jogos de PS3 a partir dos troféus', async () => {
    const cache = memCache()
    const { http } = fakeHttp(routes)
    const games = await psnProvider.listGames(c, http, cache)
    expect(games).toEqual([
      { platformGameId: 'PPSA01284_00', name: 'Ghost of Tsushima', coverUrl: 'https://image.api.playstation.com/g.png', playtimeMinutes: 750 },
      { platformGameId: 'CUSA00001_00', name: 'Sem horas', coverUrl: null, playtimeMinutes: null },
      { platformGameId: 'NPWR00001_00', name: 'Uncharted 2: Among Thieves™', coverUrl: 'https://image.api.playstation.com/u.png', playtimeMinutes: null }
    ])
    expect(JSON.parse(cache.get('np_PPSA01284_00')!)).toEqual({ id: 'NPWR20188_00', svc: 'trophy2', upd: '2026-12-01T10:00:00Z' })
  })

  it('lê os troféus com raridade e data, e só volta a ler quando a lista muda', async () => {
    const cache = memCache()
    const { http, calls } = fakeHttp(routes)
    const games = await psnProvider.listGames(c, http, cache)
    const first = await psnProvider.achievements!(c, http, cache, games)
    expect(first.get('PPSA01284_00')).toEqual([
      { apiName: '0', name: 'Lenda', description: 'Todos os troféus', iconUrl: 'https://image.api.playstation.com/t0.png', rarityPct: 9.8, unlockedAt: null },
      { apiName: '1', name: 'Primeiro', description: null, iconUrl: 'https://image.api.playstation.com/t1.png', rarityPct: 87.1, unlockedAt: Date.parse('2026-11-30T20:00:00Z') / 1000 }
    ])
    // o Uncharted não tem lista no servidor falso (404): não volta a pedir até mudar
    expect(first.has('NPWR00001_00')).toBe(false)
    const n = calls.length
    const again = await psnProvider.achievements!(c, http, cache, games)
    expect(again.size).toBe(0)
    expect(calls.length).toBe(n)
  })

  it('horas em formato ISO e loja da consola', () => {
    expect(isoDurationMinutes('PT228H56M33S')).toBe(13737)
    expect(isoDurationMinutes('P1DT1H')).toBe(1500)
    expect(isoDurationMinutes('PT')).toBeNull()
    expect(isoDurationMinutes(5)).toBeNull()
    expect(consoleStoreUrl('psn', 'Ghost of Tsushima')).toBe('https://store.playstation.com/pt-pt/search/Ghost%20of%20Tsushima')
    expect(consoleStoreUrl('steam', 'X')).toBeNull()
  })
})
