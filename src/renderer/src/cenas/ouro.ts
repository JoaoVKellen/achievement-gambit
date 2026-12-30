import type { Draw } from './LiveCanvas'
import { quick, rnd, smooth, unit } from './cor'
import { logoCells, logoPath } from './marca'

/** segundo em que as faíscas acabam de formar o logótipo */
export const FORGED = 1.05

/** Ourox: faíscas de ouro rodam para o centro, formam o logótipo e ele acende. gold e hot em "r,g,b"; day: fundo claro. */
export const forge = (gold: string, hot: string, day: boolean): Draw => {
  const ROWS = 36, cells = logoCells(ROWS)
  return (c, w, h, t) => {
    const cx = w / 2, cy = h / 2, S = Math.min(w, h) * 0.27, cell = S / ROWS
    const lit = smooth(t, FORGED - 0.1, FORGED + 0.25), halo = 0.25 * smooth(t, 0, 0.9) + 0.4 * Math.exp(-(((t - FORGED) / 0.35) ** 2)) + 0.14 * lit
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, S * 2.6)
    g.addColorStop(0, `rgba(${gold},${halo})`); g.addColorStop(1, `rgba(${gold},0)`)
    c.fillStyle = g; c.fillRect(0, 0, w, h)
    c.globalCompositeOperation = day ? 'source-over' : 'lighter'
    c.lineCap = 'round'
    if (lit < 1) cells.forEach((q, i) => {
      const from = 0.45 * rnd(i, 1), at = (s: number): [number, number, number] => {
        const u = smooth(s, from, from + 0.62), far = (1 - u) * Math.hypot(w, h) * (0.28 + 0.4 * rnd(i, 2)), a = rnd(i, 3) * 6.283 + (1 - u) * 2.4
        return [cx + q.x * cell * u + Math.cos(a) * far, cy + q.y * cell * u + Math.sin(a) * far * 0.8, u]
      }
      const [x, y, u] = at(t), [px, py] = at(t - 0.045)
      c.strokeStyle = `rgba(${rnd(i, 4) > 0.7 ? hot : gold},${unit(t / 0.25) * (0.35 + 0.6 * u) * (1 - lit)})`
      c.lineWidth = 1.2 + cell * 0.75 * u
      c.beginPath(); c.moveTo(px, py); c.lineTo(x + 0.1, y); c.stroke()
    })
    // a onda e as faíscas do choque
    const s = t - FORGED
    if (s > 0) {
      const r = quick(s, 0, 0.9)
      c.strokeStyle = `rgba(${gold},${0.7 * (1 - r)})`; c.lineWidth = 2 + 10 * (1 - r)
      c.beginPath(); c.arc(cx, cy, S * (0.5 + 1.9 * r), 0, 7); c.stroke()
      for (let i = 0; i < 90; i++) {
        const a = rnd(i, 7) * 6.283, v = S * (0.8 + 2.6 * rnd(i, 8)), k = 1 - Math.exp(-2.2 * s), life = unit(1 - s / (0.7 + 0.9 * rnd(i, 9)))
        const x = cx + Math.cos(a) * (S * 0.4 + v * k), y = cy + Math.sin(a) * (S * 0.4 + v * k) + S * 0.9 * s * s
        c.fillStyle = `rgba(${i % 3 ? gold : hot},${life})`
        c.beginPath(); c.arc(x, y, 1 + 1.8 * rnd(i, 5) * life, 0, 7); c.fill()
      }
    }
    c.globalCompositeOperation = 'source-over'
    if (lit > 0) {
      c.save()
      logoPath(c, cx, cy, S)
      const m = c.createLinearGradient(0, cy - S / 2, 0, cy + S / 2)
      m.addColorStop(0, `rgba(${hot},${lit})`); m.addColorStop(0.45, `rgba(${gold},${lit})`); m.addColorStop(1, `rgba(${gold},${lit})`)
      c.fillStyle = m; c.fill(); c.clip()
      // ainda em brasa, e depois um reflexo que passa
      c.fillStyle = `rgba(255,255,255,${0.95 * Math.exp(-Math.max(0, s) * 4.5) * lit})`; c.fillRect(cx - S, cy - S, S * 2, S * 2)
      const x = cx - S * 1.2 + S * 2.6 * smooth(t, FORGED + 0.35, FORGED + 1)
      const band = c.createLinearGradient(x - S * 0.2, cy - S * 0.1, x + S * 0.2, cy + S * 0.1)
      band.addColorStop(0, 'rgba(255,255,255,0)'); band.addColorStop(0.5, 'rgba(255,255,255,.85)'); band.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = band; c.fillRect(cx - S, cy - S, S * 2, S * 2)
      c.restore()
    }
  }
}
