import type { Fetch } from '../accounts/types'

/**
 * Loja da Steam sem chave: promoções da página de ofertas (featuredcategories, o mesmo endereço que a loja usa),
 * nome, imagem e preço de vários jogos de uma vez (IStoreBrowseService/GetItems, API oficial) e pesquisa (storesearch).
 * Preços em euros, Portugal.
 */

export const STORE_CC = 'pt'
const FEATURED_URL = `https://store.steampowered.com/api/featuredcategories?cc=${STORE_CC}&l=portuguese`
const ITEMS_URL = 'https://api.steampowered.com/IStoreBrowseService/GetItems/v1/'
const SEARCH_URL = 'https://store.steampowered.com/api/storesearch/'
const ASSETS_BASE = 'https://shared.fastly.steamstatic.com/store_item_assets/'
/** GetItems aceita muitos ids, mas pedidos pequenos falham menos */
export const ITEMS_BATCH = 50

export interface StorePrice {
  /** euros */
  final: number
  initial: number
  cut: number
  currency: string
}

export interface StoreSpecial {
  appId: number
  name: string
  imageUrl: string | null
  price: StorePrice
  /** segundos desde epoch; null quando a Steam não diz */
  endsAt: number | null
}

export interface StoreItem {
  appId: number
  name: string
  imageUrl: string | null
  /** null: gratuito, sem preço na Steam ou ainda por lançar */
  price: StorePrice | null
  /** Steam Deck: verificado, jogável ou sem dados */
  deck?: 'verificado' | 'jogavel' | null
  /** ainda por lançar: a data como a loja a mostra (null = por anunciar); null = já saiu */
  soon?: { date: string | null } | null
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** A data de lançamento de um jogo por lançar, com a precisão que a Steam dá (dia, mês, trimestre ou ano). */
export function releaseText(release: unknown): { date: string | null } | null {
  const r = obj(release)
  if (r.is_coming_soon !== true) return null
  const custom = typeof r.custom_release_date_message === 'string' ? r.custom_release_date_message.trim().slice(0, 40) : ''
  if (custom) return { date: custom }
  const secs = int(r.steam_release_date)
  const show = typeof r.coming_soon_display === 'string' ? r.coming_soon_display : 'date_full'
  if (!secs || secs <= 0 || show === 'text_comingsoon' || show === 'text_tba') return { date: null }
  const d = new Date(secs * 1000)
  const y = d.getUTCFullYear()
  const m = MESES[d.getUTCMonth()]
  if (show === 'date_year') return { date: String(y) }
  if (show === 'date_quarter') return { date: `T${Math.floor(d.getUTCMonth() / 3) + 1} ${y}` }
  if (show === 'date_month') return { date: `${m} ${y}` }
  return { date: `${d.getUTCDate()} ${m} ${y}` }
}

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Json) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const int = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}
const appId = (v: unknown): number | null => {
  const n = int(v)
  return n !== null && Number.isSafeInteger(n) && n > 0 ? n : null
}

/** Só imagens https da Steam (a interface só carrega dos domínios da Steam). */
export function steamImage(v: unknown): string | null {
  if (typeof v !== 'string') return null
  try {
    const u = new URL(v)
    return u.protocol === 'https:' && (u.hostname.endsWith('.steamstatic.com') || u.hostname.endsWith('.akamaihd.net')) ? u.href : null
  } catch {
    return null
  }
}

async function getJson(http: Fetch, url: string): Promise<unknown> {
  const res = await http(url)
  if (!res.ok) throw new Error(`Steam respondeu ${res.status}`)
  return res.json()
}

/** Promoções da página de ofertas da Steam (só jogos, sem repetidos). */
export function parseSpecials(json: unknown): StoreSpecial[] {
  const out: StoreSpecial[] = []
  const seen = new Set<number>()
  for (const raw of arr(obj(obj(json).specials).items)) {
    const it = obj(raw)
    const id = appId(it.id)
    const name = typeof it.name === 'string' ? it.name.trim() : ''
    // type 0 = jogo (1 = pacote)
    if (id === null || !name || seen.has(id) || (it.type !== undefined && int(it.type) !== 0)) continue
    const final = int(it.final_price)
    const initial = int(it.original_price)
    const cut = int(it.discount_percent)
    if (!it.discounted || final === null || initial === null || cut === null || cut <= 0) continue
    seen.add(id)
    const end = int(it.discount_expiration)
    out.push({
      appId: id,
      name,
      imageUrl: steamImage(it.header_image) ?? steamImage(it.large_capsule_image),
      price: { final: final / 100, initial: initial / 100, cut, currency: typeof it.currency === 'string' ? it.currency : 'EUR' },
      endsAt: end !== null && end > 0 ? end : null
    })
  }
  return out
}

