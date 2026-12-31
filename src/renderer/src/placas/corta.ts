import { PLATE_SIZE } from '../../../shared/cosmetics'
import { MAX_PLATE_BYTES } from '../../../shared/profileLook'

/**
 * Corta uma imagem ou GIF para a medida da lista de amigos e devolve um WebP pequeno, animado se o
 * original se mexer. É feito aqui porque o processo principal não sabe abrir GIF nem WebP.
 */
export interface Size { w: number; h: number }
export interface Crop extends Size { x: number; y: number }

const { width: W, height: H } = PLATE_SIZE
/** um GIF comprido corta-se aqui */
const MAX_SECONDS = 12
/** no máximo umas 20 imagens por segundo: mais só faz o ficheiro maior */
const MIN_FRAME_MS = 49
const QUALITIES = [0.82, 0.68, 0.52, 0.36]

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))

/** A parte da imagem que fica, com 8 para 1. zoom: de 1 para cima; at: de 0 a 1, onde fica o corte no que sobra. */
export function fitCrop(img: Size, zoom: number, at: { x: number; y: number }): Crop {
  const w = Math.min(img.w, (img.h * W) / H) / Math.max(1, zoom)
  const h = (w * H) / W
  return { x: (img.w - w) * clamp(at.x, 0, 1), y: (img.h - h) * clamp(at.y, 0, 1), w, h }
}

/** O contrário de fitCrop: de um canto em píxeis para o sítio do corte no que sobra, sem sair da imagem. */
export function placeCrop(img: Size, crop: Size, x: number, y: number): { x: number; y: number } {
  const free = (all: number, part: number, p: number): number => (all - part > 0.5 ? clamp(p / (all - part), 0, 1) : 0.5)
  return { x: free(img.w, crop.w, x), y: free(img.h, crop.h, y) }
}

/* ───────────── WebP animado ───────────── */

const u24 = (n: number): number[] => [n & 255, (n >> 8) & 255, (n >> 16) & 255]
const u32 = (n: number): number[] => [...u24(n), (n >>> 24) & 255]
const ascii = (s: string): number[] => [...s].map((c) => c.charCodeAt(0))
function join(list: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(list.reduce((n, b) => n + b.length, 0))
  let p = 0
  for (const b of list) {
    out.set(b, p)
    p += b.length
  }
  return out
}
/** um bloco RIFF: nome, tamanho e dados, sempre em número par de bytes */
const chunk = (name: string, data: Uint8Array): Uint8Array => join([new Uint8Array([...ascii(name), ...u32(data.length)]), data, new Uint8Array(data.length & 1)])

/** Os blocos com a imagem (e a transparência) de um WebP de uma só imagem. */
function pixels(webp: Uint8Array): { name: string; bytes: Uint8Array }[] {
  const v = new DataView(webp.buffer, webp.byteOffset, webp.byteLength)
  const out: { name: string; bytes: Uint8Array }[] = []
  for (let p = 12; p + 8 <= webp.length;) {
    const name = String.fromCharCode(...webp.subarray(p, p + 4))
    const size = v.getUint32(p + 4, true)
    const end = p + 8 + size + (size & 1)
    if (name === 'ALPH' || name === 'VP8 ' || name === 'VP8L') out.push({ name, bytes: webp.subarray(p, end) })
    p = end
  }
  return out
}

/** Junta imagens WebP (todas com a medida do banner) numa só que se mexe e se repete. */
export function webpAnimation(frames: { still: Uint8Array; ms: number }[]): Uint8Array<ArrayBuffer> {
  const parts = frames.map((f) => ({ px: pixels(f.still), ms: Math.max(20, Math.round(f.ms)) }))
  const alpha = parts.some((f) => f.px.some((c) => c.name !== 'VP8 '))
  const size = [...u24(W - 1), ...u24(H - 1)]
  const body = join([
    new Uint8Array(ascii('WEBP')),
    // 2: tem animação; 16: tem transparência
    chunk('VP8X', new Uint8Array([2 | (alpha ? 16 : 0), 0, 0, 0, ...size])),
    chunk('ANIM', new Uint8Array(6)),
    // o 2 do fim: cada imagem substitui a anterior, sem se misturar
    ...parts.map((f) => chunk('ANMF', join([new Uint8Array([...u24(0), ...u24(0), ...size, ...u24(f.ms), 2]), ...f.px.map((c) => c.bytes)])))
  ])
  return join([new Uint8Array([...ascii('RIFF'), ...u32(body.length)]), body])
}

