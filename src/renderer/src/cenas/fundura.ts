import type { Draw } from './LiveCanvas'
import { quick, rnd, smooth } from './cor'
import { logoPath } from './marca'

/** Abismo: descida pelo mar, com fachos de luz e bolhas, e um cardume a rodar à volta do logótipo aceso. Cores em "r,g,b". */
export const deep = (light: string, dark: string): Draw => (c, w, h, t) => {
  const cx = w / 2, cy = h / 2, S = Math.min(w, h) * 0.24, down = smooth(t, 0, 1.6)
  const sea = c.createLinearGradient(0, 0, 0, h)
  sea.addColorStop(0, `rgba(${light},${0.62 - 0.4 * down})`); sea.addColorStop(1, `rgba(${light},${0.16 - 0.14 * down})`)
  c.fillStyle = sea; c.fillRect(0, 0, w, h)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 9; i++) {
    const x = w * (0.02 + 0.12 * i) + Math.sin(t * 0.7 + i * 2.1) * 34, W = w * (0.03 + 0.05 * rnd(i, 1)), lean = w * 0.1 + Math.sin(t * 0.5 + i) * 30, len = h * (0.75 + 0.4 * rnd(i, 2))
    const g = c.createLinearGradient(0, 0, 0, len)
    g.addColorStop(0, `rgba(${light},${(0.2 - 0.09 * down) * (0.6 + 0.4 * Math.sin(t * 1.3 + i * 1.7))})`); g.addColorStop(1, `rgba(${light},0)`)
    c.fillStyle = g; c.beginPath(); c.moveTo(x, -10); c.lineTo(x + W, -10); c.lineTo(x + W * 2.4 + lean, len); c.lineTo(x - W * 0.6 + lean, len); c.fill()
  }
  const on = smooth(t, 0.75, 1.6), glow = c.createRadialGradient(cx, cy, 0, cx, cy, S * 2.5)
  glow.addColorStop(0, `rgba(${light},${on * (0.5 + 0.06 * Math.sin(t * 5))})`); glow.addColorStop(1, `rgba(${light},0)`)
  c.fillStyle = glow; c.fillRect(0, 0, w, h)
  c.globalCompositeOperation = 'source-over'
  // o cardume chega espalhado e fecha-se num anel, metade atrás do logótipo e metade à frente
  const close = quick(t, 0.1, 1.7)
  const shoal = (front: boolean): void => {
    for (let i = 0; i < 230; i++) {
      const a = rnd(i, 1) * 6.283 + t * (0.75 + 0.35 * rnd(i, 2)) + (1 - close) * 1.4, z = Math.sin(a)
      if (z > 0 !== front) continue
      const R = S * (1.25 + 0.75 * rnd(i, 3)) + (1 - close) * w * (0.35 + 0.5 * rnd(i, 4)), lift = (rnd(i, 5) - 0.5) * S * 1.05 + Math.sin(t * 2 + i) * 5
      const x = cx + Math.cos(a) * R, y = cy + z * R * 0.3 + lift, k = (0.72 + 0.4 * z) * S * 0.05 * (0.8 + 0.5 * rnd(i, 6)), dir = -Math.sin(a), wag = Math.sin(t * 16 + i) * 0.3
      const near = 0.4 + 0.6 * (z * 0.5 + 0.5)
      c.fillStyle = front ? `rgba(${dark},${0.95 * Math.min(1, close * 2)})` : `rgba(${light},${0.5 * near * close})`
      c.beginPath(); c.ellipse(x, y, k * (0.5 + 0.9 * Math.abs(dir)), k * 0.42, 0, 0, 7); c.fill()
      const back = dir > 0 ? -1 : 1, bx = x + back * k * (0.4 + 0.85 * Math.abs(dir))
      c.beginPath(); c.moveTo(bx, y); c.lineTo(bx + back * k * 0.7, y - k * (0.45 + wag)); c.lineTo(bx + back * k * 0.7, y + k * (0.45 - wag)); c.fill()
      if (front) { c.strokeStyle = `rgba(${light},${0.75 * close})`; c.lineWidth = 1.3; c.beginPath(); c.ellipse(x, y, k * (0.5 + 0.9 * Math.abs(dir)), k * 0.42, 0, Math.PI * 1.1, Math.PI * 1.9); c.stroke() }
    }
  }
  shoal(false)
  if (on > 0) { logoPath(c, cx, cy + (1 - on) * S * 0.5, S * (0.8 + 0.2 * on)); c.fillStyle = `rgba(236,255,252,${on})`; c.fill() }
  shoal(true)
  const rise = 1.9 * (1 - Math.exp(-1.5 * t)) + t * 0.1
  for (let i = 0; i < 90; i++) {
    const r = 1.5 + h * 0.012 * rnd(i, 1) ** 2, y = h * 1.1 - ((rnd(i, 2) * 1.2 + rise * (0.6 + 0.8 * rnd(i, 3))) % 1.2) * h, x = rnd(i, 4) * w + Math.sin(t * 3 + i) * 7
    c.strokeStyle = `rgba(226,255,252,${0.25 + 0.4 * rnd(i, 5)})`; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke()
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.24, 0, 7); c.fill()
  }
}
