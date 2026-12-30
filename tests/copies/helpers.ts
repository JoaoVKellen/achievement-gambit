import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'

export const tmp = (): string => mkdtempSync(join(tmpdir(), 'ourox-saves-'))
export const clean = (dir: string): void => rmSync(dir, { recursive: true, force: true })

export function put(root: string, files: Record<string, string>): void {
  for (const [rel, text] of Object.entries(files)) {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, text)
  }
}

/** Tudo o que há numa pasta: caminho com "/" → texto. */
export function tree(root: string): Record<string, string> {
  const out: Record<string, string> = {}
  const walk = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else out[relative(root, p).split(sep).join('/')] = readFileSync(p, 'utf8')
    }
  }
  walk(root)
  return out
}
