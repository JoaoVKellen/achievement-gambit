import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { PRICES_TTL_SEC, checkPriceKey, gamePrices, ggSlug, offerUrls, resetPriceLimits, steamStoreAppId } from '../../src/main/store/prices'
import type { Fetch } from '../../src/main/accounts/types'

const NOW = 2_000_000_000
const KEYS = { itad: 'itad-key-1234567890', ggdeals: 'gg-key-1234567890abc' }

const STEAM = { '1091500': { success: true, data: { price_overview: { currency: 'EUR', initial: 5999, final: 2999, discount_percent: 50 } } } }
const deal = (shop: string, amount: number, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  shop: { id: 1, name: shop },
  price: { amount, amountInt: Math.round(amount * 100), currency: 'EUR' },
  regular: { amount: 59.99, amountInt: 5999, currency: 'EUR' },
  cut: Math.round((1 - amount / 59.99) * 100),
  voucher: null,
  url: `https://itad.link/${shop.toLowerCase()}/`,
  ...extra
})
const ITAD_PRICES = [
  {
    id: 'itad-cp',
    historyLow: { all: { amount: 17.99, amountInt: 1799, currency: 'EUR' }, y1: null, m3: null },
    deals: [
      deal('Steam', 29.99),
      deal('Fanatical', 24.49, { voucher: 'NATAL10' }),
      deal('GOG', 29.99),
      deal('Mau', 1, { url: 'javascript:alert(1)' })
    ]
  }
]
const ITAD_LOW = [{ id: 'itad-cp', low: { shop: { id: 35, name: 'GOG' }, price: { amount: 14.99, amountInt: 1499, currency: 'EUR' }, regular: {}, cut: 75, timestamp: '2025-11-28T18:00:00+01:00' } }]
const GG = (p: Record<string, string | null> | null) => ({
  success: true,
  data: { '1091500': p && { title: 'Cyberpunk 2077', url: 'https://gg.deals/game/cyberpunk-2077/', prices: { currency: 'EUR', ...p } } }
})

type Route = (url: string, init?: { method?: string; body?: string }) => { status?: number; json?: unknown; headers?: Record<string, string> } | undefined
function fakeHttp(route: Route): Fetch & { calls: string[] } {
  const calls: string[] = []
  const f = (async (url, init) => {
    calls.push(`${init?.method ?? 'GET'} ${url}`)
    const r = route(url, init)
    if (!r) throw new Error('offline')
    const status = r.status ?? 200
    return { ok: status < 400, status, json: async () => r.json, headers: { get: (n: string) => r.headers?.[n.toLowerCase()] ?? null } }
  }) as Fetch & { calls: string[] }
  f.calls = calls
  return f
}
const all: Route = (url) => {
  if (url.includes('store.steampowered.com')) return { json: STEAM }
  if (url.includes('/games/lookup/v1')) return { json: { found: true, game: { id: 'itad-cp', slug: 'cyberpunk-2077', title: 'Cyberpunk 2077' } } }
  if (url.includes('/games/prices/v3')) return { json: ITAD_PRICES }
  if (url.includes('/games/historylow/v1')) return { json: ITAD_LOW }
  if (url.includes('api.gg.deals')) return { json: GG({ currentRetail: '24.49', currentKeyshops: '19.20', historicalRetail: '14.99', historicalKeyshops: '9.80' }) }
  return undefined
}

