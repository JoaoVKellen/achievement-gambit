import path from 'node:path'
import { PersistentShell } from './procShell'
import { execFile } from 'node:child_process'
import type { Db } from '../db/database'
import { startSession, endSession, touchSession } from '../db/repo'
import { GENERIC_EXES } from './exeIndex'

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
  /**
   * Pastas dos jogos instalados. Com ela, o vigia também dá pelos jogos abertos fora do Ourox
   * (pela Steam, pela Epic, por um atalho…) e abre-lhes uma sessão como aos outros.
   */
  installedDirs?(): { gameId: number; dir: string }[]
  /** Uma sessão abriu (jogo lançado pelo Ourox ou encontrado aberto). */
  onSessionStarted?(gameId: number): void
  /**
   * Executáveis de uma pasta de jogo (caminhos relativos, minúsculas), ou null enquanto não se sabe.
   * Reconhecem o jogo quando o Windows não deixa ler o caminho do processo (anti-batota) ou quando o
   * jogo corre por outro caminho para a mesma pasta.
   */
  exesOf?(dir: string): string[] | null
}

interface Watched {
  dir: string
  deadline: number
  sessionId: number | null
  /** processos do jogo na última leitura */
  pids?: number[]
  /** última vez (segundos) que ficou gravado que o jogo continua aberto */
  seenAt?: number
}

/** De quanto em quanto tempo se grava que o jogo continua aberto (o tick é de 5 em 5 s). */
const SEEN_EVERY_S = 30
/**
 * O vigia corre de 5 em 5 s. Um intervalo maior do que isto entre duas leituras quer dizer que o PC
 * esteve suspenso (ou a app parada): o tempo desse intervalo não conta como tempo de jogo.
 */
export const SLEEP_GAP_S = 600
/** Sem aviso de que acordou ao fim deste tempo, volta-se a ler na mesma. */
const WAKE_LOST_S = 30

const LAUNCH_TIMEOUT_MS = 120_000
/** Sem jogos vigiados, a lista de processos (PowerShell, caro) só é lida de 30 em 30 s. */
export const AUTO_SCAN_MS = 30_000

/**
 * Executáveis que vivem na pasta de um jogo mas não são o jogo (relatórios de erro, launchers e
 * serviços das lojas). Não abrem sessão sozinhos.
 */
const NOT_THE_GAME = new Set([
  'crashreportclient.exe', 'unitycrashhandler64.exe', 'unitycrashhandler32.exe', 'crashpad_handler.exe',
  'crashhandler.exe', 'bugsplat.exe', 'bssndrpt.exe', 'werfault.exe', 'unins000.exe', 'setup.exe',
  'steam.exe', 'steamwebhelper.exe', 'steamservice.exe', 'epicgameslauncher.exe', 'epicwebhelper.exe',
  'eadesktop.exe', 'eabackgroundservice.exe', 'upc.exe', 'ubisoftconnect.exe', 'uplaywebcore.exe',
  'galaxyclient.exe', 'galaxyclientservice.exe', 'battle.net.exe', 'agent.exe', 'rockstarservice.exe',
  'socialclubhelper.exe', 'launcherpatcher.exe', 'gamingservices.exe', 'xboxpcapp.exe',
  // programas da Steam que ficam sempre abertos (o Wallpaper Engine não é um jogo a decorrer)
  'wallpaper32.exe', 'wallpaper64.exe', 'webwallpaper32.exe'
])

function notTheGame(p: ProcInfo): boolean {
  // em Linux os mesmos programas não acabam em .exe
  return NOT_THE_GAME.has(p.name.toLowerCase()) || NOT_THE_GAME.has(`${p.name.toLowerCase()}.exe`) || (!!p.path && NOT_THE_GAME.has(path.win32.basename(p.path).toLowerCase()))
}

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

/** Pastas rasas (C:\\Jogos) ou que contêm a pasta de outro jogo não servem para reconhecer um jogo. */
export function usableDirs(list: { gameId: number; dir: string }[]): { gameId: number; dir: string }[] {
  const seen = new Set<string>()
  const dirs: { gameId: number; dir: string }[] = []
  for (const x of list) {
    if (!x.dir) continue
    const dir = norm(x.dir)
    // c:\\pasta\\jogo no mínimo: a raiz do disco ou uma pasta solta apanhariam tudo
    if (dir.split('\\').filter(Boolean).length < 3 || seen.has(dir)) continue
    seen.add(dir)
    dirs.push({ gameId: x.gameId, dir })
  }
  return dirs.filter((a) => !dirs.some((b) => b !== a && b.dir.startsWith(a.dir + '\\')))
}

