import { describe, it, expect } from 'vitest'
import { ubisoftProvider } from '../../src/main/accounts/ubisoft'
import { AccountExpiredError } from '../../src/main/accounts/types'
import { fakeHttp, noCache } from './fakeHttp'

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
