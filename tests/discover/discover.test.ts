import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import type { Fetch } from '../../src/main/accounts/types'
import { SteamPrivateProfileError, type SteamApi } from '../../src/main/steam/api'
import { resetPriceLimits } from '../../src/main/store/prices'
import { parseSearch, parseSpecials, parseStoreItems, steamImage } from '../../src/main/discover/steamStore'
import {
  addWishlistItem,
  checkPriceAlerts,
  listWishlist,
  mergeSteamWishlist,
  removeWishlistItem,
  setWishlistTarget,
  wishlistView
} from '../../src/main/discover/wishlist'
import { bestPrice, discoverDue, discoverView, refreshDiscover, searchForWishlist } from '../../src/main/discover/discover'
import { readCachedParts, writeCachedParts } from '../../src/main/store/prices'
import type { PriceOffer } from '../../src/shared/api'

const NOW = 2_000_000_000
const IMG = (id: number): string => `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`

const SPECIALS = {
  specials: {
    items: [
      { id: 100, type: 0, name: 'Chrono Reach', discounted: true, discount_percent: 60, original_price: 5999, final_price: 2399, currency: 'EUR', header_image: IMG(100), discount_expiration: NOW + 86400 },
      { id: 100, type: 0, name: 'Chrono Reach', discounted: true, discount_percent: 60, original_price: 5999, final_price: 2399, currency: 'EUR' },
      { id: 200, type: 1, name: 'Pacote', discounted: true, discount_percent: 50, original_price: 1000, final_price: 500 },
      { id: 300, type: 0, name: 'Sem desconto', discounted: false, discount_percent: 0, original_price: 1000, final_price: 1000 },
      { id: 400, type: 0, name: 'Owned Game', discounted: true, discount_percent: 75, original_price: 3999, final_price: 999, currency: 'EUR', header_image: 'http://mau.example/x.jpg' }
    ]
  }
}

const ITEMS = (ids: number[]) => ({
  response: {
    store_items: ids.map((id) => ({
      appid: id,
      success: 1,
      name: id === 100 ? 'Chrono Reach' : `Jogo ${id}`,
      assets: id === 100 ? { asset_url_format: 'steam/apps/100/${FILENAME}', header: 'header.jpg' } : {},
      best_purchase_option: id === 100 ? { final_price_in_cents: '2399', original_price_in_cents: '5999', discount_pct: 60 } : { final_price_in_cents: '1999' }
    }))
  }
})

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

const steamRoute: Route = (url) => {
  if (url.includes('featuredcategories')) return { json: SPECIALS }
  if (url.includes('IStoreBrowseService/GetItems')) {
    const input = JSON.parse(new URL(url).searchParams.get('input_json') ?? '{}') as { ids: { appid: number }[] }
    return { json: ITEMS(input.ids.map((i) => i.appid)) }
  }
  // Allkeyshop e GG.deals: sem resposta (sem internet para essas lojas)
  return undefined
}

function fakeSteam(wishlist: SteamApi['wishlist']): { api: SteamApi; steamId: string } {
  const no = async (): Promise<never> => { throw new Error('não usado') }
  return { api: { ownedGames: no, schema: no, playerAchievements: no, globalPercentages: no, playerSummary: no, wishlist }, steamId: '765' }
}

