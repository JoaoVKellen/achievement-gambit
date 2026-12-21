import type { Db } from '../db/database'
import type { Fetch } from '../accounts/types'
import type { GamePricesView, Platform, PriceLow, PriceOffer, PriceSource, PriceSourceId } from '../../shared/api'
import { detailsAppId } from './details'
import {
  AKS_CATALOG_URL,
  AKS_PRICES_URL,
  CATALOG_RETRY_SEC,
  aksPageUrl,
  aksNorm,
  aksSearchUrl,
  catalogAt,
  cheapestPerShop,
  findAksGame,
  parseAksPrices,
  storeCatalog,
  type AksOffer
} from './allkeyshop'

/**
 * Separador Comprar: preços da Steam (sem chave), da Allkeyshop (sem chave: lojas oficiais e de keys loja a loja,
 * códigos de desconto, mínimos históricos) e do GG.deals (chave opcional: segunda opinião). Cada fonte guarda
 * a sua hora: se uma falha, mostram-se os últimos preços dela. Só se pede o jogo aberto, nunca a biblioteca inteira.
 */

export const PRICES_TTL_SEC = 6 * 3600
const GG = 'https://api.gg.deals/v1/prices'
/** A API do GG.deals não tem Portugal; a região europeia dá euros. */
export const GG_REGION = 'eu'
/** lojas de keys mostradas loja a loja (as outras ficam na página da Allkeyshop) */
export const MAX_KEYSHOPS = 8

export type PriceKeys = Record<PriceSourceId, string | null>
type Source = PriceSource
type ProblemKind = 'limite' | 'chave' | 'erro'

