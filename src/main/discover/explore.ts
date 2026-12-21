import type { Db } from '../db/database'
import type { Fetch } from '../accounts/types'
import { aksNorm } from '../store/allkeyshop'
import { cachedSubjectPrices, subjectPrices, PRICES_TTL_SEC, type PriceKeys } from '../store/prices'
import type {
  ExploreGenre,
  ExploreItem,
  ExplorePage,
  ExplorePreset,
  ExploreQuery,
  ExploreSort,
  ExploreStore,
  PriceSourceId
} from '../../shared/api'
import { bestPrice } from './discover'
import { fetchStoreItems, steamAppUrl, STORE_CC } from './steamStore'
import { isOwned, listWishlist, ownedIndex } from './wishlist'

/**
 * Descobrir › Explorar: o catálogo das lojas às páginas, com as predefinições da Allkeyshop (Populares, Novidades,
 * Em breve, Steam Deck, Até 5 €, Até 10 €, Grátis, Mais…). A Allkeyshop não tem uma lista pública com filtros, por
 * isso a lista vem das lojas: a pesquisa da loja Steam, o catálogo da GOG e os jogos grátis da Epic. A Allkeyshop
 * entra no preço: cada cartão mostra o mais barato entre a loja e as keys. As páginas ficam 6 h em memória; os
 * preços das keys pedem-se só para os jogos que foram mostrados, um de cada vez, e também ficam 6 h guardados.
 */

export const EXPLORE_PAGE = 24
/** na mistura das lojas, quantos jogos da GOG entram em cada página */
const GOG_IN_MIX = 8
export const MAX_EXPLORE_PAGE = 40
const PAGE_TTL_MS = PRICES_TTL_SEC * 1000
const MAX_CACHED_PAGES = 200

export const EXPLORE_PRESETS: ExplorePreset[] = ['promo', 'pop', 'new', 'soon', 'deckv', 'deckp', 'u5', 'u10', 'free', 'pre', 'low']
export const EXPLORE_STORES: ExploreStore[] = ['all', 'steam', 'epic', 'gog']
export const EXPLORE_SORTS: ExploreSort[] = ['pop', 'cut', 'price', 'date']
export const EXPLORE_GENRES: ExploreGenre[] = ['acao', 'aventura', 'rpg', 'estrategia', 'indie', 'corrida', 'desporto', 'simulacao']
/** tamanho máximo do texto da pesquisa */
export const MAX_EXPLORE_TERM = 80
const termOf = (q: ExploreQuery): string => (q.term ?? '').trim()

type StoreId = 'steam' | 'epic' | 'gog'

/** Um jogo como a loja o deu, antes dos preços das keys. */
export interface RawItem {
  store: StoreId
  id: string
  appId: number | null
  name: string
  imageUrl: string | null
  url: string
  released: string | null
  /** segundos; para ordenar por data quando a loja a dá */
  releasedAt: number | null
  soon: boolean
  isNew: boolean
  deck: 'verificado' | 'jogavel' | null
  free: boolean
  price: { final: number; initial: number; cut: number; currency: string } | null
}

export interface RawPage {
  items: RawItem[]
  total: number
  hasMore: boolean
}

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Json) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const num = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', trade: '™', reg: '®', copy: '©' }
export function decodeHtml(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
}