let db: Db
let steamGame: number
beforeEach(() => {
  resetPriceLimits()
  db = openDatabase(':memory:')
  steamGame = repo.upsertGame(db, { name: 'Cyberpunk 2077', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, steamGame, { platform: 'steam', platformGameId: '1091500', installDir: 'C:\\Steam\\cp' })
})

describe('separador Comprar', () => {
  it('junta Steam, IsThereAnyDeal e GG.deals: key mais barata com a loja oficial como alternativa', async () => {
    const http = fakeHttp(all)
    const v = (await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW }))!
    expect(v.status).toBe('ok')
    expect(v.owned).toEqual(['steam'])
    expect(v.official.map((o) => [o.shop, o.price, o.voucher])).toEqual([
      ['Fanatical', 24.49, 'NATAL10'],
      ['GOG', 29.99, null],
      ['Steam', 29.99, null]
    ])
    expect(v.cheapest).toMatchObject({ kind: 'keys', price: 19.2, url: 'https://gg.deals/game/cyberpunk-2077/' })
    expect(v.cheapestOfficial).toMatchObject({ shop: 'Fanatical', price: 24.49 })
    expect(v.historyLow).toEqual({ price: 14.99, currency: 'EUR', shop: 'GOG', at: Math.floor(Date.parse('2025-11-28T17:00:00Z') / 1000) })
    expect(v.ggdealsUrl).toBe('https://gg.deals/game/cyberpunk-2077/')
    expect(v.problems).toEqual([])
    // a chave vai no endereço, os preços pedem Portugal e códigos de desconto
    expect(http.calls).toContain(`POST https://api.isthereanydeal.com/games/prices/v3?key=${KEYS.itad}&country=PT&vouchers=true`)
    expect(http.calls.some((c) => c.includes('by-steam-app-id/?ids=1091500') && c.includes('region=eu'))).toBe(true)
  })

  it('usa a cache durante 6 horas e só volta a pedir com refresh ou depois disso', async () => {
    const http = fakeHttp(all)
    await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW })
    const n = http.calls.length
    await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW + 60 })
    expect(http.calls.length).toBe(n)
    await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW + 120, refresh: true })
    expect(http.calls.length).toBeGreaterThan(n)
    const m = http.calls.length
    // o id do IsThereAnyDeal fica guardado: depois das 6 horas não volta a procurar o jogo
    await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW + 120 + PRICES_TTL_SEC })
    expect(http.calls.slice(m).some((c) => c.includes('/lookup/'))).toBe(false)
  })

  it('sem chaves mostra só a Steam; sem ligação devolve os últimos preços e diz que falhou', async () => {
    const v = (await gamePrices(db, steamGame, { http: fakeHttp(all), keys: { itad: null, ggdeals: null }, nowSec: NOW }))!
    expect(v.keys).toEqual({ itad: false, ggdeals: false })
    expect(v.official).toEqual([
      { shop: 'Steam', kind: 'oficial', price: 29.99, regular: 59.99, cut: 50, voucher: null, url: 'https://store.steampowered.com/app/1091500/', currency: 'EUR' }
    ])
    expect(v.cheapest?.shop).toBe('Steam')
    const off = (await gamePrices(db, steamGame, { http: fakeHttp(() => undefined), keys: { itad: null, ggdeals: null }, nowSec: NOW + 1, refresh: true }))!
    expect(off.official).toHaveLength(1)
    expect(off.fetchedAt).toBe(NOW)
    expect(off.problems).toEqual([{ source: 'steam', kind: 'erro' }])
  })

  it('jogo novo sem ligação nem cache: sem-ligacao; jogo que nenhuma loja vende: nao-encontrado', async () => {
    const off = (await gamePrices(db, steamGame, { http: fakeHttp(() => undefined), keys: KEYS, nowSec: NOW }))!
    expect(off.status).toBe('sem-ligacao')
    const empty = (await gamePrices(db, steamGame, {
      http: fakeHttp((url) => {
        if (url.includes('steampowered')) return { json: { '1091500': { success: false } } }
        if (url.includes('/lookup/')) return { json: { found: false } }
        if (url.includes('gg.deals')) return { json: GG(null) }
        return undefined
      }),
      keys: KEYS,
      nowSec: NOW + 1,
      refresh: true
    }))!
    expect(empty.status).toBe('nao-encontrado')
    expect(empty.problems).toEqual([])
  })

  it('jogo fora da Steam: procura pelo título e só aceita o mesmo jogo', async () => {
    const ea = repo.upsertGame(db, { name: 'Mass Effect™ Legendary Edition', coverUrl: null, preferredPlatform: 'ea', exePath: null, installed: true })
    repo.addPlatformLink(db, ea, { platform: 'ea', platformGameId: 'OFB-1', installDir: null })
    const ok = fakeHttp((url) => {
      if (url.includes('/lookup/')) return { json: { found: true, game: { id: 'itad-me', title: 'Mass Effect Legendary Edition' } } }
      if (url.includes('/prices/')) return { json: [{ id: 'itad-me', historyLow: { all: null }, deals: [deal('EA', 9.99)] }] }
      if (url.includes('/historylow/')) return { json: [] }
      if (url.includes('by-slug/?slugs=mass-effect-legendary-edition&')) return { json: { success: true, data: { 'mass-effect-legendary-edition': null } } }
      return undefined
    })
    const v = (await gamePrices(db, ea, { http: ok, keys: KEYS, nowSec: NOW }))!
    expect(ok.calls[0]).toContain('title=Mass%20Effect%E2%84%A2%20Legendary%20Edition')
    expect(v.official.map((o) => o.shop)).toEqual(['EA'])
    expect(v.owned).toEqual(['ea'])
    expect(ggSlug('Mass Effect™ Legendary Edition')).toBe('mass-effect-legendary-edition')

    const other = repo.upsertGame(db, { name: 'Jogo Raro', coverUrl: null, preferredPlatform: 'ea', exePath: null, installed: true })
    const wrong = fakeHttp((url) => {
      if (url.includes('/lookup/')) return { json: { found: true, game: { id: 'x', title: 'Jogo Raro 2: Remastered' } } }
      if (url.includes('gg.deals')) return { json: { success: true, data: {} } }
      return undefined
    })
    const w = (await gamePrices(db, other, { http: wrong, keys: KEYS, nowSec: NOW }))!
    expect(w.status).toBe('nao-encontrado')
    expect(wrong.calls.some((c) => c.includes('/prices/v3'))).toBe(false)
  })

  it('limite do GG.deals (429): mostra a cache, espera o Retry-After e não volta a pedir antes disso', async () => {
    await gamePrices(db, steamGame, { http: fakeHttp(all), keys: KEYS, nowSec: NOW })
    const limited = fakeHttp((url, init) => (url.includes('gg.deals') ? { status: 429, json: { success: false }, headers: { 'retry-after': '600' } } : all(url, init)))
    const v = (await gamePrices(db, steamGame, { http: limited, keys: KEYS, nowSec: NOW + 10, refresh: true }))!
    expect(v.problems).toEqual([{ source: 'ggdeals', kind: 'limite' }])
    expect(v.keyshop?.price).toBe(19.2)
    const before = limited.calls.filter((c) => c.includes('gg.deals')).length
    await gamePrices(db, steamGame, { http: limited, keys: KEYS, nowSec: NOW + 300, refresh: true })
    expect(limited.calls.filter((c) => c.includes('gg.deals')).length).toBe(before)
  })

  it('chave recusada aparece como problema da fonte', async () => {
    const http = fakeHttp((url, init) => (url.includes('isthereanydeal') ? { status: 403, json: {} } : all(url, init)))
    const v = (await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW }))!
    expect(v.problems).toEqual([{ source: 'itad', kind: 'chave' }])
    // sem o IsThereAnyDeal, o GG.deals ainda dá o preço da loja oficial mais barata
    expect(v.official.map((o) => [o.shop, o.price])).toEqual([['Loja oficial mais barata (GG.deals)', 24.49], ['Steam', 29.99]])
  })

  it('só os endereços que vieram das fontes se podem abrir; a Steam abre na app', async () => {
    await gamePrices(db, steamGame, { http: fakeHttp(all), keys: KEYS, nowSec: NOW })
    const urls = offerUrls(db, steamGame, { itad: true, ggdeals: true })
    expect(urls.has('https://itad.link/fanatical/')).toBe(true)
    expect(urls.has('https://gg.deals/game/cyberpunk-2077/')).toBe(true)
    expect(urls.has('javascript:alert(1)')).toBe(false)
    expect(urls.has('https://evil.example.com/')).toBe(false)
    expect(steamStoreAppId('https://store.steampowered.com/app/1091500/')).toBe(1091500)
    expect(steamStoreAppId('https://store.steampowered.com.evil/app/1/')).toBeNull()
  })

  it('testar a chave: recusada = invalida; sem rede ou limite = sem resposta', async () => {
    expect(await checkPriceKey(fakeHttp(() => ({ json: { found: true } })), 'itad', 'k', NOW)).toBe('ok')
    expect(await checkPriceKey(fakeHttp(() => ({ status: 401, json: {} })), 'ggdeals', 'k', NOW)).toBe('invalida')
    expect(await checkPriceKey(fakeHttp(() => undefined), 'itad', 'k', NOW)).toBe('sem-resposta')
    expect(await checkPriceKey(fakeHttp(() => ({ status: 429, json: {} })), 'ggdeals', 'k', NOW)).toBe('sem-resposta')
  })
})
