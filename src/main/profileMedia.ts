import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'
import { MAX_MEDIA_BYTES } from '../shared/profileLook'
import { PAGE_IMAGES, maxImageBytes } from '../shared/friendPage'
import type { MediaKind } from '../shared/api'
import { IMAGE_EXTS, sniffImage } from '../shared/imageType'

export { sniffImage }

export class MediaError extends Error {}

function existing(dir: string, name: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((f) => IMAGE_EXTS.some((ext) => f === `${name}.${ext}`))
}

/** Guarda uma imagem ou GIF do perfil na pasta da app (substitui a anterior). null apaga. */
export function saveMedia(dir: string, kind: MediaKind, base64: string | null): void {
  if (!PAGE_IMAGES.includes(kind)) throw new MediaError('Tipo inválido')
  saveImage(dir, kind, base64, maxImageBytes(kind))
}

/** Guarda uma imagem com um nome fixo (substitui a anterior, com qualquer extensão). null apaga. */
export function saveImage(dir: string, name: string, base64: string | null, max = MAX_MEDIA_BYTES): void {
  let bytes: Buffer | null = null
  let ext = ''
  if (base64 !== null) {
    if (typeof base64 !== 'string') throw new MediaError('Ficheiro inválido')
    bytes = Buffer.from(base64, 'base64')
    if (bytes.length === 0) throw new MediaError('Ficheiro vazio')
    if (bytes.length > max) throw new MediaError(`Ficheiro maior do que ${String(max / 1024 / 1024).replace('.', ',')} MB`)
    const type = sniffImage(bytes)
    if (!type) throw new MediaError('Só PNG, JPG, WebP ou GIF')
    ext = type.ext
  }
  for (const f of existing(dir, name)) unlinkSync(join(dir, f))
  if (bytes) {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `${name}.${ext}`), bytes)
  }
}

/** Muda quando a imagem guardada muda, sem a ler (nome, tamanho e hora do ficheiro); '' se não houver. */
export function mediaStamp(dir: string, kind: MediaKind): string {
  const f = existing(dir, kind)[0]
  if (!f) return ''
  try {
    const s = statSync(join(dir, f))
    return `${f}:${s.size}:${s.mtimeMs}`
  } catch {
    return ''
  }
}

/** Os bytes da imagem guardada, tal como o jogador a carregou, ou null. */
export const readMedia = (dir: string, kind: MediaKind): Buffer | null => readImage(dir, kind)
export function readImage(dir: string, name: string): Buffer | null {
  const f = existing(dir, name)[0]
  if (!f) return null
  try {
    return readFileSync(join(dir, f))
  } catch {
    return null
  }
}

/** data: URL de uma imagem, ou null se não for PNG, JPG, GIF ou WebP. */
export function imageDataUrl(bytes: Uint8Array): string | null {
  const type = sniffImage(bytes)
  return type ? `data:${type.mime};base64,${Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')}` : null
}

/** data: URL da imagem guardada, ou null. */
export function loadMedia(dir: string, kind: MediaKind): string | null {
  const bytes = readMedia(dir, kind)
  return bytes ? imageDataUrl(bytes) : null
}

/** A fotografia que o jogador pôs por trás da janela. Fica fora da pasta do perfil: não segue para o servidor, nem para os amigos, nem para os outros aparelhos. */
const PHOTO = 'fotografia'
export const saveOwnPhoto = (dir: string, base64: string | null): void => saveImage(dir, PHOTO, base64)
export function loadOwnPhoto(dir: string): string | null {
  const bytes = readImage(dir, PHOTO)
  return bytes ? imageDataUrl(bytes) : null
}
