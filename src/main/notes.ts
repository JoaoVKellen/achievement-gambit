import type { Db } from './db/database'
import * as repo from './db/repo'
import type { GameNotes } from '../shared/api'
import { cleanNote } from '../shared/notes'

/**
 * A nota "Onde fiquei": uma por jogo, só do jogador. Não faz parte de GameCard, que segue para o perfil dos amigos.
 * Uma nota apagada fica com o texto vazio, para também se apagar nos outros aparelhos.
 */
export const ASK_NOTE_KEY = 'ask_note'
/** perguntar ao fechar um jogo (ligado de origem) */
export const readAskNote = (db: Db): boolean => repo.getSyncState(db, ASK_NOTE_KEY) !== '0'

/** O que passa de um aparelho para o outro: texto ('' = apagada) e quando se escreveu, em segundos. */
export type SharedNote = [text: string, at: number]
interface Row { gameId: number; text: string; at: number; device: string | null }

const get = (db: Db, gameId: number): Row | undefined =>
  db.prepare('SELECT game_id AS gameId, text, at, device FROM game_notes WHERE game_id = ?').get(gameId) as Row | undefined

export function readNotes(db: Db): GameNotes {
  const rows = db.prepare("SELECT game_id AS gameId, text, at FROM game_notes WHERE text != ''").all() as Row[]
  return Object.fromEntries(rows.map((r) => [r.gameId, { text: r.text, at: r.at }]))
}

/** Escreve, muda ou apaga (texto vazio) a nota neste aparelho. */
export function setNote(db: Db, gameId: number, raw: unknown, nowSec: number): void {
  const text = cleanNote(raw)
  const had = get(db, gameId)
  if ((had?.text ?? '') === text) return
  // sempre mais recente do que a que cá estava, mesmo que o outro aparelho tenha o relógio adiantado
  const at = Math.max(nowSec, (had?.at ?? 0) + 1)
  db.prepare(
    `INSERT INTO game_notes (game_id, text, at) VALUES (?, ?, ?)
     ON CONFLICT (game_id) DO UPDATE SET text = excluded.text, at = excluded.at, device = NULL, own_text = NULL, own_at = NULL`
  ).run(gameId, text, at)
}

export function sharedNotes(db: Db): Map<number, SharedNote> {
  return new Map((db.prepare('SELECT game_id AS gameId, text, at FROM game_notes').all() as Row[]).map((r) => [r.gameId, [r.text, r.at]]))
}

const newer = (a: SharedNote, b: SharedNote): boolean => a[1] > b[1] || (a[1] === b[1] && a[0] > b[0])

/** Junta a nota de outro aparelho: vale a mais recente. A deste fica guardada à parte, para se poder desfazer. */
export function mergeNote(db: Db, gameId: number, note: unknown, from: string): void {
  if (!Array.isArray(note) || typeof note[0] !== 'string' || !Number.isSafeInteger(note[1]) || note[1] <= 0) return
  const theirs: SharedNote = [cleanNote(note[0]), note[1]]
  const mine = get(db, gameId)
  if (mine && !newer(theirs, [mine.text, mine.at])) return
  db.prepare(
    `INSERT INTO game_notes (game_id, text, at, device) VALUES (?, ?, ?, ?)
     ON CONFLICT (game_id) DO UPDATE SET
       own_text = CASE WHEN device IS NULL THEN text ELSE own_text END, own_at = CASE WHEN device IS NULL THEN at ELSE own_at END,
       text = excluded.text, at = excluded.at, device = excluded.device`
  ).run(gameId, theirs[0], theirs[1], from)
}

/** Tira as notas que vieram de outros aparelhos e repõe as deste. */
export function undoNotes(db: Db): void {
  db.prepare('UPDATE game_notes SET text = own_text, at = own_at, device = NULL, own_text = NULL, own_at = NULL WHERE device IS NOT NULL AND own_at IS NOT NULL').run()
  db.prepare('DELETE FROM game_notes WHERE device IS NOT NULL').run()
}

/** O jogo tem uma nota escrita? Não sai da biblioteca sozinho. */
export const hasNote = (db: Db, gameId: number): boolean => !!get(db, gameId)?.text

/** Dois jogos repetidos passam a um: fica a nota mais recente. */
export function moveNote(db: Db, keep: number, drop: number): void {
  const a = get(db, keep)
  const b = get(db, drop)
  // uma nota apagada nunca ganha a uma escrita: só entre duas escritas é que conta a data
  if (!b || (a && (!!a.text === !!b.text ? !newer([b.text, b.at], [a.text, a.at]) : !b.text))) return
  db.prepare('DELETE FROM game_notes WHERE game_id = ?').run(keep)
  db.prepare('UPDATE game_notes SET game_id = ? WHERE game_id = ?').run(keep, drop)
}
