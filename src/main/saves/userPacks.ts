import type { FileSystem } from '../platform/types'
import type { Check, Op, SavePack } from './rules'

const OPS: Op[] = ['exists', '==', '!=', '>=', '<=', '>', '<', 'contains', 'count>=']
const FORMATS: SavePack['format'][] = ['json', 'ini', 'text', 'binary']

const isStrList = (x: unknown): x is string[] => Array.isArray(x) && x.length > 0 && x.every((s) => typeof s === 'string' && s.trim() !== '')

function validCheck(c: unknown): c is Check {
  if (!c || typeof c !== 'object') return false
  const o = c as Record<string, unknown>
  if (o.op !== undefined && !OPS.includes(o.op as Op)) return false
  if (typeof o.regex === 'string') {
    try {
      new RegExp(o.regex, typeof o.flags === 'string' ? o.flags.replace(/g/g, '') : '')
    } catch {
      return false
    }
    return true
  }
  return typeof o.key === 'string' && o.key !== '' && typeof o.op === 'string'
}

/** Confirma que um pacote (por exemplo, partilhado por um amigo) tem a forma certa. */
export function validatePack(x: unknown): SavePack | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  if (typeof o.id !== 'string' || !o.id.trim()) return null
  if (!isStrList(o.names) || !isStrList(o.saves)) return null
  if (!FORMATS.includes(o.format as SavePack['format'])) return null
  if (o.steamAppId !== undefined && !(Number.isInteger(o.steamAppId) && (o.steamAppId as number) > 0)) return null
  if (!o.rules || typeof o.rules !== 'object' || Array.isArray(o.rules)) return null
  for (const v of Object.values(o.rules as Record<string, unknown>)) {
    const list = Array.isArray(v) ? v : [v]
    if (list.length === 0 || !list.every(validCheck)) return null
  }
  if (o.unverifiable !== undefined && !(Array.isArray(o.unverifiable) && o.unverifiable.every((s) => typeof s === 'string'))) return null
  return o as unknown as SavePack
}

/**
 * Pacotes extra numa pasta do utilizador (um ficheiro .json por jogo), para experimentar ou partilhar
 * regras sem esperar por uma versão nova. Ficheiros inválidos são ignorados. Nunca lança.
 */
export async function loadUserPacks(fs: FileSystem, dir: string, log: (msg: string) => void): Promise<SavePack[]> {
  let names: string[] = []
  try {
    if (!(await fs.exists(dir))) return []
    names = await fs.list(dir)
  } catch {
    return []
  }
  const out: SavePack[] = []
  for (const n of names.filter((f) => f.toLowerCase().endsWith('.json')).sort()) {
    try {
      const pack = validatePack(JSON.parse(await fs.readText(`${dir}\\${n}`)))
      if (pack) out.push(pack)
      else log(`Regras de save: ${n} não tem a forma de um pacote e foi ignorado`)
    } catch (e) {
      log(`Regras de save: ${n} não foi lido (${e instanceof Error ? e.message : String(e)})`)
    }
  }
  return out
}

/** Pacotes do utilizador primeiro: substituem os da app para o mesmo jogo. */
export function mergePacks(user: SavePack[], builtIn: SavePack[]): SavePack[] {
  const ids = new Set(user.map((p) => p.id))
  return [...user, ...builtIn.filter((p) => !ids.has(p.id))]
}
