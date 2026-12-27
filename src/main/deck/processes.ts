import { readFile, readdir, readlink } from 'node:fs/promises'
import { posix, win32 } from 'node:path'
import type { ProcInfo } from '../launch/sessions'

/** O que se lê de /proc/<pid>; cada leitura falha sozinha (processos de outros utilizadores, já fechados). */
export interface ProcFs {
  pids(): Promise<number[]>
  exe(pid: number): Promise<string | null>
  /** argumentos, separados por \0 */
  cmdline(pid: number): Promise<string>
  environ(pid: number): Promise<string>
}

const orElse = async <T>(p: Promise<T>, other: T): Promise<T> => p.catch(() => other)

export const nodeProcFs: ProcFs = {
  pids: async () => (await readdir('/proc')).filter((n) => /^\d+$/.test(n)).map(Number),
  exe: (pid) => orElse<string | null>(readlink(`/proc/${pid}/exe`), null),
  cmdline: (pid) => orElse(readFile(`/proc/${pid}/cmdline`, 'utf8'), ''),
  environ: (pid) => orElse(readFile(`/proc/${pid}/environ`, 'utf8'), '')
}

const WINE = /^wine(64)?(-preloader)?$/

function envValue(environ: string, key: string): string | null {
  const hit = environ.split('\0').find((l) => l.startsWith(`${key}=`))
  return hit ? hit.slice(key.length + 1) || null : null
}

/**
 * Onde está, em Linux, o .exe que o Proton está a correr. O disco Z: é a raiz do sistema; com outra letra
 * (o Proton dá uma à biblioteca da Steam) vale a pasta do jogo que a Steam põe no ambiente do processo.
 */
export function protonExePath(arg0: string, environ: string): string | null {
  if (!/^[a-z]:[\\/]/i.test(arg0) || !/\.exe$/i.test(arg0)) return null
  const rest = arg0.slice(2).replace(/\\/g, '/')
  // os serviços do próprio Windows simulado (explorer, services…) não são o jogo
  if (/^\/windows\//i.test(rest)) return null
  if (/^z:/i.test(arg0)) return posix.normalize(rest)
  const dir = envValue(environ, 'STEAM_COMPAT_INSTALL_PATH')
  return dir ? posix.join(dir, win32.basename(arg0)) : null
}

/** Processos abertos em Linux. Os jogos de Windows aparecem com o caminho do seu .exe, e não o do Wine. */
export async function listLinuxProcesses(fs: ProcFs = nodeProcFs): Promise<ProcInfo[]> {
  const read = async (pid: number): Promise<ProcInfo | null> => {
    const exe = await fs.exe(pid)
    if (!exe) return null
    const path = exe.replace(/ \(deleted\)$/, '')
    if (!WINE.test(posix.basename(path))) return { pid, name: posix.basename(path), path }
    const arg0 = (await fs.cmdline(pid)).split('\0')[0] ?? ''
    const game = protonExePath(arg0, await fs.environ(pid))
    return game ? { pid, name: posix.basename(game), path: game } : null
  }
  return (await Promise.all((await fs.pids()).map(read))).filter((p): p is ProcInfo => p !== null)
}
