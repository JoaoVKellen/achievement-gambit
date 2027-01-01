import { cleanBlocks, recolorOldTemplate } from '../../shared/profileBlocks'
import Database from 'better-sqlite3'
import schema from './schema.sql?raw'

export type Db = Database.Database

/** Abre uma base de dados só para ler (confirmar uma cópia de segurança), sem migrações. */
export function openReadOnly(path: string): Db {
  return new Database(path, { readonly: true, fileMustExist: true })
}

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
  // migração: dados das contas das lojas (biblioteca completa)
  const linkCols = (db.prepare('PRAGMA table_info(game_platforms)').all() as { name: string }[]).map((c) => c.name)
  if (!linkCols.includes('in_account')) {
    db.exec('ALTER TABLE game_platforms ADD COLUMN in_account INTEGER NOT NULL DEFAULT 0')
  }
  if (!linkCols.includes('account_lost')) {
    db.exec('ALTER TABLE game_platforms ADD COLUMN account_lost INTEGER NOT NULL DEFAULT 0')
  }
  if (!linkCols.includes('playtime_minutes')) {
    db.exec('ALTER TABLE game_platforms ADD COLUMN playtime_minutes INTEGER')
  }
  if (!linkCols.includes('subscription')) {
    db.exec('ALTER TABLE game_platforms ADD COLUMN subscription INTEGER NOT NULL DEFAULT 0')
  }
  // migração: jogo partilhado pela Steam Family (não é da tua conta)
  if (!linkCols.includes('family')) {
    db.exec('ALTER TABLE game_platforms ADD COLUMN family INTEGER NOT NULL DEFAULT 0')
  }
  // migração: conquistas do plano de recurso (lista de outra loja, "por confirmar")
  const achCols = (db.prepare('PRAGMA table_info(achievements)').all() as { name: string }[]).map((c) => c.name)
  if (!achCols.includes('fallback')) {
    db.exec('ALTER TABLE achievements ADD COLUMN fallback INTEGER NOT NULL DEFAULT 0')
  }
  // migração: regras de save ('confirmed' = confirmada pelo save, 'unverifiable' = o save não regista)
  if (!achCols.includes('save_state')) {
    db.exec('ALTER TABLE achievements ADD COLUMN save_state TEXT')
  }
  // migração: conquistas que a loja esconde (não se sugerem no overlay); volta a pedir as listas para o saber
  if (!achCols.includes('hidden')) {
    db.exec('ALTER TABLE achievements ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0')
    db.exec("DELETE FROM sync_state WHERE key LIKE 'steam_schema_%'")
  }
  // migração: loja escolhida pelo jogador com "Lembrar a escolha" (não é tocada pelas recolhas)
  const gameCols = (db.prepare('PRAGMA table_info(games)').all() as { name: string }[]).map((c) => c.name)
  if (!gameCols.includes('chosen_platform')) {
    db.exec('ALTER TABLE games ADD COLUMN chosen_platform TEXT')
  }
  // migração: executável escolhido à mão (a deteção não o troca) e argumentos de arranque (jogos sem loja)
  if (!gameCols.includes('exe_manual')) {
    db.exec('ALTER TABLE games ADD COLUMN exe_manual INTEGER NOT NULL DEFAULT 0')
  }
  if (!gameCols.includes('launch_args')) {
    db.exec('ALTER TABLE games ADD COLUMN launch_args TEXT')
  }
  // migração: última vez que o vigia viu o jogo aberto (para não perder o tempo se a app ou o PC forem abaixo)
  const sessionCols = (db.prepare('PRAGMA table_info(sessions)').all() as { name: string }[]).map((c) => c.name)
  if (!sessionCols.includes('last_seen')) {
    db.exec('ALTER TABLE sessions ADD COLUMN last_seen INTEGER')
  }
  // migração: conquista do RetroAchievements feita em hardcore (0.18.0)
  const unlockCols = (db.prepare('PRAGMA table_info(unlocks)').all() as { name: string }[]).map((c) => c.name)
  if (!unlockCols.includes('hardcore')) {
    db.exec('ALTER TABLE unlocks ADD COLUMN hardcore INTEGER NOT NULL DEFAULT 0')
  }
  // migração: o que chegou de outro aparelho ligado (devices/merge.ts); NULL = nasceu neste
  for (const table of ['games', 'sessions', 'achievements', 'unlocks', 'challenges']) {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
    if (!cols.some((c) => c.name === 'device')) db.exec(`ALTER TABLE ${table} ADD COLUMN device TEXT`)
    // a data deste aparelho, quando a do outro era mais antiga (para desfazer)
    if (table === 'unlocks' && !cols.some((c) => c.name === 'own_at')) db.exec('ALTER TABLE unlocks ADD COLUMN own_at INTEGER')
    // o número da sessão no aparelho onde nasceu, para nunca entrar duas vezes
    if (table === 'sessions' && !cols.some((c) => c.name === 'remote_id')) db.exec('ALTER TABLE sessions ADD COLUMN remote_id INTEGER')
  }
  // migração: horas oficiais que vieram da conta ligada noutro aparelho (0.28.3)
  if (!linkCols.includes('minutes_device')) {
    db.exec('ALTER TABLE game_platforms ADD COLUMN minutes_device TEXT')
  }
  // migração: as horas deste aparelho, quando as do outro eram mais (para desfazer)
  if (!linkCols.includes('own_minutes')) db.exec('ALTER TABLE game_platforms ADD COLUMN own_minutes INTEGER')
  // perfil e aparência entre aparelhos (0.28.4); ver devices/prefs.ts
  db.exec('CREATE TABLE IF NOT EXISTS device_prefs (key TEXT PRIMARY KEY, value TEXT NOT NULL, at INTEGER NOT NULL, origin TEXT NOT NULL, seen TEXT NOT NULL, own TEXT)')
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS sessions_remote ON sessions (device, remote_id, started_at) WHERE device IS NOT NULL')
  // migração: a app passou a chamar-se Ourox, e o título do nível 100 mudou com ela
  db.exec("UPDATE profile SET title = 'Ourox Supremo' WHERE title = 'Gambit Supremo'")
  // migração: as capas escolhidas à mão usavam um endereço com o nome antigo da app
  db.exec("UPDATE games SET cover_url = 'ourox-capa://' || substr(cover_url, 15) WHERE cover_url LIKE 'gambit-capa://%'")
  recolorBlocks(db)
  cacheStatements(db)
  return db
}

