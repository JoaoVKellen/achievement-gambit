import type { Fetch } from '../accounts/types'
import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { appIdKey } from '../saves/engine'
import { findSgdbGame, sgdbLogo, sgdbTall } from './steamGridDb'
import { COVER_RETRY_S } from './covers'

/**
 * Arte extra das vistas da Biblioteca (0.18.1): capa ao alto e logótipo. Os jogos ligados à Steam usam
 * a arte da Steam diretamente no cartão; aqui ficam os outros. Guardado em sync_state:
 * art_tall_<id>, art_logo_<id> e art_checked_<id> (volta a procurar ao fim de uma semana).
 */
const TALL = 'art_tall_'
const LOGO = 'art_logo_'
const CHECKED = 'art_checked_'

export const steamTallUrl = (appId: number): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`
export const steamLogoUrl = (appId: number): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/logo.png`

/** Arte guardada de todos os jogos, para os cartões. */
export function readExtraArt(db: Db): Map<number, { tall?: string; logo?: string }> {
  const rows = db.prepare(`SELECT key, value FROM sync_state WHERE key LIKE 'art_tall_%' OR key LIKE 'art_logo_%'`).all() as { key: string; value: string }[]
  const out = new Map<number, { tall?: string; logo?: string }>()
  for (const r of rows) {
    const tall = r.key.startsWith(TALL)
    const id = Number(r.key.slice(tall ? TALL.length : LOGO.length))
    if (!Number.isInteger(id) || !/^https:\/\//.test(r.value)) continue
    const a = out.get(id) ?? {}
    if (tall) a.tall = r.value
    else a.logo = r.value
    out.set(id, a)
  }
  return out
}

/** Jogos sem ligação à Steam e sem arte extra ainda procurada (ou procurada há mais de uma semana). */
export function extraArtCandidates(db: Db, nowSec: number): { id: number; name: string }[] {
  const rows = db
    .prepare(
      `SELECT g.id, g.name FROM games g
       WHERE NOT EXISTS (SELECT 1 FROM game_platforms p WHERE p.game_id = g.id AND p.platform = 'steam')
       ORDER BY g.id`
    )
    .all() as { id: number; name: string }[]
  return rows.filter((g) => nowSec - Number(repo.getSyncState(db, CHECKED + g.id) ?? 0) >= COVER_RETRY_S)
}

/**
 * Procura a capa ao alto e o logótipo dos jogos sem Steam: se o plano de recurso já encontrou o jogo
 * na Steam, a arte de lá; senão, com a chave da SteamGridDB, a de lá. Devolve quantos ganharam arte.
 * Nunca lança.
 */
export async function findExtraArt(deps: { db: Db; http: Fetch; nowSec: number; log(m: string): void; sgdbKey?: string | null; limit?: number }): Promise<number> {
  const { db } = deps
  let found = 0
  let candidates: { id: number; name: string }[]
  try {
    candidates = extraArtCandidates(db, deps.nowSec).slice(0, deps.limit ?? 20)
  } catch (e) {
    deps.log(`Arte: leitura falhou (${String(e)})`)
    return 0
  }
  for (const g of candidates) {
    try {
      let tall: string | null = null
      let logo: string | null = null
      const known = Number(repo.getSyncState(db, appIdKey(g.id)))
      if (Number.isInteger(known) && known > 0) {
        tall = steamTallUrl(known)
        logo = steamLogoUrl(known)
      } else if (deps.sgdbKey) {
        const sgdbId = await findSgdbGame(deps.http, deps.sgdbKey, g.name)
        if (sgdbId !== null) {
          tall = await sgdbTall(deps.http, deps.sgdbKey, sgdbId)
          logo = await sgdbLogo(deps.http, deps.sgdbKey, sgdbId)
        }
      }
      // sem chave nem jogo da Steam não há onde procurar; ao guardar a chave, resetExtraArtChecks volta a procurar
      if (tall) repo.setSyncState(db, TALL + g.id, tall)
      if (logo) repo.setSyncState(db, LOGO + g.id, logo)
      if (tall || logo) found++
      repo.setSyncState(db, CHECKED + g.id, String(deps.nowSec))
    } catch (e) {
      deps.log(`Arte: ${g.name} falhou (${e instanceof Error ? e.message : String(e)})`)
    }
  }
  return found
}

/** Chave nova da SteamGridDB: volta a procurar já. */
export function resetExtraArtChecks(db: Db): void {
  db.prepare(`DELETE FROM sync_state WHERE key LIKE 'art_checked_%'`).run()
}
