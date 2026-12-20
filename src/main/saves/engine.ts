import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { normalizeName } from '../library/normalize'
import type { FileSystem } from '../platform/types'
import { expandVars, isForbidden, parseSave, satisfied, type Parsed, type SaveEnv, type SavePack } from './rules'

/**
 * Motor das regras de save: para cada jogo com lista "por confirmar" (plano de recurso) e com um pacote
 * de regras, lê o save do próprio jogo e confirma as conquistas cuja regra passa. As conquistas da lista
 * sem regra ficam "não verificável". Nunca lê ficheiros de cracks ou emuladores da Steam.
 */
export interface SaveDeps {
  db: Db
  fs: FileSystem
  env: SaveEnv
  packs: SavePack[]
  nowSec: number
  log: (msg: string) => void
  /** só estes jogos (por exemplo, o que acabou de fechar) */
  gameIds?: number[]
}

/** No máximo estes ficheiros por caminho com "*". */
const MAX_FILES = 50

export const appIdKey = (gameId: number): string => `fallback_appid_${gameId}`

interface Target {
  id: number
  name: string
  installDirs: string[]
  appId: number | null
}

function targets(db: Db, gameIds?: number[]): Target[] {
  const rows = db
    .prepare(
      `SELECT DISTINCT g.id, g.name FROM games g
       JOIN achievements a ON a.game_id = g.id AND a.fallback = 1
       ORDER BY g.id`
    )
    .all() as { id: number; name: string }[]
  const want = gameIds ? new Set(gameIds) : null
  const dirs = db.prepare('SELECT install_dir AS d FROM game_platforms WHERE game_id = ? AND install_dir IS NOT NULL')
  return rows
    .filter((r) => !want || want.has(r.id))
    .map((r) => {
      const app = Number(repo.getSyncState(db, appIdKey(r.id)))
      return {
        ...r,
        installDirs: (dirs.all(r.id) as { d: string }[]).map((x) => x.d),
        appId: Number.isInteger(app) && app > 0 ? app : null
      }
    })
}

/** Pacote do jogo: primeiro pelo AppID da Steam da lista, depois pelo nome. */
export function findPack(packs: SavePack[], name: string, appId: number | null): SavePack | null {
  if (appId !== null) {
    const byApp = packs.find((p) => p.steamAppId === appId)
    if (byApp) return byApp
  }
  const n = normalizeName(name)
  return packs.find((p) => p.names.some((x) => normalizeName(x) === n)) ?? null
}

function wildcard(segment: string): RegExp {
  const esc = segment.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
  return new RegExp(`^${esc}$`, 'i')
}

/** Troca cada segmento com "*" pelas pastas ou ficheiros que existem. Só devolve caminhos que existem. */
export async function resolveSaveFiles(fs: FileSystem, pattern: string): Promise<string[]> {
  const parts = pattern.split(/[\\/]+/).filter((p) => p !== '')
  if (parts.length === 0) return []
  let current = [parts[0]]
  for (const seg of parts.slice(1)) {
    if (!seg.includes('*')) {
      current = current.map((c) => `${c}\\${seg}`)
      continue
    }
    const re = wildcard(seg)
    const next: string[] = []
    for (const dir of current) {
      let names: string[] = []
      try {
        names = await fs.list(dir)
      } catch {
        continue
      }
      for (const n of names) if (re.test(n)) next.push(`${dir}\\${n}`)
      if (next.length >= MAX_FILES) break
    }
    current = next.slice(0, MAX_FILES)
    if (current.length === 0) return []
  }
  const out: string[] = []
  for (const p of current) if (await fs.exists(p)) out.push(p)
  return out
}

async function readSaves(deps: SaveDeps, pack: SavePack, installDirs: string[]): Promise<Parsed[]> {
  const files = new Set<string>()
  for (const raw of pack.saves) {
    const bases = raw.includes('{installDir}') ? installDirs : [null]
    for (const dir of bases) {
      const path = expandVars(raw, deps.env, dir)
      if (!path) continue
      for (const f of await resolveSaveFiles(deps.fs, path)) {
        if (isForbidden(f)) deps.log(`Regras de save: ${pack.id} ignorou ${f} (ficheiro de crack ou emulador)`)
        else files.add(f)
      }
    }
  }
  const parsed: Parsed[] = []
  for (const f of files) {
    try {
      const content = pack.format === 'binary' && deps.fs.readBinary ? await deps.fs.readBinary(f) : await deps.fs.readText(f)
      const p = parseSave(pack.format, content)
      if (p) parsed.push(p)
      else deps.log(`Regras de save: ${pack.id} não conseguiu ler ${f}`)
    } catch (e) {
      deps.log(`Regras de save: ${pack.id} falhou a abrir ${f} (${e instanceof Error ? e.message : String(e)})`)
    }
  }
  return parsed
}

/** Lê os saves dos jogos com pacote e confirma as conquistas. Devolve quantas desbloqueou. Nunca lança. */
export async function runSaveRules(deps: SaveDeps): Promise<number> {
  const { db } = deps
  if (deps.packs.length === 0) return 0
  let unlocked = 0
  let list: Target[] = []
  try {
    list = targets(db, deps.gameIds)
  } catch (e) {
    deps.log(`Regras de save: falhou a ler os jogos (${String(e)})`)
    return 0
  }
  for (const g of list) {
    const pack = findPack(deps.packs, g.name, g.appId)
    if (!pack) continue
    try {
      const rows = db
        .prepare(
          `SELECT a.id, a.api_name AS apiName, a.save_state AS saveState, u.unlocked_at AS unlockedAt
           FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
           WHERE a.game_id = ? AND a.fallback = 1`
        )
        .all(g.id) as { id: number; apiName: string; saveState: string | null; unlockedAt: number | null }[]
      const setState = db.prepare('UPDATE achievements SET save_state = ? WHERE id = ?')
      // sem regra possível: "não verificável" (nunca desbloqueável à mão)
      db.transaction(() => {
        for (const r of rows) {
          const want = pack.rules[r.apiName] ? (r.saveState === 'confirmed' ? 'confirmed' : null) : 'unverifiable'
          if (want !== r.saveState) setState.run(want, r.id)
        }
      })()
      const saves = await readSaves(deps, pack, g.installDirs)
      if (saves.length === 0) continue
      db.transaction(() => {
        for (const r of rows) {
          const checks = pack.rules[r.apiName]
          if (!checks || r.unlockedAt !== null) continue
          if (saves.some((s) => satisfied(s, checks))) {
            // a data de desbloqueio é a da primeira leitura em que a regra passou
            repo.unlock(db, r.id, deps.nowSec)
            setState.run('confirmed', r.id)
            unlocked++
          }
        }
      })()
    } catch (e) {
      deps.log(`Regras de save: ${g.name} falhou (${e instanceof Error ? e.message : String(e)})`)
    }
  }
  return unlocked
}