/* ───────────── corte ───────────── */

function shrink(img: CanvasImageSource, c: Crop): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Sem tela para cortar a imagem')
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, c.x, c.y, c.w, c.h, 0, 0, W, H)
  return canvas
}

async function read(file: Blob, crop: Crop, onStep: (done: number) => void): Promise<{ canvas: HTMLCanvasElement; ms: number }[]> {
  if (typeof ImageDecoder === 'undefined' || !(await ImageDecoder.isTypeSupported(file.type).catch(() => false))) {
    const img = await createImageBitmap(file)
    return [{ canvas: shrink(img, crop), ms: 0 }]
  }
  const decoder = new ImageDecoder({ data: await file.arrayBuffer(), type: file.type })
  try {
    await decoder.tracks.ready
    const count = decoder.tracks.selectedTrack?.frameCount ?? 1
    const out: { canvas: HTMLCanvasElement; ms: number }[] = []
    let total = 0
    for (let i = 0; i < count && total < MAX_SECONDS * 1000; i++) {
      const { image } = await decoder.decode({ frameIndex: i })
      const ms = Math.max(20, (image.duration ?? 100_000) / 1000)
      total += ms
      const last = out[out.length - 1]
      // as que passam depressa demais somam-se à anterior, para o ritmo não mudar
      if (last && last.ms < MIN_FRAME_MS) last.ms += ms
      else out.push({ canvas: shrink(image, crop), ms })
      image.close()
      if (i % 8 === 0) {
        onStep(i / count / 2)
        await new Promise((r) => setTimeout(r))
      }
    }
    return out
  } finally {
    decoder.close()
  }
}

const toWebp = async (canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array<ArrayBuffer>> => {
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', quality))
  if (!blob) throw new Error('A imagem não se deixou gravar')
  return new Uint8Array(await blob.arrayBuffer())
}

/** Corta e encolhe até caber no limite do servidor. onStep: de 0 a 1. */
export async function cutImage(file: Blob, crop: Crop, onStep: (done: number) => void = () => undefined): Promise<Blob> {
  const frames = await read(file, crop, onStep)
  let out: Uint8Array<ArrayBuffer> | null = null
  for (const q of QUALITIES) {
    const stills: Uint8Array<ArrayBuffer>[] = []
    for (const f of frames) {
      stills.push(await toWebp(f.canvas, q))
      if (stills.length % 6 === 0) onStep(0.5 + stills.length / frames.length / 2)
    }
    out = frames.length > 1 ? webpAnimation(stills.map((still, i) => ({ still, ms: frames[i].ms }))) : stills[0]
    if (out.length <= MAX_PLATE_BYTES) break
  }
  if (!out || out.length > MAX_PLATE_BYTES) throw new Error('Mesmo encolhida, a imagem é grande demais. Experimenta um GIF mais curto.')
  onStep(1)
  return new Blob([out], { type: 'image/webp' })
}

/* ───────────── entradas e saídas ───────────── */

export async function sizeOf(url: string): Promise<Size> {
  const img = new Image()
  img.src = url
  await img.decode()
  return { w: img.naturalWidth, h: img.naturalHeight }
}

/** a política da janela não deixa pedir data: com fetch */
export function blobOf(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',')
  const bytes = Uint8Array.from(atob(dataUrl.slice(comma + 1)), (c) => c.charCodeAt(0))
  return new Blob([bytes], { type: /^data:([^;,]+)/.exec(dataUrl)?.[1] ?? '' })
}

export const dataUrlOf = (blob: Blob): Promise<string> => new Promise((ok, no) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result ?? ''))
  r.onerror = () => no(r.error ?? new Error('Ficheiro ilegível'))
  r.readAsDataURL(blob)
})
export const base64Of = async (blob: Blob): Promise<string> => { const s = await dataUrlOf(blob); return s.slice(s.indexOf(',') + 1) }
