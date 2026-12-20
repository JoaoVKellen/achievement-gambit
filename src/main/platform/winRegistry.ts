import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { RegistryReader } from './types'

export type ExecFn = (file: string, args: string[]) => Promise<string>

const defaultExec: ExecFn = (file, args) =>
  new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (err, stdout) =>
      err ? reject(err) : resolve(stdout)
    )
  })

const ROOTS: Record<string, string> = {
  HKLM: 'HKEY_LOCAL_MACHINE',
  HKCU: 'HKEY_CURRENT_USER',
  HKCR: 'HKEY_CLASSES_ROOT',
  HKU: 'HKEY_USERS',
  HKCC: 'HKEY_CURRENT_CONFIG'
}

/** Caminho em minúsculas, sem barra final, com a raiz abreviada expandida. */
function normalise(path: string): string {
  const trimmed = path.replace(/\\+$/, '')
  const i = trimmed.indexOf('\\')
  const root = (i === -1 ? trimmed : trimmed.slice(0, i)).toUpperCase()
  const rest = i === -1 ? '' : trimmed.slice(i)
  return ((ROOTS[root] ?? root) + rest).toLowerCase()
}

function bytesOf(list: string): number[] | null {
  const out: number[] = []
  for (const part of list.split(',')) {
    const t = part.trim()
    if (t === '') continue
    if (!/^[0-9a-fA-F]{1,2}$/.test(t)) return null
    out.push(parseInt(t, 16))
  }
  return out
}

function unescapeString(s: string): string {
  return s.replace(/\\(.)/g, '$1')
}

function parseValue(raw: string): string | null {
  const str = /^"((?:[^"\\]|\\.)*)"$/.exec(raw)
  if (str) return unescapeString(str[1])
  const dword = /^dword:([0-9a-fA-F]{1,8})$/.exec(raw)
  if (dword) return parseInt(dword[1], 16).toString(10)
  const hex = /^hex(?:\(([0-9a-fA-F]+)\))?:(.*)$/.exec(raw)
  if (!hex) return null
  const bytes = bytesOf(hex[2])
  if (!bytes) return null
  const type = hex[1]?.toLowerCase()
  if (type === 'b') {
    let n = 0n
    for (let i = bytes.length - 1; i >= 0; i--) n = (n << 8n) | BigInt(bytes[i])
    return n.toString(10)
  }
  if (type === '2' || type === '7') {
    const text = Buffer.from(bytes).toString('utf16le').replace(/\0+$/, '')
    return type === '7' ? text.split('\0').join('\n') : text
  }
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Lê um ficheiro .reg (já descodificado) para um mapa caminho da secção -> valores. */
export function parseRegExport(text: string): Map<string, Record<string, string>> {
  const sections = new Map<string, Record<string, string>>()
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/)
  let current: Record<string, string> | null = null
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim()
    if (line === '') continue
    const header = /^\[(.+)\]$/.exec(line)
    if (header) {
      current = sections.get(header[1]) ?? {}
      sections.set(header[1], current)
      continue
    }
    if (!current) continue
    if (/^(@|"(?:[^"\\]|\\.)*")=hex/.test(line)) {
      while (line.endsWith('\\') && i + 1 < lines.length) {
        line = line.slice(0, -1) + lines[++i].trim()
      }
    }
    try {
      const m = /^(@|"((?:[^"\\]|\\.)*)")=(.*)$/.exec(line)
      if (!m) continue
      const value = parseValue(m[3].trim())
      if (value === null) continue
      current[m[1] === '@' ? '' : unescapeString(m[2])] = value
    } catch {
      // linha malformada: ignorar
    }
  }
  return sections
}

export function createWinRegistry(exec: ExecFn): RegistryReader {
  const exportKey = async (path: string): Promise<Map<string, Record<string, string>>> => {
    const tmp = join(tmpdir(), `ag-reg-${randomUUID()}.reg`)
    try {
      await exec('reg.exe', ['export', path, tmp, '/y'])
      const buf = await readFile(tmp)
      return parseRegExport(buf.toString('utf16le'))
    } catch {
      return new Map()
    } finally {
      await rm(tmp, { force: true })
    }
  }
  return {
    async values(path) {
      const target = normalise(path)
      for (const [name, vals] of await exportKey(path)) {
        if (normalise(name) === target) return vals
      }
      return {}
    },
    async subkeys(path) {
      const prefix = normalise(path) + '\\'
      const keys: string[] = []
      for (const name of (await exportKey(path)).keys()) {
        if (normalise(name).startsWith(prefix)) {
          const rest = name.slice(prefix.length)
          if (rest && !rest.includes('\\')) keys.push(rest)
        }
      }
      return keys
    }
  }
}

export const winRegistry: RegistryReader = createWinRegistry(defaultExec)
