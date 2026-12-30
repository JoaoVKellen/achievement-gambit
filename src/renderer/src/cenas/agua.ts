import type { Draw } from './LiveCanvas'
import { rnd } from './cor'

/** Bolhas de vidro a subir (tema Aero). */
export const bubbles: Draw = (c, w, h, t) => {
  for (let i = 0; i < 24; i++) {
    const r = h * (0.012 + 0.05 * rnd(i, 1) ** 2.4), v = 0.014 + 0.03 * rnd(i, 2), u = (rnd(i, 3) + t * v) % 1
    const x = rnd(i, 4) * w + Math.sin(t * 0.5 + i * 2) * 20, y = h + r * 2 - u * (h + r * 4), a = Math.min(1, (1 - u) * 5) * 0.9
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r)
    g.addColorStop(0, `rgba(255,255,255,${0.34 * a})`); g.addColorStop(0.62, `rgba(190,236,255,${0.08 * a})`); g.addColorStop(0.92, `rgba(255,255,255,${0.42 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
    c.fillStyle = `rgba(255,255,255,${0.85 * a})`; c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.46, r * 0.24, r * 0.12, -0.7, 0, 7); c.fill()
  }
}

/** Brasas e runas de luz a subir da página (tema Grimório). */
export const embers = (rgb: string): Draw => (c, w, h, t) => {
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 34; i++) {
    const v = 0.02 + 0.05 * rnd(i, 2), u = (rnd(i, 3) + t * v) % 1, x = rnd(i, 4) * w + Math.sin(t * 0.8 + i) * 26, y = h - u * h * 0.9, r = 1 + 2.4 * rnd(i, 5), a = Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(t * 5 + i))
    const g = c.createRadialGradient(x, y, 0, x, y, r * 5)
    g.addColorStop(0, `rgba(${rgb},${0.8 * a})`); g.addColorStop(0.3, `rgba(${rgb},${0.24 * a})`); g.addColorStop(1, `rgba(${rgb},0)`)
    c.fillStyle = g; c.fillRect(x - r * 5, y - r * 5, r * 10, r * 10)
  }
  c.globalCompositeOperation = 'source-over'
}
