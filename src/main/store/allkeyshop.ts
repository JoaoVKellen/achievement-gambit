import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type { PriceLow } from '../../shared/api'

/**
 * Allkeyshop: não tem API pública. Estes são os endereços JSON que o próprio site usa (os mesmos do pacote
 * allkeyshop-api), sem chave: o catálogo de jogos (nome → id) e o histórico de preços de um jogo, loja a loja,
 * com as lojas oficiais marcadas, os códigos de desconto e os mínimos históricos. Preços em euros.
 */
export const AKS_CATALOG_URL = 'https://www.allkeyshop.com/api/v2/vaks.php?action=gameNames&currency=eur'
export const AKS_PRICES_URL = 'https://www.allkeyshop.com/api/price_history_api.php'
/** uma oferta que não aparece há uma semana já não está à venda */
export const OFFER_MAX_AGE_SEC = 7 * 24 * 3600
/** jogo que não está no catálogo: volta a descarregá-lo só se tiver mais de 2 dias */
export const CATALOG_RETRY_SEC = 2 * 24 * 3600

/** "The Witcher® 3: Wild Hunt" e "The Witcher 3 Wild Hunt" dão o mesmo. */
export function aksNorm(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[™®©]/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '')
}

const slug = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[™®©]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** Página de comparação do jogo (o endereço que a Allkeyshop usa para os jogos de PC). */
export function aksPageUrl(name: string): string {
  return `https://www.allkeyshop.com/blog/buy-${slug(name)}-cd-key-compare-prices/`
}

/** Pesquisa no site, quando a página do jogo não existe com aquele nome. */
export function aksSearchUrl(name: string): string {
  return `https://www.allkeyshop.com/blog/?s=${encodeURIComponent(name.trim())}`
}

/** Guarda o catálogo descarregado (substitui o anterior). Devolve quantos jogos ficaram; 0 se veio estragado. */
export function storeCatalog(db: Db, raw: unknown, nowSec: number): number {
  const r = raw as { status?: unknown; games?: unknown } | null
  if (!r || r.status !== 'success' || !Array.isArray(r.games)) return 0
  const rows = new Map<string, { id: number; name: string }>()
  for (const g of r.games as { id?: unknown; name?: unknown }[]) {
    const id = typeof g?.id === 'string' ? Number(g.id) : g?.id
    const name = typeof g?.name === 'string' ? g.name.trim() : ''
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || !name) continue
    const norm = aksNorm(name)
    // nomes repetidos: fica o primeiro (o jogo de PC vem sem sufixo de plataforma)
    if (norm && !rows.has(norm)) rows.set(norm, { id, name })
  }
  if (rows.size === 0) return 0
  db.transaction(() => {
    db.prepare('DELETE FROM aks_catalog').run()
    const ins = db.prepare('INSERT INTO aks_catalog (norm, id, name) VALUES (?, ?, ?)')
    for (const [norm, g] of rows) ins.run(norm, g.id, g.name)
    repo.setSyncState(db, 'aks_catalog_at', String(nowSec))
  })()
  return rows.size
}

export function catalogAt(db: Db): number | null {
  const v = Number(repo.getSyncState(db, 'aks_catalog_at'))
  return Number.isFinite(v) && v > 0 ? v : null
}

/** O jogo no catálogo, só com o mesmo nome (normalizado): não adivinha. */
export function findAksGame(db: Db, title: string): { id: number; name: string } | null {
  const norm = aksNorm(title)
  if (!norm) return null
  const r = db.prepare('SELECT id, name FROM aks_catalog WHERE norm = ?').get(norm) as { id: number; name: string } | undefined
  return r ?? null
}

export interface AksOffer {
  merchant: string
  official: boolean
  /** null = edição normal */
  edition: string | null
  region: string
  /** já com o código de desconto */
  price: number
  voucher: string | null
  /** segundos: quando a Allkeyshop viu este preço pela última vez */
  seen: number
}

export interface AksPrices {
  offers: AksOffer[]
  lowOfficial: PriceLow | null
  lowKeys: PriceLow | null
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0
const isPrice = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0

/** "2026-12-19 23:57:55" (UTC) → segundos */
export function aksTime(v: unknown): number | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(v)) return null
  const ms = Date.parse(`${v.replace(' ', 'T')}Z`)
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null
}