export async function fetchSpecials(http: Fetch): Promise<StoreSpecial[]> {
  return parseSpecials(await getJson(http, FEATURED_URL))
}

export function parseStoreItems(json: unknown): StoreItem[] {
  const out: StoreItem[] = []
  for (const raw of arr(obj(obj(json).response).store_items)) {
    const it = obj(raw)
    const id = appId(it.appid) ?? appId(it.id)
    const name = typeof it.name === 'string' ? it.name.trim() : ''
    if (id === null || !name || int(it.success) !== 1) continue
    const a = obj(it.assets)
    const fmt = typeof a.asset_url_format === 'string' ? a.asset_url_format : null
    const file = typeof a.header === 'string' ? a.header : typeof a.main_capsule === 'string' ? a.main_capsule : null
    const imageUrl = (fmt && file ? steamImage(ASSETS_BASE + fmt.replace('${FILENAME}', file)) : null) ?? `${ASSETS_BASE}steam/apps/${id}/header.jpg`
    const p = obj(it.best_purchase_option)
    const final = int(p.final_price_in_cents)
    const initial = int(p.original_price_in_cents) ?? final
    const price: StorePrice | null =
      it.is_free === true || final === null ? null : { final: final / 100, initial: (initial ?? final) / 100, cut: Math.max(0, int(p.discount_pct) ?? 0), currency: 'EUR' }
    const deckCat = int(obj(it.platforms).steam_deck_compat_category)
    out.push({ appId: id, name, imageUrl, price, deck: deckCat === 3 ? 'verificado' : deckCat === 2 ? 'jogavel' : null, soon: releaseText(it.release) })
  }
  return out
}

/** Nome, imagem e preço de vários jogos (em lotes de 50). Um lote que falha fica de fora. */
export async function fetchStoreItems(http: Fetch, appIds: number[]): Promise<StoreItem[]> {
  const out: StoreItem[] = []
  for (let i = 0; i < appIds.length; i += ITEMS_BATCH) {
    const input = {
      ids: appIds.slice(i, i + ITEMS_BATCH).map((id) => ({ appid: id })),
      context: { language: 'portuguese', country_code: STORE_CC.toUpperCase(), steam_realm: 1 },
      data_request: { include_assets: true, include_basic_info: false, include_platforms: true, include_release: true }
    }
    try {
      out.push(...parseStoreItems(await getJson(http, `${ITEMS_URL}?input_json=${encodeURIComponent(JSON.stringify(input))}`)))
    } catch {
      // sem rede ou resposta estranha: tenta-se no próximo ciclo
    }
  }
  return out
}

export function parseSearch(json: unknown): StoreItem[] {
  const out: StoreItem[] = []
  for (const raw of arr(obj(json).items)) {
    const it = obj(raw)
    const id = appId(it.id)
    const name = typeof it.name === 'string' ? it.name.trim() : ''
    if (id === null || !name || (it.type !== undefined && it.type !== 'app')) continue
    const p = obj(it.price)
    const final = int(p.final)
    const initial = int(p.initial) ?? final
    out.push({
      appId: id,
      name,
      imageUrl: steamImage(it.tiny_image),
      price: final === null ? null : { final: final / 100, initial: (initial ?? final) / 100, cut: initial && final < initial ? Math.round((1 - final / initial) * 100) : 0, currency: typeof p.currency === 'string' ? p.currency : 'EUR' }
    })
  }
  return out.slice(0, 10)
}

/** Pesquisa na loja da Steam (para juntar um jogo à lista de desejos). */
export async function searchStore(http: Fetch, term: string): Promise<StoreItem[]> {
  const q = term.trim().slice(0, 80)
  if (q.length < 2) return []
  const qs = new URLSearchParams({ term: q, l: 'portuguese', cc: STORE_CC })
  return parseSearch(await getJson(http, `${SEARCH_URL}?${qs.toString()}`))
}

/** Página do jogo na loja da Steam. */
export const steamAppUrl = (id: number): string => `https://store.steampowered.com/app/${id}/`
