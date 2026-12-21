import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type { Fetch } from '../accounts/types'
import { SteamKeyError, SteamPrivateProfileError, type SteamApi } from '../steam/api'
import { cachedSubjectPrices, setSteamPart, subjectPrices, PRICES_TTL_SEC, type PriceKeys } from '../store/prices'
import type { BestPrice, DiscoverView, PriceOffer, PriceSourceId, PromoView, StoreSearchResult, WishlistStatus } from '../../shared/api'
import { fetchSpecials, fetchStoreItems, searchStore, type StoreItem, type StoreSpecial } from './steamStore'
import {
  checkPriceAlerts,
  isOwned,
  listWishlist,
  mergeSteamWishlist,
  ownedIndex,
  setStoreInfo,
  subjectOf,
  wishlistSync,
  wishlistView,
  type PriceAlert
} from './wishlist'

/**
 * Descobrir: junta a lista de desejos (Steam + juntados na app), as promoções da Steam e os preços de cada jogo.
 * Tudo guardado com 6 horas de validade; a interface lê o que está guardado e a atualização corre em segundo plano.
 */

export const DISCOVER_TTL_SEC = PRICES_TTL_SEC
/** quantos jogos da lista têm os preços das lojas de keys atualizados de cada vez (os mais recentes primeiro) */
export const MAX_PRICED_WISHLIST = 200
/** a Allkeyshop pediu para esperar: volta-se a tentar o resto da lista daqui a 15 min */
const RETRY_AFTER_LIMIT_SEC = 15 * 60
/** promoções mostradas e com o mínimo histórico procurado */
export const MAX_PROMOS = 12

export interface DiscoverDeps {
  db: Db
  http: Fetch
  keys: PriceKeys
  nowSec: number
  /** acesso à Steam com chave (lista de desejos); null sem chave ou sem conta */
  steam: { api: SteamApi; steamId: string } | null
  /** porque não há acesso à Steam */
  noSteam?: 'sem-chave' | 'sem-conta'
  log?: (msg: string) => void
}

interface PromoCache {
  at: number
  items: StoreSpecial[]
}

export function readPromos(db: Db): PromoCache | null {
  const raw = repo.getSyncState(db, 'promos_json')
  if (!raw) return null
  try {
    const p = JSON.parse(raw) as PromoCache
    return p && typeof p.at === 'number' && Array.isArray(p.items) ? p : null
  } catch {
    return null
  }
}

const due = (at: number | null, nowSec: number, force?: boolean): boolean => force === true || at === null || nowSec - at >= DISCOVER_TTL_SEC || at > nowSec

const numState = (db: Db, key: string): number | null => {
  const n = Number(repo.getSyncState(db, key))
  return Number.isFinite(n) && n > 0 ? n : null
}

/** nome curto da loja (as linhas do GG.deals trazem uma explicação entre parênteses) */
export const shopName = (o: PriceOffer): string => (o.via === 'ggdeals' ? 'GG.deals' : o.shop)

/**
 * O preço mais baixo agora: o da Steam ou, quando outra loja (oficial ou de keys) está mais barata na mesma moeda,
 * o dessa loja. O desconto conta sempre face ao preço normal da Steam.
 */
export function bestPrice(steam: { price: number; regular: number | null; currency: string } | null, other: PriceOffer | null): BestPrice | null {
  const cutOf = (price: number, currency: string): number => {
    const regular = steam && steam.currency === currency ? steam.regular : null
    return regular && regular > 0 && price < regular ? Math.round((1 - price / regular) * 100) : 0
  }
  const cheaper = other && (!steam || (other.currency === steam.currency && other.price < steam.price - 0.009))
  if (other && cheaper) return { price: other.price, currency: other.currency, shop: shopName(other), kind: other.kind, cut: cutOf(other.price, other.currency) }
  if (!steam) return null
  return { price: steam.price, currency: steam.currency, shop: 'Steam', kind: 'oficial', cut: cutOf(steam.price, steam.currency) }
}

function promoView(db: Db, s: StoreSpecial, keys: Record<PriceSourceId, boolean>, owned: ReturnType<typeof ownedIndex>, wish: Map<number, number>): PromoView {
  const cached = cachedSubjectPrices(db, { appId: s.appId, title: s.name }, keys)
  const low = cached.historyLow
  const historyLow = low && low.currency === s.price.currency ? low.price : null
  const steam = { price: s.price.final, regular: s.price.initial, currency: s.price.currency }
  return {
    appId: s.appId,
    name: s.name,
    imageUrl: s.imageUrl,
    price: s.price.final,
    regular: s.price.initial,
    cut: s.price.cut,
    currency: s.price.currency,
    endsAt: s.endsAt,
    owned: isOwned(owned, s.appId, s.name),
    wishlistId: wish.get(s.appId) ?? null,
    historyLow,
    atHistoryLow: historyLow !== null && s.price.final <= historyLow + 0.009,
    best: bestPrice(steam, cached.cheapest) as BestPrice
  }
}

