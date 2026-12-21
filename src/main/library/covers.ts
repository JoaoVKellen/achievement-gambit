import type { Fetch } from '../accounts/types'
import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { findSteamApp } from '../achievements/fallback'
import { appIdKey } from '../saves/engine'
import { findSgdbGame, sgdbCover } from './steamGridDb'
import { emulationLinks } from '../emulation/config'
import { findLibretroCover } from '../emulation/covers'

/** Um jogo sem capa volta a ser procurado ao fim de uma semana (pode entrar na Steam entretanto). */
export const COVER_RETRY_S = 7 * 24 * 3600
const tried = (gameId: number): string => `cover_checked_${gameId}`

export const steamHeaderUrl = (appId: number): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`

/** Jogos sem imagem nenhuma: sem capa guardada e sem ligação à Steam (os da Steam já têm a arte dela). */
export function coverCandidates(db: Db, nowSec: number): { id: number; name: string }[] {
  const rows = db
    .prepare(
      `SELECT g.id, g.name FROM games g
       WHERE (g.cover_url IS NULL OR g.cover_url = '')
         AND NOT EXISTS (SELECT 1 FROM game_platforms p WHERE p.game_id = g.id AND p.platform = 'steam')
       ORDER BY g.id`
    )
    .all() as { id: number; name: string }[]
  return rows.filter((g) => nowSec - Number(repo.getSyncState(db, tried(g.id)) ?? 0) >= COVER_RETRY_S)
}

/** Ao guardar uma chave nova (ou uma melhor fonte), os jogos sem capa voltam a ser procurados já. */
export function resetCoverChecks(db: Db): void {
  db.prepare(`DELETE FROM sync_state WHERE key LIKE 'cover_checked_%'`).run()
}

/**
 * Capas para os jogos que não trazem imagem (Battle.net, jogos sem loja, alguns da Xbox): se o jogo
 * também está à venda na Steam com o mesmo nome, usa a imagem de lá; senão, com a chave da SteamGridDB,
 * a imagem larga mais votada de lá. Devolve quantos ganharam capa. Nunca lança.
 */
export async function findCovers(deps: { db: Db; http: Fetch; nowSec: number; log(m: string): void; limit?: number; sgdbKey?: string | null }): Promise<number> {
  const { db } = deps
  let found = 0
  let candidates: { id: number; name: string }[]
  try {
    candidates = coverCandidates(db, deps.nowSec).slice(0, deps.limit ?? 20)
  } catch (e) {
    deps.log(`Capas: leitura falhou (${String(e)})`)
    return 0
  }
  const emu = emulationLinks(db)
  for (const g of candidates) {
    try {
      // jogos de consola: primeiro a capa da caixa (libretro), pelo nome do ficheiro do jogo
      const e = emu.get(g.id)?.[0]
      let url = e ? await findLibretroCover(deps.http, e.system, e.path, g.name) : null
      // o plano de recurso das conquistas pode já ter encontrado o jogo na Steam
      const known = Number(repo.getSyncState(db, appIdKey(g.id)))
      const appId = url ? null : Number.isInteger(known) && known > 0 ? known : await findSteamApp(deps.http, g.name)
      if (!url && appId !== null) url = steamHeaderUrl(appId)
      if (!url && deps.sgdbKey) {
        const sgdbId = await findSgdbGame(deps.http, deps.sgdbKey, g.name)
        if (sgdbId !== null) url = await sgdbCover(deps.http, deps.sgdbKey, sgdbId)
      }
      if (url) {
        repo.setCoverIfMissing(db, g.id, url)
        found++
      }
      repo.setSyncState(db, tried(g.id), String(deps.nowSec))
    } catch (e) {
      // sem rede ou Steam em baixo: tenta no próximo ciclo
      deps.log(`Capas: ${g.name} falhou (${e instanceof Error ? e.message : String(e)})`)
    }
  }
  return found
}
