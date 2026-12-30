import type { Draw } from './LiveCanvas'
import { rnd } from './cor'

const CELL = 2.3
const COLS = 11
const ROWS = 17
type P = [number, number]

/**
 * Voo por cima de um campo de torres de vidro, com luzes a passar entre elas. speed: células por segundo; dim: 0 a 1.
 * height: 1 à altura de sempre, 0 rente ao topo das torres (o arranque começa lá em baixo).
 */
export const towers = (speed: number, dim = 1, tint = '63,123,255', height: () => number = () => 1): Draw => {
  const [R0, G0, B0] = tint.split(',').map(Number)
  /** a cor do tema, mais clara (k > 0) ou mais escura (k < 0) */
  const hue = (k: number): string => [R0, G0, B0].map((v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))).join(',')
  const [pale, mid, deep, shade, dark, night, line] = [hue(0.42), hue(-0.16), hue(-0.72), hue(-0.18), hue(-0.46), hue(-0.8), hue(0.7)]
  return (c, w, h, t) => {
  const go = t * speed
  const first = Math.floor(go / CELL)
  const up = height()
  const eye = 6.4 + 6.1 * up, pitch = 0.2 + 0.42 * up, cp = Math.cos(pitch), sp = Math.sin(pitch), f = h * 1.05
  const sway = Math.sin(t * 0.11) * 1.6, turn = Math.sin(t * 0.07) * 0.16, ct = Math.cos(turn), st = Math.sin(turn)
  const at = (x: number, y: number, z: number): P | null => {
    const X = (x - sway) * ct - z * st, Z = (x - sway) * st + z * ct
    const dy = y - eye, zz = Z + 5
    const depth = zz * cp - dy * sp
    if (depth < 0.6) return null
    return [w * 0.5 + (X * f) / depth, h * 0.42 - ((dy * cp + zz * sp) * f) / depth]
  }
  const face = (p: (P | null)[], fill: CanvasGradient | string): void => {
    if (p.some((q) => !q)) return
    c.beginPath()
    p.forEach((q, i) => (i ? c.lineTo(q![0], q![1]) : c.moveTo(q![0], q![1])))
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  const S = 0.72
  c.lineWidth = 1
  for (let r = ROWS - 1; r >= -1; r--) {
    const id = r + first, z = r * CELL - (go - first * CELL)
    const near = Math.max(0, Math.min(1, 1 - z / (ROWS * CELL)))
    const a = near ** 1.5 * dim * Math.min(1, Math.max(0, (z + CELL * 1.4) / CELL))
    if (a <= 0.01) continue
    for (let q = COLS; q >= 0; q--) for (const s of q ? [-1, 1] : [1]) {
      const k = q * s, n = rnd(k, id)
      if (n < 0.24) continue
      const x = k * CELL, H = 0.35 + n * n * 5.2
      const T = (dx: number, dz: number, y: number): P | null => at(x + dx * S, y, z + dz * S)
      const side = x - sway > 0 ? -1 : 1
      const [top, low] = [at(x, H, z - S), at(x, -1.2, z - S)]
      if (!top || !low) continue
      const g = c.createLinearGradient(0, top[1], 0, low[1])
      g.addColorStop(0, `rgba(${pale},${0.62 * a})`); g.addColorStop(0.35, `rgba(${mid},${0.42 * a})`); g.addColorStop(1, `rgba(${deep},0)`)
      const d = c.createLinearGradient(0, top[1], 0, low[1])
      d.addColorStop(0, `rgba(${shade},${0.6 * a})`); d.addColorStop(0.4, `rgba(${dark},${0.4 * a})`); d.addColorStop(1, `rgba(${night},0)`)
      face([T(side, -1, H), T(side, 1, H), T(side, 1, -1.2), T(side, -1, -1.2)], d)
      face([T(-1, -1, H), T(1, -1, H), T(1, -1, -1.2), T(-1, -1, -1.2)], g)
      const lid = [T(-1, -1, H), T(1, -1, H), T(1, 1, H), T(-1, 1, H)]
      face(lid, `rgba(${lid},${(0.16 + 0.42 * n) * a})`)
      c.strokeStyle = `rgba(${line},${0.62 * a})`
      c.stroke()
    }
  }
  // luzes que passam entre as torres
  c.globalCompositeOperation = 'lighter'
  const L: [number, string][] = [[0, '120,170,255'], [1, '110,235,205'], [2, '255,130,160'], [3, '170,140,255']]
  for (const [i, rgb] of L) {
    const u = (t * 0.055 + i * 0.25) % 1
    for (let j = 0; j < 14; j++) {
      const v = u - j * 0.006
      const p = at(Math.sin(v * 7 + i * 2) * 7, 1.6 + i * 0.5, 24 - v * 26)
      if (!p) continue
      const R = (h * 0.016 * (1 + v * 2.4)) * (1 - j / 15)
      const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], R * 3)
      g.addColorStop(0, `rgba(${rgb},${0.34 * dim * Math.sin(Math.PI * u) * (1 - j / 14)})`); g.addColorStop(1, `rgba(${rgb},0)`)
      c.fillStyle = g
      c.fillRect(p[0] - R * 3, p[1] - R * 3, R * 6, R * 6)
    }
  }
  c.globalCompositeOperation = 'source-over'
}
}

/** Doze luzes em anel inclinado à volta do jogo; `front` desenha as que passam à frente dele, senão as de trás. */
export const ring = (front: boolean, tint = '63,123,255'): Draw => (c, w, h, t) => {
  const R = Math.min(w * 0.46, h * 0.82), cx = w / 2, cy = h * 0.52, tilt = -0.2
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + t * 0.26
    for (let j = 13; j >= 0; j--) {
      const b = a - j * 0.022, s = Math.sin(b)
      if (s >= 0 !== front) continue
      const x0 = Math.cos(b) * R, y0 = s * R * 0.34
      const x = cx + x0 * Math.cos(tilt) - y0 * Math.sin(tilt), y = cy + x0 * Math.sin(tilt) + y0 * Math.cos(tilt)
      const r = R * 0.05 * (1 + s * 0.38) * (1 - j / 17), k = (j ? 0.085 : 1) * (0.72 + s * 0.28)
      const g = c.createRadialGradient(x, y, 0, x, y, r * 3)
      if (!j) { g.addColorStop(0, `rgba(255,255,255,${k})`); g.addColorStop(0.2, `rgba(214,232,255,${k})`) }
      g.addColorStop(j ? 0 : 0.34, `rgba(${tint},${0.7 * k})`); g.addColorStop(1, `rgba(${tint},0)`)
      c.fillStyle = g
      c.fillRect(x - r * 3, y - r * 3, r * 6, r * 6)
    }
  }
  c.globalCompositeOperation = 'source-over'
}
