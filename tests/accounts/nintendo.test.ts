import { createHash } from 'node:crypto'
import { describe, it, expect } from 'vitest'
import { NINTENDO_HISTORY_URL, captureNintendoCode, nintendoProvider, parsePlayHistories } from '../../src/main/accounts/nintendo'
import { AccountExpiredError, AccountOfflineError, hostAllowed } from '../../src/main/accounts/types'
import { consoleStoreUrl, installTarget, playTarget } from '../../src/main/launch/launcher'
import { fakeHttp, noCache } from './fakeHttp'

const NOW = 1_800_000_000
const CONNECT = 'https://accounts.nintendo.com/connect/1.0.0'
const ME = 'https://api.accounts.nintendo.com/2.0.0/users/me'
const c = { accessToken: 'AT', refreshToken: 'ST', expiresAt: NOW + 900, userId: 'me', extra: { idToken: 'IDT' } }

describe('Nintendo: login', () => {
  it('abre a página oficial com estado e desafio PKCE novos em cada login', () => {
    const a = new URL(nintendoProvider.loginUrl)
    const b = new URL(nintendoProvider.loginUrl)
    expect(a.origin + a.pathname).toBe(`${CONNECT}/authorize`)
    expect(a.searchParams.get('client_id')).toBe('5c38e31cd085304b')
    expect(a.searchParams.get('redirect_uri')).toBe('npf5c38e31cd085304b://auth')
    expect(a.searchParams.get('response_type')).toBe('session_token_code')
    expect(a.searchParams.get('session_token_code_challenge_method')).toBe('S256')
    expect(a.searchParams.get('state')).not.toBe(b.searchParams.get('state'))
    expect(hostAllowed('https://accounts.nintendo.com/login', nintendoProvider.allowedHosts)).toBe(true)
    expect(hostAllowed('https://nintendo.com.evil.example/', nintendoProvider.allowedHosts)).toBe(false)
  })

  it('lê o código do botão "Selecionar esta pessoa" só quando o estado é de um login desta app', () => {
    const state = new URL(nintendoProvider.loginUrl).searchParams.get('state')!
    expect(captureNintendoCode('https://accounts.nintendo.com/x')).toBeNull()
    expect(captureNintendoCode('npf5c38e31cd085304b://auth#session_token_code=COD&state=outro')).toBeNull()
    const raw = captureNintendoCode(`npf5c38e31cd085304b://auth#session_state=s&session_token_code=COD&state=${state}`)
    expect(raw).not.toBeNull()
    expect(JSON.parse(raw!).code).toBe('COD')
    // o mesmo estado não serve duas vezes
    expect(captureNintendoCode(`npf5c38e31cd085304b://auth#session_token_code=COD&state=${state}`)).toBeNull()
  })

  it('troca o código (com o verificador do desafio) pelo token de sessão e este por um token de acesso', async () => {
    const url = new URL(nintendoProvider.loginUrl)
    const challenge = url.searchParams.get('session_token_code_challenge')
    const raw = captureNintendoCode(`npf5c38e31cd085304b://auth#session_token_code=COD&state=${url.searchParams.get('state')}`)!
    const { http, calls } = fakeHttp({
      [`${CONNECT}/api/session_token`]: () => ({ status: 200, body: { code: 'x', session_token: 'ST' } }),
      [`${CONNECT}/api/token`]: () => ({ status: 200, body: { access_token: 'AT', id_token: 'IDT', expires_in: 900 } })
    })
    expect(await nintendoProvider.exchange(raw, http, NOW)).toEqual(c)
    const form = new URLSearchParams(calls[0].body)
    expect(form.get('session_token_code')).toBe('COD')
    expect(createHash('sha256').update(form.get('session_token_code_verifier')!).digest('base64url')).toBe(challenge)
    expect(JSON.parse(calls[1].body!)).toEqual({
      client_id: '5c38e31cd085304b',
      session_token: 'ST',
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer-session-token'
    })
  })

  it('renova pelo token de sessão; recusado = ligação expirada; sem rede = offline', async () => {
    const ok = fakeHttp({ [`${CONNECT}/api/token`]: () => ({ status: 200, body: { access_token: 'AT2', expires_in: 900 } }) })
    expect(await nintendoProvider.refresh(c, ok.http, NOW)).toEqual({ accessToken: 'AT2', refreshToken: 'ST', expiresAt: NOW + 900, userId: 'me' })
    const expired = fakeHttp({ [`${CONNECT}/api/token`]: () => ({ status: 400, body: { error: 'invalid_grant' } }) })
    await expect(nintendoProvider.refresh(c, expired.http, NOW)).rejects.toBeInstanceOf(AccountExpiredError)
    const off = fakeHttp({ [`${CONNECT}/api/token`]: () => new Error('ENOTFOUND') })
    await expect(nintendoProvider.refresh(c, off.http, NOW)).rejects.toBeInstanceOf(AccountOfflineError)
    await expect(nintendoProvider.exchange('lixo', ok.http, NOW)).rejects.toBeInstanceOf(AccountExpiredError)
  })

  it('o nome é a alcunha da Conta Nintendo', async () => {
    const { http, calls } = fakeHttp({ [ME]: () => ({ status: 200, body: { id: 'u1', nickname: 'João' } }) })
    expect(await nintendoProvider.userName(c, http)).toBe('João')
    expect(calls[0].auth).toBe('Bearer AT')
  })
})

