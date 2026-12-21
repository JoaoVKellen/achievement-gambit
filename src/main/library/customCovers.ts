import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'
import { sniffImage } from '../profileMedia'

/** Protocolo das capas escolhidas pelo utilizador: gambit-capa://jogo/<id>?v=<versão> (o v força a nova imagem). */
export const COVER_SCHEME = 'gambit-capa'
export const MAX_COVER_BYTES = 8 * 1024 * 1024

export const customCoverUrl = (gameId: number, version: number): string => `${COVER_SCHEME}://jogo/${gameId}?v=${version}`
export const isCustomCover = (url: string | null | undefined): boolean => !!url && url.startsWith(`${COVER_SCHEME}://`)

const filesOf = (dir: string, gameId: number): string[] =>
  existsSync(dir) ? readdirSync(dir).filter((f) => /^\d+\.(png|jpg|gif|webp)$/.test(f) && f.split('.')[0] === String(gameId)) : []

export type SaveCoverError = 'vazio' | 'grande' | 'formato'

/** Guarda a imagem (substitui a anterior). Só PNG, JPG, WebP ou GIF, pelos primeiros bytes. */
export function saveCustomCover(dir: string, gameId: number, bytes: Buffer): SaveCoverError | null {
  if (bytes.length === 0) return 'vazio'
  if (bytes.length > MAX_COVER_BYTES) return 'grande'
  const type = sniffImage(bytes)
  if (!type) return 'formato'
  removeCustomCover(dir, gameId)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, `${gameId}.${type.ext}`), bytes)
  return null
}

export function removeCustomCover(dir: string, gameId: number): void {
  for (const f of filesOf(dir, gameId)) unlinkSync(join(dir, f))
}

/** A imagem pedida por gambit-capa://jogo/<id>, ou null. */
export function readCustomCover(dir: string, url: string): { bytes: Buffer; mime: string } | null {
  const m = new RegExp(`^${COVER_SCHEME}://jogo/(\\d+)(?:[/?#]|$)`).exec(url)
  if (!m) return null
  const f = filesOf(dir, Number(m[1]))[0]
  if (!f) return null
  const bytes = readFileSync(join(dir, f))
  const type = sniffImage(bytes)
  return type ? { bytes, mime: type.mime } : null
}
