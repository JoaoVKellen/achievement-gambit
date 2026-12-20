import { win32 } from 'node:path'
import type { FileSystem } from '../../src/main/platform/types'

/** Sistema de ficheiros falso do Windows a partir de uma lista de ficheiros (pastas deduzidas). */
export function treeFs(files: Record<string, string>): FileSystem {
  const f = new Map(Object.entries(files).map(([k, v]) => [k.toLowerCase(), v]))
  const dirs = new Map<string, Map<string, { name: string; dir: boolean }>>()
  for (const path of Object.keys(files)) {
    let cur = path
    let isDir = false
    while (true) {
      const parent = win32.dirname(cur)
      if (parent === cur) break
      const key = parent.toLowerCase()
      if (!dirs.has(key)) dirs.set(key, new Map())
      dirs.get(key)!.set(win32.basename(cur).toLowerCase(), { name: win32.basename(cur), dir: isDir })
      cur = parent
      isDir = true
    }
  }
  const norm = (p: string): string => (/^[a-z]:\\?$/i.test(p) ? p.slice(0, 2).toLowerCase() + '\\' : p.toLowerCase().replace(/[\\/]+$/, ''))
  return {
    async exists(p) {
      const k = norm(p)
      return f.has(k) || dirs.has(k)
    },
    async readText(p) {
      const v = f.get(norm(p))
      if (v === undefined) throw new Error('ENOENT ' + p)
      return v
    },
    async readBinary(p) {
      const v = f.get(norm(p))
      if (v === undefined) throw new Error('ENOENT ' + p)
      return v
    },
    async list(d) {
      const m = dirs.get(norm(d))
      if (!m) throw new Error('ENOENT ' + d)
      return [...m.values()].map((e) => e.name)
    },
    async listEntries(d) {
      const m = dirs.get(norm(d))
      if (!m) throw new Error('ENOENT ' + d)
      return [...m.values()]
    }
  }
}
