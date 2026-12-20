import path from 'node:path'
import { execFile } from 'node:child_process'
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
    const existing = this.watched.get(gameId)
    if (existing) {
      // já vigiado: manter o estado (evita sessão aberta órfã)
      if (existing.sessionId === null) existing.deadline = this.deps.now() + LAUNCH_TIMEOUT_MS
      return
    }
    const dir = norm(installDir)
    this.watched.set(gameId, {
      dir,
      deadline: this.deps.now() + LAUNCH_TIMEOUT_MS,
      sessionId: null
    })
  }

  /** Estado de um jogo: à espera que abra, a correr, ou não vigiado. */
  status(gameId: number): 'waiting' | 'running' | null {
    const w = this.watched.get(gameId)
    if (!w) return null
    return w.sessionId === null ? 'waiting' : 'running'
  }

  /** Jogos com sessão aberta neste momento. */
  runningGames(): number[] {
    return [...this.watched].filter(([, w]) => w.sessionId !== null).map(([id]) => id)
  }

  /** Há algum jogo à espera de arrancar ou com sessão aberta. */
  hasActive(): boolean {
    return this.watched.size > 0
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

/** Converte a saída JSON do Get-CimInstance Win32_Process. */
export function parseCimJson(text: string): ProcInfo[] {
  const t = text.replace(/^\uFEFF/, '').trim()
  if (!t) return []
  const data = JSON.parse(t) as unknown
  const arr = Array.isArray(data) ? data : [data]
  const out: ProcInfo[] = []
  for (const r of arr as { ProcessId?: number; Name?: string; ExecutablePath?: string | null }[]) {
    if (!r || typeof r.ProcessId !== 'number') continue
    out.push({
      pid: r.ProcessId,
      name: r.Name ?? '',
      path: r.ExecutablePath ? r.ExecutablePath : undefined
    })
  }
  return out
}

const CIM_COMMAND =
  '[Console]::OutputEncoding=[Text.Encoding]::UTF8; ' +
  'Get-CimInstance Win32_Process | Select-Object ProcessId,Name,ExecutablePath | ConvertTo-Json -Compress'

export type ExecText = (file: string, args: string[]) => Promise<string>

const defaultExec: ExecText = (file, args) =>
  new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      { windowsHide: true, timeout: 15000, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8' },
      (err, stdout) => (err ? reject(err) : resolve(stdout))
    )
  })

/** Lista real de processos no Windows (ps-list não devolve path no Windows). */
export async function psListProcesses(exec: ExecText = defaultExec): Promise<ProcInfo[]> {
  const out = await exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', CIM_COMMAND])
  return parseCimJson(out)
}
