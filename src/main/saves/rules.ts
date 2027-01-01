/**
 * Regras de save: um pacote por jogo, escrito uma vez, que diz onde está o save do próprio jogo,
 * como se lê e que valor confirma cada conquista. Nunca se lêem ficheiros de cracks ou emuladores da Steam.
 */
export type Op = 'exists' | '==' | '!=' | '>=' | '<=' | '>' | '<' | 'contains' | 'count>='

/** JSON ou INI: valor numa chave ("a.b.0.c" no JSON, "Secção.Chave" no INI). */
export interface KeyCheck {
  key: string
  op: Op
  value?: number | string | boolean
}

/** Texto ou binário: expressão regular; com op, compara o grupo capturado (por omissão, o 1). */
export interface RegexCheck {
  regex: string
  flags?: string
  group?: number
  op?: Op
  value?: number | string
}

export type Check = KeyCheck | RegexCheck

export interface SavePack {
  id: string
  /** nomes do jogo, comparados sem maiúsculas, ™, ® nem dois pontos */
  names: string[]
  steamAppId?: number
  /**
   * Caminhos do save, com variáveis (%USERPROFILE%, %APPDATA%, %LOCALAPPDATA%, %DOCUMENTS%,
   * %SAVEDGAMES%, %PROGRAMDATA%, {installDir}) e "*" num segmento (por exemplo, a pasta do utilizador).
   */
  saves: string[]
  format: 'json' | 'ini' | 'text' | 'binary'
  /** conquista (apiName da lista) → condições; todas têm de passar no mesmo save */
  rules: Record<string, Check | Check[]>
  /** conquistas que o save não regista: ficam "Não verificável" */
  unverifiable?: string[]
}

/** Pastas de grupos de cracks (o nome da pasta inteiro). */
const FORBIDDEN_DIRS = /[\\/](codex|cpy|rune|empress|ali213|3dm|skidrow|reloaded|plaza|tenoke|flt|razor1911|dodi|fitgirl)([\\/]|$)/i
/** Emuladores da Steam e os seus ficheiros, em qualquer parte do caminho. */
const FORBIDDEN_ANY = /goldberg|steamemu|steam_settings|gse saves|online-?fix|creamapi|cream_api|steam_emu|unsteam|steam_api(64)?\.ini$|valve\.ini$|(^|[\\/])ds\.ini$|(cpy|codex|rune|tenoke)\.ini$/i

const USER_DIR = /^(?:[a-z]:[\\/]users|\/(?:var\/)?home)[\\/][^\\/]+/i

/** Pastas e ficheiros de cracks e emuladores da Steam: nunca são lidos. */
export function isForbidden(path: string): boolean {
  // o nome do utilizador não conta: há quem se chame Rune
  const p = path.replace(USER_DIR, '')
  return FORBIDDEN_DIRS.test(p) || FORBIDDEN_ANY.test(p)
}

export type Parsed = { kind: 'json'; data: unknown } | { kind: 'ini'; data: Record<string, Record<string, string>> } | { kind: 'text'; data: string }

export function parseIni(text: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = { '': {} }
  let section = ''
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith(';') || line.startsWith('#')) continue
    const sec = /^\[(.+)\]$/.exec(line)
    if (sec) {
      section = sec[1].trim()
      out[section] ??= {}
      continue
    }
    const eq = line.indexOf('=')
    if (eq > 0) out[section][line.slice(0, eq).trim()] = line.slice(eq + 1).trim()
  }
  return out
}

export function parseSave(format: SavePack['format'], content: string): Parsed | null {
  try {
    if (format === 'json') return { kind: 'json', data: JSON.parse(content) }
    if (format === 'ini') return { kind: 'ini', data: parseIni(content) }
    return { kind: 'text', data: content }
  } catch {
    return null
  }
}

function lookup(p: Parsed, key: string): unknown {
  if (p.kind === 'ini') {
    const dot = key.indexOf('.')
    const section = dot >= 0 ? key.slice(0, dot) : ''
    const k = dot >= 0 ? key.slice(dot + 1) : key
    return p.data[section]?.[k]
  }
  if (p.kind !== 'json') return undefined
  let cur: unknown = p.data
  for (const part of key.split('.')) {
    if (cur === null || cur === undefined) return undefined
    if (Array.isArray(cur)) cur = cur[Number(part)]
    else if (typeof cur === 'object') cur = (cur as Record<string, unknown>)[part]
    else return undefined
  }
  return cur
}

export function compare(actual: unknown, op: Op, expected: unknown): boolean {
  if (op === 'exists') return actual !== undefined && actual !== null && actual !== ''
  if (actual === undefined || actual === null) return false
  if (op === 'count>=') {
    const n = Array.isArray(actual) ? actual.length : typeof actual === 'object' ? Object.keys(actual as object).length : NaN
    return n >= Number(expected)
  }
  if (op === 'contains') {
    if (Array.isArray(actual)) return actual.some((x) => String(x) === String(expected))
    return String(actual).includes(String(expected))
  }
  const an = typeof actual === 'boolean' ? Number(actual) : Number(actual)
  const en = typeof expected === 'boolean' ? Number(expected) : Number(expected)
  const numeric = Number.isFinite(an) && Number.isFinite(en) && String(actual).trim() !== '' && String(expected).trim() !== ''
  switch (op) {
    case '==':
      return numeric ? an === en : String(actual).toLowerCase() === String(expected).toLowerCase()
    case '!=':
      return numeric ? an !== en : String(actual).toLowerCase() !== String(expected).toLowerCase()
    case '>=':
      return numeric && an >= en
    case '<=':
      return numeric && an <= en
    case '>':
      return numeric && an > en
    case '<':
      return numeric && an < en
  }
  return false
}

export function checkOne(p: Parsed, c: Check): boolean {
  if ('regex' in c) {
    if (p.kind !== 'text') return false
    const m = new RegExp(c.regex, (c.flags ?? '').replace(/g/g, '')).exec(p.data)
    if (!m) return false
    if (!c.op) return true
    return compare(m[c.group ?? 1], c.op, c.value)
  }
  return compare(lookup(p, c.key), c.op, c.value)
}

/** A conquista está confirmada por este save se todas as condições passarem. */
export function satisfied(p: Parsed, checks: Check | Check[]): boolean {
  const list = Array.isArray(checks) ? checks : [checks]
  return list.length > 0 && list.every((c) => checkOne(p, c))
}

export interface SaveEnv {
  USERPROFILE: string
  APPDATA: string
  LOCALAPPDATA: string
  PROGRAMDATA: string
  DOCUMENTS?: string
  SAVEDGAMES?: string
}

/** Troca as variáveis; devolve null se faltar alguma (por exemplo {installDir} num jogo sem pasta). */
export function expandVars(path: string, env: SaveEnv, installDir: string | null): string | null {
  const vars: Record<string, string | null | undefined> = {
    USERPROFILE: env.USERPROFILE,
    APPDATA: env.APPDATA,
    LOCALAPPDATA: env.LOCALAPPDATA,
    PROGRAMDATA: env.PROGRAMDATA,
    DOCUMENTS: env.DOCUMENTS ?? `${env.USERPROFILE}\\Documents`,
    SAVEDGAMES: env.SAVEDGAMES ?? `${env.USERPROFILE}\\Saved Games`
  }
  let missing = false
  const out = path
    .replace(/%([A-Z]+)%/g, (_m, v: string) => {
      const r = vars[v]
      if (!r) missing = true
      return r ?? ''
    })
    .replace(/\{installDir\}/g, () => {
      if (!installDir) missing = true
      return installDir ?? ''
    })
  return missing ? null : out
}