describe('Nintendo: jogos', () => {
  const history = {
    playHistories: [
      { titleId: '0100F2C0115B6000', titleName: 'The Legend of Zelda: Tears of the Kingdom', platform: 'HAC', imageUrl: 'https://atum-img-lp1.cdn.nintendo.net/z.jpg', totalPlayedMinutes: 6120 },
      { titleId: '0100F2C0115B6000', titleName: 'The Legend of Zelda: Tears of the Kingdom', platform: 'BEE', imageUrl: 'https://atum-img-lp1.cdn.nintendo.net/z.jpg', totalPlayedMinutes: 300 },
      { titleId: '01006F8002326000', titleName: 'Animal Crossing: New Horizons', platform: 'HAC', imageUrl: 'http://inseguro/x.jpg', totalPlayedMinutes: 90 },
      { titleId: '0100000000010000', titleName: 'Jogo escondido', platform: 'HAC', totalPlayedMinutes: 10 },
      { titleId: '0100000000020000', titleName: '', platform: 'HAC', totalPlayedMinutes: 10 }
    ],
    hiddenTitleList: [{ titleId: '0100000000010000' }],
    recentPlayHistories: []
  }

  it('um jogo por título, com as horas das duas consolas somadas e sem os jogos escondidos', () => {
    expect(parsePlayHistories(history)).toEqual([
      { platformGameId: '0100F2C0115B6000', name: 'The Legend of Zelda: Tears of the Kingdom', coverUrl: 'https://atum-img-lp1.cdn.nintendo.net/z.jpg', playtimeMinutes: 6420 },
      { platformGameId: '01006F8002326000', name: 'Animal Crossing: New Horizons', coverUrl: null, playtimeMinutes: 90 }
    ])
    expect(parsePlayHistories(null)).toEqual([])
  })

  it('pede o histórico com a língua e, se o token de acesso for recusado, tenta o de identidade', async () => {
    const { http, calls } = fakeHttp({
      [NINTENDO_HISTORY_URL]: (_u, init) => (init?.headers?.Authorization === 'Bearer IDT' ? { status: 200, body: history } : { status: 401 })
    })
    const games = await nintendoProvider.listGames(c, http, noCache)
    expect(games).toHaveLength(2)
    expect(calls[0].headers?.['gentry-locale']).toBe('en-US')
    expect(calls.map((x) => x.auth)).toEqual(['Bearer AT', 'Bearer IDT'])
    const refused = fakeHttp({ [NINTENDO_HISTORY_URL]: () => ({ status: 403 }) })
    await expect(nintendoProvider.listGames({ ...c, extra: undefined }, refused.http, noCache)).rejects.toBeInstanceOf(AccountExpiredError)
    const down = fakeHttp({ [NINTENDO_HISTORY_URL]: () => ({ status: 503 }) })
    await expect(nintendoProvider.listGames(c, down.http, noCache)).rejects.not.toBeInstanceOf(AccountExpiredError)
  })

  it('jogos de consola: não arrancam no PC e "Ver na loja" abre a Nintendo eShop', () => {
    const link = { platform: 'nintendo' as const, platformGameId: '0100F2C0115B6000', installDir: null }
    expect(consoleStoreUrl('nintendo', 'Mario Kart 8 Deluxe')).toBe('https://www.nintendo.com/pt-pt/Pesquisa/Pesquisa-299117.html?q=Mario%20Kart%208%20Deluxe')
    expect(installTarget(link)).toBeNull()
    expect(() => playTarget(link, null)).toThrow()
  })
})
