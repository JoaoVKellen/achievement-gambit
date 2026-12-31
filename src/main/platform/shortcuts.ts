import { win32 } from 'node:path'
import { nodeFileSystem } from './nodeFileSystem'
import type { FileSystem } from './types'

export interface ShortcutDeps {
  fs: FileSystem
  /** pastas onde procurar atalhos */
  dirs: string[]
  /** executável a que um atalho .lnk aponta (null se não for possível ler) */
  target(lnk: string): Promise<string | null>
}

/** níveis de subpastas do menu Iniciar (Programas\Editora\Jogo.lnk) */
const MAX_DEPTH = 3
/** atalhos lidos no máximo */
const MAX_LINKS = 2000
/** os atalhos que o Ourox cria para os jogos apontam para ele: não são jogos por descobrir */
const OWN_EXE = /[\\/]ourox( portatil [^\\/]*)?\.exe$/i

/** Menu Iniciar (do utilizador e de todos) e ambiente de trabalho (do utilizador e público). */
export function shortcutDirs(env: NodeJS.ProcessEnv = process.env): string[] {
  const dirs: string[] = []
  if (env.APPDATA) dirs.push(win32.join(env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs'))
  if (env.ProgramData) dirs.push(win32.join(env.ProgramData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'))
  if (env.USERPROFILE) dirs.push(win32.join(env.USERPROFILE, 'Desktop'))
  if (env.PUBLIC) dirs.push(win32.join(env.PUBLIC, 'Desktop'))
  return dirs
}

async function electronTarget(lnk: string): Promise<string | null> {
  try {
    const { shell } = await import('electron')
    return shell.readShortcutLink(lnk).target || null
  } catch {
    return null
  }
}

/** Atalhos .lnk das pastas, com o nome (sem .lnk) e o executável a que apontam. Só no Windows. */
export async function readShortcuts(deps?: Partial<ShortcutDeps>): Promise<{ name: string; target: string }[]> {
  if (!deps && process.platform !== 'win32') return []
  const fs = deps?.fs ?? nodeFileSystem
  const target = deps?.target ?? electronTarget
  const out: { name: string; target: string }[] = []
  let read = 0
  const walk = async (dir: string, depth: number): Promise<void> => {
    let entries: { name: string; dir: boolean }[]
    try {
      entries = fs.listEntries ? await fs.listEntries(dir) : []
    } catch {
      return
    }
    for (const e of entries) {
      if (read >= MAX_LINKS) return
      const p = win32.join(dir, e.name)
      if (e.dir) {
        if (depth < MAX_DEPTH) await walk(p, depth + 1)
      } else if (/\.lnk$/i.test(e.name)) {
        read++
        const t = await target(p)
        if (t && !OWN_EXE.test(t)) out.push({ name: e.name.replace(/\.lnk$/i, ''), target: t })
      }
    }
  }
  for (const d of deps?.dirs ?? shortcutDirs()) await walk(d, 0)
  return out
}
