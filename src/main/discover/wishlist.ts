import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { aksNorm } from '../store/allkeyshop'
import { cachedSubjectPrices, readCachedParts, subjectKey, type PriceSubject } from '../store/prices'
import type { PriceLow, PriceSourceId, WishlistItemView } from '../../shared/api'

/** Lista de desejos da Descobrir: guardada na base de dados, com preço alvo e alerta por jogo. */

export const MAX_WISHLIST = 300
export const MAX_TITLE = 200

export interface WishlistRow {
  id: number
  appId: number | null
  title: string
  imageUrl: string | null
  source: 'steam' | 'app'
  addedAt: number
  target: number | null
  alert: boolean
  hidden: boolean
  alertedPrice: number | null
}

const SELECT = `SELECT id, app_id AS appId, title, image_url AS imageUrl, source, added_at AS addedAt, target, alert, hidden,
  alerted_price AS alertedPrice FROM wishlist`

type Raw = Omit<WishlistRow, 'alert' | 'hidden'> & { alert: number; hidden: number }
const toRow = (r: Raw): WishlistRow => ({ ...r, source: r.source === 'steam' ? 'steam' : 'app', alert: r.alert === 1, hidden: r.hidden === 1 })

export function listWishlist(db: Db, opts: { withHidden?: boolean } = {}): WishlistRow[] {
  const rows = db.prepare(`${SELECT} ${opts.withHidden ? '' : 'WHERE hidden = 0'} ORDER BY added_at DESC, id DESC`).all() as Raw[]
  return rows.map(toRow)
}

export function getWishlistItem(db: Db, id: number): WishlistRow | null {
  const r = db.prepare(`${SELECT} WHERE id = ?`).get(id) as Raw | undefined
  return r ? toRow(r) : null
}

export const subjectOf = (r: Pick<WishlistRow, 'appId' | 'title'>): PriceSubject => ({ appId: r.appId, title: r.title })

/** Junta um jogo à lista (ou volta a mostrar um que se tinha tirado). Devolve o id. */
export function addWishlistItem(
  db: Db,
  item: { appId: number | null; title: string; imageUrl: string | null; source: 'steam' | 'app'; addedAt: number }
): number {
  const title = item.title.trim().slice(0, MAX_TITLE)
  if (item.appId !== null) {
    const found = db.prepare('SELECT id FROM wishlist WHERE app_id = ?').get(item.appId) as { id: number } | undefined
    if (found) {
      // juntado à mão depois de tirado: volta; a importação da Steam nunca desfaz um "tirar"
      if (item.source === 'app') db.prepare('UPDATE wishlist SET hidden = 0 WHERE id = ?').run(found.id)
      if (item.imageUrl) db.prepare('UPDATE wishlist SET image_url = COALESCE(image_url, ?) WHERE id = ?').run(item.imageUrl, found.id)
      return found.id
    }
  }
  const count = (db.prepare('SELECT COUNT(*) AS n FROM wishlist').get() as { n: number }).n
  if (count >= MAX_WISHLIST) throw new Error('Lista de desejos cheia')
  return Number(
    db
      .prepare('INSERT INTO wishlist (app_id, title, image_url, source, added_at) VALUES (?, ?, ?, ?, ?)')
      .run(item.appId, title, item.imageUrl, item.source, item.addedAt).lastInsertRowid
  )
}

/** Tirar: os da Steam ficam escondidos (senão a importação seguinte voltava a pô-los); os juntados aqui apagam-se. */
export function removeWishlistItem(db: Db, id: number): void {
  const r = getWishlistItem(db, id)
  if (!r) return
  if (r.source === 'steam') db.prepare('UPDATE wishlist SET hidden = 1 WHERE id = ?').run(id)
  else db.prepare('DELETE FROM wishlist WHERE id = ?').run(id)
}

export function setWishlistTarget(db: Db, id: number, target: number | null): void {
  // novo alvo: o próximo preço no alvo volta a avisar
  db.prepare('UPDATE wishlist SET target = ?, alerted_price = NULL WHERE id = ?').run(target, id)
}

export function setWishlistAlert(db: Db, id: number, on: boolean): void {
  db.prepare('UPDATE wishlist SET alert = ?, alerted_price = NULL WHERE id = ?').run(on ? 1 : 0, id)
}

/**
 * Importa a lista da Steam: junta os jogos novos e apaga os que saíram de lá (só os que vieram da Steam e
 * que o jogador não tirou). Devolve os appids novos.
 */
export function mergeSteamWishlist(db: Db, items: { appId: number; addedAt: number }[], nowSec: number): number[] {
  const added: number[] = []
  db.transaction(() => {
    const keep = new Set(items.map((i) => i.appId))
    const existing = new Map(
      (db.prepare('SELECT id, app_id AS appId, source FROM wishlist WHERE app_id IS NOT NULL').all() as { id: number; appId: number; source: string }[]).map(
        (r) => [r.appId, r]
      )
    )
    for (const it of items) {
      if (existing.has(it.appId)) continue
      const count = (db.prepare('SELECT COUNT(*) AS n FROM wishlist').get() as { n: number }).n
      if (count >= MAX_WISHLIST) break
      // ainda sem nome: o nome vem do pedido seguinte à loja (fica o appid até lá)
      db.prepare('INSERT INTO wishlist (app_id, title, image_url, source, added_at) VALUES (?, ?, NULL, ?, ?)').run(
        it.appId,
        `App ${it.appId}`,
        'steam',
        it.addedAt > 0 && it.addedAt <= nowSec ? it.addedAt : nowSec
      )
      added.push(it.appId)
    }
    for (const [appId, r] of existing) {
      if (r.source === 'steam' && !keep.has(appId)) db.prepare('DELETE FROM wishlist WHERE id = ?').run(r.id)
    }
  })()
  return added
}

