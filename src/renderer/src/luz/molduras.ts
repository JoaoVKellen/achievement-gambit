import type { ArtFrameKey } from '../../../shared/cosmetics'
import { frameArt } from '../cosmeticArt'
import { painter, type Uniforms } from './pintor'

export type FrameKind = 'foto' | 'cartao'
/** tamanho da figura e o buraco: no cartão, esquerda, topo, direita e fundo; na foto, centro e raio */
const ART: Record<ArtFrameKey, { mode: number; cartao: readonly number[]; foto: readonly number[] }> = {
  chamas: { mode: 0, cartao: [900, 1403, 168, 341, 751, 1274], foto: [760, 929, 399, 565, 236] },
  chifres: { mode: 1, cartao: [900, 1186, 159, 198, 723, 1098], foto: [760, 841, 380, 511, 257] },
  dragao: { mode: 2, cartao: [900, 1361, 172, 219, 728, 1107], foto: [760, 1008, 386, 457, 229] },
  gelo: { mode: 3, cartao: [900, 1409, 129, 163, 757, 1167], foto: [760, 870, 380, 389, 252] },
  ramos: { mode: 4, cartao: [900, 1290, 161, 191, 737, 1098], foto: [760, 807, 383, 409, 230] },
  tentaculos: { mode: 5, cartao: [900, 1309, 155, 180, 744, 1118], foto: [760, 858, 377, 410, 231] }
}
/** espaço à volta da figura, para as brasas, as bolhas e o frio */
const ROOM = 84
/** a moldura entra um pouco pela borda dentro */
const LAP = 3

export interface FittedFrame { left: number; top: number; width: number; height: number; uniforms: { alto: readonly [number, number, number] } & Record<string, number | readonly number[]> }

/** Onde fica a moldura à volta de um cartão de W por H (na foto, um quadrado de lado W). */
export function fitFrame(key: ArtFrameKey, W: number, H: number, kind: FrameKind = 'cartao'): FittedFrame {
  const art = ART[key]
  if (kind === 'foto') {
    const [w, h, x, y, r] = art.foto
    const k = (W / 2 - 3) / r
    return {
      left: W / 2 - (x + ROOM) * k, top: H / 2 - (y + ROOM) * k, width: (w + 2 * ROOM) * k, height: (h + 2 * ROOM) * k,
      uniforms: { tam: [w, h], tela: [w + 2 * ROOM, h + 2 * ROOM], oco: [x, y, r, y + r], alto: [ROOM + y, r, 0], modo: art.mode, forma: 1, folga: ROOM }
    }
  }
  const [w, h, a, b, c, e] = art.cartao
  const k = (W - 2 * LAP) / (c - a)
  // o cartão nunca tem a altura da figura: a diferença fica quase toda a meio dos lados
  const hole = (H - 2 * LAP) / k
  const ratio = hole / (e - b)
  const middle = Math.max(-0.4, Math.min(0.4, (1 - ratio) * 0.9))
  const ends = ratio / (1 - middle)
  const height = 2 * ROOM + b * ends + hole + (h - e) * ends
  return {
    left: LAP - (a + ROOM) * k, top: LAP - (ROOM + b * ends) * k, width: (w + 2 * ROOM) * k, height: height * k,
    uniforms: { tam: [w, h], tela: [w + 2 * ROOM, height], oco: [a, b, c, e], alto: [ROOM + b * ends, hole, middle], modo: art.mode, forma: 0, folga: ROOM }
  }
}

/** Quanto a figura sai para fora de um cartão de W por H (sem contar as brasas e as bolhas). */
export function frameRoom(key: ArtFrameKey, W: number, H: number): { x: number; top: number; bottom: number } {
  const f = fitFrame(key, W, H)
  const spark = ROOM * (f.width / (f.uniforms.tela as readonly number[])[0])
  const out = (n: number): number => Math.max(0, Math.ceil(n - spark))
  return { x: Math.max(out(-f.left), out(f.left + f.width - W)), top: out(-f.top), bottom: out(f.top + f.height - H) }
}

/* ───────────── movimento ───────────── */

interface Live { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; image: HTMLImageElement; name: string; uniforms: Uniforms; t: number; seen: boolean }
const lives = new Set<Live>()
let raf = 0
let last = 0

/** falso: não há WebGL, e fica só o desenho parado */
function draw(f: Live): boolean {
  const { width: w, height: h } = f.canvas
  f.g.clearRect(0, 0, w, h)
  try {
    const p = painter()
    if (p) {
      f.g.drawImage(...p.paint('moldura', w, h, { ...f.uniforms, t: f.t, fig: p.keep(f.name, () => p.texture(f.image)) }), 0, 0, w, h)
      return true
    }
  } catch (e) { console.error(e) }
  const [tw, th] = f.uniforms.tela as readonly number[]
  const x = (ROOM / tw) * w, y = (ROOM / th) * h
  f.g.drawImage(f.image, x, y, w - 2 * x, h - 2 * y)
  return false
}
function tick(now: number): void {
  raf = lives.size ? requestAnimationFrame(tick) : 0
  // 30 imagens por segundo chegam, e deixam a placa gráfica livre para as cenas
  if (now - last < 31) return
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  for (const f of lives) if (f.seen) { f.t += dt; if (!draw(f)) lives.delete(f) }
}

/** Mostra a moldura numa tela já com o tamanho certo; `moves` a falso deixa-a parada. Devolve o que a tira. */
export function showFrame(canvas: HTMLCanvasElement, kind: FrameKind, key: ArtFrameKey, fit: FittedFrame, moves: boolean): () => void {
  const g = canvas.getContext('2d')
  const src = frameArt(kind, key)
  if (!g || !src) return () => undefined
  const dpr = Math.min(1.5, window.devicePixelRatio || 1)
  canvas.width = Math.round(fit.width * dpr)
  canvas.height = Math.round(fit.height * dpr)
  const image = new Image()
  image.src = src
  const live: Live = { canvas, g, image, name: `moldura-${kind}-${key}`, uniforms: { ...fit.uniforms, fase: (lives.size * 0.37) % 1 }, t: 1.7 + lives.size, seen: true }
  let gone = false
  const view = moves ? new IntersectionObserver(([e]) => { live.seen = e.isIntersecting }) : null
  void image.decode().then(() => {
    if (gone) return
    if (!draw(live) || !moves) return
    lives.add(live)
    view?.observe(canvas)
    if (!raf) raf = requestAnimationFrame(tick)
  }, () => undefined)
  return () => {
    gone = true
    view?.disconnect()
    lives.delete(live)
  }
}
