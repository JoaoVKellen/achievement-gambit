import { existsSync, mkdirSync, readdirSync, readlinkSync, renameSync, rmdirSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'

/** Pasta dos dados e base de dados. Até à 0.28 tinham o nome antigo da app. */
export const DATA_DIR = 'Ourox'
export const DB_FILE = 'ourox.db'
const OLD_DATA_DIR = 'achievement-gambit'
const OLD_DB_FILE = 'gambit.db'

export interface DataPlace {
  dir: string
  db: string
  /** porque ficou alguma coisa com o nome antigo (para o registo) */
  problem: string | null
}

interface Deps {
  rename(from: string, to: string): void
  /** a app antiga ainda tem a pasta aberta? */
  inUse(dir: string): boolean
}

/** Em Linux o Chromium deixa na pasta uma ligação "SingletonLock" para <computador>-<pid>. No Windows a própria mudança de nome falha. */
function chromiumLock(dir: string): boolean {
  try {
    const pid = Number(/-(\d+)$/.exec(readlinkSync(join(dir, 'SingletonLock')))?.[1])
    if (!pid) return false
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

const hasDb = (dir: string): boolean => existsSync(join(dir, DB_FILE)) || existsSync(join(dir, OLD_DB_FILE))
const message = (e: unknown): string => (e instanceof Error ? e.message : String(e))

/** A base de dados com o nome novo. O -wal e o -shm vão primeiro: se a app parar a meio, a mudança acaba na vez seguinte. */
function moveDb(dir: string, rename: Deps['rename']): { db: string; problem: string | null } {
  const old = join(dir, OLD_DB_FILE)
  const db = join(dir, DB_FILE)
  if (existsSync(db) || !existsSync(old)) return { db, problem: null }
  const done: string[] = []
  try {
    for (const end of ['-wal', '-shm', '']) {
      if (!existsSync(old + end)) continue
      rename(old + end, db + end)
      done.push(end)
    }
    return { db, problem: null }
  } catch (e) {
    for (const end of done) renameSync(db + end, old + end)
    return { db: old, problem: message(e) }
  }
}

/** Os instaladores descarregados pelas versões com o nome antigo: já não servem para nada. */
export async function dropOldDownloads(env: Record<string, string | undefined>, home: string): Promise<void> {
  const base = env['LOCALAPPDATA'] || env['XDG_CACHE_HOME'] || join(home, '.cache')
  await rm(join(base, `${OLD_DATA_DIR}-updater`), { recursive: true, force: true })
}

/**
 * A pasta dos dados, com o nome novo. Na primeira vez muda o nome da antiga, com tudo o que lá está
 * (biblioteca, chaves cifradas, capas, sessões das lojas). Se não conseguir, a app continua na antiga
 * e volta a tentar ao abrir. Tem de correr antes de o Electron usar a pasta.
 */
export function openDataDir(base: string, deps: Partial<Deps> = {}): DataPlace {
  const rename = deps.rename ?? renameSync
  const inUse = deps.inUse ?? chromiumLock
  const dir = join(base, DATA_DIR)
  const old = join(base, OLD_DATA_DIR)
  if (!hasDb(dir) && hasDb(old)) {
    const stay = (problem: string): DataPlace => ({ dir: old, db: join(old, existsSync(join(old, DB_FILE)) ? DB_FILE : OLD_DB_FILE), problem })
    if (inUse(old)) return stay('a versão antiga ainda está aberta')
    try {
      // uma pasta nova vazia não atrapalha; com ficheiros lá dentro não se mexe
      if (existsSync(dir)) {
        if (readdirSync(dir).length > 0) return stay(`já existe uma pasta ${dir} com outros ficheiros`)
        rmdirSync(dir)
      }
      mkdirSync(dirname(dir), { recursive: true })
      rename(old, dir)
    } catch (e) {
      return stay(message(e))
    }
  }
  return { dir, ...moveDb(dir, rename) }
}
