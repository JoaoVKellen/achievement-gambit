import type { Draw } from './LiveCanvas'
import { rnd } from './cor'

/** Pontos de meio-tom que crescem na direção de um canto. */
function halftone(c: CanvasRenderingContext2D, w: number, h: number, color: string, gap: number, size: (x: number, y: number) => number): void {
  c.fillStyle = color
  c.beginPath()
  for (let j = 0; j * gap < h + gap; j++) for (let i = 0; i * gap < w + gap; i++) {
    const x = i * gap + (j % 2) * gap * 0.5, y = j * gap, r = size(x / w, y / h) * gap * 0.62
    if (r > 0.6) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7) }
  }
  c.fill()
}

/** A cor da trama de cada cor da BD: o mesmo tom, mais claro ou mais escuro. Com a segunda cor do tema por cima, o amarelo e o vermelho acabavam os dois em laranja. */
export const COMIC_TONE: Record<string, string> = { amarelo: '#FFF48F', vermelho: '#B8000C', azul: '#0A3FB8', rosa: '#FFA6D8', verde: '#067A2C', manga: '#9A9A96' }

export type ComicPattern = 'raios' | 'pontos' | 'riscas' | 'velocidade'
/** O fundo da BD: ink = tinta ("r,g,b"), tone = cor da trama (COMIC_TONE). */
export const comic = (kind: ComicPattern, ink: string, tone: string): Draw => (c, w, h, t) => {
  if (kind === 'raios') {
    const cx = w * 0.72, cy = h * 0.3, R = Math.hypot(w, h), n = 22
    c.fillStyle = `rgba(${tone},.5)`
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + t * 0.025, b = a + Math.PI / n; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.lineTo(cx + Math.cos(b) * R, cy + Math.sin(b) * R); c.fill() }
    halftone(c, w, h, `rgba(${ink},.2)`, 15, (x, y) => Math.max(0, 1.05 * (y - 0.42) + 0.5 * (x - 0.5)) + 0.05 * Math.sin(t * 0.5 + x * 5))
  } else if (kind === 'pontos') {
    halftone(c, w, h, `rgba(${tone},.62)`, 26, (x, y) => 0.32 + 0.3 * Math.sin(x * 4 + t * 0.35) * Math.cos(y * 3 - t * 0.28))
    halftone(c, w, h, `rgba(${ink},.16)`, 13, (x, y) => Math.max(0, x + y - 1.05))
  } else if (kind === 'riscas') {
    c.fillStyle = `rgba(${tone},.5)`
    const s = 92, o = (t * 7) % s
    for (let x = -h - s; x < w + s; x += s) { c.beginPath(); c.moveTo(x + o, h); c.lineTo(x + o + s / 2, h); c.lineTo(x + o + s / 2 + h, 0); c.lineTo(x + o + h, 0); c.fill() }
    halftone(c, w, h, `rgba(${ink},.18)`, 14, (x, y) => Math.max(0, y - 0.5) * 1.2)
  } else {
    const cx = w * 0.58, cy = h * 0.46, R = Math.hypot(w, h), beat = Math.floor(t * 7)
    for (let i = 0; i < 110; i++) {
      const a = (i / 110) * Math.PI * 2 + rnd(i, beat % 5) * 0.05, r0 = Math.min(w, h) * (0.5 + 0.34 * rnd(i, beat % 7)), k = 0.004 + 0.012 * rnd(i, 3)
      c.fillStyle = `rgba(${i % 6 ? ink : tone},${i % 6 ? 0.55 : 0.8})`
      c.beginPath(); c.moveTo(cx + Math.cos(a) * r0 * 1.3, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a - k) * R, cy + Math.sin(a - k) * R); c.lineTo(cx + Math.cos(a + k) * R, cy + Math.sin(a + k) * R); c.fill()
    }
  }
}

/** O fundo do Fanzine: estilhaços pretos, estrelas recortadas a rodar e meio-tom, por cima da cor do tema. */
export const zine = (duo: string): Draw => (c, w, h, t) => {
  halftone(c, w, h, `rgba(${duo},.75)`, 20, (x, y) => 0.95 - 1.05 * x + 0.34 * y + 0.05 * Math.sin(t * 0.6 + y * 6))
  const shard = (pts: [number, number][], fill: string, dx: number, dy: number): void => { c.fillStyle = fill; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x * w + dx, y * h + dy) : c.moveTo(x * w + dx, y * h + dy))); c.closePath(); c.fill() }
  const s = Math.sin(t * 0.35) * 8, q = Math.cos(t * 0.28) * 8
  shard([[-0.02, 0.46], [0.2, 0.62], [0.13, 0.66], [0.46, 0.9], [0.36, 0.91], [0.55, 1.05], [-0.02, 1.05]], 'rgba(0,0,0,.92)', s, q)
  shard([[1.02, -0.03], [0.62, -0.03], [0.74, 0.1], [0.69, 0.12], [0.86, 0.33], [0.82, 0.36], [1.02, 0.66]], 'rgba(0,0,0,.92)', -s, -q)
  shard([[1.02, 0.56], [0.66, -0.03], [0.755, 0.1], [0.72, 0.115], [0.85, 0.33], [0.825, 0.36], [0.94, 0.52], [0.915, 0.55], [1.02, 0.7]], 'rgba(255,255,255,.96)', -s * 1.7, -q * 1.4)
  shard([[1.02, -0.03], [0.672, -0.03], [0.767, 0.1], [0.734, 0.115], [0.86, 0.33], [0.835, 0.355], [0.95, 0.515], [0.927, 0.54], [1.02, 0.665]], 'rgba(0,0,0,1)', -s * 1.7, -q * 1.4)
  const star = (x: number, y: number, r: number, turn: number, fill: string): void => { c.fillStyle = fill; c.beginPath(); for (let i = 0; i < 10; i++) { const a = turn + (i / 10) * Math.PI * 2, k = i % 2 ? r * 0.46 : r * (0.92 + 0.14 * rnd(i, Math.round(r))); const X = x + Math.cos(a) * k, Y = y + Math.sin(a) * k; if (i) c.lineTo(X, Y); else c.moveTo(X, Y) } c.closePath(); c.fill() }
  const S: [number, number, number, number][] = [[0.05, 0.9, 0.17, 0.12], [0.3, 1.0, 0.09, -0.2], [0.97, 0.78, 0.12, -0.1]]
  for (const [x, y, r, v] of S) { const R = r * h; star(x * w, y * h, R * 1.2, t * v, '#fff'); star(x * w, y * h, R * 1.06, t * v, '#000'); star(x * w, y * h, R * 0.72, t * v, `rgb(${duo})`) }
}