let db: Db
beforeEach(() => {
  resetPriceLimits()
  db = openDatabase(':memory:')
  const owned = repo.upsertGame(db, { name: 'Owned Game', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, owned, { platform: 'steam', platformGameId: '400', installDir: null })
})

describe('loja da Steam', () => {
  it('promoções: só jogos com desconto, sem repetidos, preços em euros', () => {
    const s = parseSpecials(SPECIALS)
    expect(s.map((x) => x.appId)).toEqual([100, 400])
    expect(s[0]).toEqual({ appId: 100, name: 'Chrono Reach', imageUrl: IMG(100), price: { final: 23.99, initial: 59.99, cut: 60, currency: 'EUR' }, endsAt: NOW + 86400 })
    // imagem fora da Steam não passa
    expect(s[1].imageUrl).toBeNull()
  })

  it('GetItems: nome, imagem (com recurso) e preço; gratuitos sem preço', () => {
    const items = parseStoreItems({
      response: {
        store_items: [
          ...ITEMS([100, 7]).response.store_items,
          { appid: 8, success: 1, name: 'Grátis', is_free: true, best_purchase_option: {} },
          { appid: 9, success: 2, name: 'Falhou' }
        ]
      }
    })
    expect(items).toEqual([
      { appId: 100, name: 'Chrono Reach', imageUrl: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/100/header.jpg', price: { final: 23.99, initial: 59.99, cut: 60, currency: 'EUR' }, deck: null, soon: null },
      { appId: 7, name: 'Jogo 7', imageUrl: IMG(7), price: { final: 19.99, initial: 19.99, cut: 0, currency: 'EUR' }, deck: null, soon: null },
      { appId: 8, name: 'Grátis', imageUrl: IMG(8), price: null, deck: null, soon: null }
    ])
  })

  it('pesquisa: só aplicações, no máximo 10', () => {
    const items = Array.from({ length: 12 }, (_, i) => ({ type: 'app', id: i + 1, name: `J${i + 1}`, tiny_image: IMG(i + 1), price: { currency: 'EUR', initial: 2000, final: 1000 } }))
    const r = parseSearch({ items: [{ type: 'sub', id: 99, name: 'Pacote' }, ...items] })
    expect(r).toHaveLength(10)
    expect(r[0]).toEqual({ appId: 1, name: 'J1', imageUrl: IMG(1), price: { final: 10, initial: 20, cut: 50, currency: 'EUR' } })
  })

  it('imagens só https da Steam', () => {
    expect(steamImage('https://cdn.akamai.steamstatic.com/a.jpg')).toBe('https://cdn.akamai.steamstatic.com/a.jpg')
    expect(steamImage('http://cdn.akamai.steamstatic.com/a.jpg')).toBeNull()
    expect(steamImage('https://steamstatic.com.mau.pt/a.jpg')).toBeNull()
    expect(steamImage(42)).toBeNull()
  })
})

describe('lista de desejos', () => {
  it('importa a da Steam, apaga o que saiu de lá e nunca desfaz um "tirar"', () => {
    addWishlistItem(db, { appId: 5, title: 'Juntado', imageUrl: null, source: 'app', addedAt: NOW })
    mergeSteamWishlist(db, [{ appId: 1, addedAt: NOW - 10 }, { appId: 2, addedAt: NOW - 5 }], NOW)
    expect(listWishlist(db).map((r) => [r.appId, r.source, r.title])).toEqual(
      expect.arrayContaining([[1, 'steam', 'App 1'], [2, 'steam', 'App 2'], [5, 'app', 'Juntado']])
    )
    const two = listWishlist(db).find((r) => r.appId === 2)!
    removeWishlistItem(db, two.id)
    mergeSteamWishlist(db, [{ appId: 2, addedAt: NOW - 5 }], NOW + 1)
    // o 1 saiu da lista da Steam; o 2 continua tirado; o juntado à mão fica
    expect(listWishlist(db).map((r) => r.appId).sort()).toEqual([5])
    // juntar à mão volta a mostrar
    addWishlistItem(db, { appId: 2, title: 'Dois', imageUrl: null, source: 'app', addedAt: NOW + 2 })
    expect(listWishlist(db).map((r) => r.appId).sort()).toEqual([2, 5])
  })

  it('alerta uma vez no alvo, outra só se descer mais, e volta a armar quando sobe', () => {
    const id = addWishlistItem(db, { appId: 100, title: 'Chrono Reach', imageUrl: null, source: 'app', addedAt: NOW })
    const price = (p: number): void => {
      db.prepare('DELETE FROM price_cache').run()
      // a Steam escrita como parte do preço guardado
      db.prepare('INSERT INTO price_cache (key, json) VALUES (?, ?)').run(
        'app:100',
        JSON.stringify({ steam: { at: NOW, price: { final: p, initial: 59.99, cut: 0, currency: 'EUR' } } })
      )
    }
    const keys = { ggdeals: false }
    setWishlistTarget(db, id, 25)
    price(30)
    expect(checkPriceAlerts(db, keys)).toEqual([])
    price(23.99)
    expect(checkPriceAlerts(db, keys).map((a) => a.price)).toEqual([23.99])
    expect(checkPriceAlerts(db, keys)).toEqual([])
    price(19.99)
    expect(checkPriceAlerts(db, keys).map((a) => a.price)).toEqual([19.99])
    price(30)
    expect(checkPriceAlerts(db, keys)).toEqual([])
    price(24)
    expect(checkPriceAlerts(db, keys).map((a) => a.price)).toEqual([24])
    expect(wishlistView(db, keys)[0]).toMatchObject({ atTarget: true, target: 25 })
  })
})

describe('refreshDiscover', () => {
  it('importa a lista, lê nomes e preços da Steam, guarda as promoções e escolhe o destaque', async () => {
    const http = fakeHttp(steamRoute)
    const steam = fakeSteam(async () => [{ appId: 100, addedAt: NOW - 100 }, { appId: 7, addedAt: NOW - 50 }])
    expect(discoverDue(db, NOW)).toBe(true)
    await refreshDiscover({ db, http, keys: { ggdeals: null }, nowSec: NOW, steam })
    expect(discoverDue(db, NOW + 60)).toBe(false)
    const v = discoverView(db, { ggdeals: false })
    expect(v.wishlistStatus).toBe('ok')
    expect(v.wishlist.map((w) => [w.appId, w.title])).toEqual(expect.arrayContaining([[100, 'Chrono Reach'], [7, 'Jogo 7']]))
    expect(v.wishlist.find((w) => w.appId === 100)?.official).toMatchObject({ price: 23.99, cut: 60 })
    expect(v.promos.map((p) => [p.appId, p.owned, p.wishlistId !== null])).toEqual([[100, false, true], [400, true, false]])
    // o destaque é a maior promoção da lista de desejos
    expect(v.featured).toMatchObject({ inWishlist: true, promo: { appId: 100, cut: 60, price: 23.99 } })
    // GetItems num só pedido para os dois jogos da lista
    expect(http.calls.filter((c) => c.includes('GetItems'))).toHaveLength(1)
  })

  it('sem chave da Steam ainda mostra as promoções; lista privada fica marcada', async () => {
    const http = fakeHttp(steamRoute)
    await refreshDiscover({ db, http, keys: { ggdeals: null }, nowSec: NOW, steam: null, noSteam: 'sem-chave' })
    let v = discoverView(db, { ggdeals: false })
    expect(v.wishlistStatus).toBe('sem-chave')
    expect(v.promos).toHaveLength(2)
    // sem nada na lista, o destaque é a maior promoção que não tem
    expect(v.featured?.promo.appId).toBe(100)

    await refreshDiscover(
      { db, http, keys: { ggdeals: null }, nowSec: NOW + 1, steam: fakeSteam(async () => { throw new SteamPrivateProfileError() }) },
      { force: true }
    )
    v = discoverView(db, { ggdeals: false })
    expect(v.wishlistStatus).toBe('privada')
  })

  it('dá os alertas de preço no fim', async () => {
    const http = fakeHttp(steamRoute)
    const id = addWishlistItem(db, { appId: 100, title: 'Chrono Reach', imageUrl: null, source: 'app', addedAt: NOW })
    setWishlistTarget(db, id, 25)
    const alerts = await refreshDiscover({ db, http, keys: { ggdeals: null }, nowSec: NOW, steam: null, noSteam: 'sem-chave' })
    expect(alerts).toEqual([expect.objectContaining({ id, title: 'Chrono Reach', price: 23.99, target: 25 })])
  })

  it('a Allkeyshop pede para esperar: tenta o resto daqui a 15 min, não 6 h', async () => {
    const http = fakeHttp((url) => (url.includes('allkeyshop.com') ? { status: 429 } : steamRoute(url)))
    addWishlistItem(db, { appId: 100, title: 'Chrono Reach', imageUrl: null, source: 'app', addedAt: NOW })
    await refreshDiscover({ db, http, keys: { ggdeals: null }, nowSec: NOW, steam: null, noSteam: 'sem-chave' })
    expect(discoverDue(db, NOW + 60)).toBe(false)
    expect(discoverDue(db, NOW + 15 * 60)).toBe(true)
  })

  it('jogos por lançar: dizem que ainda não saíram, com a data da Steam', async () => {
    const http = fakeHttp((url) => {
      if (url.includes('IStoreBrowseService/GetItems')) {
        return {
          json: {
            response: {
              store_items: [
                { appid: 50, success: 1, name: 'Wyldheart', release: { is_coming_soon: true, coming_soon_display: 'date_month', steam_release_date: 1803945600 } },
                { appid: 51, success: 1, name: 'Aftergods', release: { is_coming_soon: true, coming_soon_display: 'text_tba' } },
                { appid: 52, success: 1, name: 'Já saiu', best_purchase_option: { final_price_in_cents: '999' } }
              ]
            }
          }
        }
      }
      return steamRoute(url)
    })
    for (const appId of [50, 51, 52]) addWishlistItem(db, { appId, title: `J${appId}`, imageUrl: null, source: 'app', addedAt: NOW })
    await refreshDiscover({ db, http, keys: { ggdeals: null }, nowSec: NOW, steam: null, noSteam: 'sem-chave' })
    const w = discoverView(db, { ggdeals: false }).wishlist
    expect(w.find((x) => x.appId === 50)).toMatchObject({ official: null, soon: { date: 'mar 2027' } })
    expect(w.find((x) => x.appId === 51)).toMatchObject({ official: null, soon: { date: null } })
    expect(w.find((x) => x.appId === 52)).toMatchObject({ official: { price: 9.99 }, soon: null })
  })

  it('pesquisa marca o que já tem e o que já está na lista', async () => {
    addWishlistItem(db, { appId: 1, title: 'J1', imageUrl: null, source: 'app', addedAt: NOW })
    const http = fakeHttp((url) => (url.includes('storesearch') ? { json: { items: [{ type: 'app', id: 1, name: 'J1' }, { type: 'app', id: 400, name: 'Owned Game' }, { type: 'app', id: 3, name: 'J3' }] } } : undefined))
    const r = await searchForWishlist(db, http, 'jo')
    expect(r.map((x) => [x.appId, x.owned, x.wishlistId !== null])).toEqual([[1, false, true], [400, true, false], [3, false, false]])
  })
})

describe('preço mais baixo', () => {
  const offer = (o: Partial<PriceOffer>): PriceOffer => ({ shop: 'Kinguin', kind: 'keys', price: 10, regular: null, cut: 0, voucher: null, url: 'https://x', currency: 'EUR', ...o })

  it('escolhe a loja mais barata e conta o desconto face ao preço normal da Steam', () => {
    const steam = { price: 38.99, regular: 59.99, currency: 'EUR' }
    expect(bestPrice(steam, offer({ price: 29.61 }))).toEqual({ price: 29.61, currency: 'EUR', shop: 'Kinguin', kind: 'keys', cut: 51 })
    // mais cara, ou noutra moeda, fica a Steam
    expect(bestPrice(steam, offer({ price: 40 }))).toEqual({ price: 38.99, currency: 'EUR', shop: 'Steam', kind: 'oficial', cut: 35 })
    expect(bestPrice(steam, offer({ price: 5, currency: 'USD' }))?.shop).toBe('Steam')
    // o GG.deals aparece com o nome curto
    expect(bestPrice(steam, offer({ shop: 'GG.deals (melhor oferta)', via: 'ggdeals', price: 20 }))?.shop).toBe('GG.deals')
    // sem Steam, vale a outra loja; sem nada, não há preço
    expect(bestPrice(null, offer({ price: 7 }))).toMatchObject({ price: 7, cut: 0 })
    expect(bestPrice(null, null)).toBeNull()
  })

  it('as promoções e a pesquisa usam os preços das keys já guardados', async () => {
    const http = fakeHttp(steamRoute)
    await refreshDiscover({ db, http, keys: { ggdeals: null }, nowSec: NOW, steam: null, noSteam: 'sem-chave' })
    // a Allkeyshop viu o Chrono Reach a 19,40 € na Kinguin
    const parts = readCachedParts(db, 'app:100')
    parts.allkeyshop = {
      at: NOW, id: 1, name: 'chrono-reach', lowOfficial: null, lowKeys: null,
      offers: [{ merchant: 'Kinguin', official: false, edition: null, region: 'EU', price: 19.4, voucher: null, seen: NOW }]
    }
    writeCachedParts(db, 'app:100', parts)
    const v = discoverView(db, { ggdeals: false })
    expect(v.promos.find((p) => p.appId === 100)?.best).toEqual({ price: 19.4, currency: 'EUR', shop: 'Kinguin', kind: 'keys', cut: 68 })
    expect(v.featured?.promo.best.shop).toBe('Kinguin')
    // a outra promoção não tem keys guardadas: fica a Steam
    expect(v.promos.find((p) => p.appId === 400)?.best).toMatchObject({ shop: 'Steam', price: 9.99 })

    const search = fakeHttp((url) => (url.includes('storesearch') ? { json: { items: [{ type: 'app', id: 100, name: 'Chrono Reach', price: { currency: 'EUR', initial: 5999, final: 2399 } }, { type: 'app', id: 3, name: 'J3' }] } } : undefined))
    const r = await searchForWishlist(db, search, 'chrono')
    expect(r.map((x) => [x.appId, x.price, x.best?.price ?? null, x.best?.shop ?? null])).toEqual([[100, 23.99, 19.4, 'Kinguin'], [3, null, null, null]])
  })
})
