import { describe, it, expect } from 'vitest'
import { achievementsDue, markAchievementsSeen, ACH_REFRESH_S, ACH_NONE_RETRY_S } from '../../src/main/accounts/due'
import { epicProvider } from '../../src/main/accounts/epic'
import { gogProvider } from '../../src/main/accounts/gog'
import { eaProvider } from '../../src/main/accounts/ea'
import type { AccountGame } from '../../src/main/accounts/types'
import { fakeHttp, memCache } from './fakeHttp'

const NOW = Math.floor(Date.now() / 1000)
const game = (id: string, minutes: number | null = null): AccountGame => ({ platformGameId: id, name: id, coverUrl: null, playtimeMinutes: minutes })

describe('quando ler as conquistas de novo', () => {
  it('nunca lidos primeiro; depois só com horas novas ou ao fim de 3 dias (14 sem conquistas)', () => {
    const cache = memCache()
    const a = game('a', 10)
    const b = game('b', 5)
    const c = game('c')
    expect(achievementsDue([a, b, c], cache, NOW).map((g) => g.platformGameId)).toEqual(['a', 'b', 'c'])
    markAchievementsSeen(cache, a, NOW)
    markAchievementsSeen(cache, b, NOW)
    markAchievementsSeen(cache, c, NOW, true)
    expect(achievementsDue([a, b, c], cache, NOW + 60)).toEqual([])
    expect(achievementsDue([game('a', 11), b, c], cache, NOW + 60).map((g) => g.platformGameId)).toEqual(['a'])
    expect(achievementsDue([a, b, c], cache, NOW + ACH_REFRESH_S).map((g) => g.platformGameId)).toEqual(['a', 'b'])
    expect(achievementsDue([a, b, c], cache, NOW + ACH_NONE_RETRY_S)).toHaveLength(3)
  })
  it('no máximo um lote por ciclo', () => {
    const many = Array.from({ length: 40 }, (_, i) => game(String(i)))
    expect(achievementsDue(many, memCache(), NOW)).toHaveLength(25)
  })
})

describe('Epic: conquistas', () => {
  const c = { accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 7200, userId: 'acc1' }
  it('lista com ícones e raridade, e os desbloqueios do jogador', async () => {
    const { http, calls } = fakeHttp({
      'https://launcher.store.epicgames.com/graphql': (_u, init) => {
        const b = JSON.parse(init?.body as string)
        if (b.variables.SandboxId === 'ns1')
          return {
            status: 200,
            body: {
              data: {
                Achievement: {
                  productAchievementsRecordBySandbox: {
                    productId: 'prod1',
                    achievements: [
                      { achievement: { name: 'A1', unlockedDisplayName: 'Primeiro', unlockedDescription: 'Feito', unlockedIconLink: 'https://cdn/a1.png', rarity: { percent: 55.5 } } },
                      { achievement: { name: 'A2', hidden: true, unlockedDisplayName: 'Segredo', unlockedDescription: 'Revelado', lockedDescription: 'Escondido', rarity: { percent: 2 } } }
                    ]
                  }
                }
              }
            }
          }
        if (b.variables.SandboxId === 'ns2') return { status: 200, body: { data: { Achievement: { productAchievementsRecordBySandbox: null } } } }
        return {
          status: 200,
          body: { data: { PlayerProfile: { playerProfile: { productAchievements: { data: { playerAchievements: [{ playerAchievement: { achievementName: 'A1', unlocked: true, unlockDate: '2026-05-01T10:00:00.000Z' } }] } } } } } }
        }
      }
    })
    const cache = memCache()
    const r = await epicProvider.achievements!(c, http, cache, [game('ns1:i1:App'), game('ns2:i2:Other')])
    expect(r.get('ns1:i1:App')).toEqual([
      { apiName: 'A1', name: 'Primeiro', description: 'Feito', iconUrl: 'https://cdn/a1.png', rarityPct: 55.5, unlockedAt: Date.parse('2026-05-01T10:00:00Z') / 1000 },
      { apiName: 'A2', name: 'Segredo', description: 'Escondido', iconUrl: null, rarityPct: 2, unlockedAt: null }
    ])
    expect(r.has('ns2:i2:Other')).toBe(false)
    expect(JSON.parse(calls[1].body as string).variables).toEqual({ EpicAccountId: 'acc1', ProductId: 'prod1' })
    // sem horas novas não volta a pedir
    const again = fakeHttp({})
    expect((await epicProvider.achievements!(c, again.http, cache, [game('ns1:i1:App'), game('ns2:i2:Other')])).size).toBe(0)
    expect(again.calls).toHaveLength(0)
  })
  it('401 nas conquistas não expira a conta', async () => {
    const { http } = fakeHttp({ 'https://launcher.store.epicgames.com/graphql': () => ({ status: 401 }) })
    expect((await epicProvider.achievements!(c, http, memCache(), [game('ns1:i1:App')])).size).toBe(0)
  })
})

describe('GOG: conquistas', () => {
  const c = { accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 3600, userId: '4815' }
  it('pelo número do produto, com raridade e data', async () => {
    const { http, calls } = fakeHttp({
      'https://gameplay.gog.com/clients/1207658924/': () => ({
        status: 200,
        body: {
          total_count: 2,
          items: [
            { achievement_key: 'k1', name: 'Lenda', description: 'x', image_url_unlocked: 'https://gog/k1.png', rarity: 3.1, date_unlocked: '2025-12-24T20:00:00+0000' },
            { achievement_key: 'k2', name: 'Outra', description: '', rarity: 60, date_unlocked: null }
          ]
        }
      }),
      'https://gameplay.gog.com/clients/1/': () => ({ status: 404 })
    })
    const cache = memCache()
    const r = await gogProvider.achievements!(c, http, cache, [game('1207658924'), game('1')])
    expect(r.get('1207658924')?.map((a) => [a.apiName, a.rarityPct, a.unlockedAt !== null])).toEqual([
      ['k1', 3.1, true],
      ['k2', 60, false]
    ])
    expect(calls[0].url).toBe('https://gameplay.gog.com/clients/1207658924/users/4815/achievements')
    expect(calls[0].auth).toBe('Bearer AT')
    expect(r.has('1')).toBe(false)
  })
})

describe('EA: conquistas', () => {
  const c = { accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 3600, userId: '1001', extra: { displayName: 'JoaoEA', psd: '9' } }
  it('pela oferta e pelo perfil do jogador', async () => {
    const { http, calls } = fakeHttp({
      'https://service-aggregation-layer.juno.ea.com/graphql': () => ({
        status: 200,
        body: { data: { achievements: [{ id: 'set', achievements: [{ id: '1', name: 'Comandante', description: 'd', awardCount: 1, date: '2026-01-01T00:00:00Z' }, { id: '2', name: 'Ainda não', awardCount: 0 }] }] } }
      })
    })
    const r = await eaProvider.achievements!(c, http, memCache(), [game('Origin.OFR.50.0001')])
    expect(r.get('Origin.OFR.50.0001')).toEqual([
      { apiName: '1', name: 'Comandante', description: 'd', iconUrl: null, rarityPct: null, unlockedAt: Date.parse('2026-01-01T00:00:00Z') / 1000 },
      { apiName: '2', name: 'Ainda não', description: null, iconUrl: null, rarityPct: null, unlockedAt: null }
    ])
    expect(JSON.parse(calls[0].body as string).variables).toEqual({ offerId: 'Origin.OFR.50.0001', playerPsd: '9', locale: 'PT' })
  })
})
