import type { Db } from '../db/database'
import type { Fetch } from '../accounts/types'
import type { GamePricesView, Platform, PriceOffer, PriceSourceId } from '../../shared/api'
import { detailsAppId } from './details'

/**
 * Separador Comprar: preços da Steam (sem chave), do IsThereAnyDeal (lojas oficiais, códigos de desconto,
 * mínimo histórico) e do GG.deals (o mais barato das lojas de keys). Cada fonte guarda a sua hora:
 * se uma falha, mostram-se os últimos preços dela. Só se pede o jogo aberto, nunca a biblioteca inteira.
 */

export const PRICES_TTL_SEC = 6 * 3600
const ITAD = 'https://api.isthereanydeal.com'
const GG = 'https://api.gg.deals/v1/prices'
/** A API do GG.deals não tem Portugal; a região europeia dá euros. */
export const GG_REGION = 'eu'
const COUNTRY = 'PT'

export type PriceKeys = Record<PriceSourceId, string | null>
type Source = 'steam' | PriceSourceId
type ProblemKind = 'limite' | 'chave' | 'erro'

interface SteamPart { at: number; price: { final: number; initial: number; cut: number; currency: string } | null }
interface ItadDeal { shop: string; price: number; regular: number | null; cut: number; voucher: string | null; url: string; currency: string }
interface ItadPart {
  at: number
  id: string | null
  deals: ItadDeal[]
  low: { price: number; currency: string; shop: string | null; at: number | null } | null
}
interface GgPart {
  at: number
  found: boolean
  url: string | null
  retail: number | null
  keyshops: number | null
  histRetail: number | null
  currency: string | null
}
export interface PriceParts { steam?: SteamPart; itad?: ItadPart; ggdeals?: GgPart }

class PriceError extends Error {
  constructor(readonly kind: ProblemKind) {
    super(kind)
  }
}

/** Fontes que pediram para esperar (429), em segundos. */
const blockedUntil = new Map<Source, number>()
export function resetPriceLimits(): void {
  blockedUntil.clear()
}

function waitSeconds(res: Awaited<ReturnType<Fetch>>): number {
  const h = (n: string): number => {
    const v = Number(res.headers?.get(n))
    return Number.isFinite(v) && v > 0 ? v : 0
  }
  return Math.min(3600, h('retry-after') || h('x-ratelimit-reset') || 300)
}