function nameOf(map: unknown, id: unknown): string {
  if (!isRecord(map)) return ''
  const item = map[String(id)]
  return isRecord(item) && typeof item.name === 'string' ? item.name.trim() : ''
}

/**
 * Keys que não ativam em Portugal (só Rússia, Ásia, América, "resto do mundo" sem Europa…).
 * Recebe o código e o nome da região da Allkeyshop.
 */
export function regionWorksInPortugal(code: string, name: string): boolean {
  if (/row$/i.test(code)) return false
  if (/\b(eu|europe|european|global|worldwide|ww|pt|portugal)\b/i.test(name)) return true
  return !/\b(row|rest of (the )?world|ru|russia|cis|asia|india|latam|latin america|us|usa|north america|na|tr|turkey|ar|argentina|br|brazil|cn|china|jp|japan|kr|korea|mena|sea|south ?east asia)\b/i.test(name)
}

/** Lê a resposta do histórico de preços: a oferta atual de cada loja/edição/região e os mínimos históricos. */
export function parseAksPrices(raw: unknown, nowSec: number): AksPrices {
  if (!isRecord(raw) || !Array.isArray(raw.history)) throw new Error('Resposta da Allkeyshop inválida')
  const officialIds = new Set(
    typeof raw.officialMerchants === 'string' && /^(\d+(,\d+)*)?$/.test(raw.officialMerchants)
      ? raw.officialMerchants.split(',').filter(Boolean).map(Number)
      : []
  )
  // o registo mais recente de cada loja/edição/região; se esse estiver estragado, a oferta não entra
  const newest = new Map<string, { entry: Record<string, unknown>; end: number }>()
  for (const e of raw.history) {
    if (!isRecord(e) || !isId(e.merchant_id)) continue
    const end = aksTime(e.end)
    if (end === null) continue
    const key = `${e.merchant_id}|${String(e.edition)}|${String(e.region)}`
    const known = newest.get(key)
    if (!known || end > known.end) newest.set(key, { entry: e, end })
  }
  const offers: AksOffer[] = []
  for (const { entry: e, end } of newest.values()) {
    if (nowSec - end > OFFER_MAX_AGE_SEC || end > nowSec + 86400) continue
    if (!isPrice(e.min_discount_price) || typeof e.edition !== 'string' || typeof e.region !== 'string') continue
    const merchant = nameOf(raw.merchants, e.merchant_id)
    const region = nameOf(raw.regions, e.region)
    const edition = nameOf(raw.editions, e.edition)
    if (!merchant || !region || !edition) continue
    if (!regionWorksInPortugal(e.region, region)) continue
    offers.push({
      merchant,
      official: officialIds.has(e.merchant_id as number),
      edition: /^standard( edition)?$/i.test(edition) ? null : edition,
      region,
      price: Math.round((e.min_discount_price as number) * 100) / 100,
      voucher: typeof e.best_discount_code === 'string' && e.best_discount_code.trim() ? e.best_discount_code.trim().slice(0, 40) : null,
      seen: end
    })
  }
  offers.sort((a, b) => a.price - b.price || a.merchant.localeCompare(b.merchant))
  const low = (v: unknown): PriceLow | null => {
    if (!isRecord(v) || !isId(v.merchant_id)) return null
    const price = typeof v.price === 'string' ? Number(v.price) : v.price
    if (!isPrice(price)) return null
    return { price, currency: 'EUR', shop: nameOf(raw.merchants, v.merchant_id) || null, at: aksTime(v.last_update) }
  }
  return { offers, lowOfficial: low(raw.lower_official_price), lowKeys: low(raw.lower_keyshops_price) }
}

/** A oferta mais barata de cada loja (as outras edições e regiões dessa loja ficam na página da Allkeyshop). */
export function cheapestPerShop(offers: AksOffer[]): AksOffer[] {
  const best = new Map<string, AksOffer>()
  for (const o of offers) {
    const k = o.merchant.toLowerCase()
    const b = best.get(k)
    if (!b || o.price < b.price || (o.price === b.price && b.edition !== null && o.edition === null)) best.set(k, o)
  }
  return [...best.values()].sort((a, b) => a.price - b.price || a.merchant.localeCompare(b.merchant))
}
