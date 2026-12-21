import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import type { Fetch } from '../../src/main/accounts/types'
import { readCachedParts, writeCachedParts } from '../../src/main/store/prices'
import {
  decodeHtml,
  ExploreService,
  fetchExplore,
  gogCatalogUrl,
  parseEpicFree,
  parseGogCatalog,
  parseMoney,
  parseSteamSearch,
  readExploreQuery,
  steamSearchUrl
} from '../../src/main/discover/explore'
import type { ExploreQuery } from '../../src/shared/api'

const NOW = 2_000_000_000
const Q = (x: Partial<ExploreQuery> = {}): ExploreQuery => ({ preset: 'promo', store: 'all', sort: 'pop', genre: null, notOwned: false, withAch: false, page: 0, ...x })

const row = (o: { id: string; name: string; final: number; cut?: number; orig?: string; rel?: string; free?: boolean }): string =>
  `<a href="https://store.steampowered.com/app/${o.id}/x/" data-ds-appid="${o.id}" data-ds-itemkey="App_${o.id}" class="search_result_row ds_collapse_flag ">` +
  `<div class="search_capsule"><img src="https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${o.id}/capsule_sm_120.jpg"></div>` +
  `<span class="title">${o.name}</span><div class="search_released responsive_secondrow">${o.rel ?? '10 dez, 2020'}</div>` +
  `<div class="discount_block search_discount_block${o.cut ? '' : ' no_discount'}" data-price-final="${o.final}" data-bundlediscount="0" data-discount="${o.cut ?? 0}">` +
  (o.cut ? `<div class="discount_pct">-${o.cut}%</div><div class="discount_prices"><div class="discount_original_price">${o.orig}</div>` : '<div class="discount_prices">') +
  `<div class="discount_final_price${o.free ? ' free' : ''}">${o.free ? 'Gratuito' : 'x'}</div></div></div></a>`

const STEAM_HTML =
  row({ id: '100', name: 'Chrono Reach', final: 2399, cut: 60, orig: '59,99€' }) +
  row({ id: '200', name: 'Rust &amp; Bones&trade;', final: 1999 }) +
  row({ id: '300', name: 'Grátis', final: 0, free: true }) +
  // pacote: sem appid único, fica de fora
  '<a href="https://store.steampowered.com/sub/1/" data-ds-appid="1,2" data-ds-packageid="1" class="search_result_row"><span class="title">Pacote</span></a>' +
  row({ id: '100', name: 'Chrono Reach', final: 2399, cut: 60, orig: '59,99€' })

const GOG_JSON = {
  pages: 3,
  currentPage: 1,
  productCount: 70,
  products: [
    { id: '1207', slug: 'chrono_reach', title: 'Chrono Reach', coverHorizontal: 'https://images.gog-statics.com/abc.png', storeLink: 'https://www.gog.com/en/game/chrono_reach', releaseDate: '2020.12.10', productState: 'default', price: { finalMoney: { amount: '19.99', currency: 'EUR' }, baseMoney: { amount: '59.99', currency: 'EUR' } } },
    { id: '1300', slug: 'old_classic', title: 'Old Classic', coverHorizontal: 'http://mau.example/x.png', storeLink: 'https://evil.example/x', releaseDate: '1999.01.01', price: { finalMoney: { amount: '2.49', currency: 'EUR' }, baseMoney: { amount: '9.99', currency: 'EUR' } } },
    { id: '1400', slug: 'soon_game', title: 'Soon Game', releaseDate: '2033.06.01', productState: 'preorder', price: { finalMoney: { amount: '39.99', currency: 'EUR' }, baseMoney: { amount: '39.99', currency: 'EUR' } } }
  ]
}

const EPIC_JSON = {
  data: {
    Catalog: {
      searchStore: {
        elements: [
          {
            title: 'Free Now', productSlug: 'free-now', catalogNs: { mappings: [{ pageSlug: 'free-now', pageType: 'productHome' }] },
            keyImages: [{ type: 'OfferImageWide', url: 'https://cdn1.epicgames.com/a.jpg' }],
            price: { totalPrice: { discountPrice: 0, originalPrice: 1999, currencyCode: 'EUR' } },
            promotions: { promotionalOffers: [{ promotionalOffers: [{ startDate: new Date((NOW - 3600) * 1000).toISOString(), endDate: new Date((NOW + 86400) * 1000).toISOString() }] }] }
          },
          {
            title: 'Next Week', productSlug: 'next-week',
            price: { totalPrice: { discountPrice: 1999, originalPrice: 1999 } },
            promotions: { promotionalOffers: [], upcomingPromotionalOffers: [{ promotionalOffers: [{ startDate: new Date((NOW + 86400) * 1000).toISOString() }] }] }
          }
        ]
      }
    }
  }
}

