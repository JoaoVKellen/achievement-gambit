import { describe, it, expect } from 'vitest'
import { gogProvider } from '../../src/main/accounts/gog'
import { AccountExpiredError, AccountOfflineError, hostAllowed } from '../../src/main/accounts/types'
import { fakeHttp, noCache } from './fakeHttp'

const NOW = 1_800_000_000
const token = { access_token: 'AT', refresh_token: 'RT', expires_in: 3600, user_id: '4815' }

describe('GOG: login', () => {
  it('a página de login é a oficial, com o cliente do GOG Galaxy', () => {
    const u = new URL(gogProvider.loginUrl)
    expect(u.hostname).toBe('auth.gog.com')
    expect(u.searchParams.get('client_id')).toBe('46899977096215655')
    expect(u.searchParams.get('response_type')).toBe('code')
  })
  it('apanha o código só no endereço final do login', () => {
    expect(gogProvider.captureCode('https://embed.gog.com/on_login_success?origin=client&code=ABC')).toBe('ABC')
    expect(gogProvider.captureCode('https://evil.example/on_login_success?code=ABC')).toBeNull()
    expect(gogProvider.captureCode('https://auth.gog.com/auth?code=ABC')).toBeNull()
    expect(gogProvider.captureCode('não é endereço')).toBeNull()
  })
  it('a janela só navega em domínios permitidos e em https', () => {
    expect(hostAllowed('https://login.gog.com/x', gogProvider.allowedHosts)).toBe(true)
    expect(hostAllowed('http://login.gog.com/x', gogProvider.allowedHosts)).toBe(false)
    expect(hostAllowed('https://gog.com.evil.example/', gogProvider.allowedHosts)).toBe(false)
  })
  it('troca o código por uma autorização renovável', async () => {
    const { http, calls } = fakeHttp({ 'https://auth.gog.com/token': () => ({ status: 200, body: token }) })
    const c = await gogProvider.exchange('CODE', http, NOW)
    expect(c).toEqual({ accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 3600, userId: '4815' })
    const q = new URL(calls[0].url).searchParams
    expect(q.get('grant_type')).toBe('authorization_code')
    expect(q.get('code')).toBe('CODE')
  })
  it('renovar recusado (400) = ligação expirada; sem rede = offline', async () => {
    const c = { accessToken: 'x', refreshToken: 'RT', expiresAt: 0, userId: '1' }
    const bad = fakeHttp({ 'https://auth.gog.com/token': () => ({ status: 400 }) })
    await expect(gogProvider.refresh(c, bad.http, NOW)).rejects.toBeInstanceOf(AccountExpiredError)
    const off = fakeHttp({ 'https://auth.gog.com/token': () => new Error('ENOTFOUND') })
    await expect(gogProvider.refresh(c, off.http, NOW)).rejects.toBeInstanceOf(AccountOfflineError)
  })
})

describe('GOG: conta', () => {
  const c = { accessToken: 'AT', refreshToken: 'RT', expiresAt: NOW + 3600, userId: '4815' }
  it('nome da conta', async () => {
    const { http, calls } = fakeHttp({ 'https://users.gog.com/users/4815': () => ({ status: 200, body: { username: 'joao_gamer' } }) })
    expect(await gogProvider.userName(c, http)).toBe('joao_gamer')
    expect(calls[0].auth).toBe('Bearer AT')
  })
  it('lista todas as páginas de jogos, sem filmes nem entradas inválidas', async () => {
    const { http, calls } = fakeHttp({
      'https://embed.gog.com/account/getFilteredProducts': (url) => {
        const page = Number(new URL(url).searchParams.get('page'))
        return page === 1
          ? { status: 200, body: { totalPages: 2, products: [{ id: 1207658924, title: 'The Witcher 3', image: '//images-1.gog-statics.com/abc', isGame: true }, { id: 5, title: 'Filme', isGame: false }] } }
          : { status: 200, body: { totalPages: 2, products: [{ id: 1, title: 'Hades', isGame: true }, { title: 'sem id' }] } }
      }
    })
    const games = await gogProvider.listGames(c, http, noCache)
    expect(games).toEqual([
      { platformGameId: '1207658924', name: 'The Witcher 3', coverUrl: 'https://images-1.gog-statics.com/abc_392.jpg', playtimeMinutes: null },
      { platformGameId: '1', name: 'Hades', coverUrl: null, playtimeMinutes: null }
    ])
    expect(calls).toHaveLength(2)
  })
  it('401 na lista = ligação expirada', async () => {
    const { http } = fakeHttp({ 'https://embed.gog.com/': () => ({ status: 401 }) })
    await expect(gogProvider.listGames(c, http, noCache)).rejects.toBeInstanceOf(AccountExpiredError)
  })
})
