import path from 'node:path'
import type { Db } from '../db/database'
import { startSession, endSession } from '../db/repo'

export interface ProcInfo {
  pid: number
  path?: string
  name: string
}

export interface SessionWatcherDeps {
  listProcesses(): Promise<ProcInfo[]>
  /** milissegundos desde epoch */
  now(): number
  db: Db
  onGameClosed(gameId: number): void
}

interface Watched {
  dir: string
  deadline: number
  sessionId: number | null
}

const LAUNCH_TIMEOUT_MS = 120_000

function norm(p: string): string {
  let n = path.win32.normalize(p).toLowerCase()
  while (n.length > 3 && (n.endsWith('\\') || n.endsWith('/'))) n = n.slice(0, -1)
  return n
}

function isInside(procPath: string, dir: string): boolean {
  const p = norm(procPath)
  const d = dir.endsWith('\\') ? dir : dir + '\\'
  return p.startsWith(d)
}

export class SessionWatcher {
  private watched = new Map<number, Watched>()

  constructor(private deps: SessionWatcherDeps) {}

  watch(gameId: number, installDir: string): void {
    const dir = norm(installDir)
    this.watched.set(gameId, {
      dir,
      deadline: this.deps.now() + LAUNCH_TIMEOUT_MS,
      sessionId: null
    })
  }

  async tick(): Promise<void> {
    try {
      if (this.watched.size === 0) return
      let procs: ProcInfo[]
      try {
        procs = await this.deps.listProcesses()
      } catch {
        return
      }
      const nowMs = this.deps.now()
      const nowSec = Math.floor(nowMs / 1000) // a BD guarda segundos
      for (const [gameId, w] of [...this.watched]) {
        const running = procs.some((p) => p.path && isInside(p.path, w.dir))
        if (w.sessionId === null) {
          if (running) {
            w.sessionId = startSession(this.deps.db, gameId, nowSec)
          } else if (nowMs > w.deadline) {
            this.watched.delete(gameId)
          }
        } else if (!running) {
          endSession(this.deps.db, w.sessionId, nowSec)
          this.watched.delete(gameId)
          this.deps.onGameClosed(gameId)
        }
      }
    } catch {
      // tick nunca lança
    }
  }
}

/** Lista real de processos (ps-list é ESM; import dinâmico). */
export async function psListProcesses(): Promise<ProcInfo[]> {
  const { default: psList } = await import('ps-list')
  const list = await psList()
  return list.map((p) => ({ pid: p.pid, path: p.path, name: p.name }))
}
