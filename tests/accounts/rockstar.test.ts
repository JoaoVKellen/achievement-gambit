import { describe, it, expect } from 'vitest'
import { decodeEntities, iconUrl, parseAwarded, parseSchema, PAGE_BEARER, rockstarProvider, tokenAccount } from '../../src/main/accounts/rockstar'
import { pageRequestScript } from '../../src/main/accounts/rockstarPage'
import { AccountExpiredError } from '../../src/main/accounts/types'
import { fakeHttp, memCache } from './fakeHttp'

const b64 = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const jwt = (claims: Record<string, unknown>): string => `${b64({ alg: 'HS256' })}.${b64(claims)}.assinatura`
const MEMBER = jwt({ nameid: '123456', 'scAuth.Nickname': 'JoaoK', exp: 1_800_000_600 })
const c = { accessToken: 'socialclub', refreshToken: null, expiresAt: 1_900_000_000, userId: '123456', extra: { name: 'JoaoK' } }

describe('Rockstar: sessão do Social Club', () => {
  it('lê o dono do token; tokens de visitante não contam', () => {
    expect(tokenAccount(MEMBER)).toEqual({ rockstarId: '123456', nickname: 'JoaoK', exp: 1_800_000_600 })
    expect(tokenAccount(jwt({ nameid: 'anon' }))).toBeNull()
    expect(tokenAccount('lixo')).toBeNull()
  })

  it('o login termina quando a página do Social Club tem o token de um membro', async () => {
    const page = rockstarProvider.codePage!
    expect(page.matches('https://socialclub.rockstargames.com/games/rdr2/pc/achievements')).toBe(true)
    expect(page.matches('https://signin.rockstargames.com/signin')).toBe(false)
    expect(page.parse(encodeURIComponent(MEMBER))).toBe(MEMBER)
    expect(page.parse(jwt({ nameid: 'x' }))).toBeNull()
    expect(page.parse('')).toBeNull()
    const cred = await rockstarProvider.exchange(MEMBER, async () => ({ ok: true, status: 200, json: async () => ({}) }), 1_800_000_000)
    expect(cred.userId).toBe('123456')
    expect(cred.extra?.name).toBe('JoaoK')
    await expect(rockstarProvider.exchange('lixo', async () => ({ ok: true, status: 200, json: async () => ({}) }), 1)).rejects.toBeInstanceOf(AccountExpiredError)
    expect(rockstarProvider.partition).toMatch(/^persist:/)
  })
})

describe('Rockstar: conquistas', () => {
  it('lista, entidades HTML e ícones', () => {
    expect(parseSchema({ status: true, achievements: [{ id: 1, name: 'Welcome to Los Santos', description: 'Complete the Prologue &amp; more' }, { id: '', name: 'x' }] })).toEqual([
      { id: '1', name: 'Welcome to Los Santos', description: 'Complete the Prologue & more' }
    ])
    expect(parseSchema({ status: false })).toEqual([])
    expect(decodeEntities('Don&#39;t &quot;x&quot;')).toBe('Don\'t "x"')
    expect(iconUrl('gtav', '7')).toBe('https://s.rsg.sc/sc/images/react/games/gtav/achievements/achievement07.png')
    expect(iconUrl('gtav', 'x')).toBeNull()
  })

  it('desbloqueios ignoram entradas só com progresso', () => {
    const a = parseAwarded({ status: true, awardedAchievements: { '1': { achieved: true, dateAchieved: '2024-05-01T12:00:00Z' }, '2': { achieved: false }, '3': {} } })
    expect(a?.played).toBe(true)
    expect([...(a?.unlocked ?? [])]).toEqual([['1', Date.parse('2024-05-01T12:00:00Z') / 1000], ['3', 0]])
    expect(parseAwarded({ status: true, awardedAchievements: {} })?.played).toBe(false)
    expect(parseAwarded({ status: false })).toBeNull()
  })

  it('a biblioteca são os títulos já jogados; as conquistas juntam a lista aos desbloqueios', async () => {
    const { http, calls } = fakeHttp({
      'https://scapi.rockstargames.com/achievements/awardedAchievements': (url) => {
        const title = new URL(url).searchParams.get('title')
        if (title === 'gtav') return { status: 200, body: { status: true, awardedAchievements: { '1': { achieved: true, dateAchieved: '2024-05-01T12:00:00Z' } } } }
        if (title === 'rdr2') return { status: 200, body: { status: true, awardedAchievements: { '5': { achieved: false } } } }
        return { status: 200, body: { status: true, awardedAchievements: {} } }
      },
      'https://scapi.rockstargames.com/achievements/all': (url) => ({
        status: 200,
        body: { status: true, achievements: new URL(url).searchParams.get('title') === 'gtav' ? [{ id: 1, name: 'A' }, { id: 2, name: 'B', description: 'desc' }] : [{ id: 5, name: 'C' }] }
      })
    })
    const cache = memCache()
    const games = await rockstarProvider.listGames(c, http, cache)
    expect(games.map((g) => g.platformGameId)).toEqual(['Grand Theft Auto V', 'Red Dead Redemption 2'])
    const awardedCalls = calls.filter((x) => x.url.includes('awardedAchievements'))
    expect(awardedCalls).toHaveLength(5)
    expect(awardedCalls[0].headers?.Authorization).toBe(PAGE_BEARER)
    expect(new URL(awardedCalls[0].url).searchParams.get('rockstarId')).toBe('123456')
    expect(new URL(awardedCalls[0].url).searchParams.get('platform')).toBe('pc')

    const out = await rockstarProvider.achievements!(c, http, cache, games)
    const gta = out.get('Grand Theft Auto V')
    expect(gta).toEqual([
      { apiName: '1', name: 'A', description: null, iconUrl: 'https://s.rsg.sc/sc/images/react/games/gtav/achievements/achievement01.png', rarityPct: null, unlockedAt: Date.parse('2024-05-01T12:00:00Z') / 1000 },
      { apiName: '2', name: 'B', description: 'desc', iconUrl: 'https://s.rsg.sc/sc/images/react/games/gtav/achievements/achievement02.png', rarityPct: null, unlockedAt: null }
    ])
    // a edição Enhanced instalada pelo launcher recebe as mesmas conquistas
    expect(out.get('GTAV Enhanced')).toEqual(gta)
    expect(out.get('Red Dead Redemption 2')?.[0].unlockedAt).toBeNull()
    // a lista fica guardada: na recolha seguinte não volta a ser pedida
    const before = calls.length
    await rockstarProvider.achievements!(c, http, cache, games)
    expect(calls.length).toBe(before)
  })

  it('sessão terminada no Social Club passa a "Ligação expirada"', async () => {
    const { http } = fakeHttp({ 'https://scapi.rockstargames.com/': () => ({ status: 401 }) })
    await expect(rockstarProvider.listGames(c, http, memCache())).rejects.toBeInstanceOf(AccountExpiredError)
  })

  it('o pedido na página só leva o token quando é preciso', () => {
    const withToken = pageRequestScript('https://scapi.rockstargames.com/achievements/all?title=gtav', true)
    expect(withToken).toContain('"https://scapi.rockstargames.com/achievements/all?title=gtav"')
    expect(withToken).toContain('if (true)')
    expect(pageRequestScript('https://x', false)).toContain('if (false)')
  })
})