type Route = (url: string) => { status?: number; json?: unknown } | undefined
function fakeHttp(route: Route): Fetch & { calls: string[] } {
  const calls: string[] = []
  const f = (async (url: string) => {
    calls.push(url)
    const r = route(url)
    if (!r) throw new Error('offline')
    const status = r.status ?? 200
    return { ok: status < 400, status, json: async () => r.json, headers: { get: () => null } }
  }) as unknown as Fetch & { calls: string[] }
  f.calls = calls
  return f
}

const allRoute: Route = (url) => {
  if (url.startsWith('https://store.steampowered.com/search/results/')) return { json: { success: 1, results_html: STEAM_HTML, total_count: 1200, start: 0 } }
  if (url.includes('IStoreBrowseService/GetItems')) {
    return { json: { response: { store_items: [{ appid: 100, success: 1, name: 'Chrono Reach', assets: { asset_url_format: 'steam/apps/100/abc/${FILENAME}', header: 'header.jpg' }, platforms: { steam_deck_compat_category: 3 } }] } } }
  }
  if (url.startsWith('https://catalog.gog.com/v1/catalog')) return { json: GOG_JSON }
  if (url.includes('freeGamesPromotions')) return { json: EPIC_JSON }
  return undefined
}

let db: Db
beforeEach(() => {
  db = openDatabase(':memory:')
  const owned = repo.upsertGame(db, { name: 'Rust & Bones™', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, owned, { platform: 'steam', platformGameId: '200', installDir: null })
})

describe('Explorar: leitura das lojas', () => {
  it('pesquisa da Steam: cada predefinição tem o seu filtro', () => {
    const p = (x: Partial<ExploreQuery>): URLSearchParams => new URL(steamSearchUrl(Q(x), 24, 24)).searchParams
    expect(p({}).get('specials')).toBe('1')
    expect(p({}).get('start')).toBe('24')
    expect(p({}).get('category1')).toBe('998')
    expect(p({}).get('cc')).toBe('pt')
    expect(p({ preset: 'pop' }).get('filter')).toBe('topsellers')
    expect(p({ preset: 'new' }).get('filter')).toBe('popularnew')
    expect(p({ preset: 'soon' }).get('filter')).toBe('popularcomingsoon')
    expect(p({ preset: 'deckv' }).get('deck_compatibility')).toBe('3')
    expect(p({ preset: 'deckp' }).get('deck_compatibility')).toBe('2')
    expect(p({ preset: 'u5' }).get('maxprice')).toBe('5')
    expect(p({ preset: 'u10' }).get('maxprice')).toBe('10')
    expect(p({ preset: 'free' }).get('maxprice')).toBe('free')
    expect(p({ sort: 'price' }).get('sort_by')).toBe('Price_ASC')
    expect(p({ sort: 'date' }).get('sort_by')).toBe('Released_DESC')
    expect(p({ genre: 'rpg' }).get('tags')).toBe('122')
    expect(p({ withAch: true }).get('category2')).toBe('22')
  })

  it('pesquisa da Steam: jogos com preço e desconto, grátis, sem pacotes nem repetidos', () => {
    const page = parseSteamSearch({ success: 1, results_html: STEAM_HTML, total_count: 1200, start: 0 }, 'promo')
    expect(page.total).toBe(1200)
    expect(page.hasMore).toBe(true)
    expect(page.items.map((i) => i.appId)).toEqual([100, 200, 300])
    expect(page.items[0]).toMatchObject({ name: 'Chrono Reach', price: { final: 23.99, initial: 59.99, cut: 60, currency: 'EUR' }, url: 'https://store.steampowered.com/app/100/', released: '10 dez, 2020' })
    expect(page.items[1]).toMatchObject({ name: 'Rust & Bones™', price: { final: 19.99, initial: 19.99, cut: 0 } })
    expect(page.items[2]).toMatchObject({ free: true, price: null })
    expect(decodeHtml('A &#39;b&#x27; &quot;c&quot;')).toBe('A \'b\' "c"')
    expect(parseMoney('1.299,99€')).toBe(1299.99)
    expect(parseMoney('€59.99')).toBe(59.99)
  })

  it('catálogo da GOG: filtros, preços, imagens e endereços seguros; Steam Deck não existe lá', () => {
    const u = (x: Partial<ExploreQuery>): URLSearchParams => new URL(gogCatalogUrl(Q(x), 1, 24) as string).searchParams
    expect(u({}).get('discounted')).toBe('eq:true')
    expect(u({}).get('page')).toBe('2')
    expect(u({ preset: 'u5' }).get('price')).toBe('between:0.01,5')
    expect(u({ preset: 'free' }).get('price')).toBe('between:0,0')
    expect(u({ preset: 'soon' }).get('releaseStatuses')).toBe('in:upcoming')
    expect(u({ sort: 'cut' }).get('order')).toBe('desc:discount')
    expect(u({ genre: 'indie' }).get('tags')).toBe('in:indie')
    expect(u({ withAch: true }).get('features')).toBe('in:achievements')
    expect(gogCatalogUrl(Q({ preset: 'deckv' }), 0, 24)).toBeNull()
    const page = parseGogCatalog(GOG_JSON, 'promo', NOW)
    expect(page.total).toBe(70)
    expect(page.hasMore).toBe(true)
    expect(page.items[0]).toMatchObject({ store: 'gog', name: 'Chrono Reach', price: { final: 19.99, initial: 59.99, cut: 67 }, imageUrl: 'https://images.gog-statics.com/abc.png', url: 'https://www.gog.com/en/game/chrono_reach' })
    // imagem http e ligação fora da GOG não passam
    expect(page.items[1]).toMatchObject({ imageUrl: null, url: 'https://www.gog.com/pt/game/old_classic' })
    expect(page.items[2]).toMatchObject({ soon: true })
  })

  it('Epic: só os jogos grátis agora', () => {
    const items = parseEpicFree(EPIC_JSON, NOW)
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ store: 'epic', name: 'Free Now', free: true, url: 'https://store.epicgames.com/pt/p/free-now', imageUrl: 'https://cdn1.epicgames.com/a.jpg' })
  })

  it('Todas: Steam e GOG juntas sem repetir; a Epic entra nos grátis; avisos quando a loja não tem a lista', async () => {
    const all = await fetchExplore(fakeHttp(allRoute), Q(), NOW)
    expect(all.total).toBe(1270)
    expect(all.items.map((i) => `${i.store}:${i.name}`)).toEqual(['steam:Chrono Reach', 'steam:Rust & Bones™', 'gog:Chrono Reach', 'steam:Grátis', 'gog:Old Classic', 'gog:Soon Game'])
    // imagem e Steam Deck vindos da API oficial
    expect(all.items[0]).toMatchObject({ imageUrl: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/100/abc/header.jpg', deck: 'verificado' })
    const free = await fetchExplore(fakeHttp(allRoute), Q({ preset: 'free' }), NOW)
    expect(free.items.some((i) => i.store === 'epic')).toBe(true)
    expect((await fetchExplore(fakeHttp(allRoute), Q({ store: 'epic' }), NOW)).note).toContain('só vêm os jogos grátis')
    expect((await fetchExplore(fakeHttp(allRoute), Q({ store: 'gog', preset: 'deckv' }), NOW)).note).toContain('Steam Deck')
    // a GOG falhou: mostra a Steam e diz que a GOG não respondeu
    const noGog = await fetchExplore(fakeHttp((url) => (url.includes('gog.com') ? { status: 503 } : allRoute(url))), Q(), NOW)
    expect(noGog.problems).toEqual(['gog'])
    expect(noGog.items.every((i) => i.store === 'steam')).toBe(true)
  })

  it('pesquisa pelo nome: Steam por relevância, GOG com like:, Epic filtrada pelo nome', async () => {
    const steam = (x: Partial<ExploreQuery>): URLSearchParams => new URL(steamSearchUrl(Q(x), 0, 24)).searchParams
    expect(steam({ preset: 'pop', term: 'hollow knight' }).get('term')).toBe('hollow knight')
    // em Populares a pesquisa não fica só nos mais vendidos
    expect(steam({ preset: 'pop', term: 'hollow' }).get('filter')).toBeNull()
    // os outros filtros continuam
    expect(steam({ preset: 'u10', term: 'hollow' }).get('maxprice')).toBe('10')
    expect(steam({}).get('term')).toBeNull()
    const gog = new URL(gogCatalogUrl(Q({ preset: 'pop', term: 'witcher' }), 0, 24) as string).searchParams
    expect(gog.get('query')).toBe('like:witcher')
    expect(new URL(gogCatalogUrl(Q(), 0, 24) as string).searchParams.get('query')).toBeNull()
    const free = await fetchExplore(fakeHttp(allRoute), Q({ preset: 'free', store: 'epic', term: 'free' }), NOW)
    expect(free.items.map((i) => i.name)).toEqual(['Free Now'])
    const none = await fetchExplore(fakeHttp(allRoute), Q({ preset: 'free', store: 'epic', term: 'zelda' }), NOW)
    expect(none.items).toEqual([])
  })

  it('a pesquisa tem cache própria', async () => {
    const http = fakeHttp(allRoute)
    const svc = new ExploreService({ db, http, now: () => NOW * 1000, keys: () => ({ ggdeals: null }), changed: () => undefined })
    await svc.page(Q({ preset: 'pop' }))
    await svc.page(Q({ preset: 'pop', term: 'chrono' }))
    await svc.page(Q({ preset: 'pop', term: 'Chrono' }))
    const steamCalls = http.calls.filter((c) => c.includes('store.steampowered.com/search'))
    expect(steamCalls).toHaveLength(2)
    expect(new URL(steamCalls[1]).searchParams.get('term')).toBe('chrono')
  })

  it('pedido da interface validado', () => {
    expect(readExploreQuery({ ...Q(), genre: 'rpg', page: 3 })).toEqual({ ...Q(), genre: 'rpg', page: 3 })
    expect(() => readExploreQuery({ ...Q(), preset: 'x' })).toThrow()
    expect(() => readExploreQuery({ ...Q(), page: -1 })).toThrow()
    expect(() => readExploreQuery({ ...Q(), page: 1.5 })).toThrow()
    expect(() => readExploreQuery({ ...Q(), store: 'ubisoft' })).toThrow()
    // a pesquisa: espaços a mais saem, vazio é sem pesquisa, no máximo 80 letras
    expect(readExploreQuery({ ...Q(), term: '  hollow   knight ' })).toEqual({ ...Q(), term: 'hollow knight' })
    expect(readExploreQuery({ ...Q(), term: '   ' })).toEqual(Q())
    expect(readExploreQuery({ ...Q(), term: 'x'.repeat(200) }).term).toHaveLength(80)
    expect(() => readExploreQuery({ ...Q(), term: 42 })).toThrow()
  })
})

describe('Explorar: página com preços', () => {
  it('preço mais baixo entre lojas e keys, "Já tens", juntar lojas repetidas e filtros locais', async () => {
    // a Allkeyshop já viu o Chrono Reach a 14,50 € na Kinguin
    const parts = readCachedParts(db, 'app:100')
    parts.allkeyshop = {
      at: NOW, id: 1, name: 'chrono-reach', lowOfficial: null, lowKeys: null,
      offers: [{ merchant: 'Kinguin', official: false, edition: null, region: 'EU', price: 14.5, voucher: null, seen: NOW }]
    }
    writeCachedParts(db, 'app:100', parts)
    let changed = 0
    const http = fakeHttp(allRoute)
    const svc = new ExploreService({ db, http, now: () => NOW * 1000, keys: () => ({ ggdeals: null }), changed: () => changed++ })
    const page = await svc.page(Q())
    const chrono = page.items.find((i) => i.name === 'Chrono Reach')
    // a Steam e a GOG têm o mesmo jogo: um só cartão, com as duas lojas; a oficial mais barata é a GOG
    expect(page.items.filter((i) => i.name === 'Chrono Reach')).toHaveLength(1)
    expect(chrono).toMatchObject({ stores: ['steam', 'gog'], official: { price: 19.99, shop: 'GOG' }, best: { price: 14.5, shop: 'Kinguin', kind: 'keys' }, deck: 'verificado' })
    expect(page.items.find((i) => i.name === 'Rust & Bones™')).toMatchObject({ owned: true, best: { shop: 'Steam', price: 19.99 } })
    expect(page.items.find((i) => i.name === 'Old Classic')?.best).toMatchObject({ shop: 'GOG', price: 2.49, cut: 75 })
    expect(svc.urlOf('gog:1300')).toBe('https://www.gog.com/pt/game/old_classic')
    expect(svc.urlOf('steam:999')).toBeNull()

    const notOwned = await svc.page(Q({ notOwned: true }))
    expect(notOwned.items.some((i) => i.owned)).toBe(false)
    const cheap = await svc.page(Q({ sort: 'price' }))
    const prices = cheap.items.map((i) => (i.free ? 0 : i.best?.price ?? Infinity))
    expect(prices).toEqual([...prices].sort((a, b) => a - b))
    const pre = await svc.page(Q({ preset: 'pre' }))
    expect(pre.items.every((i) => i.preorder)).toBe(true)
    // a mesma página não volta a ser pedida às lojas (fica 6 h)
    const before = http.calls.filter((c) => c.includes('search/results')).length
    await svc.page(Q())
    expect(http.calls.filter((c) => c.includes('search/results')).length).toBe(before)
  })
})
