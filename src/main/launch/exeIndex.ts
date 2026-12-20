import { promises as fsp } from 'node:fs'
import path from 'node:path'

/**
 * Os executáveis que cada jogo instalado tem na sua pasta. Servem para reconhecer um jogo aberto quando
 * o Windows não deixa ler o caminho do processo (jogos com anti-batota, processos protegidos) ou quando
 * o jogo corre por outro caminho para a mesma pasta (junções, discos montados numa pasta).
 */

export interface ExeDirent { name: string; isDirectory(): boolean; isFile(): boolean }
export interface ExeIndexFs { readdir(dir: string): Promise<ExeDirent[]> }

const nodeFs: ExeIndexFs = { readdir: (dir) => fsp.readdir(dir, { withFileTypes: true }) }

/** níveis abaixo da pasta do jogo (o Unreal põe o jogo em Jogo\Binaries\Win64) */
export const MAX_DEPTH = 4
/** entradas lidas no máximo por jogo: pastas enormes não atrasam o vigia */
export const MAX_ENTRIES = 5000
/** as listas refazem-se de 6 em 6 horas (atualizações dos jogos mudam os executáveis) */
export const EXE_TTL_MS = 6 * 3600 * 1000

/** Pastas só com instaladores, bibliotecas ou anti-batota. */
const SKIP_DIRS = new Set([
  '_commonredist', 'commonredist', 'redist', 'redistributables', 'directx', 'vcredist', 'dotnet', '__installer',
  'installer', 'installers', 'easyanticheat', 'battleye', 'prerequisites', 'prereqs', '$recycle.bin'
])

/**
 * Nomes demasiado comuns para reconhecer um jogo só pelo nome (outras apps usam-nos), e programas
 * que os jogos trazem mas que também correm fora deles.
 */
export const GENERIC_EXES = new Set([
  'game.exe', 'launcher.exe', 'start.exe', 'play.exe', 'app.exe', 'client.exe', 'main.exe', 'run.exe', 'update.exe',
  'updater.exe', 'uninstall.exe', 'unins000.exe', 'unins001.exe', 'config.exe', 'settings.exe', 'setup.exe', 'install.exe',
  'installer.exe', 'server.exe', 'patcher.exe', 'python.exe', 'pythonw.exe', 'java.exe', 'javaw.exe', 'node.exe',
  'cefsharp.browsersubprocess.exe', 'qtwebengineprocess.exe', 'ffmpeg.exe', '7z.exe', 'dotnet.exe', 'cmd.exe',
  'conhost.exe', 'powershell.exe', 'explorer.exe', 'notepad.exe', 'vc_redist.x64.exe', 'vc_redist.x86.exe', 'dxsetup.exe'
])

/** Executáveis de uma pasta de jogo, em caminhos relativos e minúsculas (c:\jogo\bin\x.exe → bin\x.exe). */
export async function listExes(root: string, fs: ExeIndexFs = nodeFs): Promise<string[]> {
  const out: string[] = []
  let seen = 0
  let level: string[] = ['']
  for (let depth = 0; depth <= MAX_DEPTH && level.length > 0 && seen < MAX_ENTRIES; depth++) {
    const next: string[] = []
    for (const rel of level) {
      let entries: ExeDirent[]
      try {
        entries = await fs.readdir(rel ? path.win32.join(root, rel) : root)
      } catch {
        continue
      }
      for (const e of entries) {
        if (++seen > MAX_ENTRIES) break
        const name = e.name.toLowerCase()
        const child = rel ? `${rel}\\${name}` : name
        if (e.isDirectory()) {
          if (!SKIP_DIRS.has(name) && !name.startsWith('.')) next.push(child)
        } else if (e.isFile() && name.endsWith('.exe')) {
          out.push(child)
        }
      }
      if (seen > MAX_ENTRIES) break
    }
    level = next
  }
  return out
}

/** Lista de executáveis de cada pasta, lida em segundo plano (uma pasta de cada vez) e guardada. */
export class ExeIndex {
  private cache = new Map<string, { exes: string[]; at: number }>()
  private queue: string[] = []
  private running = false

  constructor(private deps: { now(): number; fs?: ExeIndexFs; ttlMs?: number } = { now: Date.now }) {}

  /** Os executáveis já conhecidos desta pasta (null enquanto não foi lida); pede a leitura se faltar ou for velha. */
  get(dir: string): string[] | null {
    const key = dir.toLowerCase()
    const hit = this.cache.get(key)
    const ttl = this.deps.ttlMs ?? EXE_TTL_MS
    if (!hit || this.deps.now() - hit.at > ttl) this.request(key)
    return hit ? hit.exes : null
  }

  /** Espera que as leituras pedidas acabem (testes). */
  async idle(): Promise<void> {
    while (this.running || this.queue.length > 0) await new Promise((r) => setTimeout(r, 1))
  }

  private request(key: string): void {
    if (this.queue.includes(key)) return
    this.queue.push(key)
    if (!this.running) void this.drain()
  }

  private async drain(): Promise<void> {
    this.running = true
    try {
      while (this.queue.length > 0) {
        const key = this.queue[0]
        let exes: string[] = []
        try {
          exes = await listExes(key, this.deps.fs)
        } catch {
          exes = []
        }
        this.cache.set(key, { exes, at: this.deps.now() })
        this.queue.shift()
      }
    } finally {
      this.running = false
    }
  }
}