/**
 * De que jogo é cada processo: primeiro pela pasta; depois, sem caminho legível, pelo nome do executável
 * (só se for de um jogo só e não for um nome comum); com caminho noutra raiz, pelo fim do caminho
 * (bin\\jogo.exe), para apanhar junções e discos montados numa pasta.
 */
export function processOwner(
  dirs: { gameId: number; dir: string }[],
  exesOf?: (dir: string) => string[] | null
): (p: ProcInfo) => number | null {
  const byName = new Map<string, Set<number>>()
  const tails: { tail: string; gameId: number }[] = []
  if (exesOf) {
    for (const { gameId, dir } of dirs) {
      let exes: string[] | null = null
      try { exes = exesOf(dir) } catch { exes = null }
      for (const rel of exes ?? []) {
        const name = path.win32.basename(rel).toLowerCase()
        if (GENERIC_EXES.has(name) || NOT_THE_GAME.has(name)) continue
        const set = byName.get(name) ?? new Set<number>()
        set.add(gameId)
        byName.set(name, set)
        if (rel.includes('\\')) tails.push({ tail: '\\' + rel.toLowerCase(), gameId })
      }
    }
  }
  const only = (ids: Set<number> | undefined): number | null => (ids && ids.size === 1 ? [...ids][0] : null)
  return (p) => {
    if (p.path) {
      const inside = dirs.find((d) => isInside(p.path as string, d.dir))
      if (inside) return inside.gameId
      const n = norm(p.path)
      return only(new Set(tails.filter((t) => n.endsWith(t.tail)).map((t) => t.gameId)))
    }
    return only(byName.get(p.name.toLowerCase()))
  }
}

export class SessionWatcher {
  private watched = new Map<number, Watched>()
  private lastScan = Number.NEGATIVE_INFINITY
  /** quantas vezes se leram os processos com sucesso */
  private reads = 0
  /** segundos da última leitura dos processos com sessões abertas */
  private lastTickSec: number | null = null
  /** quando o sistema avisou que ia suspender (null = acordado) */
  private asleepSec: number | null = null
  /** acordou desde a última leitura */
  private wasAsleep = false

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

  /** Vê já se o jogo está aberto ou a abrir; null se não deu para ler os processos. */
  async isOpenNow(gameId: number): Promise<boolean | null> {
    const before = this.reads
    await this.tick({ scan: true })
    if (this.status(gameId) !== null) return true
    return this.reads === before ? null : false
  }

  /** Jogos com sessão aberta neste momento. */
  runningGames(): number[] {
    return [...this.watched].filter(([, w]) => w.sessionId !== null).map(([id]) => id)
  }

  /** Processos dos jogos com sessão aberta, na última leitura. */
  runningPids(): number[] {
    return [...this.watched.values()].flatMap((w) => (w.sessionId !== null ? w.pids ?? [] : []))
  }

  /** Há algum jogo à espera de arrancar ou com sessão aberta. */
  hasActive(): boolean {
    return this.watched.size > 0
  }

  /** O aparelho vai suspender: até acordar não se lê nada, para a pausa começar na última leitura. */
  suspended(): void {
    this.asleepSec = Math.floor(this.deps.now() / 1000)
  }

  /** O aparelho acordou: o tempo desde a última leitura foi pausa, por curta que seja. */
  resumed(): void {
    this.asleepSec = null
    this.wasAsleep = true
  }