async function call(http: Fetch, source: Source, url: string, nowSec: number, init?: Parameters<Fetch>[1]): Promise<unknown> {
  if ((blockedUntil.get(source) ?? 0) > nowSec) throw new PriceError('limite')
  let res: Awaited<ReturnType<Fetch>>
  try {
    res = await http(url, init)
  } catch {
    throw new PriceError('erro')
  }
  if (res.status === 429) {
    blockedUntil.set(source, nowSec + waitSeconds(res))
    throw new PriceError('limite')
  }
  if (res.status === 401 || res.status === 403) throw new PriceError('chave')
  if (!res.ok) throw new PriceError('erro')
  try {
    return await res.json()
  } catch {
    throw new PriceError('erro')
  }
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null
}
const money = (v: unknown): { amount: number; currency: string } | null => {
  const o = v as { amount?: unknown; currency?: unknown } | null
  const amount = num(o?.amount)
  return amount !== null && typeof o?.currency === 'string' && /^[A-Z]{3}$/.test(o.currency) ? { amount, currency: o.currency } : null
}
export function safeUrl(v: unknown): string | null {
  if (typeof v !== 'string') return null
  try {
    const u = new URL(v)
    return u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}
const steamStoreUrl = (appId: number): string => `https://store.steampowered.com/app/${appId}/`

/** "Grand Theft Auto V: Premium Edition" → "grand-theft-auto-v-premium-edition" (como os endereços do GG.deals). */
export function ggSlug(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
const sameTitle = (a: string, b: string): boolean => ggSlug(a) === ggSlug(b)

async function fetchSteam(http: Fetch, appId: number, nowSec: number): Promise<SteamPart> {
  const json = (await call(http, 'steam', `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=pt&filters=price_overview`, nowSec)) as Record<
    string,
    { success?: boolean; data?: unknown } | undefined
  > | null
  const entry = json?.[String(appId)]
  const data = entry?.success && entry.data && !Array.isArray(entry.data) ? (entry.data as { price_overview?: Record<string, unknown> }) : null
  const po = data?.price_overview
  const final = num(po?.final)
  if (!po || final === null) return { at: nowSec, price: null }
  const initial = num(po.initial) ?? final
  return {
    at: nowSec,
    price: { final: final / 100, initial: initial / 100, cut: num(po.discount_percent) ?? 0, currency: typeof po.currency === 'string' ? po.currency : 'EUR' }
  }
}

async function fetchItad(
  http: Fetch,
  key: string,
  game: { appId: number | null; title: string },
  knownId: string | null,
  nowSec: number
): Promise<ItadPart> {
  const k = encodeURIComponent(key)
  let id = knownId
  if (!id) {
    const by = game.appId !== null ? `appid=${game.appId}` : `title=${encodeURIComponent(game.title)}`
    const found = (await call(http, 'itad', `${ITAD}/games/lookup/v1?key=${k}&${by}`, nowSec)) as {
      found?: boolean
      game?: { id?: unknown; title?: unknown }
    } | null
    const g = found?.found ? found.game : null
    // pelo título só aceita o mesmo jogo, para não adivinhar
    if (!g || typeof g.id !== 'string' || (game.appId === null && !(typeof g.title === 'string' && sameTitle(g.title, game.title)))) {
      return { at: nowSec, id: null, deals: [], low: null }
    }
    id = g.id
  }
  const post = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify([id]) }
  const prices = (await call(http, 'itad', `${ITAD}/games/prices/v3?key=${k}&country=${COUNTRY}&vouchers=true`, nowSec, post)) as Array<{
    id?: string
    historyLow?: { all?: unknown }
    deals?: unknown[]
  }> | null
  const entry = Array.isArray(prices) ? prices.find((p) => p?.id === id) ?? prices[0] : undefined
  const deals: ItadDeal[] = []
  for (const raw of entry?.deals ?? []) {
    const d = raw as { shop?: { name?: unknown }; price?: unknown; regular?: unknown; cut?: unknown; voucher?: unknown; url?: unknown }
    const price = money(d.price)
    const url = safeUrl(d.url)
    if (!price || !url || typeof d.shop?.name !== 'string') continue
    deals.push({
      shop: d.shop.name,
      price: price.amount,
      regular: money(d.regular)?.amount ?? null,
      cut: Math.round(num(d.cut) ?? 0),
      voucher: typeof d.voucher === 'string' && d.voucher.trim() ? d.voucher.trim() : null,
      url,
      currency: price.currency
    })
  }
  const all = money(entry?.historyLow?.all)
  let low: ItadPart['low'] = all ? { price: all.amount, currency: all.currency, shop: null, at: null } : null
  try {
    const hist = (await call(http, 'itad', `${ITAD}/games/historylow/v1?key=${k}&country=${COUNTRY}`, nowSec, post)) as Array<{
      id?: string
      low?: { shop?: { name?: unknown }; price?: unknown; timestamp?: unknown }
    }> | null
    const h = Array.isArray(hist) ? hist.find((x) => x?.id === id)?.low : undefined
    const p = money(h?.price)
    const at = typeof h?.timestamp === 'string' ? Date.parse(h.timestamp) : NaN
    if (p) low = { price: p.amount, currency: p.currency, shop: typeof h?.shop?.name === 'string' ? h.shop.name : null, at: Number.isFinite(at) ? Math.floor(at / 1000) : null }
  } catch {
    // sem data do mínimo: fica o preço que veio com os preços atuais
  }
  return { at: nowSec, id, deals, low }
}

async function fetchGg(http: Fetch, key: string, game: { appId: number | null; title: string }, nowSec: number): Promise<GgPart> {
  const k = encodeURIComponent(key)
  const ref = game.appId !== null ? String(game.appId) : ggSlug(game.title)
  if (!ref) return { at: nowSec, found: false, url: null, retail: null, keyshops: null, histRetail: null, currency: null }
  const url =
    game.appId !== null
      ? `${GG}/by-steam-app-id/?ids=${ref}&key=${k}&region=${GG_REGION}`
      : `${GG}/by-slug/?slugs=${encodeURIComponent(ref)}&key=${k}&region=${GG_REGION}`
  const json = (await call(http, 'ggdeals', url, nowSec)) as { success?: boolean; data?: Record<string, unknown> } | null
  if (!json?.success) throw new PriceError('erro')
  const g = json.data?.[ref] as { url?: unknown; prices?: Record<string, unknown> } | null | undefined
  if (!g || !g.prices) return { at: nowSec, found: false, url: null, retail: null, keyshops: null, histRetail: null, currency: null }
  const p = g.prices
  return {
    at: nowSec,
    found: true,
    url: safeUrl(g.url),
    retail: num(p.currentRetail),
    keyshops: num(p.currentKeyshops),
    histRetail: num(p.historicalRetail),
    currency: typeof p.currency === 'string' ? p.currency : null
  }
}

/** Junta as fontes no que o separador mostra. */
export function buildPricesView(
  parts: PriceParts,
  ctx: { appId: number | null; keys: Record<PriceSourceId, boolean>; owned: Platform[]; problems: GamePricesView['problems'] }
): GamePricesView {
  const official: PriceOffer[] = []
  const itad = ctx.keys.itad ? parts.itad : undefined
  const gg = ctx.keys.ggdeals ? parts.ggdeals : undefined
  for (const d of itad?.deals ?? []) official.push({ ...d, kind: 'oficial' })
  const steam = parts.steam?.price
  if (steam && ctx.appId !== null && !official.some((o) => /^steam$/i.test(o.shop))) {
    official.push({ shop: 'Steam', kind: 'oficial', price: steam.final, regular: steam.initial, cut: steam.cut, voucher: null, url: steamStoreUrl(ctx.appId), currency: steam.currency })
  }
  // sem IsThereAnyDeal, o GG.deals ainda dá a loja oficial mais barata (sem dizer qual)
  if (!itad?.id && gg?.found && gg.retail !== null && gg.url && gg.currency && !official.some((o) => o.currency === gg.currency && o.price <= gg.retail!)) {
    official.push({ shop: 'Loja oficial mais barata (GG.deals)', kind: 'oficial', price: gg.retail, regular: null, cut: 0, voucher: null, url: gg.url, currency: gg.currency })
  }
  official.sort((a, b) => a.price - b.price || a.shop.localeCompare(b.shop))

  const keyshop: PriceOffer | null =
    gg?.found && gg.keyshops !== null && gg.url && gg.currency
      ? { shop: 'Lojas de keys', kind: 'keys', price: gg.keyshops, regular: null, cut: 0, voucher: null, url: gg.url, currency: gg.currency }
      : null
  const cheapestOfficial = official[0] ?? null
  const cheapest =
    keyshop && (!cheapestOfficial || (keyshop.currency === cheapestOfficial.currency && keyshop.price < cheapestOfficial.price))
      ? keyshop
      : cheapestOfficial

  const historyLow =
    itad?.low ?? (gg?.found && gg.histRetail !== null && gg.currency ? { price: gg.histRetail, currency: gg.currency, shop: null, at: null } : null)

  const used = [parts.steam?.at, itad?.at, gg?.at].filter((x): x is number => typeof x === 'number')
  const found = official.length > 0 || keyshop !== null
  return {
    status: found ? 'ok' : used.length === 0 ? 'sem-ligacao' : 'nao-encontrado',
    fetchedAt: used.length ? Math.min(...used) : null,
    keys: ctx.keys,
    cheapest,
    cheapestOfficial: cheapest?.kind === 'keys' ? cheapestOfficial : cheapest,
    official,
    keyshop,
    ggdealsUrl: gg?.found ? gg.url : null,
    historyLow,
    owned: ctx.owned,
    problems: ctx.problems
  }
}

export function readPriceParts(db: Db, gameId: number): PriceParts {
  const r = db.prepare('SELECT json FROM game_prices WHERE game_id = ?').get(gameId) as { json: string } | undefined
  if (!r) return {}
  try {
    const p = JSON.parse(r.json) as PriceParts
    return p && typeof p === 'object' ? p : {}
  } catch {
    return {}
  }
}

function writePriceParts(db: Db, gameId: number, parts: PriceParts): void {
  db.prepare('INSERT INTO game_prices (game_id, json) VALUES (?, ?) ON CONFLICT(game_id) DO UPDATE SET json = excluded.json').run(gameId, JSON.stringify(parts))
}

function ownedPlatforms(db: Db, gameId: number): Platform[] {
  const rows = db.prepare("SELECT DISTINCT platform FROM game_platforms WHERE game_id = ? AND platform <> 'native' ORDER BY platform").all(gameId) as {
    platform: Platform
  }[]
  return rows.map((r) => r.platform)
}

function gameTitle(db: Db, gameId: number): string | null {
  const r = db.prepare('SELECT name FROM games WHERE id = ?').get(gameId) as { name: string } | undefined
  return r?.name ?? null
}

/** Preços do jogo: usa a cache de 6 horas por fonte; refresh pede tudo outra vez. null se o jogo não existe. */
export async function gamePrices(
  db: Db,
  gameId: number,
  deps: { http: Fetch; keys: PriceKeys; nowSec: number; refresh?: boolean }
): Promise<GamePricesView | null> {
  const title = gameTitle(db, gameId)
  if (title === null) return null
  const appId = detailsAppId(db, gameId)
  const game = { appId, title }
  const parts = readPriceParts(db, gameId)
  const due = (p?: { at: number }): boolean => deps.refresh === true || !p || deps.nowSec - p.at >= PRICES_TTL_SEC || p.at > deps.nowSec
  const problems: GamePricesView['problems'] = []
  const jobs: Promise<void>[] = []
  const run = (source: Source, job: () => Promise<void>): void => {
    jobs.push(job().catch((e: unknown) => void problems.push({ source, kind: e instanceof PriceError ? e.kind : 'erro' })))
  }
  if (appId !== null && due(parts.steam)) run('steam', async () => { parts.steam = await fetchSteam(deps.http, appId, deps.nowSec) })
  const itadKey = deps.keys.itad
  if (itadKey && due(parts.itad)) {
    run('itad', async () => { parts.itad = await fetchItad(deps.http, itadKey, game, deps.refresh ? null : parts.itad?.id ?? null, deps.nowSec) })
  }
  const ggKey = deps.keys.ggdeals
  if (ggKey && due(parts.ggdeals)) run('ggdeals', async () => { parts.ggdeals = await fetchGg(deps.http, ggKey, game, deps.nowSec) })
  if (jobs.length) {
    await Promise.all(jobs)
    writePriceParts(db, gameId, parts)
  }
  problems.sort((a, b) => a.source.localeCompare(b.source))
  return buildPricesView(parts, { appId, keys: { itad: !!itadKey, ggdeals: !!ggKey }, owned: ownedPlatforms(db, gameId), problems })
}

/** Endereços que a última leitura de preços deu para este jogo (só esses se abrem). */
export function offerUrls(db: Db, gameId: number, keys: Record<PriceSourceId, boolean>): Set<string> {
  const appId = detailsAppId(db, gameId)
  const v = buildPricesView(readPriceParts(db, gameId), { appId, keys, owned: [], problems: [] })
  const urls = new Set<string>(v.official.map((o) => o.url))
  if (v.keyshop) urls.add(v.keyshop.url)
  if (v.ggdealsUrl) urls.add(v.ggdealsUrl)
  if (appId !== null) urls.add(steamStoreUrl(appId))
  return urls
}

/** Página da Steam: abre na app da Steam quando está instalada. */
export function steamStoreAppId(url: string): number | null {
  const m = /^https:\/\/store\.steampowered\.com\/app\/(\d{1,10})\/$/.exec(url)
  return m ? Number(m[1]) : null
}

/** Testa uma chave com um pedido pequeno (Half-Life 2). 'invalida' só quando a fonte a recusa. */
export async function checkPriceKey(http: Fetch, source: PriceSourceId, key: string, nowSec: number): Promise<'ok' | 'invalida' | 'sem-resposta'> {
  const k = encodeURIComponent(key)
  const url = source === 'itad' ? `${ITAD}/games/lookup/v1?key=${k}&appid=220` : `${GG}/by-steam-app-id/?ids=220&key=${k}&region=${GG_REGION}`
  let res: Awaited<ReturnType<Fetch>>
  try {
    res = await http(url)
  } catch {
    return 'sem-resposta'
  }
  if (res.status === 429) {
    blockedUntil.set(source, nowSec + waitSeconds(res))
    return 'sem-resposta'
  }
  if (res.status >= 400 && res.status < 500) return 'invalida'
  return res.ok ? 'ok' : 'sem-resposta'
}
