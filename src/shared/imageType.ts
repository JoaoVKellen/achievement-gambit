/** Tipo de uma imagem pelos primeiros bytes, para a app e para o servidor de perfis (sem Node nem Electron). */
export interface ImageType { ext: string; mime: string }

const ascii = (b: Uint8Array, from: number, to: number): string => String.fromCharCode(...b.subarray(from, to))
const TYPES: (ImageType & { test: (b: Uint8Array) => boolean })[] = [
  { ext: 'png', mime: 'image/png', test: (b) => b.length > 8 && b[0] === 0x89 && ascii(b, 1, 4) === 'PNG' },
  { ext: 'jpg', mime: 'image/jpeg', test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'gif', mime: 'image/gif', test: (b) => b.length > 6 && (ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a') },
  { ext: 'webp', mime: 'image/webp', test: (b) => b.length > 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP' }
]
/** versão de uma imagem: os primeiros 32 caracteres do sha256 dos bytes */
export const isImageVersion = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v)

export const IMAGE_EXTS = TYPES.map((t) => t.ext)

/** Não confia na extensão: só PNG, JPG, GIF e WebP. */
export function sniffImage(b: Uint8Array): ImageType | null {
  const t = TYPES.find((x) => x.test(b))
  return t ? { ext: t.ext, mime: t.mime } : null
}
