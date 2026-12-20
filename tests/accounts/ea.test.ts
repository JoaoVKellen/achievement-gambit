import { describe, it, expect } from 'vitest'
import { createHmac } from 'node:crypto'
import { eaProvider, isBaseGame, isSubscription, pcSign } from '../../src/main/accounts/ea'
import { AccountExpiredError } from '../../src/main/accounts/types'
import { fakeHttp, noCache, type Route } from './fakeHttp'

const NOW = 1_800_000_000
const API = 'https://service-aggregation-layer.juno.ea.com/graphql'
const c = { accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 3600, userId: '1001', extra: { displayName: 'JoaoEA', psd: '9' } }

describe('EA: login', () => {
  it('página oficial da EA app, com assinatura do PC válida', () => {
    const u = new URL(eaProvider.loginUrl)
    expect(u.hostname).toBe('accounts.ea.com')
    expect(u.searchParams.get('client_id')).toBe('JUNO_PC_CLIENT')
    const [payload, sig] = pcSign(new Date(Date.UTC(2026, 11, 20, 18, 0, 0, 5))).split('.')
    expect(JSON.parse(Buffer.from(payload, 'base64url').toString()).ts).toBe('2026-12-20 18:0:0:5')
    expect(sig).toBe(createHmac('sha256', 'ISa3dpGOc8wW7Adn4auACSQmaccrOyR2').update(payload).digest('base64url'))
  })
  it('apanha o código só no endereço final da EA app', () => {
    expect(eaProvider.captureCode('qrc:///html/login_successful.html?code=QUJD&state=x')).toBe('QUJD')
    expect(eaProvider.captureCode('qrc:/html/login_successful.html?code=Z')).toBe('Z')
    expect(eaProvider.captureCode('https://evil.example/html/login_successful.html?code=Z')).toBeNull()
  })
  it('troca o código e vai buscar o nome do perfil', async () => {
    const routes: Record<string, Route> = {
      'https://accounts.ea.com/connect/token': () => ({ status: 200, body: { access_token: 'AT', refresh_token: 'RT', expires_in: 3600 } }),
      [API]: () => ({ status: 200, body: { data: { me: { player: { pd: 1001, psd: 9, displayName: 'JoaoEA' } } } } })
    }
    const { http, calls } = fakeHttp(routes)
    expect(await eaProvider.exchange('CODE', http, NOW)).toEqual(c)
    const body = new URLSearchParams(calls[0].body)
    expect(body.get('grant_type')).toBe('authorization_code')
    expect(body.get('redirect_uri')).toBe('qrc:///html/login_successful.html')
    expect(calls[1].auth).toBe('Bearer AT')
  })
  it('renovar recusado = ligação expirada', async () => {
    const { http } = fakeHttp({ 'https://accounts.ea.com/connect/token': () => ({ status: 400 }) })
    await expect(eaProvider.refresh(c, http, NOW)).rejects.toBeInstanceOf(AccountExpiredError)
  })
})

describe('EA: biblioteca', () => {
  it('filtros de jogo base e de subscrição', () => {
    expect(isBaseGame({ id: '1', product: { name: 'x', baseItem: { gameType: 'DLC' } } })).toBe(false)
    expect(isBaseGame({ id: '1', status: 'EXPIRED', product: { name: 'x' } })).toBe(false)
    expect(isBaseGame({ id: '1', product: { name: 'x', baseItem: { gameType: 'BASE_GAME' } } })).toBe(true)
    expect(isSubscription({ product: { gameProductUser: { ownershipMethods: ['VAULT'] } } })).toBe(true)
    expect(isSubscription({ product: { gameProductUser: { ownershipMethods: ['VAULT', 'PURCHASE'] } } })).toBe(false)
    expect(isSubscription({ product: {} })).toBe(false)
  })
  it('jogos com horas oficiais e a etiqueta EA Play', async () => {
    const { http } = fakeHttp({
      [API]: (url) => {
        const q = new URL(url).searchParams.get('query') as string
        if (q.includes('recentGames')) return { status: 200, body: { data: { me: { recentGames: { items: [{ gameSlug: 'mass-effect', totalPlayTimeSeconds: 36000 }] } } } } }
        return {
          status: 200,
          body: {
            data: {
              me: {
                ownedGameProducts: {
                  items: [
                    { id: 'Origin.OFR.50.0001', status: 'ACTIVE', product: { name: 'Mass Effect Legendary Edition', gameSlug: 'mass-effect', baseItem: { gameType: 'BASE_GAME' }, gameProductUser: { ownershipMethods: ['PURCHASE'] } } },
                    { id: 'Origin.OFR.50.0002', status: 'ACTIVE', product: { name: 'Battlefield 2042', gameSlug: 'bf', baseItem: { gameType: 'BASE_GAME' }, gameProductUser: { ownershipMethods: ['VAULT'] } } },
                    { id: 'Origin.OFR.50.0003', product: { name: 'Pacote', baseItem: { gameType: 'EXTRA_CONTENT' } } }
                  ]
                }
              }
            }
          }
        }
      }
    })
    expect(await eaProvider.listGames(c, http, noCache)).toEqual([
      { platformGameId: 'Origin.OFR.50.0001', name: 'Mass Effect Legendary Edition', coverUrl: null, playtimeMinutes: 600, subscription: false },
      { platformGameId: 'Origin.OFR.50.0002', name: 'Battlefield 2042', coverUrl: null, playtimeMinutes: null, subscription: true }
    ])
  })
})
