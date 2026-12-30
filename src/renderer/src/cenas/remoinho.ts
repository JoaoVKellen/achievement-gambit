import type { Draw } from './LiveCanvas'
import { quick, rnd, smooth } from './cor'

/** segundo em que as fitas de luz se fecham no anel */
export const CLOSED = 1.15
/** Cristal: fitas de luz que entram pelos lados, rodam e se fecham num anel de vidro. colors em "r,g,b". */
export const swirl = (colors: string[]): Draw => (c, w, h, t) => {
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.23, shut = smooth(t, 0.1, CLOSED), s = t - CLOSED
  c.globalCompositeOperation = 'lighter'
  c.lineCap = 'round'
  for (let i = 0; i < 30; i++) {
    const col = colors[i % colors.length], a0 = rnd(i, 1) * 6.283 + t * (2.2 - 1.5 * shut), turn = 1.5 + 1.6 * rnd(i, 2), wide = R * (0.012 + 0.05 * rnd(i, 3))
    const far = (1 - shut) * Math.hypot(w, h) * (0.35 + 0.35 * rnd(i, 4)), n = 26
    let px = 0, py = 0
    for (let k = 0; k <= n; k++) {
      const u = k / n, a = a0 - turn * u, r = R * (1 + 0.05 * (rnd(i, 6) - 0.5) + 0.035 * Math.sin(t * 3 + i + u * 6)) + far * (0.35 + u), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * (1 - 0.35 * (1 - shut))
      if (k) { c.strokeStyle = `rgba(${col},${0.5 * (1 - u) ** 1.4 * smooth(t, 0, 0.3)})`; c.lineWidth = wide * (1 - 0.7 * u) * (1 + 2.2 * (1 - shut)); c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke() }
      px = x; py = y
    }
  }
  if (s > -0.1) {
    const r = quick(s, -0.1, 1), hit = Math.exp(-(((s - 0.03) / 0.2) ** 2))
    c.strokeStyle = `rgba(255,255,255,${0.6 * (1 - r)})`; c.lineWidth = 1 + 14 * (1 - r); c.beginPath(); c.arc(cx, cy, R * (1 + 2.6 * r), 0, 7); c.stroke()
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R * 3)
    g.addColorStop(0, `rgba(255,255,255,${0.55 * hit + 0.1})`); g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g; c.fillRect(0, 0, w, h)
    for (let i = 0; i < 46; i++) { const a = rnd(i, 7) * 6.283, d = R * (1 + (1.2 + 2 * rnd(i, 8)) * (1 - Math.exp(-1.8 * Math.max(0, s)))), z = 1.2 + 2.4 * rnd(i, 9); c.fillStyle = `rgba(${colors[i % colors.length]},${0.9 * Math.exp(-1.1 * Math.max(0, s))})`; c.beginPath(); c.arc(cx + Math.cos(a + s * 0.3) * d, cy + Math.sin(a + s * 0.3) * d, z, 0, 7); c.fill() }
  }
  c.globalCompositeOperation = 'source-over'
}
