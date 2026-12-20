import Database from 'better-sqlite3'
import schema from './schema.sql?raw'

export type Db = Database.Database

export function openDatabase(path: string): Db {
  const db = new Database(path)
  db.pragma('foreign_keys = ON')
  if (path !== ':memory:') db.pragma('journal_mode = WAL')
  db.exec(schema)
  return db
}