export function discoverView(db: Db, keys: Record<PriceSourceId, boolean>, refreshing = false): DiscoverView {
  const owned = ownedIndex(db)
  const wishlist = wishlistView(db, keys)
  const wish = new Map(wishlist.filter((w) => w.appId !== null).map((w) => [w.appId as number, w.id]))
  const promoCache = readPromos(db)
  const promos = (promoCache?.items ?? []).slice(0, MAX_PROMOS).map((s) => promoView(db, s, keys, owned, wish))

  // destaque: a maior promoção oficial da lista de desejos; sem nenhuma, a maior promoção que o jogador não tem
  let featured: DiscoverView['featured'] = null
  const onSale = wishlist
    .filter((w) => !w.owned && w.official && w.official.cut > 0 && w.official.regular !== null && w.appId !== null)
    .sort((a, b) => (b.official?.cut ?? 0) - (a.official?.cut ?? 0))[0]
  if (onSale && onSale.official) {
    const promo = promos.find((p) => p.appId === onSale.appId)
    const low = onSale.historyLow
    featured = {
      promo: promo ?? {
        appId: onSale.appId as number,
        name: onSale.title,
        imageUrl: onSale.imageUrl,
        price: onSale.official.price,
        regular: onSale.official.regular as number,
        cut: onSale.official.cut,
        currency: onSale.official.currency,
        endsAt: null,
        owned: false,
        wishlistId: onSale.id,
        historyLow: low && low.currency === onSale.official.currency ? low.price : null,
        atHistoryLow: !!low && low.currency === onSale.official.currency && onSale.official.price <= low.price + 0.009,
        best: bestPrice({ price: onSale.official.price, regular: onSale.official.regular, currency: onSale.official.currency }, onSale.best) as BestPrice
      },
      keyshop: onSale.keyshop,
      inWishlist: true
    }
  } else {
    const top = promos.filter((p) => !p.owned).sort((a, b) => b.cut - a.cut)[0]
    if (top) {
      featured = {
        promo: top,
        keyshop: cachedSubjectPrices(db, { appId: top.appId, title: top.name }, keys).keyshop,
        inWishlist: top.wishlistId !== null
      }
    }
  }

  const sync = wishlistSync(db)
  const STATUSES: WishlistStatus[] = ['ok', 'sem-chave', 'sem-conta', 'privada', 'offline']
  return {
    featured,
    wishlist,
    wishlistStatus: STATUSES.includes(sync.status as WishlistStatus) ? (sync.status as WishlistStatus) : 'sem-chave',
    wishlistSyncedAt: sync.at,
    promos,
    promosAt: promoCache?.at ?? null,
    refreshing
  }
}

/** Importa a lista da Steam (se houver chave e conta). Nunca lança: guarda o estado. */
async function importSteamWishlist(d: DiscoverDeps, force: boolean): Promise<void> {
  const { db, nowSec } = d
  if (!d.steam || !d.steam.api.wishlist) {
    repo.setSyncState(db, 'wishlist_status', d.noSteam ?? 'sem-chave')
    return
  }
  if (!due(numState(db, 'wishlist_synced_at'), nowSec, force) && repo.getSyncState(db, 'wishlist_status') === 'ok') return
  try {
    const items = await d.steam.api.wishlist(d.steam.steamId)
    mergeSteamWishlist(db, items, nowSec)
    repo.setSyncState(db, 'wishlist_status', 'ok')
    repo.setSyncState(db, 'wishlist_synced_at', String(nowSec))
  } catch (e) {
    const status: WishlistStatus = e instanceof SteamPrivateProfileError ? 'privada' : e instanceof SteamKeyError ? 'sem-chave' : 'offline'
    repo.setSyncState(db, 'wishlist_status', status)
    d.log?.(`Lista de desejos da Steam: ${status}`)
  }
}

/** Nome, imagem e preço da Steam dos jogos da lista com appid (um pedido para 50 jogos). */
async function refreshStoreInfo(d: DiscoverDeps, force: boolean): Promise<void> {
  const { db, nowSec } = d
  const rows = listWishlist(db, { withHidden: false }).filter((r) => r.appId !== null)
  const unnamed = rows.some((r) => r.title === `App ${r.appId}`)
  if (rows.length === 0 || (!unnamed && !due(numState(db, 'wishlist_store_at'), nowSec, force))) return
  const items: StoreItem[] = await fetchStoreItems(d.http, rows.map((r) => r.appId as number))
  for (const it of items) {
    setStoreInfo(db, it.appId, { name: it.name, imageUrl: it.imageUrl })
    setSteamPart(db, { appId: it.appId, title: it.name }, it.price ? { ...it.price } : null, nowSec, it.soon ?? null)
  }
  // um lote que falhou volta a ser pedido na próxima vez, em vez de ficar 6 h sem preço
  if (items.length > 0 && items.length >= rows.length) repo.setSyncState(db, 'wishlist_store_at', String(nowSec))
}

