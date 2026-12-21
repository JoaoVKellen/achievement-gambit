import type { Fetch } from '../accounts/types'
import type { Db } from '../db/database'
import type { Giveaway, GiveawayStore, CatalogMatch } from '../../shared/api'
import { aksNorm, aksPageUrl } from './allkeyshop'

/**
 * Loja › Grátis para ficar: jogos de PC oferecidos por tempo limitado (Epic, Steam, GOG, Ubisoft, itch.io…),
 * da API pública da GamerPower. Só ofertas oficiais das lojas; a app abre a página da oferta, nunca descarrega nada.
 */
export const GIVEAWAYS_URL = 'https://www.gamerpower.com/api/giveaways?platform=pc&type=game&sort-by=date'
export const GIVEAWAYS_TTL_MS = 60 * 60 * 1000
const MAX = 60

type Json = Record<string, unknown>
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** "PC, Epic Games Store" → epic. A primeira loja conhecida ganha. */
export function giveawayStore(platforms: string): GiveawayStore {
  const p = platforms.toLowerCase()
  if (p.includes('epic')) return 'epic'
  if (p.includes('steam')) return 'steam'
  if (p.includes('gog')) return 'gog'
  if (p.includes('ubisoft')) return 'ubisoft'
  if (p.includes('itch')) return 'itch'
  if (p.includes('battle')) return 'battlenet'
  if (p.includes('origin') || p.includes('ea app')) return 'ea'
  if (p.includes('prime') || p.includes('amazon')) return 'prime'
  return 'outra'
}

/** "Hades (Epic Games) Giveaway" → "Hades". */
export function cleanGiveawayTitle(t: string): string {
  return t
    .replace(/\s+giveaway$/i, '')
    .replace(/\s*\((epic games|steam|gog|ubisoft|itch\.io|prime gaming|indiegala|ea app|origin)( store)?\)\s*$/i, '')
    .replace(/\s+(free\s+)?(on|for|via)\s+(epic games( store)?|steam|gog|itch\.io|prime gaming)$/i, '')
    .trim()
}

/** "2026-12-25 23:59:00" (hora de Lisboa, como a GamerPower usa UTC) → segundos; "N/A" → null. */
function endOf(v: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(v)
  if (!m) return null
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)) / 1000)
}

const httpsOn = (raw: string, hosts: RegExp): string | null => {
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' && hosts.test(u.hostname) ? u.href : null
  } catch {
    return null
  }
}

export function parseGiveaways(raw: unknown, nowSec: number): Giveaway[] {
  if (!Array.isArray(raw)) return []
  const out: Giveaway[] = []
  for (const r of raw as Json[]) {
    if (!r || typeof r !== 'object') continue
    const id = typeof r.id === 'number' && Number.isSafeInteger(r.id) ? r.id : null
    const title = cleanGiveawayTitle(str(r.title))
    const url = httpsOn(str(r.open_giveaway_url) || str(r.open_giveaway), /(^|\.)gamerpower\.com$/)
    if (id === null || !title || !url) continue
    if (str(r.type).toLowerCase() !== 'game') continue
    if (str(r.status) && str(r.status).toLowerCase() !== 'active') continue
    const endsAt = endOf(str(r.end_date))
    if (endsAt !== null && endsAt <= nowSec) continue
    const worth = Number(str(r.worth).replace(/[^0-9.]/g, ''))
    out.push({
      id,
      title,
      store: giveawayStore(str(r.platforms)),
      worth: Number.isFinite(worth) && worth > 0 ? worth : null,
      imageUrl: httpsOn(str(r.image) || str(r.thumbnail), /(^|\.)gamerpower\.com$/),
      endsAt,
      url
    })
    if (out.length >= MAX) break
  }
  return out
}

/** Lê as ofertas com 1 h de cache em memória; em erro devolve a última lista boa. */
export class GiveawayService {
  private cache: { at: number; items: Giveaway[] } | null = null
  constructor(private readonly deps: { http: Fetch; now(): number }) {}

  async list(): Promise<{ items: Giveaway[]; problem: boolean }> {
    const now = this.deps.now()
    if (this.cache && now - this.cache.at < GIVEAWAYS_TTL_MS) return { items: this.cache.items, problem: false }
    try {
      const res = await this.deps.http(GIVEAWAYS_URL)
      // 201 = sem ofertas ativas
      const items = res.status === 201 ? [] : res.ok ? parseGiveaways(await res.json(), Math.floor(now / 1000)) : null
      if (items === null) throw new Error(`HTTP ${res.status}`)
      this.cache = { at: now, items }
      return { items, problem: false }
    } catch {
      return { items: this.cache?.items ?? [], problem: true }
    }
  }

  /** só abre ofertas que a app mostrou */
  urlOf(id: number): string | null {
    return this.cache?.items.find((g) => g.id === id)?.url ?? null
  }
}

/**
 * Pesquisa no catálogo da Allkeyshop (já guardado no PC): encontra jogos que as lojas da pesquisa não têm
 * (exclusivos da Epic, EA, Ubisoft, Battle.net). Primeiro os que começam pelo termo.
 */
export function searchCatalog(db: Db, term: string, limit = 12): CatalogMatch[] {
  const norm = aksNorm(term)
  if (norm.length < 2) return []
  const rows = db
    .prepare(`SELECT name, norm FROM aks_catalog WHERE norm LIKE ? ESCAPE '\\' ORDER BY (CASE WHEN norm LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END), length(norm) LIMIT ?`)
    .all(`%${norm}%`, `${norm}%`, limit) as { name: string; norm: string }[]
  return rows.map((r) => ({ name: r.name, url: aksPageUrl(r.name) }))
}