/** Nome e imagem vindos da loja (só preenche; o nome que a Steam dá substitui o "App 123" provisório). */
export function setStoreInfo(db: Db, appId: number, info: { name: string; imageUrl: string | null }): void {
  db.prepare(
    `UPDATE wishlist SET title = CASE WHEN title LIKE 'App %' OR source = 'steam' THEN ? ELSE title END,
       image_url = COALESCE(?, image_url) WHERE app_id = ?`
  ).run(info.name.slice(0, MAX_TITLE), info.imageUrl, appId)
}

/** appids Steam da biblioteca e nomes normalizados (para "Já tens"). */
export function ownedIndex(db: Db): { appIds: Set<number>; names: Set<string> } {
  const appIds = new Set(
    (db.prepare("SELECT platform_game_id AS id FROM game_platforms WHERE platform = 'steam'").all() as { id: string }[])
      .map((r) => Number(r.id))
      .filter((n) => Number.isSafeInteger(n))
  )
  const names = new Set((db.prepare('SELECT name FROM games').all() as { name: string }[]).map((r) => aksNorm(r.name)).filter(Boolean))
  return { appIds, names }
}

export function isOwned(idx: ReturnType<typeof ownedIndex>, appId: number | null, title: string): boolean {
  return (appId !== null && idx.appIds.has(appId)) || idx.names.has(aksNorm(title))
}

function lowest(a: PriceLow | null, b: PriceLow | null): PriceLow | null {
  if (!a) return b
  if (!b) return a
  return b.currency === a.currency && b.price < a.price ? b : a
}

export function wishlistView(db: Db, keys: Record<PriceSourceId, boolean>): WishlistItemView[] {
  const owned = ownedIndex(db)
  return listWishlist(db).map((r) => {
    const v = cachedSubjectPrices(db, subjectOf(r), keys)
    const official = v.cheapestOfficial ?? v.official[0] ?? null
    const best = v.cheapest
    return {
      id: r.id,
      appId: r.appId,
      title: r.title,
      imageUrl: r.imageUrl,
      source: r.source,
      addedAt: r.addedAt,
      target: r.target,
      alert: r.alert,
      official,
      keyshop: v.keyshop,
      best,
      historyLow: lowest(v.historyLow, v.historyLowKeys),
      atTarget: r.target !== null && best !== null && best.currency === 'EUR' && best.price <= r.target + 1e-9,
      owned: isOwned(owned, r.appId, r.title),
      allkeyshopUrl: v.allkeyshopUrl,
      ggdealsUrl: v.ggdealsUrl,
      fetchedAt: v.fetchedAt,
      soon: official ? null : readCachedParts(db, subjectKey(subjectOf(r))).steam?.soon ?? null
    }
  })
}

export interface PriceAlert {
  id: number
  title: string
  price: number
  currency: string
  shop: string
  target: number
  imageUrl: string | null
}

/**
 * Alertas de preço: avisa uma vez quando o melhor preço chega ao alvo, e outra vez só se descer mais.
 * Quando volta a subir acima do alvo, o próximo preço no alvo volta a avisar. Jogos que já tem não avisam.
 */
export function checkPriceAlerts(db: Db, keys: Record<PriceSourceId, boolean>): PriceAlert[] {
  const out: PriceAlert[] = []
  const items = wishlistView(db, keys)
  const rows = new Map(listWishlist(db).map((r) => [r.id, r]))
  db.transaction(() => {
    for (const it of items) {
      const row = rows.get(it.id)
      if (!row || !it.alert || it.target === null || !it.best || it.owned) continue
      if (it.atTarget) {
        if (row.alertedPrice === null || it.best.price < row.alertedPrice - 0.009) {
          out.push({ id: it.id, title: it.title, price: it.best.price, currency: it.best.currency, shop: it.best.shop, target: it.target, imageUrl: it.imageUrl })
          db.prepare('UPDATE wishlist SET alerted_price = ? WHERE id = ?').run(it.best.price, it.id)
        }
      } else if (row.alertedPrice !== null) {
        db.prepare('UPDATE wishlist SET alerted_price = NULL WHERE id = ?').run(it.id)
      }
    }
  })()
  return out
}

/** Hora da última importação da lista da Steam e o estado dela. */
export function wishlistSync(db: Db): { at: number | null; status: string | null } {
  const at = Number(repo.getSyncState(db, 'wishlist_synced_at'))
  return { at: Number.isFinite(at) && at > 0 ? at : null, status: repo.getSyncState(db, 'wishlist_status') }
}
