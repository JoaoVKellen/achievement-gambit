import { describe, it, expect } from 'vitest'
import { ubisoftProvider } from '../../src/main/accounts/ubisoft'
import { AccountExpiredError } from '../../src/main/accounts/types'
import { fakeHttp, memCache, noCache } from './fakeHttp'

const NOW = 1_800_000_000
const session = {
  ticket: 'T1', sessionId: 'S1', userId: 'U1', nameOnPlatform: 'JoaoUbi', rememberMeTicket: 'RM1',
  expiration: '2027-01-15T10:00:00.000Z', serverTime: '2027-01-15T07:00:00.000Z'
}
const c = { accessToken: 'T1', refreshToken: 'RM1', expiresAt: NOW + 10800, userId: 'U1', extra: { sessionId: 'S1', name: 'JoaoUbi' } }

describe('Ubisoft: login', () => {
  it('página oficial e sessão lida só em connect.ubisoft.com', () => {
    expect(new URL(ubisoftProvider.loginUrl).hostname).toBe('connect.ubisoft.com')
    const p = ubisoftProvider.codePage!
    expect(p.script).toContain('PRODloginData')
    expect(p.matches('https://connect.ubisoft.com/')).toBe(true)
    expect(p.matches('https://connect.ubisoft.com.evil.example/')).toBe(false)
    expect(p.parse(JSON.stringify({ loginData: null, rememberMe: null }))).toBeNull()
    const code = p.parse(JSON.stringify({ loginData: JSON.stringify({ ...session, rememberMeTicket: undefined }), rememberMe: JSON.stringify({ rememberMeTicket: 'RM1' }) }))
    expect(JSON.parse(code as string).rememberMeTicket).toBe('RM1')
  })
  it('a sessão vira uma autorização com a validade dada pela Ubisoft', async () => {
    const { http } = fakeHttp({})
    expect(await ubisoftProvider.exchange(JSON.stringify(session), http, NOW)).toEqual(c)
    await expect(ubisoftProvider.exchange('lixo', http, NOW)).rejects.toBeInstanceOf(AccountExpiredError)
  })
  it('renova o bilhete; se recusado usa o "lembrar-me"; se também recusado, expira', async () => {
    const put = fakeHttp({ 'https://public-ubiservices.ubi.com/v3/profiles/sessions': (_u, i) => (i?.method === 'PUT' ? { status: 200, body: { ...session, ticket: 'T2', rememberMeTicket: null } } : { status: 500 }) })
    const r1 = await ubisoftProvider.refresh(c, put.http, NOW)
    expect(r1.accessToken).toBe('T2')
    expect(r1.refreshToken).toBe('RM1')
    const rm = fakeHttp({ 'https://public-ubiservices.ubi.com/v3/profiles/sessions': (_u, i) => (i?.method === 'PUT' ? { status: 401 } : { status: 200, body: { ...session, ticket: 'T3' } }) })
    expect((await ubisoftProvider.refresh(c, rm.http, NOW)).accessToken).toBe('T3')
    expect(rm.calls[1].auth).toBe('rm_v1 t=RM1')
    const dead = fakeHttp({ 'https://public-ubiservices.ubi.com/v3/profiles/sessions': () => ({ status: 401 }) })
    await expect(ubisoftProvider.refresh(c, dead.http, NOW)).rejects.toBeInstanceOf(AccountExpiredError)
  })
})

describe('Ubisoft: biblioteca', () => {
  it('jogos de PC com o id do produto; Ubisoft+ marcado como subscrição', async () => {
    const { http, calls } = fakeHttp({
      'https://api-ubiservices.ubi.com/v1/profiles/me/global/ubiconnect/entitlement/api/entitlements': () => ({
        status: 200,
        body: {
          entitlements: [
            { spaceId: 'sp1', productId: 13504, accessLevel: 'Owned', type: 'Game', availability: 'available' },
            { spaceId: 'sp2', productId: 5595, accessLevel: 'Subscription', type: 'Game' },
            { spaceId: 'sp3', productId: 1, accessLevel: 'Owned', type: 'Game', availability: 'Expired' },
            { spaceId: 'sp4', productId: 2, accessLevel: 'Owned', type: 'Dlc' },
            { spaceId: 'sp5', productId: 3, accessLevel: 'Owned', type: 'Game' }
          ]
        }
      }),
      'https://public-ubiservices.ubi.com/v1/profiles/me/uplay/graphql': () => ({
        status: 200,
        body: {
          data: {
            games: [
              { spaceId: 'sp1', name: "Assassin's Creed Valhalla", platform: { type: 'PC' } },
              { spaceId: 'sp2', name: 'Far Cry 6', availablePlatforms: { nodes: [{ type: 'PC' }] } },
              { spaceId: 'sp5', name: 'Só consola', platform: { type: 'PS5' } }
            ]
          }
        }
      })
    })
    expect(await ubisoftProvider.listGames(c, http, noCache)).toEqual([
      { platformGameId: '13504', name: "Assassin's Creed Valhalla", coverUrl: null, playtimeMinutes: null, subscription: false },
      { platformGameId: '5595', name: 'Far Cry 6', coverUrl: null, playtimeMinutes: null, subscription: true }
    ])
    expect(calls[0].auth).toBe('Ubi_v1 t=T1')
    expect(calls[0].headers?.['Ubi-SessionId']).toBe('S1')
    expect(JSON.parse(calls[1].body as string).variables.spaceIds).toEqual(['sp1', 'sp2', 'sp5'])
  })
})

