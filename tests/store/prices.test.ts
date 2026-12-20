import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { PRICES_TTL_SEC, checkPriceKey, gamePrices, ggSlug, offerUrls, resetPriceLimits, resolveOfferUrl, steamStoreAppId } from '../../src/main/store/prices'
import { CATALOG_RETRY_SEC } from '../../src/main/store/allkeyshop'
import type { Fetch } from '../../src/main/accounts/types'

const NOW = 2_000_000_000
const KEYS = { ggdeals: 'gg-key-1234567890abc' }
const NO_KEYS = { ggdeals: null }
const AKS_PAGE = 'https://www.allkeyshop.com/blog/buy-cyberpunk-2077-cd-key-compare-prices/'

/** hora da Allkeyshop (UTC, "AAAA-MM-DD hh:mm:ss") de há `ago` segundos */
const ts = (ago: number): string => new Date((NOW - ago) * 1000).toISOString().slice(0, 19).replace('T', ' ')

const STEAM = { '1091500': { success: true, data: { price_overview: { currency: 'EUR', initial: 5999, final: 2999, discount_percent: 50 } } } }
export const CATALOG = {
  status: 'success',
  games: [
    { id: 10539, name: 'Cyberpunk 2077' },
    { id: 555, name: 'Cyberpunk 2077 PS5' },
    { id: 777, name: ' Mass Effect Legendary Edition' },
    { id: 0, name: 'Sem id' }
  ]
}
const h = (merchant_id: number, edition: string, region: string, price: number, ago: number, code?: string): Record<string, unknown> => ({
  product_id: merchant_id * 1000 + ago,
  merchant_id,
  edition,
  region,
  min_discount_price: price,
  best_discount_code: code ?? null,
  start: ts(ago + 3600),
  end: ts(ago)
})
export const AKS = {
  officialMerchants: '1,2,3',
  merchants: { '1': { id: '1', name: 'Steam' }, '2': { id: '2', name: 'GOG.com' }, '3': { id: '3', name: 'Fanatical' }, '47': { id: '47', name: 'Kinguin' }, '61': { id: '61', name: 'G2A' }, '99': { id: '99', name: 'Eneba' } },
  editions: { '1': { id: '1', name: 'Standard Edition' }, '2': { id: '2', name: 'Ultimate Edition' } },
  regions: { '2': { name: 'EU STEAM CD KEY' }, '9': { name: 'GLOBAL STEAM CD KEY' }, '25': { name: 'RU STEAM CD KEY' }, '30': { name: 'GOG CD KEY' }, steamrow: { name: 'ROW STEAM CD KEY' } },
  history: [
    h(1, '1', '2', 29.99, 3600),
    h(2, '1', '30', 27.99, 7200),
    h(3, '1', '2', 22.49, 100, 'NATAL10'),
    h(3, '1', '2', 20, 2 * 86400), // registo mais antigo da mesma oferta: não conta
    h(47, '1', '9', 18.37, 500, 'AKSGAME'),
    h(47, '2', '9', 25.1, 500),
    h(61, '1', '25', 9.99, 500), // só Rússia
    h(61, '1', 'steamrow', 10.5, 500), // resto do mundo, sem a Europa
    h(61, '2', '2', 19.5, 500),
    h(99, '1', '2', 5, 10 * 86400) // não aparece há mais de uma semana
  ],
  lower_official_price: { merchant_id: 2, price: '14.99', last_update: '2025-11-28 17:00:00' },
  lower_keyshops_price: { merchant_id: 47, price: '9.80', last_update: '2026-03-01 10:00:00' }
}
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
  if (url.includes('vaks.php?action=gameNames')) return { json: CATALOG }
  if (url.includes('price_history_api.php')) return { json: AKS }
  if (url.includes('api.gg.deals')) return { json: GG({ currentRetail: '24.49', currentKeyshops: '19.20', historicalRetail: '14.99', historicalKeyshops: '9.80' }) }
  return undefined
}
const catalogCalls = (http: { calls: string[] }): number => http.calls.filter((c) => c.includes('gameNames')).length

