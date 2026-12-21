import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type { Fetch } from '../accounts/types'
import type { AddStoreGameResult, StoreAchievementsView, StoreGameRef, StoreGameView } from '../../shared/api'
import { steamHeaderUrl } from '../library/covers'
import { appIdKey } from '../saves/engine'
import { SteamKeyError, type SteamApi } from '../steam/api'
import { xpFor } from '../xp/rules'
import { detailsForApp } from './details'

/**
 * Loja (0.15.0): a página de um jogo do catálogo, dentro da app. Os detalhes vêm da página da Steam (o mesmo
 * cache da página do jogo da biblioteca), os preços do comparador, e "Adicionar à biblioteca" junta o jogo
 * em Nativo, sem executável, até o jogador o escolher ou o jogo chegar por uma loja.
 */

export const MAX_STORE_TITLE = 200
/** conquistas da Loja guardadas em memória 6 horas (no máximo 60 jogos) */
export const STORE_ACH_TTL_SEC = 6 * 3600
const STORE_ACH_MAX = 60

/** O que chega do ecrã: appid da Steam e o nome. Lança se não for válido. */
export function readStoreRef(ref: unknown): StoreGameRef {
  if (!ref || typeof ref !== 'object') throw new Error('Jogo inválido')
  const r = ref as Record<string, unknown>
  const appId = r.appId
  if (typeof appId !== 'number' || !Number.isSafeInteger(appId) || appId <= 0) throw new Error('Jogo inválido')
  const title = typeof r.title === 'string' ? r.title.replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, MAX_STORE_TITLE) : ''
  if (!title) throw new Error('Jogo sem nome')
  return { appId, title }
}

/** Jogo da biblioteca a quem a lista de recurso deu este appid. */
function fallbackOwner(db: Db, appId: number): number | null {
  const rows = db.prepare("SELECT key FROM sync_state WHERE key LIKE 'fallback_appid_%' AND value = ?").all(String(appId)) as { key: string }[]
  for (const r of rows) {
    const id = Number(r.key.slice('fallback_appid_'.length))
    if (Number.isSafeInteger(id) && db.prepare('SELECT 1 FROM games WHERE id = ?').get(id)) return id
  }
  return null
}

/** O jogo da biblioteca que já é este: pela ligação da Steam, pela da Loja, pelo appid de recurso ou pelo nome. */
export function libraryGameFor(db: Db, appId: number, title: string): number | null {
  return (
    repo.findGameIdByLink(db, 'steam', String(appId)) ??
    repo.findGameIdByLink(db, 'native', `${repo.STORE_LINK_PREFIX}${appId}`) ??
    fallbackOwner(db, appId) ??
    (title ? repo.findGameIdByName(db, title) : null)
  )
}

function wishlistIdFor(db: Db, appId: number): number | null {
  const r = db.prepare('SELECT id FROM wishlist WHERE app_id = ? AND hidden = 0').get(appId) as { id: number } | undefined
  return r?.id ?? null
}

export async function storeGameView(db: Db, ref: StoreGameRef, deps: { http?: Fetch; nowSec: number }): Promise<StoreGameView> {
  const details = deps.http ? await detailsForApp(db, ref.appId, { http: deps.http, nowSec: deps.nowSec }) : null
  return {
    appId: ref.appId,
    name: details?.name ?? ref.title,
    details,
    libraryGameId: libraryGameFor(db, ref.appId, details?.name ?? ref.title),
    wishlistId: wishlistIdFor(db, ref.appId)
  }
}

/**
 * Junta o jogo à biblioteca, em Nativo e por instalar, com a capa da Steam. O appid fica guardado: a lista de
 * conquistas da Steam chega no ciclo seguinte ("por confirmar"), e a página do jogo mostra Acerca de, Galeria e
 * Requisitos. O botão principal passa a ser "Escolher executável".
 */
export function addStoreGame(db: Db, ref: StoreGameRef, name: string = ref.title): AddStoreGameResult {
  const existing = libraryGameFor(db, ref.appId, name)
  if (existing !== null) return { ok: false, error: 'existe', gameId: existing }
  const gameId = db.transaction(() => {
    const id = repo.upsertGame(db, { name, coverUrl: steamHeaderUrl(ref.appId), preferredPlatform: 'native', exePath: null, installed: false })
    repo.addPlatformLink(db, id, { platform: 'native', platformGameId: `${repo.STORE_LINK_PREFIX}${ref.appId}`, installDir: null })
    repo.setSyncState(db, appIdKey(id), String(ref.appId))
    return id
  })()
  return { ok: true, gameId }
}

const achCache = new Map<number, { at: number; view: StoreAchievementsView }>()
export function resetStoreAchievements(): void {
  achCache.clear()
}

/**
 * Conquistas do jogo na Steam: com a chave da Steam, a lista com nomes e raridade; sem ela, só quantas são
 * (a percentagem de jogadores não precisa da chave). Nunca lança.
 */
export async function storeAchievements(
  appId: number,
  deps: { api: SteamApi; hasKey: boolean; nowSec: number }
): Promise<StoreAchievementsView> {
  const hit = achCache.get(appId)
  if (hit && deps.nowSec - hit.at < STORE_ACH_TTL_SEC && hit.at <= deps.nowSec) return hit.view
  let view: StoreAchievementsView
  try {
    const pct = await deps.api.globalPercentages(appId)
    if (!deps.hasKey) {
      view = { status: 'sem-chave', total: Object.keys(pct).length, list: [] }
    } else {
      const schema = await deps.api.schema(appId)
      const list = schema.map((s) => {
        const rarity = pct[s.apiName] ?? null
        return { name: s.name, description: s.description || null, iconUrl: s.icon || null, rarityPct: rarity, xp: xpFor(rarity) }
      })
      // como na Steam: as mais comuns primeiro, as sem percentagem no fim
      list.sort((a, b) => (b.rarityPct ?? -1) - (a.rarityPct ?? -1))
      view = { status: 'ok', total: Math.max(list.length, Object.keys(pct).length), list }
    }
  } catch (e) {
    return { status: e instanceof SteamKeyError ? 'sem-chave' : 'erro', total: 0, list: [] }
  }
  if (achCache.size >= STORE_ACH_MAX) achCache.delete(achCache.keys().next().value as number)
  achCache.set(appId, { at: deps.nowSec, view })
  return view
}
