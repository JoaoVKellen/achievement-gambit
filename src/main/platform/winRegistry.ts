import { execFile } from 'node:child_process'
import type { RegistryReader } from './types'

export type ExecFn = (file: string, args: string[]) => Promise<string>

const defaultExec: ExecFn = (file, args) =>
  new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (err, stdout) =>
      err ? reject(err) : resolve(stdout)
    )
  })

const VALUE_LINE = /^\s+(.+?)\s{4}(REG_[A-Z_]+)(?:\s{4}(.*))?$/

/** Lê a saída de `reg query` para um mapa nome -> texto. REG_DWORD vira decimal. */
export function parseRegQuery(stdout: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of stdout.split(/\r?\n/)) {
    const m = VALUE_LINE.exec(line)
    if (!m) continue
    const [, name, type, raw = ''] = m
    const value = raw.trimEnd()
    out[name] =
      type === 'REG_DWORD' || type === 'REG_QWORD' ? BigInt(value).toString(10) : value
  }
  return out
}

export function createWinRegistry(exec: ExecFn): RegistryReader {
  const query = async (path: string): Promise<string> => {
    try {
      return await exec('reg.exe', ['query', path])
    } catch {
      return ''
    }
  }
  return {
    async values(path) {
      return parseRegQuery(await query(path))
    },
    async subkeys(path) {
      const prefix = path.replace(/\\+$/, '') + '\\'
      const keys: string[] = []
      for (const line of (await query(path)).split(/\r?\n/)) {
        const l = line.trim()
        if (l.toLowerCase().startsWith(prefix.toLowerCase())) {
          const last = l.slice(prefix.length).split('\\').pop()
          if (last) keys.push(last)
        }
      }
      return keys
    }
  }
}

export const winRegistry: RegistryReader = createWinRegistry(defaultExec)