/** "59,99€", "€59.99", "59.99 €" → 59.99 */
export function parseMoney(s: string | null | undefined): number | null {
  if (!s) return null
  const m = /(\d+(?:[.\s]\d{3})*(?:[,.]\d{1,2})?)/.exec(s.replace(/\u00a0/g, ' '))
  if (!m) return null
  let t = m[1].replace(/\s/g, '')
  // "1.299,99" → 1299.99; "59,99" → 59.99; "59.99" → 59.99
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.')
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

// ---------- Steam: a pesquisa da loja (a mesma que a página de pesquisa usa) ----------

const STEAM_SEARCH = 'https://store.steampowered.com/search/results/'
/** etiquetas da Steam por género */
const STEAM_TAGS: Record<ExploreGenre, number> = { acao: 19, aventura: 21, rpg: 122, estrategia: 9, indie: 492, corrida: 699, desporto: 701, simulacao: 599 }

export function steamSearchUrl(q: ExploreQuery, start: number, count: number): string {
  const p = new URLSearchParams({ query: '', start: String(start), count: String(count), infinite: '1', cc: STORE_CC, l: 'portuguese', category1: '998', ndl: '1' })
  const term = termOf(q)
  // com pesquisa, "Populares" é a ordem de relevância da Steam (os mais vendidos só cortariam resultados)
  if (term) p.set('term', term)
  switch (q.preset) {
    case 'promo':
    case 'low':
      p.set('specials', '1')
      break
    case 'pop':
      if (!term) p.set('filter', 'topsellers')
      break
    case 'new':
      p.set('filter', 'popularnew')
      break
    case 'soon':
    case 'pre':
      p.set('filter', 'popularcomingsoon')
      break
    case 'deckv':
      p.set('deck_compatibility', '3')
      break
    case 'deckp':
      p.set('deck_compatibility', '2')
      break
    case 'u5':
      p.set('maxprice', '5')
      p.set('hidef2p', '1')
      break
    case 'u10':
      p.set('maxprice', '10')
      p.set('hidef2p', '1')
      break
    case 'free':
      p.set('maxprice', 'free')
      break
  }
  if (q.sort === 'price') p.set('sort_by', 'Price_ASC')
  else if (q.sort === 'date') p.set('sort_by', 'Released_DESC')
  if (q.genre) p.set('tags', String(STEAM_TAGS[q.genre]))
  // 22 = Conquistas Steam
  if (q.withAch) p.set('category2', '22')
  return `${STEAM_SEARCH}?${p.toString()}`
}

const attr = (row: string, re: RegExp): string | null => re.exec(row)?.[1] ?? null

/** As linhas da pesquisa da Steam (results_html). Pacotes e conjuntos ficam de fora. */
export function parseSteamSearch(json: unknown, preset: ExplorePreset): RawPage {
  const j = obj(json)
  const html = typeof j.results_html === 'string' ? j.results_html : ''
  const total = num(j.total_count) ?? 0
  const start = num(j.start) ?? 0
  const items: RawItem[] = []
  const seen = new Set<number>()
  const rows = html.split(/<a\s/).slice(1)
  for (const row of rows) {
    if (!row.includes('search_result_row')) continue
    const idTxt = attr(row, /data-ds-appid="([^"]*)"/)
    if (!idTxt || !/^\d+$/.test(idTxt)) continue
    const appId = Number(idTxt)
    if (!Number.isSafeInteger(appId) || appId <= 0 || seen.has(appId)) continue
    const nameRaw = attr(row, /<span class="title">([\s\S]*?)<\/span>/)
    const name = nameRaw ? decodeHtml(nameRaw) : ''
    if (!name) continue
    seen.add(appId)
    const finalCents = num(attr(row, /data-price-final="(\d+)"/))
    const cut = Math.max(0, num(attr(row, /data-discount="(\d+)"/)) ?? 0)
    const original = parseMoney(attr(row, /class="discount_original_price">([^<]*)</))
    const released = attr(row, /class="search_released[^"]*">([^<]*)</)
    const relTxt = released ? decodeHtml(released) : ''
    const free = finalCents === 0 && /class="discount_final_price free"|>\s*(Free|Gratuito|Grátis|Free to Play)\s*</i.test(row)
    const final = finalCents !== null && finalCents > 0 ? finalCents / 100 : null
    const soon = preset === 'soon' || preset === 'pre'
    items.push({
      store: 'steam',
      id: String(appId),
      appId,
      name,
      imageUrl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`,
      url: steamAppUrl(appId),
      released: relTxt || null,
      releasedAt: null,
      soon,
      isNew: preset === 'new',
      deck: preset === 'deckv' ? 'verificado' : preset === 'deckp' ? 'jogavel' : null,
      free: free || (preset === 'free' && final === null),
      price:
        final === null
          ? null
          : { final, initial: cut > 0 ? (original ?? Math.round((final / (1 - cut / 100)) * 100) / 100) : final, cut, currency: 'EUR' }
    })
  }
  return { items, total, hasMore: start + rows.length < total && rows.length > 0 }
}

async function steamPage(http: Fetch, q: ExploreQuery, start: number, count: number): Promise<RawPage> {
  const res = await http(steamSearchUrl(q, start, count))
  if (!res.ok) throw new Error(`Steam respondeu ${res.status}`)
  const page = parseSteamSearch(await res.json(), q.preset)
  // imagem, preço e Steam Deck mais certos pela API oficial (um pedido para a página toda)
  try {
    const info = new Map((await fetchStoreItems(http, page.items.map((i) => i.appId as number))).map((i) => [i.appId, i]))
    for (const it of page.items) {
      const s = info.get(it.appId as number)
      if (!s) continue
      if (s.imageUrl) it.imageUrl = s.imageUrl
      if (s.deck !== undefined && it.deck === null) it.deck = s.deck
      if (s.price && it.price === null && !it.free && !it.soon) it.price = { ...s.price }
    }
  } catch {
    // fica com o que a pesquisa deu
  }
  return page
}

// ---------- GOG: o catálogo público da loja ----------

const GOG_CATALOG = 'https://catalog.gog.com/v1/catalog'
const GOG_GENRES: Record<ExploreGenre, [string, string]> = {
  acao: ['genres', 'action'],
  aventura: ['genres', 'adventure'],
  rpg: ['genres', 'rpg'],
  estrategia: ['genres', 'strategy'],
  indie: ['tags', 'indie'],
  corrida: ['genres', 'racing'],
  desporto: ['genres', 'sports'],
  simulacao: ['genres', 'simulation']
}

/** null: a GOG não tem esta lista (Steam Deck). */
export function gogCatalogUrl(q: ExploreQuery, page: number, limit: number): string | null {
  if (q.preset === 'deckv' || q.preset === 'deckp') return null
  const p = new URLSearchParams({ limit: String(limit), page: String(page + 1), productType: 'in:game,pack', countryCode: 'PT', locale: 'pt-PT', currencyCode: 'EUR' })
  switch (q.preset) {
    case 'promo':
    case 'low':
      p.set('discounted', 'eq:true')
      break
    case 'new':
      p.set('releaseStatuses', 'in:new-arrival')
      break
    case 'soon':
    case 'pre':
      p.set('releaseStatuses', 'in:upcoming')
      break
    case 'u5':
      p.set('price', 'between:0.01,5')
      break
    case 'u10':
      p.set('price', 'between:0.01,10')
      break
    case 'free':
      p.set('price', 'between:0,0')
      break
  }
  const order = q.sort === 'cut' ? 'desc:discount' : q.sort === 'price' ? 'asc:price' : q.sort === 'date' ? 'desc:releaseDate' : q.preset === 'pop' ? 'desc:bestselling' : 'desc:trending'
  p.set('order', order)
  if (q.genre) {
    const [k, v] = GOG_GENRES[q.genre]
    p.set(k, `in:${v}`)
  }
  if (q.withAch) p.set('features', 'in:achievements')
  const term = termOf(q)
  if (term) p.set('query', `like:${term}`)
  return `${GOG_CATALOG}?${p.toString()}`
}

const gogImage = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  try {
    const u = new URL(v)
    return u.protocol === 'https:' && (u.hostname.endsWith('.gog-statics.com') || u.hostname.endsWith('.gog.com')) ? u.href : null
  } catch {
    return null
  }
}

const gogLink = (v: unknown, slug: string): string => {
  if (typeof v === 'string') {
    try {
      const u = new URL(v)
      if (u.protocol === 'https:' && u.hostname === 'www.gog.com') return u.href
    } catch {
      // cai no endereço feito com o slug
    }
  }
  return `https://www.gog.com/pt/game/${encodeURIComponent(slug)}`
}

/** "2022.12.13" ou ISO → segundos */
const gogDate = (v: unknown): number | null => {
  if (typeof v !== 'string' || !v) return null
  const t = Date.parse(v.replace(/^(\d{4})\.(\d{2})\.(\d{2})/, '$1-$2-$3'))
  return Number.isFinite(t) ? Math.floor(t / 1000) : null
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const dateText = (sec: number): string => {
  const d = new Date(sec * 1000)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${d.getUTCFullYear()}`
}

export function parseGogCatalog(json: unknown, preset: ExplorePreset, nowSec: number): RawPage {
  const j = obj(json)
  const total = num(j.productCount) ?? 0
  const pages = num(j.pages) ?? 0
  const page = num(j.currentPage) ?? null
  const items: RawItem[] = []
  for (const raw of arr(j.products)) {
    const it = obj(raw)
    const id = typeof it.id === 'string' || typeof it.id === 'number' ? String(it.id) : ''
    const name = typeof it.title === 'string' ? decodeHtml(it.title) : ''
    const slug = typeof it.slug === 'string' ? it.slug : ''
    if (!id || !name) continue
    const pr = obj(it.price)
    const final = num(obj(pr.finalMoney).amount)
    const base = num(obj(pr.baseMoney).amount) ?? final
    const cur = typeof obj(pr.finalMoney).currency === 'string' ? (obj(pr.finalMoney).currency as string) : 'EUR'
    const state = typeof it.productState === 'string' ? it.productState : ''
    const at = gogDate(it.releaseDate) ?? gogDate(it.storeReleaseDate)
    const soon = state === 'coming-soon' || state === 'preorder' || preset === 'soon' || preset === 'pre' || (at !== null && at > nowSec)
    const free = final === 0
    items.push({
      store: 'gog',
      id,
      appId: null,
      name,
      imageUrl: gogImage(it.coverHorizontal) ?? gogImage(it.coverVertical),
      url: gogLink(it.storeLink, slug || id),
      released: at !== null ? dateText(at) : null,
      releasedAt: at,
      soon,
      isNew: preset === 'new',
      deck: null,
      free,
      price: final === null || free ? null : { final, initial: base ?? final, cut: base && base > final ? Math.round((1 - final / base) * 100) : 0, currency: cur }
    })
  }
  return { items, total, hasMore: page !== null ? page < pages : items.length > 0 && pages > 1 }
}

async function gogPage(http: Fetch, q: ExploreQuery, page: number, limit: number, nowSec: number): Promise<RawPage | null> {
  const url = gogCatalogUrl(q, page, limit)
  if (!url) return null
  const res = await http(url)
  if (!res.ok) throw new Error(`GOG respondeu ${res.status}`)
  return parseGogCatalog(await res.json(), q.preset, nowSec)
}

// ---------- Epic: os jogos grátis da semana ----------

const EPIC_FREE = 'https://store-site-backend-static-ipv4.ak.epicgames.com/freeGamesPromotions?locale=pt-PT&country=PT&allowCountries=PT'

export function parseEpicFree(json: unknown, nowSec: number): RawItem[] {
  const out: RawItem[] = []
  const els = arr(obj(obj(obj(obj(json).data).Catalog).searchStore).elements)
  for (const raw of els) {
    const it = obj(raw)
    const name = typeof it.title === 'string' ? decodeHtml(it.title) : ''
    if (!name) continue
    const total = obj(obj(it.price).totalPrice)
    const discountPrice = num(total.discountPrice)
    const offers = arr(obj(it.promotions).promotionalOffers).flatMap((o) => arr(obj(o).promotionalOffers))
    const freeNow = discountPrice === 0 && offers.some((o) => {
      const s = Date.parse(String(obj(o).startDate ?? ''))
      const e = Date.parse(String(obj(o).endDate ?? ''))
      return (!Number.isFinite(s) || s / 1000 <= nowSec) && (!Number.isFinite(e) || e / 1000 > nowSec)
    })
    if (!freeNow) continue
    const mapping = arr(obj(it.catalogNs).mappings).map(obj).find((m) => m.pageType === 'productHome') ?? arr(obj(it.catalogNs).mappings).map(obj)[0]
    const slug = [mapping?.pageSlug, it.productSlug, it.urlSlug].find((v): v is string => typeof v === 'string' && /^[\w-]+(\/[\w-]+)?$/.test(v) && v !== '[]')
    if (!slug) continue
    const imgs = arr(it.keyImages).map(obj)
    const img = ['OfferImageWide', 'DieselStoreFrontWide', 'Thumbnail'].map((ty) => imgs.find((k) => k.type === ty)?.url).find((u): u is string => typeof u === 'string')
    let imageUrl: string | null = null
    try {
      const u = img ? new URL(img) : null
      imageUrl = u && u.protocol === 'https:' && (u.hostname.endsWith('.epicgames.com') || u.hostname.endsWith('.unrealengine.com')) ? u.href : null
    } catch {
      imageUrl = null
    }
    out.push({
      store: 'epic',
      id: slug,
      appId: null,
      name,
      imageUrl,
      url: `https://store.epicgames.com/pt/p/${slug}`,
      released: null,
      releasedAt: null,
      soon: false,
      isNew: false,
      deck: null,
      free: true,
      price: null
    })
  }
  return out
}

async function epicFree(http: Fetch, nowSec: number): Promise<RawItem[]> {
  const res = await http(EPIC_FREE)
  if (!res.ok) throw new Error(`Epic respondeu ${res.status}`)
  return parseEpicFree(await res.json(), nowSec)
}

// ---------- juntar as lojas, guardar e pôr preços ----------

const NOTE_DECK_GOG = 'A GOG não diz que jogos correm na Steam Deck. Escolhe Steam ou Todas.'
const NOTE_EPIC = 'Da Epic, por agora, só vêm os jogos grátis da semana. Escolhe Steam, GOG ou Todas para o resto.'

interface Fetched extends RawPage {
  problems: StoreId[]
  note: string | null
}

type Offer = { store: StoreId; price: RawItem['price'] }
export type MergedItem = RawItem & { stores: StoreId[]; offers: Offer[] }

/** Junta os jogos das lojas sem repetir (mesmo nome): fica o primeiro, com as lojas e os preços de todas. */
export function mergeStores(items: RawItem[]): MergedItem[] {
  const byName = new Map<string, MergedItem>()
  const out: MergedItem[] = []
  for (const it of items) {
    const k = aksNorm(it.name) || `${it.store}:${it.id}`
    const found = byName.get(k)
    if (found) {
      if (!found.stores.includes(it.store)) found.stores.push(it.store)
      found.offers.push({ store: it.store, price: it.price })
      found.deck = found.deck ?? it.deck
      continue
    }
    const m: MergedItem = { ...it, stores: [it.store], offers: [{ store: it.store, price: it.price }] }
    byName.set(k, m)
    out.push(m)
  }
  return out
}

/** os grátis da Epic não têm pesquisa: filtra-se pelo nome */
const matchesTerm = (name: string, term: string): boolean => !term || aksNorm(name).includes(aksNorm(term))

export async function fetchExplore(http: Fetch, q: ExploreQuery, nowSec: number): Promise<Fetched> {
  const term = termOf(q)
  const epic = async (): Promise<RawItem[]> => (await epicFree(http, nowSec)).filter((i) => matchesTerm(i.name, term))
  const problems: StoreId[] = []
  const safe = async <T>(store: StoreId, job: () => Promise<T>): Promise<T | null> => {
    try {
      return await job()
    } catch {
      problems.push(store)
      return null
    }
  }
  if (q.store === 'epic') {
    if (q.preset !== 'free') return { items: [], total: 0, hasMore: false, problems, note: NOTE_EPIC }
    const items = q.page === 0 ? ((await safe('epic', epic)) ?? []) : []
    return { items, total: items.length, hasMore: false, problems, note: null }
  }
  if (q.store === 'gog') {
    if (q.preset === 'deckv' || q.preset === 'deckp') return { items: [], total: 0, hasMore: false, problems, note: NOTE_DECK_GOG }
    const g = await safe('gog', () => gogPage(http, q, q.page, EXPLORE_PAGE, nowSec))
    return { items: g?.items ?? [], total: g?.total ?? 0, hasMore: g?.hasMore ?? false, problems, note: null }
  }
  if (q.store === 'steam') {
    const s = await safe('steam', () => steamPage(http, q, q.page * EXPLORE_PAGE, EXPLORE_PAGE))
    return { items: s?.items ?? [], total: s?.total ?? 0, hasMore: s?.hasMore ?? false, problems, note: null }
  }
  // Todas: Steam + GOG (+ Epic nos grátis)
  const steamCount = EXPLORE_PAGE - (q.preset === 'deckv' || q.preset === 'deckp' ? 0 : GOG_IN_MIX)
  const [s, g, e] = await Promise.all([
    safe('steam', () => steamPage(http, q, q.page * steamCount, steamCount)),
    q.preset === 'deckv' || q.preset === 'deckp' ? Promise.resolve(null) : safe('gog', () => gogPage(http, q, q.page, GOG_IN_MIX, nowSec)),
    q.preset === 'free' && q.page === 0 ? safe('epic', epic) : Promise.resolve(null)
  ])
  const steamItems = s?.items ?? []
  const gogItems = g?.items ?? []
  // duas da Steam por cada uma da GOG, para a ordem de cada loja contar
  const mixed: RawItem[] = []
  for (let i = 0, j = 0; i < steamItems.length || j < gogItems.length; ) {
    if (i < steamItems.length) mixed.push(steamItems[i++])
    if (i < steamItems.length) mixed.push(steamItems[i++])
    if (j < gogItems.length) mixed.push(gogItems[j++])
  }
  return {
    items: [...mixed, ...(e ?? [])],
    total: (s?.total ?? 0) + (g?.total ?? 0) + (e?.length ?? 0),
    hasMore: (s?.hasMore ?? false) || (g?.hasMore ?? false),
    problems,
    note: null
  }
}

interface CachedPage {
  at: number
  page: Fetched
}

/** uma loja que falhou volta a ser pedida, no máximo, uma vez por minuto */
const RETRY_MS = 60_000

/** Páginas lidas (6 h), os endereços que se podem abrir e a fila dos preços das keys. */
export class ExploreService {
  private pages = new Map<string, CachedPage>()
  private links = new Map<string, string>()
  private queue: { appId: number | null; title: string }[] = []
  private queued = new Set<string>()
  private running = false

  constructor(
    private readonly deps: {
      db: Db
      http: Fetch
      now: () => number
      keys: () => PriceKeys
      /** avisa a interface quando há preços novos */
      changed: () => void
      log?: (msg: string) => void
    }
  ) {}

  /** endereço da loja de um jogo já mostrado (só esses se abrem) */
  urlOf(key: string): string | null {
    return this.links.get(key) ?? null
  }

  async page(q: ExploreQuery): Promise<ExplorePage> {
    const k = JSON.stringify([q.preset, q.store, q.sort, q.genre, q.withAch, q.page, aksNorm(termOf(q))])
    const nowMs = this.deps.now()
    let hit = this.pages.get(k)
    if (!hit || nowMs - hit.at >= PAGE_TTL_MS || (hit.page.problems.length > 0 && nowMs - hit.at >= RETRY_MS)) {
      const fetched = await fetchExplore(this.deps.http, q, Math.floor(nowMs / 1000))
      // com uma loja em falha, fica o que se tinha (se havia mais) e volta-se a tentar daqui a um minuto
      hit = !hit || fetched.items.length >= hit.page.items.length || fetched.problems.length === 0 ? { at: nowMs, page: fetched } : { at: nowMs, page: hit.page }
      this.pages.set(k, hit)
      if (this.pages.size > MAX_CACHED_PAGES) this.pages.delete(this.pages.keys().next().value as string)
    }
    const view = exploreView(this.deps.db, hit.page, q, { ggdeals: !!this.deps.keys().ggdeals })
    for (const it of hit.page.items) this.links.set(`${it.store}:${it.id}`, it.url)
    this.price(hit.page.items)
    return view
  }

  /** Preços das keys (Allkeyshop) dos jogos mostrados, um de cada vez; os da página mais recente primeiro. */
  private price(items: RawItem[]): void {
    const fresh = items
      .filter((i) => !i.free)
      .map((i) => ({ appId: i.appId, title: i.name }))
      .filter((s) => !this.queued.has(s.appId !== null ? `a${s.appId}` : `t${s.title}`))
    for (const s of fresh) this.queued.add(s.appId !== null ? `a${s.appId}` : `t${s.title}`)
    // poucos de cada vez: a Allkeyshop limita os pedidos e a lista de desejos tem de ter preços primeiro
    const all = [...fresh, ...this.queue]
    this.queue = all.slice(0, 72)
    // os que ficaram de fora podem voltar a ser pedidos quando aparecerem outra vez
    for (const r of all.slice(72)) this.queued.delete(r.appId !== null ? `a${r.appId}` : `t${r.title}`)
    if (this.running) return
    this.running = true
    void (async () => {
      let since = 0
      try {
        while (this.queue.length > 0) {
          const s = this.queue.shift() as { appId: number | null; title: string }
          const v = await subjectPrices(this.deps.db, s, {
            http: this.deps.http,
            keys: this.deps.keys(),
            nowSec: Math.floor(this.deps.now() / 1000),
            only: ['allkeyshop']
          })
          if (v.problems.some((p) => p.kind === 'limite')) {
            // a Allkeyshop pediu para esperar: o resto fica para a próxima vez que se abrir o Explorar
            for (const r of this.queue) this.queued.delete(r.appId !== null ? `a${r.appId}` : `t${r.title}`)
            this.queue = []
            break
          }
          if (++since >= 6) {
            since = 0
            this.deps.changed()
          }
        }
      } catch (e) {
        this.deps.log?.(`Explorar: preços das keys falharam: ${String(e)}`)
      } finally {
        this.running = false
        if (since > 0) this.deps.changed()
        // passadas 6 h, os mesmos jogos voltam a poder ser pedidos
        setTimeout(() => this.queued.clear(), PAGE_TTL_MS).unref?.()
      }
    })()
  }
}

/** A página para a interface: preço mais baixo entre a loja e as keys, "Já tens", lista de desejos e filtros locais. */
export function exploreView(db: Db, page: Fetched, q: ExploreQuery, keys: Record<PriceSourceId, boolean>): ExplorePage {
  const owned = ownedIndex(db)
  const wish = new Map(listWishlist(db).filter((r) => r.appId !== null).map((r) => [r.appId as number, r.id]))
  const wishByName = new Map(listWishlist(db).map((r) => [aksNorm(r.title), r.id]))
  const merged = mergeStores(page.items)
  let items: ExploreItem[] = merged.map((it) => {
    const offer = it.offers
      .filter((o): o is { store: StoreId; price: NonNullable<RawItem['price']> } => o.price !== null)
      .sort((a, b) => a.price.final - b.price.final)[0]
    const cheapest = offer?.price ?? null
    const shop = offer?.store ?? it.store
    const shopLabel = shop === 'steam' ? 'Steam' : shop === 'gog' ? 'GOG' : 'Epic'
    const cached = it.free ? null : cachedSubjectPrices(db, { appId: it.appId, title: it.name }, keys)
    const steamLike = cheapest ? { price: cheapest.final, regular: cheapest.initial, currency: cheapest.currency } : null
    let best = it.free ? null : bestPrice(steamLike, cached?.cheapest ?? null)
    if (best && best.shop === 'Steam' && shopLabel !== 'Steam') best = { ...best, shop: shopLabel }
    const low = cached?.historyLow ?? null
    const atHistoryLow = !!cheapest && !!low && low.currency === cheapest.currency && cheapest.final <= low.price + 0.009
    return {
      key: `${it.store}:${it.id}`,
      stores: it.stores,
      appId: it.appId,
      name: it.name,
      imageUrl: it.imageUrl,
      released: it.released,
      soon: it.soon,
      preorder: it.soon && cheapest !== null,
      isNew: it.isNew,
      deck: it.deck,
      free: it.free,
      official: cheapest ? { price: cheapest.final, regular: cheapest.initial, cut: cheapest.cut, currency: cheapest.currency, shop: shopLabel } : null,
      best,
      atHistoryLow,
      owned: isOwned(owned, it.appId, it.name),
      wishlistId: (it.appId !== null ? wish.get(it.appId) : undefined) ?? wishByName.get(aksNorm(it.name)) ?? null
    }
  })
  if (q.preset === 'pre') items = items.filter((i) => i.preorder)
  if (q.preset === 'low') items = items.filter((i) => i.atHistoryLow)
  if (q.notOwned) items = items.filter((i) => !i.owned)
  const priceOf = (i: ExploreItem): number => (i.free ? 0 : i.best?.price ?? i.official?.price ?? Number.POSITIVE_INFINITY)
  if (q.sort === 'price') items.sort((a, b) => priceOf(a) - priceOf(b))
  else if (q.sort === 'cut') items.sort((a, b) => (b.best?.cut ?? b.official?.cut ?? 0) - (a.best?.cut ?? a.official?.cut ?? 0))
  return { items, total: page.total, hasMore: page.hasMore && q.page + 1 < MAX_EXPLORE_PAGE, problems: page.problems, note: page.note }
}

/** Valida o pedido que vem da interface. */
export function readExploreQuery(raw: unknown): ExploreQuery {
  const r = obj(raw)
  const pick = <T extends string>(v: unknown, opts: readonly T[], what: string): T => {
    if (!opts.includes(v as T)) throw new Error(`${what} inválido`)
    return v as T
  }
  const page = num(r.page)
  if (page === null || !Number.isInteger(page) || page < 0 || page >= MAX_EXPLORE_PAGE) throw new Error('Página inválida')
  if (r.term !== undefined && r.term !== null && typeof r.term !== 'string') throw new Error('Pesquisa inválida')
  const term = typeof r.term === 'string' ? r.term.replace(/\s+/g, ' ').trim().slice(0, MAX_EXPLORE_TERM) : ''
  return {
    preset: pick(r.preset, EXPLORE_PRESETS, 'Filtro'),
    store: pick(r.store, EXPLORE_STORES, 'Loja'),
    sort: pick(r.sort, EXPLORE_SORTS, 'Ordem'),
    genre: r.genre === null || r.genre === undefined ? null : pick(r.genre, EXPLORE_GENRES, 'Género'),
    notOwned: r.notOwned === true,
    withAch: r.withAch === true,
    page,
    ...(term ? { term } : {})
  }
}