describe('Ubisoft: conquistas', () => {
  const games = [
    { platformGameId: '13504', name: 'AC Valhalla', coverUrl: null, playtimeMinutes: null },
    { platformGameId: '5595', name: 'Far Cry 6', coverUrl: null, playtimeMinutes: null },
    { platformGameId: '777', name: 'Sem espaço', coverUrl: null, playtimeMinutes: null }
  ]
  it('lê as conquistas do Ubisoft Connect pelo espaço de jogo guardado na biblioteca', async () => {
    const cache = memCache()
    cache.set('space_13504', 'sp1')
    cache.set('space_5595', 'sp2')
    const { http, calls } = fakeHttp({
      'https://public-ubiservices.ubi.com/v1/profiles/me/uplay/graphql': (_u, init) => {
        const v = JSON.parse(init?.body as string).variables
        if (v.spaceId === 'sp2') return { status: 200, body: { data: { game: null }, errors: [{ message: 'no', extensions: { code: 'NOT_FOUND' } }] } }
        return {
          status: 200,
          body: {
            data: {
              game: {
                viewer: {
                  meta: {
                    achievements: {
                      nodes: [
                        { id: 'n1', achievementId: '1', title: ' Primeiro ', description: 'Faz isto', icon: 'https://ubiservices.cdn.ubi.com/a1.png', viewer: { meta: { isCompleted: true, completionDate: '2024-03-01T10:00:00Z' } } },
                        { id: 'n2', achievementId: 2, title: 'Segundo', description: '', icon: '', viewer: { meta: { isCompleted: false, completionDate: null } } }
                      ]
                    }
                  }
                }
              }
            }
          }
        }
      }
    })
    const out = await ubisoftProvider.achievements!(c, http, cache, games)
    expect(out.get('13504')).toEqual([
      { apiName: '1', name: 'Primeiro', description: 'Faz isto', iconUrl: 'https://ubiservices.cdn.ubi.com/a1.png', rarityPct: null, unlockedAt: Date.parse('2024-03-01T10:00:00Z') / 1000 },
      { apiName: '2', name: 'Segundo', description: null, iconUrl: null, rarityPct: null, unlockedAt: null }
    ])
    expect(out.has('5595')).toBe(false)
    expect(calls).toHaveLength(2) // o jogo sem espaço não pede nada
    const body = JSON.parse(calls[0].body as string)
    expect(body.operationName).toBe('GetAchievements')
    expect(body.variables).toEqual({ spaceId: 'sp1', productId: 13504 })
    expect(calls[0].auth).toBe('Ubi_v1 t=T1')
  })

  it('a biblioteca guarda o espaço de jogo de cada produto', async () => {
    const cache = memCache()
    const { http } = fakeHttp({
      'https://api-ubiservices.ubi.com/v1/profiles/me/global/ubiconnect/entitlement/api/entitlements': () => ({ status: 200, body: { entitlements: [{ spaceId: 'sp1', productId: 13504, accessLevel: 'Owned', type: 'Game' }] } }),
      'https://public-ubiservices.ubi.com/v1/profiles/me/uplay/graphql': () => ({ status: 200, body: { data: { games: [] } } })
    })
    await ubisoftProvider.listGames(c, http, cache)
    expect(cache.get('space_13504')).toBe('sp1')
  })

  it('sessão recusada nas conquistas pára o ciclo sem expirar a conta', async () => {
    const cache = memCache()
    cache.set('space_13504', 'sp1')
    cache.set('space_5595', 'sp2')
    const { http, calls } = fakeHttp({ 'https://public-ubiservices.ubi.com/v1/profiles/me/uplay/graphql': () => ({ status: 401 }) })
    expect((await ubisoftProvider.achievements!(c, http, cache, games)).size).toBe(0)
    expect(calls).toHaveLength(1)
  })
})

