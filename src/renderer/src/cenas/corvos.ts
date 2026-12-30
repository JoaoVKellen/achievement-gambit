import type { Draw } from './LiveCanvas'
import { quick, rnd, smooth, unit } from './cor'
import { logoPath } from './marca'

/** um corvo de asas abertas, com 1 de envergadura para cada lado; flap: -1 asas em baixo, 1 em cima */
function crow(c: CanvasRenderingContext2D, flap: number): void {
  c.beginPath()
  // corpo, cabeça e bico
  c.ellipse(0, 0.06, 0.12, 0.27, 0, 0, 7)
  c.moveTo(0.1, -0.24); c.ellipse(0, -0.24, 0.095, 0.1, 0, 0, 7)
  c.moveTo(-0.04, -0.31); c.lineTo(0.015, -0.47); c.lineTo(0.05, -0.31)
  // cauda
  c.moveTo(-0.07, 0.26); c.lineTo(-0.15, 0.55); c.lineTo(-0.05, 0.5); c.lineTo(0, 0.6); c.lineTo(0.05, 0.5); c.lineTo(0.15, 0.55); c.lineTo(0.07, 0.26)
  for (const s of [-1, 1]) {
    const e = -0.28 * flap, z = -0.62 * flap
    c.moveTo(s * 0.05, -0.14)
    c.quadraticCurveTo(s * 0.32, e - 0.16, s * 0.52, e - 0.1)
    c.quadraticCurveTo(s * 0.86, z * 0.7 - 0.1, s * 1.12, z)
    // penas da ponta, separadas
    c.lineTo(s * 0.95, z * 0.72 + 0.08); c.lineTo(s * 1.02, z * 0.7 + 0.19); c.lineTo(s * 0.8, z * 0.52 + 0.15); c.lineTo(s * 0.83, z * 0.46 + 0.3); c.lineTo(s * 0.62, e + 0.19); c.lineTo(s * 0.6, e + 0.33); c.lineTo(s * 0.4, e * 0.6 + 0.21); c.lineTo(s * 0.34, 0.27)
    c.quadraticCurveTo(s * 0.2, 0.16, s * 0.05, 0.16)
  }
  c.fill()
}

/** Espectro: uma lua de meio-tom, espinhos a crescer dos lados e um bando de corvos que sai dela e destapa o logótipo. */
export const crows: Draw = (c, w, h, t) => {
  const cx = w / 2, cy = h * 0.48, M = Math.min(w, h) * 0.31, up = quick(t, 0, 0.7), R = M * up
  // meio-tom à volta da lua
  c.fillStyle = '#F4F4F4'
  const gap = M * 0.062
  c.beginPath()
  for (let j = -30; j <= 30; j++) for (let i = -34; i <= 34; i++) {
    const x = cx + (i + (j % 2 ? 0.5 : 0)) * gap, y = cy + j * gap * 0.87, d = Math.hypot(x - cx, y - cy)
    if (d < R * 0.97 || d > R * 1.9) continue
    const s = gap * 0.6 * unit(1.02 - (d - R) / (R * (0.55 + 0.22 * Math.sin(Math.atan2(y - cy, x - cx) * 5 + t * 1.2)))) * up
    if (s > 0.5) { c.moveTo(x + s, y); c.arc(x, y, s, 0, 7) }
  }
  c.moveTo(cx + R, cy); c.arc(cx, cy, R, 0, 7); c.fill()
  logoPath(c, cx, cy, M * 1.08 * (0.94 + 0.06 * smooth(t, 0.9, 1.8))); c.fillStyle = '#0A0A0A'; c.fill()
  // espinhos
  const grow = quick(t, 0.15, 1.9)
  c.strokeStyle = '#F4F4F4'; c.fillStyle = '#F4F4F4'; c.lineCap = 'round'
  const branch = (x: number, y: number, a: number, len: number, wide: number, depth: number, seed: number): void => {
    const steps = 7, reach = unit(grow * 1.7 - (4 - depth) * 0.22) * steps
    for (let k = 0; k < steps && k < reach; k++) {
      const u = Math.min(1, reach - k)
      a += (rnd(seed, k) - 0.5) * 0.62 + Math.sin(t * 0.9 + seed) * 0.006
      const X = x + Math.cos(a) * len * u, Y = y + Math.sin(a) * len * u, W = wide * (1 - k / (steps + 1))
      c.lineWidth = Math.max(1, W); c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke()
      const side = k % 2 ? 1 : -1, tx = -Math.sin(a) * side, ty = Math.cos(a) * side, T = (6 + W * 1.7) * u
      c.beginPath(); c.moveTo(X - Math.cos(a) * W, Y - Math.sin(a) * W); c.lineTo(X + tx * T, Y + ty * T); c.lineTo(X + Math.cos(a) * W, Y + Math.sin(a) * W); c.fill()
      if (depth > 1 && k > 0 && k % 2 === 1) branch(X, Y, a + side * (0.55 + 0.4 * rnd(seed, k + 20)), len * 0.62, W * 0.62, depth - 1, seed * 3 + k)
      x = X; y = Y
    }
  }
  const L = h * 0.075
  branch(-10, h * 0.98, -0.85, L, h * 0.017, 4, 3); branch(-10, h * 0.2, 0.35, L * 0.8, h * 0.012, 3, 11)
  branch(w + 10, h * 0.95, -2.3, L, h * 0.017, 4, 7); branch(w + 10, h * 0.1, 2.75, L * 0.9, h * 0.014, 3, 19)
  // o bando: tapa a lua e abre-se na direção de quem vê
  for (let i = 0; i < 74; i++) {
    const from = 0.1 + 0.95 * rnd(i, 1), s = (t - from) / (1.1 + 0.5 * rnd(i, 2))
    if (s <= 0 || s >= 1) continue
    const a = rnd(i, 3) * 6.283, d = M * 0.75 * rnd(i, 4) * (1 - s) + s * s * Math.hypot(w, h) * 0.75, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.8 - Math.sin(s * 3.1) * h * 0.06
    const z = M * (0.1 + 0.16 * rnd(i, 5)) * (0.7 + 3.4 * s * s), inMoon = Math.hypot(x - cx, y - cy) < R * 0.98
    c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2 + 0.3 * Math.sin(t * 3 + i)); c.scale(z, z)
    // tinta preta à frente da lua, contorno branco no escuro
    c.fillStyle = '#0A0A0A'; if (!inMoon) { c.shadowColor = '#F4F4F4'; c.shadowBlur = 5 }
    crow(c, Math.sin(t * 17 + i * 2.4)); c.restore()
  }
}