  /**
   * Lê os processos e atualiza as sessões. Sem jogos vigiados, só lê de 30 em 30 s, à procura de
   * jogos abertos fora do Ourox; `scan: true` procura já (ao abrir o quick overlay).
   */
  async tick(opts: { scan?: boolean } = {}): Promise<void> {
    try {
      const startMs = this.deps.now()
      if (this.asleepSec !== null) {
        if (startMs / 1000 - this.asleepSec < WAKE_LOST_S) return
        // o aviso de acordar perdeu-se (ou nem chegou a suspender)
        this.resumed()
      }
      const canScan = !!this.deps.installedDirs
      const scanDue = canScan && (opts.scan === true || startMs - this.lastScan >= AUTO_SCAN_MS)
      if (this.watched.size === 0 && !scanDue) return
      let procs: ProcInfo[]
      try {
        procs = await this.deps.listProcesses()
      } catch {
        return
      }
      this.reads++
      const nowMs = this.deps.now()
      const nowSec = Math.floor(nowMs / 1000) // a BD guarda segundos
      // PC suspenso com o jogo aberto: as sessões abertas acabam na última leitura antes da pausa
      const pausedAt = this.lastTickSec !== null && (this.wasAsleep || nowSec - this.lastTickSec > SLEEP_GAP_S) ? this.lastTickSec : null
      this.wasAsleep = false
      this.lastTickSec = nowSec
      // só as sessões que já vinham de antes da pausa (as que abrem nesta leitura começam agora)
      const openBefore = new Set<number>()
      if (pausedAt !== null) for (const w of this.watched.values()) if (w.sessionId !== null) openBefore.add(w.sessionId)
      const pauseOf = (sessionId: number): number | null => (openBefore.has(sessionId) ? pausedAt : null)
      let installed: { gameId: number; dir: string }[] = []
      if (canScan) {
        try { installed = usableDirs(this.deps.installedDirs?.() ?? []) } catch { installed = [] }
      }
      const known = [...installed, ...[...this.watched].filter(([id]) => !installed.some((d) => d.gameId === id)).map(([gameId, w]) => ({ gameId, dir: w.dir }))]
      const owner = processOwner(known, this.deps.exesOf ? (d) => this.deps.exesOf!(d) : undefined)
      // com a lista já lida, procurar jogos abertos fora do Ourox não custa nada
      if (canScan) {
        this.lastScan = nowMs
        this.detect(procs, nowSec, installed, owner)
      }
      for (const [gameId, w] of [...this.watched]) {
        // relatórios de erro, launchers e serviços na pasta do jogo não o mantêm "aberto"
        w.pids = procs.filter((p) => !notTheGame(p) && ((p.path && isInside(p.path, w.dir)) || owner(p) === gameId)).map((p) => p.pid)
        const running = w.pids.length > 0
        if (w.sessionId === null) {
          if (running) {
            w.sessionId = startSession(this.deps.db, gameId, nowSec)
            this.started(gameId)
          } else if (nowMs > w.deadline) {
            this.watched.delete(gameId)
          }
        } else if (!running) {
          endSession(this.deps.db, w.sessionId, pauseOf(w.sessionId) ?? nowSec)
          this.watched.delete(gameId)
          this.deps.onGameClosed(gameId)
        } else if (pauseOf(w.sessionId) !== null) {
          // o jogo continua aberto depois da pausa: fecha a sessão antes dela e abre outra agora
          endSession(this.deps.db, w.sessionId, pauseOf(w.sessionId)!)
          w.sessionId = startSession(this.deps.db, gameId, nowSec)
          w.seenAt = nowSec
        } else if (nowSec - (w.seenAt ?? 0) >= SEEN_EVERY_S) {
          touchSession(this.deps.db, w.sessionId, nowSec)
          w.seenAt = nowSec
        }
      }
    } catch {
      // tick nunca lança
    }
  }

  /** Jogos instalados com um processo aberto e que ninguém está a vigiar: sessão aberta agora. */
  private detect(procs: ProcInfo[], nowSec: number, dirs: { gameId: number; dir: string }[], owner: (p: ProcInfo) => number | null): void {
    if (dirs.length === 0) return
    const found = new Set<number>()
    for (const p of procs) {
      if (notTheGame(p)) continue
      const id = owner(p)
      if (id !== null) found.add(id)
    }
    for (const { gameId, dir } of dirs) {
      if (this.watched.has(gameId) || !found.has(gameId)) continue
      this.watched.set(gameId, { dir, deadline: Number.POSITIVE_INFINITY, sessionId: startSession(this.deps.db, gameId, nowSec) })
      this.started(gameId)
    }
  }

  private started(gameId: number): void {
    try { this.deps.onSessionStarted?.(gameId) } catch { /* o aviso não pode parar o vigia */ }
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

const CIM_COMMAND_ONLY = 'Get-CimInstance Win32_Process | Select-Object ProcessId,Name,ExecutablePath | ConvertTo-Json -Compress'
const CIM_COMMAND = '[Console]::OutputEncoding=[Text.Encoding]::UTF8; ' + CIM_COMMAND_ONLY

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

const shell = new PersistentShell()

/** fecha a PowerShell aberta (ao sair da app) */
export function closeProcessShell(): void {
  shell.close()
}

/**
 * Lista real de processos no Windows (ps-list não devolve path no Windows). Usa uma PowerShell que fica
 * aberta; se ela falhar três vezes seguidas, volta a abrir uma PowerShell por pedido, como antes.
 */
export async function psListProcesses(exec: ExecText = defaultExec, persistent: Pick<PersistentShell, 'run' | 'broken'> | null = process.platform === 'win32' ? shell : null): Promise<ProcInfo[]> {
  if (persistent && !persistent.broken) {
    try {
      return parseCimJson(await persistent.run(CIM_COMMAND_ONLY))
    } catch {
      // cai para o método antigo
    }
  }
  const out = await exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', CIM_COMMAND])
  return parseCimJson(out)
}
