import Database from 'better-sqlite3'
import schema from './schema.sql?raw'

export type Db = Database.Database

export function openDatabase(path: string): Db {
  const db = new Database(path)
  db.pragma('foreign_keys = ON')
  if (path !== ':memory:') db.pragma('journal_mode = WAL')
  db.exec(schema)
  // migração: bases de dados criadas antes de xp_total existir
  const cols = db.prepare('PRAGMA table_info(profile)').all() as { name: string }[]
  if (!cols.some((c) => c.name === 'xp_total')) {
    db.exec('ALTER TABLE profile ADD COLUMN xp_total INTEGER NOT NULL DEFAULT 0')
  }
  return db
}
