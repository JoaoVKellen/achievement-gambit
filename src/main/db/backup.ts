import { mkdirSync } from 'fs'
import { join } from 'path'
import { openReadOnly, type Db } from './database'

/** Cópia inteira da base de dados, lida de volta para confirmar que está boa. Lança se não estiver. */
export function backupDb(db: Db, dir: string, label: string, nowMs: number): string {
  mkdirSync(dir, { recursive: true })
  const path = join(dir, `gambit-${label}-${new Date(nowMs).toISOString().replace(/[:.]/g, '-')}.db`)
  db.prepare('VACUUM INTO ?').run(path)
  const count = (d: Db): number => (d.prepare('SELECT COUNT(*) AS n FROM games').get() as { n: number }).n
  const copy = openReadOnly(path)
  try {
    if (copy.pragma('quick_check', { simple: true }) !== 'ok' || count(copy) !== count(db)) throw new Error('a cópia de segurança não ficou boa')
  } finally {
    copy.close()
  }
  return path
}
