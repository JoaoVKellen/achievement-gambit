import type { FileSystem, RegistryReader } from '../../src/main/platform/types'

// Windows é insensível a maiúsculas: as chaves são comparadas em minúsculas.
export function fakeFs(
  rawFiles: Record<string, string>,
  rawDirs: Record<string, string[]> = {}
): FileSystem {
  const lower = <T>(o: Record<string, T>): Record<string, T> =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v]))
  const files = lower(rawFiles)
  const dirs = lower(rawDirs)
  return {
    async exists(p) {
      return p.toLowerCase() in files || p.toLowerCase() in dirs
    },
    async readText(p) {
      const k = p.toLowerCase()
      if (!(k in files)) throw new Error('ENOENT ' + p)
      return files[k]
    },
    async list(d) {
      const k = d.toLowerCase()
      if (!(k in dirs)) throw new Error('ENOENT ' + d)
      return dirs[k]
    }
  }
}

/** Registo falso: caminho completo da chave -> valores. Subchaves derivadas dos caminhos. */
export function fakeRegistry(keys: Record<string, Record<string, string>>): RegistryReader {
  const norm = (p: string): string => p.replace(/\\+$/, '').toLowerCase()
  const map = new Map(Object.entries(keys).map(([k, v]) => [norm(k), { name: k, values: v }]))
  return {
    async subkeys(path) {
      const prefix = norm(path) + '\\'
      const out: string[] = []
      for (const { name } of map.values()) {
        if (norm(name).startsWith(prefix)) {
          const rest = name.slice(prefix.length)
          if (rest && !rest.includes('\\')) out.push(rest)
        }
      }
      return out
    },
    async values(path) {
      return map.get(norm(path))?.values ?? {}
    }
  }
}
