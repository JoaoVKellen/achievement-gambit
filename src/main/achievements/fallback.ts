import type { Fetch } from '../accounts/types'
import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { normalizeName } from '../library/normalize'
import type { SteamApi } from '../steam/api'
import { xpFor } from '../xp/rules'
import { appIdKey } from '../saves/engine'

/**
 * Plano de recurso de conquistas: para jogos cuja loja não dá conquistas (Ubisoft, EA, Rockstar, Epic…),
 * vai buscar a lista do mesmo jogo à Steam, encontrado pelo nome normalizado. Essas conquistas ficam
 * "por confirmar" (não dão XP) até uma fonte confirmar o desbloqueio. Quando o jogo passa a ter
 * conquistas próprias (por exemplo, da Xbox), a lista de recurso é retirada.
 */
export interface FallbackDeps {
  db: Db
  http: Fetch
  steam: SteamApi
  nowSec: number
  log: (msg: string) => void
  /** jogos verificados por ciclo */
  limit?: number
}

/** Volta a procurar um jogo sem lista ao fim de 7 dias. */
export const FALLBACK_RETRY_S = 7 * 24 * 3600

const tried = (gameId: number): string => `fallback_checked_${gameId}`

/** Retira a lista de recurso dos jogos que já têm conquistas próprias. */
export function dropRedundantFallback(db: Db): number {
  return db
    .prepare(
      `DELETE FROM achievements WHERE fallback = 1 AND game_id IN (
         SELECT game_id FROM achievements WHERE origin = 'platform' AND fallback = 0)`
    )
    .run().changes
}

/** Jogos sem conquistas oficiais e sem ligação à Steam (aí a Steam já é a fonte). Inclui os jogos nativos (sem loja). */
export function fallbackCandidates(db: Db, nowSec: number): { id: number; name: string }[] {
  const rows = db
    .prepare(
      `SELECT g.id, g.name FROM games g
       WHERE NOT EXISTS (SELECT 1 FROM achievements a WHERE a.game_id = g.id AND a.origin = 'platform')
         AND NOT EXISTS (SELECT 1 FROM game_platforms p WHERE p.game_id = g.id AND p.platform = 'steam')
         -- jogos de consola só por emulação: a lista da Steam é de outra versão do jogo
         AND NOT (
           EXISTS (SELECT 1 FROM game_platforms p WHERE p.game_id = g.id AND p.platform = 'emulacao')
           AND NOT EXISTS (SELECT 1 FROM game_platforms p WHERE p.game_id = g.id AND p.platform <> 'emulacao')
         )
       ORDER BY g.id`
    )
    .all() as { id: number; name: string }[]
  return rows.filter((g) => {
    const last = Number(repo.getSyncState(db, tried(g.id)) ?? 0)
    return nowSec - last >= FALLBACK_RETRY_S
  })
}

/** Procura na loja da Steam um jogo com exatamente o mesmo nome normalizado. */
export async function findSteamApp(http: Fetch, name: string): Promise<number | null> {
  const q = new URLSearchParams({ term: name, l: 'english', cc: 'US' })
  const res = await http(`https://store.steampowered.com/api/storesearch/?${q.toString()}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = (await res.json()) as { items?: { id?: number; name?: string; type?: string }[] }
  const want = normalizeName(name)
  const hit = (data?.items ?? []).find((i) => typeof i.id === 'number' && typeof i.name === 'string' && normalizeName(i.name) === want)
  return hit?.id ?? null
}

/** Corre o plano de recurso para alguns jogos. Devolve quantos jogos ganharam lista. Nunca lança. */
export async function runFallback(deps: FallbackDeps): Promise<number> {
  const { db } = deps
  try {
    dropRedundantFallback(db)
  } catch (e) {
    deps.log(`Plano de recurso: limpeza falhou (${String(e)})`)
  }
  let added = 0
  // os jogos juntados pela Loja já trazem o appid da Steam: passam à frente e não se procuram pelo nome
  const knownOf = (id: number): number | null => {
    const n = Number(repo.getSyncState(db, appIdKey(id)))
    return Number.isSafeInteger(n) && n > 0 ? n : null
  }
  const due = fallbackCandidates(db, deps.nowSec)
  const ordered = [...due.filter((g) => knownOf(g.id) !== null), ...due.filter((g) => knownOf(g.id) === null)]
  for (const g of ordered.slice(0, deps.limit ?? 15)) {
    try {
      const appId = knownOf(g.id) ?? (await findSteamApp(deps.http, g.name))
      if (appId !== null) {
        const schema = await deps.steam.schema(appId)
        const pct = schema.length ? await deps.steam.globalPercentages(appId) : {}
        db.transaction(() => {
          for (const s of schema) {
            const rarity = pct[s.apiName] ?? null
            repo.upsertAchievement(db, {
              gameId: g.id,
              origin: 'platform',
              platform: 'steam',
              apiName: s.apiName,
              name: s.name,
              description: s.description || null,
              iconUrl: s.icon || null,
              rarityPct: rarity,
              xp: xpFor(rarity),
              fallback: true
            })
          }
        })()
        if (schema.length) {
          added++
          // as regras de save encontram o pacote do jogo por este AppID
          repo.setSyncState(db, appIdKey(g.id), String(appId))
        }
      }
      repo.setSyncState(db, tried(g.id), String(deps.nowSec))
    } catch (e) {
      // sem rede ou Steam em baixo: tenta no próximo ciclo
      deps.log(`Plano de recurso: ${g.name} falhou (${e instanceof Error ? e.message : String(e)})`)
    }
  }
  return added
}