export interface SteamPart {
  at: number
  price: { final: number; initial: number; cut: number; currency: string } | null
  /** jogo ainda por lançar na Steam, com a data como a loja a mostra (null = por anunciar) */
  soon?: { date: string | null } | null
}
interface AksPart {
  at: number
  /** id do jogo na Allkeyshop e o nome lá (para a página); null = não está no catálogo */
  id: number | null
  name: string | null
  offers: AksOffer[]
  lowOfficial: PriceLow | null
  lowKeys: PriceLow | null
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
export interface PriceParts { steam?: SteamPart; allkeyshop?: AksPart; ggdeals?: GgPart }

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
  // a Allkeyshop não usa chave: 403 é a proteção do site, não uma chave recusada
  if ((res.status === 401 || res.status === 403) && source === 'ggdeals') throw new PriceError('chave')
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

/** Catálogo a ser descarregado (um só pedido, mesmo com vários jogos abertos ao mesmo tempo). */
let catalogJob: Promise<void> | null = null

async function ensureCatalog(db: Db, http: Fetch, nowSec: number): Promise<void> {
  if (!catalogJob) {
    catalogJob = (async () => {
      const raw = await call(http, 'allkeyshop', AKS_CATALOG_URL, nowSec)
      if (storeCatalog(db, raw, nowSec) === 0) throw new PriceError('erro')
    })().finally(() => {
      catalogJob = null
    })
  }
  return catalogJob
}

async function fetchAks(db: Db, http: Fetch, title: string, known: { id: number; name: string } | null, nowSec: number): Promise<AksPart> {
  let game = known ?? findAksGame(db, title)
  if (!game) {
    const at = catalogAt(db)
    // o catálogo tem 200 mil jogos: só se descarrega quando falta e, para um jogo que lá não está, de 2 em 2 dias
    if (at === null || nowSec - at >= CATALOG_RETRY_SEC) {
      await ensureCatalog(db, http, nowSec)
      game = findAksGame(db, title)
    }
  }
  if (!game) return { at: nowSec, id: null, name: null, offers: [], lowOfficial: null, lowKeys: null }
  const qs = new URLSearchParams({ normalised_name: String(game.id), currency: 'EUR', database: 'allkeyshop.com', v2: '1' })
  const raw = await call(http, 'allkeyshop', `${AKS_PRICES_URL}?${qs.toString()}`, nowSec)
  let parsed
  try {
    parsed = parseAksPrices(raw, nowSec)
  } catch {
    throw new PriceError('erro')
  }
  return { at: nowSec, id: game.id, name: game.name, ...parsed }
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

function aksOffer(o: AksOffer, url: string): PriceOffer {
  return {
    shop: o.merchant,
    kind: o.official ? 'oficial' : 'keys',
    price: o.price,
    regular: null,
    cut: 0,
    voucher: o.voucher,
    url,
    currency: 'EUR',
    edition: o.edition,
    region: o.region,
    via: 'allkeyshop'
  }
}

const byPrice = (a: PriceOffer, b: PriceOffer): number => a.price - b.price || a.shop.localeCompare(b.shop)

/** Junta as fontes no que o separador mostra. */
export function buildPricesView(
  parts: PriceParts,
  ctx: { appId: number | null; keys: Record<PriceSourceId, boolean>; owned: Platform[]; problems: GamePricesView['problems'] }
): GamePricesView {
  const aks = parts.allkeyshop?.id ? parts.allkeyshop : undefined
  const gg = ctx.keys.ggdeals ? parts.ggdeals : undefined
  const aksUrl = aks?.name ? aksPageUrl(aks.name) : null

  const official: PriceOffer[] = []
  const steam = parts.steam?.price
  if (steam && ctx.appId !== null) {
    official.push({ shop: 'Steam', kind: 'oficial', price: steam.final, regular: steam.initial, cut: steam.cut, voucher: null, url: steamStoreUrl(ctx.appId), currency: steam.currency })
  }
  const shops = aks && aksUrl ? cheapestPerShop(aks.offers) : []
  for (const o of shops) {
    // a Steam vem direta da loja (com o desconto e a página certa)
    if (o.official && !(official.length && /^steam$/i.test(o.merchant))) official.push(aksOffer(o, aksUrl!))
  }
  // sem lojas oficiais da Allkeyshop, o GG.deals ainda dá a loja oficial mais barata (sem dizer qual)
  if (gg?.found && gg.retail !== null && gg.url && gg.currency && !official.some((o) => o.currency === gg.currency && o.price <= gg.retail!)) {
    official.push({ shop: 'Loja oficial mais barata (GG.deals)', kind: 'oficial', price: gg.retail, regular: null, cut: 0, voucher: null, url: gg.url, currency: gg.currency, via: 'ggdeals' })
  }
  official.sort(byPrice)

  const keyshops: PriceOffer[] = shops.filter((o) => !o.official).slice(0, MAX_KEYSHOPS).map((o) => aksOffer(o, aksUrl!))
  if (gg?.found && gg.keyshops !== null && gg.url && gg.currency) {
    keyshops.push({ shop: 'GG.deals (melhor oferta)', kind: 'keys', price: gg.keyshops, regular: null, cut: 0, voucher: null, url: gg.url, currency: gg.currency, via: 'ggdeals' })
  }
  keyshops.sort(byPrice)

  const keyshop = keyshops[0] ?? null
  const cheapestOfficial = official[0] ?? null
  const cheapest =
    keyshop && (!cheapestOfficial || (keyshop.currency === cheapestOfficial.currency && keyshop.price < cheapestOfficial.price))
      ? keyshop
      : cheapestOfficial

  const historyLow =
    aks?.lowOfficial ?? (gg?.found && gg.histRetail !== null && gg.currency ? { price: gg.histRetail, currency: gg.currency, shop: null, at: null } : null)

  const used = [parts.steam?.at, parts.allkeyshop?.at, gg?.at].filter((x): x is number => typeof x === 'number')
  const found = official.length > 0 || keyshop !== null
  return {
    status: found ? 'ok' : used.length === 0 ? 'sem-ligacao' : 'nao-encontrado',
    fetchedAt: used.length ? Math.min(...used) : null,
    keys: ctx.keys,
    cheapest,
    cheapestOfficial: cheapest?.kind === 'keys' ? cheapestOfficial : cheapest,
    official,
    keyshop,
    keyshops,
    allkeyshopUrl: aksUrl,
    ggdealsUrl: gg?.found ? gg.url : null,
    historyLow,
    historyLowKeys: aks?.lowKeys ?? null,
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

/** Jogo de que se querem os preços: appid Steam (quando há) e o nome (Allkeyshop, GG.deals). */
export interface PriceSubject {
  appId: number | null
  title: string
}

export interface FetchPriceDeps {
  http: Fetch
  keys: PriceKeys
  nowSec: number
  refresh?: boolean
  /** fontes a pedir (por defeito todas as que se podem) */
  only?: Source[]
}

/**
 * Atualiza as fontes com mais de 6 horas (ou todas, com refresh). Muda parts no sítio; devolve se houve pedidos
 * e os problemas de cada fonte que falhou (as que falham guardam os preços antigos).
 */
export async function fetchPriceParts(
  db: Db,
  parts: PriceParts,
  game: PriceSubject,
  deps: FetchPriceDeps
): Promise<{ fetched: boolean; problems: GamePricesView['problems'] }> {
  const { appId, title } = game
  const want = (s: Source): boolean => !deps.only || deps.only.includes(s)
  const due = (p?: { at: number }): boolean => deps.refresh === true || !p || deps.nowSec - p.at >= PRICES_TTL_SEC || p.at > deps.nowSec
  const problems: GamePricesView['problems'] = []
  const jobs: Promise<void>[] = []
  const run = (source: Source, job: () => Promise<void>): void => {
    jobs.push(job().catch((e: unknown) => void problems.push({ source, kind: e instanceof PriceError ? e.kind : 'erro' })))
  }
  if (want('steam') && appId !== null && due(parts.steam)) run('steam', async () => { parts.steam = await fetchSteam(deps.http, appId, deps.nowSec) })
  if (want('allkeyshop') && due(parts.allkeyshop)) {
    const known = !deps.refresh && parts.allkeyshop?.id && parts.allkeyshop.name ? { id: parts.allkeyshop.id, name: parts.allkeyshop.name } : null
    run('allkeyshop', async () => { parts.allkeyshop = await fetchAks(db, deps.http, title, known, deps.nowSec) })
  }
  const ggKey = deps.keys.ggdeals
  if (want('ggdeals') && ggKey && due(parts.ggdeals)) run('ggdeals', async () => { parts.ggdeals = await fetchGg(deps.http, ggKey, game, deps.nowSec) })
  if (jobs.length) await Promise.all(jobs)
  problems.sort((a, b) => a.source.localeCompare(b.source))
  return { fetched: jobs.length > 0, problems }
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
  const parts = readPriceParts(db, gameId)
  const before = { ...parts }
  const { fetched, problems } = await fetchPriceParts(db, parts, { appId, title }, deps)
  const merged = fetched ? mergeFetched(readPriceParts(db, gameId), before, parts) : parts
  if (fetched) writePriceParts(db, gameId, merged)
  return buildPricesView(merged, { appId, keys: { ggdeals: !!deps.keys.ggdeals }, owned: ownedPlatforms(db, gameId), problems })
}

/** Chave da cache de preços de um jogo fora da biblioteca. */
export function subjectKey(s: PriceSubject): string {
  return s.appId !== null ? `app:${s.appId}` : `title:${aksNorm(s.title)}`
}

export function readCachedParts(db: Db, key: string): PriceParts {
  const r = db.prepare('SELECT json FROM price_cache WHERE key = ?').get(key) as { json: string } | undefined
  if (!r) return {}
  try {
    const p = JSON.parse(r.json) as PriceParts
    return p && typeof p === 'object' ? p : {}
  } catch {
    return {}
  }
}

export function writeCachedParts(db: Db, key: string, parts: PriceParts): void {
  db.prepare('INSERT INTO price_cache (key, json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET json = excluded.json').run(key, JSON.stringify(parts))
}

/** Preço da Steam vindo de outro pedido (lista de desejos, promoções): conta como leitura da Steam. */
export function setSteamPart(db: Db, subject: PriceSubject, price: SteamPart['price'], nowSec: number, soon?: SteamPart['soon']): void {
  const key = subjectKey(subject)
  const parts = readCachedParts(db, key)
  parts.steam = soon === undefined ? { at: nowSec, price } : { at: nowSec, price, soon }
  writeCachedParts(db, key, parts)
}

/** As fontes que mudaram neste pedido (de `before` para `after`) por cima das guardadas agora (`current`). */
export function mergeFetched(current: PriceParts, before: PriceParts, after: PriceParts): PriceParts {
  const out: PriceParts = { ...current }
  for (const k of Object.keys(after) as (keyof PriceParts)[]) {
    if (after[k] !== before[k]) (out as Record<string, unknown>)[k] = after[k]
  }
  return out
}

/** Preços de um jogo fora da biblioteca (cache de 6 horas por fonte, como o separador Comprar). */
export async function subjectPrices(db: Db, subject: PriceSubject, deps: FetchPriceDeps): Promise<GamePricesView> {
  const key = subjectKey(subject)
  const parts = readCachedParts(db, key)
  const before = { ...parts }
  const { fetched, problems } = await fetchPriceParts(db, parts, subject, deps)
  // enquanto se esperava pela loja, outro pedido (preços da Steam da lista, Explorar) pode ter escrito noutra fonte:
  // grava-se só o que este pedido leu, por cima do que está guardado agora
  const merged = fetched ? mergeFetched(readCachedParts(db, key), before, parts) : parts
  if (fetched) writeCachedParts(db, key, merged)
  return buildPricesView(merged, { appId: subject.appId, keys: { ggdeals: !!deps.keys.ggdeals }, owned: [], problems })
}

/** Os preços guardados de um jogo fora da biblioteca, sem pedir nada. */
export function cachedSubjectPrices(db: Db, subject: PriceSubject, keys: Record<PriceSourceId, boolean>): GamePricesView {
  return buildPricesView(readCachedParts(db, subjectKey(subject)), { appId: subject.appId, keys, owned: [], problems: [] })
}

function urlsOf(parts: PriceParts, appId: number | null, keys: Record<PriceSourceId, boolean>): Set<string> {
  const v = buildPricesView(parts, { appId, keys, owned: [], problems: [] })
  const urls = new Set<string>([...v.official, ...v.keyshops].map((o) => o.url))
  if (v.allkeyshopUrl) urls.add(v.allkeyshopUrl)
  if (v.ggdealsUrl) urls.add(v.ggdealsUrl)
  if (appId !== null) urls.add(steamStoreUrl(appId))
  return urls
}

/** Endereços que a última leitura de preços deu para este jogo (só esses se abrem). */
export function offerUrls(db: Db, gameId: number, keys: Record<PriceSourceId, boolean>): Set<string> {
  return urlsOf(readPriceParts(db, gameId), detailsAppId(db, gameId), keys)
}

/** O mesmo para um jogo da Loja (fora da biblioteca): a página da Steam e o que a última leitura deu. */
export function subjectOfferUrls(db: Db, subject: PriceSubject, keys: Record<PriceSourceId, boolean>): Set<string> {
  return urlsOf(readCachedParts(db, subjectKey(subject)), subject.appId, keys)
}

/**
 * A página da Allkeyshop é feita a partir do nome; se o site disser que não existe (404), abre a pesquisa.
 * Outros endereços passam como estão.
 */
export async function resolveOfferUrl(db: Db, gameId: number, url: string, http: Fetch | undefined): Promise<string> {
  return resolveAksUrl(readPriceParts(db, gameId), url, http)
}

export async function resolveSubjectOfferUrl(db: Db, subject: PriceSubject, url: string, http: Fetch | undefined): Promise<string> {
  return resolveAksUrl(readCachedParts(db, subjectKey(subject)), url, http)
}

async function resolveAksUrl(parts: PriceParts, url: string, http: Fetch | undefined): Promise<string> {
  const aks = parts.allkeyshop
  if (!http || !aks?.name || url !== aksPageUrl(aks.name)) return url
  try {
    const res = await http(url, { method: 'HEAD' })
    return res.status === 404 ? aksSearchUrl(aks.name) : url
  } catch {
    return url
  }
}

/** Página da Steam: abre na app da Steam quando está instalada. */
export function steamStoreAppId(url: string): number | null {
  const m = /^https:\/\/store\.steampowered\.com\/app\/(\d{1,10})\/$/.exec(url)
  return m ? Number(m[1]) : null
}

/** Testa uma chave com um pedido pequeno (Half-Life 2). 'invalida' só quando a fonte a recusa. */
export async function checkPriceKey(http: Fetch, source: PriceSourceId, key: string, nowSec: number): Promise<'ok' | 'invalida' | 'sem-resposta'> {
  const k = encodeURIComponent(key)
  const url = `${GG}/by-steam-app-id/?ids=220&key=${k}&region=${GG_REGION}`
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
