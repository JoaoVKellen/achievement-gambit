import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { normalizeName } from '../library/normalize'
import { emuLinkId, parseEmuLinkId } from '../../shared/emulation'
import type { DetectedGame, Detector } from '../platform/types'
import { isInside, readManualEmulators, readRomFolders, saveFoundEmulators } from './config'
import { findEmulators } from './emulators'
import { rpcs3Games, scanRoms, type RomGame } from './roms'

export interface EmulationDetectorOptions {
  db(): Db | null
  env: Record<string, string | undefined>
  /** pastas de jogos do jogador, onde também pode haver emuladores portáteis */
  extraRoots?(): string[]
}

/**
 * Ligações de jogos que já não estão na pasta: saem quando o jogo tem outra ligação, ou vai ganhar
 * uma nesta procura (o mesmo jogo noutra pasta, que se junta pelo nome). Um jogo só com essa ligação
 * fica na biblioteca, como não instalado, para não perder as horas. Pastas que não responderam (disco
 * desligado) não contam.
 */
export function pruneEmulationLinks(db: Db, found: Set<string>, unreachable: string[], foundNames: Set<string> = new Set()): number {
  const rows = db
    .prepare("SELECT p.game_id AS id, p.platform_game_id AS pid, g.name FROM game_platforms p JOIN games g ON g.id = p.game_id WHERE p.platform = 'emulacao'")
    .all() as { id: number; pid: string; name: string }[]
  const count = db.prepare('SELECT COUNT(*) AS n FROM game_platforms WHERE game_id = ?')
  // ficheiros escolhidos à mão (Opções do jogo › Escolher ficheiro) podem estar fora das pastas de jogos
  const chosen = new Set(repo.manualExeGames(db).map((m) => m.exePath.toLowerCase()))
  let removed = 0
  for (const r of rows) {
    if (found.has(r.pid.toLowerCase())) continue
    const p = parseEmuLinkId(r.pid)
    if (p && chosen.has(p.path.toLowerCase())) continue
    if (p && unreachable.some((root) => isInside(p.path, root))) continue
    if ((count.get(r.id) as { n: number }).n > 1 || foundNames.has(normalizeName(r.name))) {
      repo.removePlatformLink(db, 'emulacao', r.pid)
      removed++
    }
  }
  return removed
}

/**
 * Jogos de emulação: os emuladores que o jogador já tem e os jogos das pastas que escolheu em
 * Definições › Emulação (mais a lista do próprio RPCS3). Nada é descarregado.
 */
export function createEmulationDetector(opts: EmulationDetectorOptions): Detector {
  return async ({ fs, reg, log }) => {
    const db = opts.db()
    if (!db) return []
    const emulators = await findEmulators({ fs, reg, env: opts.env, manual: readManualEmulators(db), extraRoots: opts.extraRoots?.(), log })
    saveFoundEmulators(db, emulators)
    const games: RomGame[] = []
    const unreachable: string[] = []
    for (const f of readRomFolders(db)) {
      try {
        const list = await scanRoms(fs, f.system, f.path)
        if (list === null) unreachable.push(f.path)
        else games.push(...list)
      } catch (e) {
        unreachable.push(f.path)
        log(`Emulação: pasta ${f.path} falhou (${String(e)})`)
      }
    }
    for (const e of emulators) {
      if (e.id !== 'rpcs3') continue
      try {
        games.push(...(await rpcs3Games(fs, e.exePath)))
      } catch (err) {
        log(`Emulação: lista do RPCS3 ilegível (${String(err)})`)
      }
    }
    const out: DetectedGame[] = []
    const seen = new Set<string>()
    for (const g of games) {
      const id = emuLinkId(g.system, g.path)
      if (seen.has(id.toLowerCase())) continue
      seen.add(id.toLowerCase())
      out.push({ platform: 'emulacao', platformGameId: id, name: g.name, installDir: g.root, exePath: null, installed: true })
    }
    try {
      pruneEmulationLinks(db, seen, unreachable, new Set(out.map((g) => normalizeName(g.name))))
    } catch (e) {
      log(`Emulação: limpeza das ligações falhou (${String(e)})`)
    }
    return out
  }
}