let db: Db
let steamGame: number
beforeEach(() => {
  resetPriceLimits()
  db = openDatabase(':memory:')
  steamGame = repo.upsertGame(db, { name: 'Cyberpunk 2077', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, steamGame, { platform: 'steam', platformGameId: '1091500', installDir: 'C:\\Steam\\cp' })
})

describe('separador Comprar', () => {
  it('junta Steam, Allkeyshop e GG.deals: key mais barata com a loja oficial como alternativa', async () => {
    const http = fakeHttp(all)
    const v = (await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW }))!
    expect(v.status).toBe('ok')
    expect(v.owned).toEqual(['steam'])
    // a Steam vem direta da loja; as outras oficiais vêm da Allkeyshop, com código e região
    expect(v.official.map((o) => [o.shop, o.price, o.voucher, o.region ?? null, o.via ?? null])).toEqual([
      ['Fanatical', 22.49, 'NATAL10', 'EU STEAM CD KEY', 'allkeyshop'],
      ['GOG.com', 27.99, null, 'GOG CD KEY', 'allkeyshop'],
      ['Steam', 29.99, null, null, null]
    ])
    // keys que não ativam em Portugal e ofertas antigas ficam de fora; uma loja aparece uma vez, com a oferta mais barata
    expect(v.keyshops.map((o) => [o.shop, o.price, o.edition ?? null, o.voucher])).toEqual([
      ['Kinguin', 18.37, null, 'AKSGAME'],
      ['GG.deals (melhor oferta)', 19.2, null, null],
      ['G2A', 19.5, 'Ultimate Edition', null]
    ])
    expect(v.cheapest).toMatchObject({ shop: 'Kinguin', kind: 'keys', price: 18.37, url: AKS_PAGE, via: 'allkeyshop' })
    expect(v.keyshop).toEqual(v.cheapest)
    expect(v.cheapestOfficial).toMatchObject({ shop: 'Fanatical', price: 22.49 })
    expect(v.historyLow).toEqual({ price: 14.99, currency: 'EUR', shop: 'GOG.com', at: Math.floor(Date.parse('2025-11-28T17:00:00Z') / 1000) })
    expect(v.historyLowKeys).toMatchObject({ price: 9.8, shop: 'Kinguin' })
    expect(v.allkeyshopUrl).toBe(AKS_PAGE)
    expect(v.ggdealsUrl).toBe('https://gg.deals/game/cyberpunk-2077/')
    expect(v.problems).toEqual([])
    expect(http.calls).toContain('GET https://www.allkeyshop.com/api/price_history_api.php?normalised_name=10539&currency=EUR&database=allkeyshop.com&v2=1')
    expect(http.calls.some((c) => c.includes('by-steam-app-id/?ids=1091500') && c.includes('region=eu'))).toBe(true)
  })

  it('usa a cache durante 6 horas; o catálogo da Allkeyshop só se descarrega uma vez', async () => {
    const http = fakeHttp(all)
    await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW })
    const n = http.calls.length
    await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW + 60 })
    expect(http.calls.length).toBe(n)
    await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW + 120, refresh: true })
    expect(http.calls.length).toBeGreaterThan(n)
    await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW + 120 + PRICES_TTL_SEC })
    expect(catalogCalls(http)).toBe(1)
  })

  it('sem a chave do GG.deals: Steam e Allkeyshop; sem ligação devolve os últimos preços e diz o que falhou', async () => {
    const v = (await gamePrices(db, steamGame, { http: fakeHttp(all), keys: NO_KEYS, nowSec: NOW }))!
    expect(v.keys).toEqual({ ggdeals: false })
    expect(v.official.map((o) => o.shop)).toEqual(['Fanatical', 'GOG.com', 'Steam'])
    expect(v.official[2]).toEqual({ shop: 'Steam', kind: 'oficial', price: 29.99, regular: 59.99, cut: 50, voucher: null, url: 'https://store.steampowered.com/app/1091500/', currency: 'EUR' })
    expect(v.keyshops.map((o) => o.shop)).toEqual(['Kinguin', 'G2A'])
    expect(v.ggdealsUrl).toBeNull()
    const off = (await gamePrices(db, steamGame, { http: fakeHttp(() => undefined), keys: NO_KEYS, nowSec: NOW + 1, refresh: true }))!
    expect(off.official).toHaveLength(3)
    expect(off.fetchedAt).toBe(NOW)
    expect(off.problems).toEqual([{ source: 'allkeyshop', kind: 'erro' }, { source: 'steam', kind: 'erro' }])
  })

  it('jogo novo sem ligação nem cache: sem-ligacao; fora do catálogo: nao-encontrado, e o catálogo só volta a ser pedido 2 dias depois', async () => {
    const off = (await gamePrices(db, steamGame, { http: fakeHttp(() => undefined), keys: KEYS, nowSec: NOW }))!
    expect(off.status).toBe('sem-ligacao')
    const raro = repo.upsertGame(db, { name: 'Jogo Raro', coverUrl: null, preferredPlatform: 'ea', exePath: null, installed: true })
    const http = fakeHttp((url) => {
      if (url.includes('gameNames')) return { json: CATALOG }
      if (url.includes('gg.deals')) return { json: { success: true, data: {} } }
      return undefined
    })
    const empty = (await gamePrices(db, raro, { http, keys: KEYS, nowSec: NOW + 1 }))!
    expect(empty.status).toBe('nao-encontrado')
    expect(empty.problems).toEqual([])
    expect(http.calls.some((c) => c.includes('price_history'))).toBe(false)
    await gamePrices(db, raro, { http, keys: KEYS, nowSec: NOW + 2 + PRICES_TTL_SEC })
    expect(catalogCalls(http)).toBe(1)
    await gamePrices(db, raro, { http, keys: KEYS, nowSec: NOW + 2 + CATALOG_RETRY_SEC })
    expect(catalogCalls(http)).toBe(2)
  })

  it('jogo fora da Steam: encontra pelo nome sem os símbolos; o GG.deals procura pelo endereço', async () => {
    const ea = repo.upsertGame(db, { name: 'Mass Effect™ Legendary Edition', coverUrl: null, preferredPlatform: 'ea', exePath: null, installed: true })
    repo.addPlatformLink(db, ea, { platform: 'ea', platformGameId: 'OFB-1', installDir: null })
    const http = fakeHttp((url) => {
      if (url.includes('gameNames')) return { json: CATALOG }
      if (url.includes('normalised_name=777&')) {
        return { json: { ...AKS, officialMerchants: '5', merchants: { '5': { name: 'EA app' } }, history: [h(5, '1', '2', 9.99, 60)], lower_official_price: null, lower_keyshops_price: null } }
      }
      if (url.includes('by-slug/?slugs=mass-effect-legendary-edition&')) return { json: { success: true, data: { 'mass-effect-legendary-edition': null } } }
      return undefined
    })
    const v = (await gamePrices(db, ea, { http, keys: KEYS, nowSec: NOW }))!
    expect(v.official.map((o) => [o.shop, o.price])).toEqual([['EA app', 9.99]])
    expect(v.allkeyshopUrl).toBe('https://www.allkeyshop.com/blog/buy-mass-effect-legendary-edition-cd-key-compare-prices/')
    expect(v.owned).toEqual(['ea'])
    expect(ggSlug('Mass Effect™ Legendary Edition')).toBe('mass-effect-legendary-edition')
  })

  it('limite do GG.deals (429): mostra a cache, espera o Retry-After e não volta a pedir antes disso', async () => {
    await gamePrices(db, steamGame, { http: fakeHttp(all), keys: KEYS, nowSec: NOW })
    const limited = fakeHttp((url, init) => (url.includes('gg.deals') ? { status: 429, json: { success: false }, headers: { 'retry-after': '600' } } : all(url, init)))
    const v = (await gamePrices(db, steamGame, { http: limited, keys: KEYS, nowSec: NOW + 10, refresh: true }))!
    expect(v.problems).toEqual([{ source: 'ggdeals', kind: 'limite' }])
    expect(v.keyshops.some((o) => o.via === 'ggdeals' && o.price === 19.2)).toBe(true)
    const before = limited.calls.filter((c) => c.includes('gg.deals')).length
    await gamePrices(db, steamGame, { http: limited, keys: KEYS, nowSec: NOW + 300, refresh: true })
    expect(limited.calls.filter((c) => c.includes('gg.deals')).length).toBe(before)
  })

  it('chave do GG.deals recusada é problema da chave; a Allkeyshop a bloquear (403) é só erro', async () => {
    const http = fakeHttp((url, init) => (url.includes('gg.deals') || url.includes('allkeyshop') ? { status: 403, json: {} } : all(url, init)))
    const v = (await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW }))!
    expect(v.problems).toEqual([{ source: 'allkeyshop', kind: 'erro' }, { source: 'ggdeals', kind: 'chave' }])
    expect(v.official.map((o) => o.shop)).toEqual(['Steam'])
  })

  it('sem lojas oficiais da Allkeyshop, o GG.deals dá a loja oficial mais barata', async () => {
    const http = fakeHttp((url, init) => (url.includes('price_history') ? { json: { ...AKS, history: [] } } : all(url, init)))
    const v = (await gamePrices(db, steamGame, { http, keys: KEYS, nowSec: NOW }))!
    expect(v.official.map((o) => [o.shop, o.price])).toEqual([['Loja oficial mais barata (GG.deals)', 24.49], ['Steam', 29.99]])
  })

  it('só os endereços que vieram das fontes se podem abrir; a página da Allkeyshop que não existe passa para a pesquisa', async () => {
    await gamePrices(db, steamGame, { http: fakeHttp(all), keys: KEYS, nowSec: NOW })
    const urls = offerUrls(db, steamGame, { ggdeals: true })
    expect(urls.has(AKS_PAGE)).toBe(true)
    expect(urls.has('https://gg.deals/game/cyberpunk-2077/')).toBe(true)
    expect(urls.has('https://store.steampowered.com/app/1091500/')).toBe(true)
    expect(urls.has('https://evil.example.com/')).toBe(false)
    expect(offerUrls(db, steamGame, { ggdeals: false }).has('https://gg.deals/game/cyberpunk-2077/')).toBe(false)
    expect(steamStoreAppId('https://store.steampowered.com/app/1091500/')).toBe(1091500)
    expect(steamStoreAppId('https://store.steampowered.com.evil/app/1/')).toBeNull()

    const missing = fakeHttp(() => ({ status: 404 }))
    expect(await resolveOfferUrl(db, steamGame, AKS_PAGE, missing)).toBe('https://www.allkeyshop.com/blog/?s=Cyberpunk%202077')
    expect(missing.calls).toEqual([`HEAD ${AKS_PAGE}`])
    expect(await resolveOfferUrl(db, steamGame, AKS_PAGE, fakeHttp(() => ({ status: 200 })))).toBe(AKS_PAGE)
    expect(await resolveOfferUrl(db, steamGame, AKS_PAGE, fakeHttp(() => ({ status: 403 })))).toBe(AKS_PAGE)
    expect(await resolveOfferUrl(db, steamGame, AKS_PAGE, fakeHttp(() => undefined))).toBe(AKS_PAGE)
    const other = fakeHttp(() => ({ status: 404 }))
    expect(await resolveOfferUrl(db, steamGame, 'https://gg.deals/game/cyberpunk-2077/', other)).toBe('https://gg.deals/game/cyberpunk-2077/')
    expect(other.calls).toEqual([])
  })

  it('testar a chave do GG.deals: recusada = invalida; sem rede ou limite = sem resposta', async () => {
    expect(await checkPriceKey(fakeHttp(() => ({ json: { success: true } })), 'ggdeals', 'k', NOW)).toBe('ok')
    expect(await checkPriceKey(fakeHttp(() => ({ status: 401, json: {} })), 'ggdeals', 'k', NOW)).toBe('invalida')
    expect(await checkPriceKey(fakeHttp(() => undefined), 'ggdeals', 'k', NOW)).toBe('sem-resposta')
    expect(await checkPriceKey(fakeHttp(() => ({ status: 429, json: {} })), 'ggdeals', 'k', NOW)).toBe('sem-resposta')
  })
})
