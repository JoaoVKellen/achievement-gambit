import type { Draw } from './LiveCanvas'
import { quick, rnd, smooth } from './cor'

/** Tarot: um astrolábio de linhas de ouro que se desenha e roda, com constelações à volta. gold em "r,g,b". */
export const astrolabe = (gold: string): Draw => (c, w, h, t) => {
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.46, ink = (a: number): string => `rgba(${gold},${a})`
  for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(249,240,214,${(0.15 + 0.6 * rnd(i, 3)) * (0.6 + 0.4 * Math.sin(t * (1 + 2 * rnd(i, 5)) + i))})`; c.beginPath(); c.arc(rnd(i, 1) * w, rnd(i, 2) * h, 0.6 + 1.1 * rnd(i, 4), 0, 7); c.fill() }
  // constelações, traço a traço
  for (let k = 0; k < 8; k++) {
    const x0 = (k % 2 ? 0.8 : 0.02) * w + rnd(k, 1) * w * 0.13, y0 = (0.03 + 0.24 * Math.floor(k / 2)) * h, n = 5 + (k % 3), p = quick(t, 0.2 + k * 0.1, 1.5 + k * 0.1) * (n - 1)
    let px = x0, py = y0
    for (let j = 0; j < n; j++) {
      const x = x0 + w * 0.042 * j * (0.7 + 0.5 * rnd(k, j)), y = y0 + h * 0.13 * rnd(k + 9, j)
      if (j && p > j - 1) { const u = Math.min(1, p - j + 1); c.strokeStyle = ink(0.45); c.lineWidth = 1; c.beginPath(); c.moveTo(px, py); c.lineTo(px + (x - px) * u, py + (y - py) * u); c.stroke() }
      if (p >= j) { const z = 3.4 + 2.4 * rnd(k, j + 7); c.fillStyle = ink(0.95); c.beginPath(); for (let q = 0; q < 8; q++) { const a = (q * Math.PI) / 4, r = q % 2 ? z * 0.32 : z; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) } c.fill() }
      px = x; py = y
    }
  }
  const ring = (r: number, wide: number, a: number, from: number, dir: number): void => { const u = quick(t, from, from + 0.9); c.strokeStyle = ink(a); c.lineWidth = wide; c.beginPath(); c.arc(cx, cy, r, dir * t * 0.3 - Math.PI / 2, dir * t * 0.3 - Math.PI / 2 + Math.PI * 2 * u); c.stroke() }
  ring(R, 2, 0.9, 0, 1); ring(R * 0.955, 1, 0.6, 0.1, 1); ring(R * 0.84, 1.4, 0.8, 0.2, -1); ring(R * 0.62, 1, 0.55, 0.3, 1)
  const show = smooth(t, 0.25, 1)
  // graduação do anel de fora
  for (let i = 0; i < 120; i++) { if (i / 120 > show) break; const a = (i / 120) * 6.2832 + t * 0.3 - Math.PI / 2, r = R * (i % 10 ? 0.93 : 0.9); c.strokeStyle = ink(i % 10 ? 0.45 : 0.95); c.lineWidth = i % 10 ? 1 : 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.lineTo(cx + Math.cos(a) * R * 0.955, cy + Math.sin(a) * R * 0.955); c.stroke() }
  // raios do sol, direitos e em chama, a rodar ao contrário
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 6.2832 - t * 0.22, u = quick(t, 0.35 + 0.02 * i, 1.1 + 0.02 * i), r0 = R * 0.625, r1 = r0 + R * (i % 2 ? 0.15 : 0.2) * u, W = 0.05 * u
    c.strokeStyle = ink(0.85); c.lineWidth = 1.4; c.beginPath()
    c.moveTo(cx + Math.cos(a - W) * r0, cy + Math.sin(a - W) * r0)
    if (i % 2) { const m = (r0 + r1) / 2; c.quadraticCurveTo(cx + Math.cos(a - W * 1.8) * m, cy + Math.sin(a - W * 1.8) * m, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.quadraticCurveTo(cx + Math.cos(a + W * 0.4) * m, cy + Math.sin(a + W * 0.4) * m, cx + Math.cos(a + W) * r0, cy + Math.sin(a + W) * r0) }
    else { c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a + W) * r0, cy + Math.sin(a + W) * r0) }
    c.stroke()
  }
  // três planetas nos anéis
  ;[[0.84, 1.1, 9, 0], [0.955, -0.7, 6, 2.2], [0.62, 1.7, 5, 4]].forEach(([r, v, z, o], i) => { const a = t * v + o, x = cx + Math.cos(a) * R * r, y = cy + Math.sin(a) * R * r; c.fillStyle = '#0D1430'; c.strokeStyle = ink(show); c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, z * show, 0, 7); c.fill(); c.stroke(); if (!i) { c.beginPath(); c.ellipse(x, y, z * 1.9 * show, z * 0.55 * show, -0.4, 0, 7); c.stroke() } })
}
