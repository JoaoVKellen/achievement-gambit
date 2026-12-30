import type { Fetch } from './accounts/types'
import type { Db } from './db/database'
import * as repo from './db/repo'
import type { GameCard, GenreKey } from '../shared/api'

/**
 * ADN de jogador: os géneros vêm das etiquetas da loja da Steam (IStoreBrowseService/GetItems, sem chave),
 * pedidas uma vez por jogo e guardadas em sync_state.
 */
const URL_BASE = 'https://api.steampowered.com/IStoreBrowseService/GetItems/v1/'
const KEY = 'game_genres'
const BATCH = 50
/** etiqueta da Steam → género mostrado */
const TAG_GENRE: Record<number, GenreKey> = {
  19: 'acao', 21: 'aventura', 122: 'rpg', 9: 'estrategia', 599: 'simulacao', 699: 'corridas', 701: 'desporto', 1664: 'puzzle',
  1625: 'plataformas', 1774: 'tiros', 1663: 'tiros', 1667: 'terror', 1743: 'luta', 1716: 'roguelike', 1662: 'sobrevivencia'
}
/** géneros por jogo que contam para o ADN: os dois com mais votos */
const PER_GAME = 2
const SHOWN = 5

type Stored = Record<string, GenreKey[]>

function read(db: Db): Stored {
  try {
    const v: unknown = JSON.parse(repo.getSyncState(db, KEY) ?? '{}')
    if (!v || typeof v !== 'object') return {}
    // até à 0.24.2, uma resposta vazia da Steam ficava guardada como "sem géneros": sem nenhum género, pede-se outra vez
    return Object.values(v).some((g) => Array.isArray(g) && g.length > 0) ? (v as Stored) : {}
  } catch {
    return {}
  }
}

/** O género principal de cada jogo da Steam, por appid. */
export const mainGenre = (db: Db): ((appId: number | null) => GenreKey | undefined) => {
  const stored = read(db)
  return (appId) => (appId === null ? undefined : stored[appId]?.[0])
}

/** Resposta de GetItems → géneros por appid (lista vazia quando nenhuma etiqueta conta). */
export function parseGenres(json: unknown): Stored {
  const items = (json as { response?: { store_items?: unknown } } | null)?.response?.store_items
  const out: Stored = {}
  for (const it of Array.isArray(items) ? items : []) {
    const appId: unknown = it?.appid ?? it?.id
    if (typeof appId !== 'number' || !Array.isArray(it.tagids)) continue
    // já vêm do mais votado para o menos votado
    const found = (it.tagids as unknown[]).flatMap((id) => (typeof id === 'number' && TAG_GENRE[id] ? [TAG_GENRE[id]] : []))
    out[appId] = [...new Set(found)].slice(0, PER_GAME)
  }
  return out
}

/** Pede os géneros dos jogos que ainda não os têm. Devolve true se guardou algum. */
export async function refreshGenres(db: Db, http: Fetch, appIds: number[]): Promise<boolean> {
  const stored = read(db)
  const missing = [...new Set(appIds)].filter((id) => !stored[id])
  let changed = false
  for (let i = 0; i < missing.length; i += BATCH) {
    const ids = missing.slice(i, i + BATCH)
    const input = { ids: ids.map((appid) => ({ appid })), context: { language: 'english', country_code: 'PT' }, data_request: { include_tag_count: 20 } }
    const res = await http(`${URL_BASE}?input_json=${encodeURIComponent(JSON.stringify(input))}`)
    if (!res.ok) throw new Error(`Steam respondeu ${res.status}`)
    const json = (await res.json()) as { response?: { store_items?: unknown } } | null
    const items = json?.response?.store_items
    // resposta sem jogos nenhuns é uma falha da Steam: este grupo pede-se da próxima vez
    if (!Array.isArray(items) || items.length === 0) continue
    const got = parseGenres(json)
    // um jogo sem página na loja fica com a lista vazia, para não se pedir sempre
    for (const id of ids) stored[id] = got[id] ?? []
    repo.setSyncState(db, KEY, JSON.stringify(stored))
    changed = true
  }
  return changed
}

/** Percentagem de cada género nas horas jogadas (um jogo com dois géneros divide as horas pelos dois). */
export function genreShare(db: Db, games: GameCard[]): { key: GenreKey; pct: number }[] {
  const stored = read(db)
  const sum = new Map<GenreKey, number>()
  let total = 0
  for (const g of games) {
    const keys = g.steamAppId !== null ? stored[g.steamAppId] ?? [] : []
    if (keys.length === 0 || g.hoursPlayed <= 0) continue
    total += g.hoursPlayed
    for (const k of keys) sum.set(k, (sum.get(k) ?? 0) + g.hoursPlayed / keys.length)
  }
  return [...sum.entries()]
    .map(([key, h]) => ({ key, pct: Math.round((h / total) * 100) }))
    .filter((x) => x.pct > 0)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, SHOWN)
}
