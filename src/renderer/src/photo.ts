import { useEffect, useState, useSyncExternalStore } from 'react'
import type { AmbientPalette } from '../../shared/api'
import { ambientFromPixels } from '../../shared/ambient'
import { api } from './data'

/** A fotografia do jogador, como fundo da janela. Fica guardada só neste PC (setOwnPhoto). */
export interface Photo { url: string }
let photo: Photo | null = null
let asked = false
const subs = new Set<() => void>()
const show = (p: Photo | null): void => { photo = p; subs.forEach((f) => f()) }
/** vai buscá-la da primeira vez que é precisa */
function fetchPhoto(): void {
  if (asked) return
  asked = true
  void api().getOwnPhoto().then((url) => { if (url && !photo) show({ url }) }).catch(() => { asked = false })
}
/** need: só quem a mostra a vai buscar */
export function usePhoto(need: boolean): Photo | null {
  useEffect(() => { if (need) fetchPhoto() }, [need])
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => photo)
}
/** Guarda-a (ou apaga-a, com null) e mostra-a logo. */
export async function savePhoto(p: Photo | null): Promise<void> {
  await api().setOwnPhoto(p && { base64: p.url.slice(p.url.indexOf(',') + 1) })
  asked = true
  show(p)
}

const load = (src: string): Promise<HTMLImageElement> => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
function draw(img: HTMLImageElement, max: number): HTMLCanvasElement {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas')
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k)
  c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
  return c
}
/** light: brilho médio da imagem, de 0 a 1 */
export interface WallInfo { palette: AmbientPalette | null; light: number }
const measure = (img: HTMLImageElement): WallInfo => {
  const c = draw(img, 64), px = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data
  if (!px) return { palette: null, light: 0.3 }
  let sum = 0
  for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]
  return { palette: ambientFromPixels(px), light: sum / (px.length / 4) / 255 }
}
const known = new Map<string, Promise<WallInfo | null>>()
/** as cores e o brilho de um fundo HD ou da fotografia */
export function useWallInfo(url: string | null): WallInfo | null {
  const [info, setInfo] = useState<WallInfo | null>(null)
  useEffect(() => {
    setInfo(null)
    if (!url) return
    if (!known.has(url)) known.set(url, load(url).then(measure).catch(() => null))
    let live = true
    void known.get(url)!.then((i) => { if (live) setInfo(i) })
    return () => { live = false }
  }, [url])
  return info
}

/** Lê a imagem escolhida e encolhe-a para 2560 px. */
export async function readPhoto(file: File): Promise<Photo> {
  const src = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(file) })
  return { url: draw(await load(src), 2560).toDataURL('image/jpeg', 0.9) }
}
