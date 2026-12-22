import { appendFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** O registo da app (registo.txt na pasta de dados): avisos e erros, para o João ou o Diogo mandarem quando algo falha. */
export const LOG_NAME = 'registo.txt'
const MAX_BYTES = 1024 * 1024

function text(v: unknown): string {
  if (v instanceof Error) return v.stack || `${v.name}: ${v.message}`
  if (typeof v === 'string') return v
  try {
    return JSON.stringify(v)
  } catch {
    return String(v)
  }
}

/** Uma linha com hora; tira chaves e tokens que apareçam em URLs ou cabeçalhos. */
export function logLine(now: Date, level: string, args: unknown[]): string {
  const msg = args.map(text).join(' ')
    .replace(/([?&](?:key|token|access_token|refresh_token|code|y)=)[^&\s"']+/gi, '$1…')
    .replace(/(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/g, '$1 …')
  return `${now.toISOString()} ${level} ${msg}\n`
}

/** Passa console.warn e console.error também para o ficheiro; acima de 1 MB o antigo passa a registo.old.txt. */
export function installLogFile(dir: string): string {
  const file = join(dir, LOG_NAME)
  const write = (level: string, args: unknown[]): void => {
    try {
      try {
        if (statSync(file).size > MAX_BYTES) renameSync(file, join(dir, 'registo.old.txt'))
      } catch {
        // ainda não existe
      }
      appendFileSync(file, logLine(new Date(), level, args))
    } catch {
      // sem disco ou sem permissão: o registo nunca pode partir a app
    }
  }
  for (const level of ['warn', 'error', 'info'] as const) {
    const orig = console[level].bind(console)
    console[level] = (...args: unknown[]) => {
      orig(...args)
      write(level.toUpperCase(), args)
    }
  }
  return file
}