/** migração (0.41.1): os modelos de blocos traziam cores próprias; quem já escolheu um passa às cores do perfil. Só uma vez. */
function recolorBlocks(db: Db): void {
  const DONE = 'blocks_recolored'
  if (db.prepare('SELECT 1 FROM sync_state WHERE key = ?').get(DONE)) return
  const row = db.prepare("SELECT value FROM sync_state WHERE key = 'profile_custom'").get() as { value: string } | undefined
  db.transaction(() => {
    try {
      const custom = JSON.parse(row?.value ?? 'null') as Record<string, unknown> | null
      const blocks = cleanBlocks(custom?.blocks)
      if (blocks) db.prepare("UPDATE sync_state SET value = ? WHERE key = 'profile_custom'").run(JSON.stringify({ ...custom, blocks: recolorOldTemplate(blocks) }))
    } catch {
      // personalização estragada: fica para quem a lê
    }
    db.prepare('INSERT INTO sync_state (key, value) VALUES (?, ?)').run(DONE, '1')
  })()
}

/** quantas frases SQL diferentes ficam preparadas (as construídas com listas variáveis não enchem a memória) */
const MAX_CACHED = 400

/**
 * Guarda as frases SQL já preparadas. Cada db.prepare compilava a frase de novo: no recálculo do
 * progresso eram milhares por ciclo. As frases do better-sqlite3 podem reutilizar-se à vontade
 * (aqui nenhuma usa pluck, raw ou iterate, que mudariam o estado de uma frase partilhada).
 */
function cacheStatements(db: Db): void {
  const prepare = db.prepare.bind(db)
  const cache = new Map<string, Database.Statement>()
  db.prepare = ((sql: string) => {
    let st = cache.get(sql)
    if (!st) {
      if (cache.size >= MAX_CACHED) cache.clear()
      st = prepare(sql)
      cache.set(sql, st)
    }
    return st
  }) as Db['prepare']
}
