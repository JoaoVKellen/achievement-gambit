import type { Draw } from './LiveCanvas'
import { bubbles } from './agua'
import { quick, rnd, smooth } from './cor'

/** Aero: fitas de vidro que atravessam o céu, erva ao vento e as bolhas do fundo (`clock`: o segundo delas). */
export const meadow = (clock: (t: number) => number): Draw => (c, w, h, t) => {
  const sun = c.createRadialGradient(w * 0.3, 0, 0, w * 0.3, 0, h * 0.95)
  sun.addColorStop(0, 'rgba(255,255,255,.95)'); sun.addColorStop(0.25, 'rgba(255,255,255,.42)'); sun.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = sun; c.fillRect(0, 0, w, h)
  for (let i = 0; i < 14; i++) { const a = 0.15 + i * 0.2 + t * 0.03, L = h * 1.5; c.fillStyle = `rgba(255,255,255,${0.05 + 0.05 * Math.sin(t * 1.4 + i * 2)})`; c.beginPath(); c.moveTo(w * 0.3, -20); c.lineTo(w * 0.3 + Math.cos(a) * L, Math.sin(a) * L); c.lineTo(w * 0.3 + Math.cos(a + 0.07) * L, Math.sin(a + 0.07) * L); c.fill() }
  const R: [number, number, string, string, number][] = [[0.6, 0.15, '120,205,245', '60,150,225', 0], [0.68, 0.13, '150,235,170', '95,205,110', 1.1], [0.56, 0.08, '190,240,255', '110,200,250', 2.3], [0.74, 0.1, '205,250,190', '130,220,120', 3.6]]
  R.forEach(([y0, thick, a, b, o], k) => {
    const tip = quick(t, 0.05 + 0.16 * k, 1.25 + 0.16 * k) * w * 1.08
    const y = (x: number): number => h * (y0 + 0.1 * Math.sin((x / w) * 4.4 + o + t * 0.75) - 0.07 * (x / w) + 0.025 * Math.sin((x / w) * 9 + t * 1.3 + o)), W = (x: number): number => h * thick * (0.35 + 0.65 * Math.abs(Math.sin((x / w) * 2.6 + o * 0.7 + t * 0.4))) * smooth(tip - x, 0, w * 0.16)
    const g = c.createLinearGradient(0, h * (y0 - 0.12), 0, h * (y0 + 0.22))
    g.addColorStop(0, `rgba(${a},.88)`); g.addColorStop(1, `rgba(${b},.52)`)
    c.fillStyle = g; c.beginPath(); c.moveTo(0, y(0))
    for (let x = 0; x <= tip; x += 18) c.lineTo(x, y(x))
    for (let x = tip; x >= 0; x -= 18) c.lineTo(x, y(x) + W(x))
    c.fill()
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.beginPath()
    for (let x = 0; x <= tip; x += 18) c.lineTo(x, y(x))
    c.stroke()
  })
  const grow = quick(t, 0.1, 1.3)
  for (let i = 0; i < 260; i++) {
    const x = (i / 260) * w + 14 * rnd(i, 1), H = h * (0.05 + 0.09 * rnd(i, 2)) * grow, lean = (Math.sin(t * 1.8 + x * 0.006) * 0.35 + (rnd(i, 3) - 0.5) * 0.7) * H, W = 3 + 4 * rnd(i, 4)
    c.fillStyle = `rgb(${Math.round(70 + 70 * rnd(i, 5))},${Math.round(165 + 55 * rnd(i, 6))},${Math.round(40 + 40 * rnd(i, 7))})`
    c.beginPath(); c.moveTo(x - W, h + 2); c.quadraticCurveTo(x - W * 0.3, h - H * 0.6, x + lean, h - H); c.quadraticCurveTo(x + W * 0.6, h - H * 0.5, x + W, h + 2); c.fill()
  }
  bubbles(c, w, h, clock(t))
}
