import { lstat, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { isForbidden } from '../saves/rules'
import type { Place } from './places'

/** Restos de uma troca interrompida (ver swap.ts): nunca são saves. */
export const NEW_SUFFIX = '.ourox-novo'
export const OLD_SUFFIX = '.ourox-antigo'

export const MAX_FILES = 20_000
export const MAX_BYTES = 1_000_000_000

export interface SaveFile {
  place: string
  token: string
  scope: string
  /** caminho a partir da pasta do token, com "/" */
  rel: string
  path: string
  size: number
  mtimeMs: number
}

export class TooBig extends Error {
  constructor() { super('Save grande demais') }
}

const GLOB = /[*?[]/
function toRegExp(seg: string): RegExp {
  let out = ''
  for (let i = 0; i < seg.length; i++) {
    const c = seg[i]
    const end = c === '[' ? seg.indexOf(']', i + 2) : -1
    if (c === '*') out += '.*'
    else if (c === '?') out += '.'
    else if (end > 0) {
      const inner = seg.slice(i + 1, end)
      out += `[${inner[0] === '!' ? '^' : ''}${inner.replace(/^!/, '').replace(/[\\\]^]/g, '\\$&')}]`
      i = end
    } else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${out}$`, 'i')
}

const names = async (dir: string): Promise<string[]> => {
  try {
    return await readdir(dir)
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code
    // sem licença para ler não é o mesmo que não haver save
    if (code === 'ENOENT' || code === 'ENOTDIR') return []
    throw e
  }
}
const stat = async (p: string): Promise<Awaited<ReturnType<typeof lstat>> | null> => {
  try {
    return await lstat(p)
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code
    if (code === 'ENOENT' || code === 'ENOTDIR') return null
    throw e
  }
}

/**
 * Os ficheiros de save que existem nestes sítios. Lança se algum não se deixar ler: uma lista incompleta
 * fazia uma cópia incompleta. Não segue ligações, e nunca entra em pastas de cracks ou emuladores da Steam.
 */
export async function scan(places: Place[]): Promise<SaveFile[]> {
  const found = new Map<string, SaveFile>()
  let bytes = 0
  let seen = 0

  const visit = async (place: Place, rel: string[], left: string[]): Promise<void> => {
    if (++seen > MAX_FILES * 3) throw new TooBig()
    const path = join(place.dir, ...rel)
    if (isForbidden(path)) return
    if (left.length === 0) {
      const s = await stat(path)
      if (!s) return
      if (s.isDirectory()) {
        for (const n of await names(path)) await visit(place, [...rel, n], [])
      } else if (s.isFile() && !path.endsWith(NEW_SUFFIX) && !path.endsWith(OLD_SUFFIX)) {
        const id = process.platform === 'win32' ? path.toLowerCase() : path
        if (found.has(id)) return
        bytes += Number(s.size)
        if (bytes > MAX_BYTES || found.size >= MAX_FILES) throw new TooBig()
        found.set(id, { place: place.key, token: place.token, scope: place.scope, rel: rel.join('/'), path, size: Number(s.size), mtimeMs: Number(s.mtimeMs) })
      }
      return
    }
    const [seg, ...rest] = left
    if (seg === '**') {
      await visit(place, rel, rest)
      for (const n of await names(path)) if ((await stat(join(path, n)))?.isDirectory()) await visit(place, [...rel, n], left)
      return
    }
    if (seg.includes('<')) {
      // a pasta da conta: só a do jogador, quando se sabe qual é; outro nome por resolver não serve
      if (!seg.includes('<storeUserId>') || /<(?!storeUserId>)/.test(seg)) return
      const ids = place.userIds ?? ['*']
      for (const id of ids) await visit(place, rel, [seg.replaceAll('<storeUserId>', id), ...rest])
      return
    }
    if (GLOB.test(seg)) {
      const re = toRegExp(seg)
      for (const n of await names(path)) if (re.test(n)) await visit(place, [...rel, n], rest)
      return
    }
    if (process.platform !== 'win32' && !(await stat(join(path, seg)))) {
      // jogos de Windows em Linux: maiúsculas e minúsculas são o mesmo ficheiro
      const same = (await names(path)).find((n) => n.toLowerCase() === seg.toLowerCase())
      if (same) await visit(place, [...rel, same], rest)
      return
    }
    await visit(place, [...rel, seg], rest)
  }

  for (const p of places) await visit(p, [], p.segments)
  return [...found.values()].sort((a, b) => (a.path < b.path ? -1 : 1))
}

/** Muda quando algum ficheiro muda. */
export const stamp = (files: SaveFile[]): string => files.map((f) => `${f.path}:${f.size}:${f.mtimeMs}`).join('\n')
