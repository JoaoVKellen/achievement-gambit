import { describe, it, expect } from 'vitest'
import { epicProvider, isPlayable, pickCover } from '../../src/main/accounts/epic'
import { AccountExpiredError } from '../../src/main/accounts/types'
import { fakeHttp, memCache } from './fakeHttp'

const NOW = 1_800_000_000
const OAUTH = 'https://account-public-service-prod03.ol.epicgames.com/account/api/oauth/token'
const LIB = 'https://library-service.live.use1a.on.epicgames.com/library/api/public'
const CAT = 'https://catalog-public-service-prod06.ol.epicgames.com/catalog/api/shared/namespace/'
const token = { access_token: 'AT', refresh_token: 'RT', expires_in: 7200, account_id: 'acc1', displayName: 'Joao' }
const c = { accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 7200, userId: 'acc1' }

describe('Epic: login', () => {
  it('abre o login oficial que regressa à página do código do Epic Games Launcher', () => {
    const u = new URL(epicProvider.loginUrl)
    expect(u.hostname).toBe('www.epicgames.com')
    const back = new URL(u.searchParams.get('redirectUrl') as string)
    expect(back.pathname).toBe('/id/api/redirect')
    expect(back.searchParams.get('clientId')).toBe('34a02cf8f4414e29b15921876da36f9a')
  })
  it('só lê o código na página de redirecionamento da Epic', () => {
    const p = epicProvider.codePage!
    expect(p.matches('https://www.epicgames.com/id/api/redirect?clientId=x&responseType=code')).toBe(true)
    expect(p.matches('https://evil.example/id/api/redirect')).toBe(false)
    expect(p.matches('http://www.epicgames.com/id/api/redirect')).toBe(false)
    expect(p.parse('{"redirectUrl":"x","authorizationCode":"CODE","sid":null}')).toBe('CODE')
    expect(p.parse('{"authorizationCode":null}')).toBeNull()
    expect(p.parse('<html>')).toBeNull()
    expect(epicProvider.captureCode('https://www.epicgames.com/?code=x')).toBeNull()
  })
  it('troca o código com o cliente do launcher e guarda o nome da conta', async () => {
    const { http, calls } = fakeHttp({ [OAUTH]: () => ({ status: 200, body: token }) })
    const cr = await epicProvider.exchange('CODE', http, NOW)
    expect(cr).toEqual({ ...c, extra: { displayName: 'Joao' } })
    expect(calls[0].method).toBe('POST')
    expect(calls[0].auth).toMatch(/^basic /)
    const body = new URLSearchParams(calls[0].body)
    expect(body.get('grant_type')).toBe('authorization_code')
    expect(body.get('code')).toBe('CODE')
    expect(body.get('token_type')).toBe('eg1')
    expect(await epicProvider.userName(cr, http)).toBe('Joao')
  })
  it('renovar recusado = ligação expirada', async () => {
    const { http } = fakeHttp({ [OAUTH]: () => ({ status: 400 }) })
    await expect(epicProvider.refresh(c, http, NOW)).rejects.toBeInstanceOf(AccountExpiredError)
  })
})

describe('Epic: biblioteca', () => {
  it('escolhe a capa vertical e exclui DLC e recursos', () => {
    expect(pickCover([{ type: 'Thumbnail', url: 't' }, { type: 'DieselGameBoxTall', url: 'tall' }])).toBe('tall')
    expect(pickCover(undefined)).toBeNull()
    expect(isPlayable({ categories: [{ path: 'games' }] })).toBe(true)
    expect(isPlayable({ categories: [{ path: 'games' }], mainGameItem: {} })).toBe(false)
    expect(isPlayable({ categories: [{ path: 'digitalextras' }] })).toBe(false)
  })
  it('junta páginas, horas e o catálogo, e guarda o catálogo em cache', async () => {
    const catalog: Record<string, unknown> = {
      i1: { title: 'Alan Wake 2', keyImages: [{ type: 'DieselGameBoxTall', url: 'https://cdn1.epicgames.com/aw.jpg' }], categories: [{ path: 'games' }] },
      i2: { title: 'Expansão', categories: [{ path: 'games' }], mainGameItem: { id: 'i1' } },
      i3: { title: 'Hades', keyImages: [], categories: [{ path: 'games' }] }
    }
    const routes = {
      [`${LIB}/items`]: (url: string) =>
        new URL(url).searchParams.get('cursor')
          ? { status: 200, body: { responseMetadata: { nextCursor: null }, records: [{ namespace: 'ns3', catalogItemId: 'i3', appName: 'Hades' }, { namespace: 'ue', catalogItemId: 'u', appName: 'asset' }] } }
          : { status: 200, body: { responseMetadata: { nextCursor: 'p2' }, records: [{ namespace: 'ns1', catalogItemId: 'i1', appName: 'Alan' }, { namespace: 'ns2', catalogItemId: 'i2', appName: 'Dlc' }] } },
      [`${LIB}/playtime/`]: () => ({ status: 200, body: [{ artifactId: 'Alan', totalTime: 7260 }] }),
      [CAT]: (url: string) => {
        const id = new URL(url).searchParams.get('id') as string
        return { status: 200, body: { [id]: catalog[id] } }
      }
    }
    const { http, calls } = fakeHttp(routes)
    const cache = memCache()
    const games = await epicProvider.listGames(c, http, cache)
    expect(games).toEqual([
      { platformGameId: 'ns1:i1:Alan', name: 'Alan Wake 2', coverUrl: 'https://cdn1.epicgames.com/aw.jpg', playtimeMinutes: 121 },
      { platformGameId: 'ns3:i3:Hades', name: 'Hades', coverUrl: null, playtimeMinutes: null }
    ])
    expect(calls.filter((x) => x.url.startsWith(CAT))).toHaveLength(3)
    const again = fakeHttp(routes)
    await epicProvider.listGames(c, again.http, cache)
    expect(again.calls.filter((x) => x.url.startsWith(CAT))).toHaveLength(0)
  })
  it('sem horas ou com um item do catálogo em falha, o resto continua', async () => {
    const { http } = fakeHttp({
      [`${LIB}/items`]: () => ({ status: 200, body: { records: [{ namespace: 'a', catalogItemId: 'x', appName: 'X' }, { namespace: 'b', catalogItemId: 'y', appName: 'Y' }] } }),
      [`${LIB}/playtime/`]: () => ({ status: 500 }),
      [CAT + 'a/']: () => ({ status: 500 }),
      [CAT + 'b/']: () => ({ status: 200, body: { y: { title: 'Y', categories: [{ path: 'games' }] } } })
    })
    expect(await epicProvider.listGames(c, http, memCache())).toEqual([{ platformGameId: 'b:y:Y', name: 'Y', coverUrl: null, playtimeMinutes: null }])
  })
  it('401 na biblioteca = ligação expirada', async () => {
    const { http } = fakeHttp({ [`${LIB}/items`]: () => ({ status: 401 }) })
    await expect(epicProvider.listGames(c, http, memCache())).rejects.toBeInstanceOf(AccountExpiredError)
  })
})