async function refreshPromos(d: DiscoverDeps, force: boolean): Promise<void> {
  const { db, nowSec } = d
  if (!due(readPromos(db)?.at ?? null, nowSec, force)) return
  try {
    const items = await fetchSpecials(d.http)
    if (items.length === 0) return
    repo.setSyncState(db, 'promos_json', JSON.stringify({ at: nowSec, items: items.slice(0, 40) } satisfies PromoCache))
    for (const s of items.slice(0, MAX_PROMOS)) setSteamPart(db, { appId: s.appId, title: s.name }, { ...s.price }, nowSec)
  } catch (e) {
    d.log?.(`Promoções da Steam: ${String(e)}`)
  }
}

/** passou a validade (6 h) desde a última atualização completa da Descobrir */
export const discoverDue = (db: Db, nowSec: number): boolean => due(numState(db, 'discover_at'), nowSec)

let running: Promise<PriceAlert[]> | null = null
export const discoverRefreshing = (): boolean => running !== null

/**
 * Atualiza a Descobrir: lista da Steam, nomes e preços da Steam, promoções e, um jogo de cada vez, os preços
 * das lojas de keys e os mínimos (Allkeyshop, GG.deals). Devolve os alertas de preço novos. Um só de cada vez.
 */
export function refreshDiscover(d: DiscoverDeps, opts: { force?: boolean } = {}): Promise<PriceAlert[]> {
  if (running) return running
  running = (async () => {
    const force = opts.force === true
    await importSteamWishlist(d, force)
    try {
      await refreshStoreInfo(d, force)
    } catch (e) {
      d.log?.(`Loja da Steam: ${String(e)}`)
    }
    await refreshPromos(d, force)

    const owned = ownedIndex(d.db)
    const subjects = [
      ...listWishlist(d.db).slice(0, MAX_PRICED_WISHLIST).map((r) => ({ s: subjectOf(r), wish: true })),
      ...(readPromos(d.db)?.items ?? [])
        .slice(0, MAX_PROMOS)
        .filter((p) => !isOwned(owned, p.appId, p.name))
        .map((p) => ({ s: { appId: p.appId, title: p.name }, wish: false }))
    ]
    const seen = new Set<string>()
    let limited = false
    for (const { s, wish } of subjects) {
      const k = s.appId !== null ? `a${s.appId}` : `t${s.title}`
      if (seen.has(k)) continue
      seen.add(k)
      // a Steam já veio no pedido de 50 de uma vez; jogos sem appid só têm Allkeyshop e GG.deals
      const v = await subjectPrices(d.db, s, {
        http: d.http,
        keys: d.keys,
        nowSec: d.nowSec,
        refresh: force,
        only: wish ? ['allkeyshop', 'ggdeals'] : ['allkeyshop']
      })
      // a Allkeyshop pediu para esperar: o resto fica para daqui a 15 min (os já lidos ficam guardados 6 h)
      if (v.problems.some((p) => p.kind === 'limite')) { limited = true; break }
    }
    repo.setSyncState(d.db, 'discover_at', String(limited ? d.nowSec - DISCOVER_TTL_SEC + RETRY_AFTER_LIMIT_SEC : d.nowSec))
    return checkPriceAlerts(d.db, { ggdeals: !!d.keys.ggdeals })
  })().finally(() => {
    running = null
  })
  return running
}

/** Pesquisa na Steam, marcando o que já tem e o que já está na lista, com o preço mais baixo que já se conhece. */
export async function searchForWishlist(db: Db, http: Fetch, term: string, keys: Record<PriceSourceId, boolean> = { ggdeals: false }): Promise<StoreSearchResult[]> {
  const items = await searchStore(http, term)
  const owned = ownedIndex(db)
  const wish = new Map(listWishlist(db, { withHidden: true }).filter((r) => r.appId !== null && !r.hidden).map((r) => [r.appId as number, r.id]))
  return items.map((it) => ({
    appId: it.appId,
    name: it.name,
    imageUrl: it.imageUrl,
    price: it.price?.final ?? null,
    best: it.price
      ? bestPrice({ price: it.price.final, regular: it.price.initial, currency: it.price.currency }, cachedSubjectPrices(db, { appId: it.appId, title: it.name }, keys).cheapest)
      : null,
    owned: isOwned(owned, it.appId, it.name),
    wishlistId: wish.get(it.appId) ?? null
  }))
}
