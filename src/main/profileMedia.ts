import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'
import { MAX_MEDIA_BYTES } from '../shared/profileLook'
import type { MediaKind } from '../shared/api'

const TYPES: { ext: string; mime: string; test: (b: Buffer) => boolean }[] = [
  { ext: 'png', mime: 'image/png', test: (b) => b.length > 8 && b.readUInt32BE(0) === 0x89504e47 },
  { ext: 'jpg', mime: 'image/jpeg', test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'gif', mime: 'image/gif', test: (b) => b.length > 6 && (b.toString('ascii', 0, 6) === 'GIF87a' || b.toString('ascii', 0, 6) === 'GIF89a') },
  { ext: 'webp', mime: 'image/webp', test: (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' }
]

export class MediaError extends Error {}

/** Tipo da imagem pelos primeiros bytes (não confia na extensão). */
export function sniffImage(b: Buffer): { ext: string; mime: string } | null {
  const t = TYPES.find((x) => x.test(b))
  return t ? { ext: t.ext, mime: t.mime } : null
}

function existing(dir: string, kind: MediaKind): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((f) => TYPES.some((t) => f === `${kind}.${t.ext}`))
}

/** Guarda a imagem/GIF do banner, do avatar ou do fundo do perfil na pasta da app (substitui a anterior). null apaga. */
export function saveMedia(dir: string, kind: MediaKind, base64: string | null): void {
  if (kind !== 'banner' && kind !== 'avatar' && kind !== 'fundo') throw new MediaError('Tipo inválido')
  let bytes: Buffer | null = null
  let ext = ''
  if (base64 !== null) {
    if (typeof base64 !== 'string') throw new MediaError('Ficheiro inválido')
    bytes = Buffer.from(base64, 'base64')
    if (bytes.length === 0) throw new MediaError('Ficheiro vazio')
    if (bytes.length > MAX_MEDIA_BYTES) throw new MediaError('Ficheiro maior do que 8 MB')
    const type = sniffImage(bytes)
    if (!type) throw new MediaError('Só PNG, JPG, WebP ou GIF')
    ext = type.ext
  }
  for (const f of existing(dir, kind)) unlinkSync(join(dir, f))
  if (bytes) {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `${kind}.${ext}`), bytes)
  }
}

/** data: URL da imagem guardada, ou null. */
export function loadMedia(dir: string, kind: MediaKind): string | null {
  const f = existing(dir, kind)[0]
  if (!f) return null
  try {
    const bytes = readFileSync(join(dir, f))
    const type = sniffImage(bytes)
    return type ? `data:${type.mime};base64,${bytes.toString('base64')}` : null
  } catch {
    return null
  }
}
