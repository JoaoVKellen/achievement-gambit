import type { Draw } from './LiveCanvas'
import { rnd } from './cor'

/** Quadrados arredondados de um dos lados do arranque do Encaixe: quando os lados batem (`hit`, em segundos), uma onda de luz parte do meio. */
export const tiles = (side: 'e' | 'd', hit: number, light: string): Draw => (c, w, h, t) => {
  const cell = h / 7, S = cell * 0.8, R = S * 0.24
  const since = Math.max(0, t - hit), front = since * h * 1.15
  for (let q = 0; q * cell < w; q++) for (let r = 0; r < 7; r++) {
    const dx = (q + 0.5) * cell, x = side === 'e' ? w - dx : dx, y = (r + 0.5) * cell
    const far = Math.hypot(dx, y - h / 2)
    const wave = since > 0 ? Math.exp(-(((far - front) / (cell * 1.25)) ** 2)) * Math.max(0, 1 - far / (h * 1.9)) : 0
    // depois da onda, uns quantos ficam a respirar
    const n = rnd(q + (side === 'e' ? 40 : 0), r)
    const awake = front > far && n > 0.62 ? 0.075 * (0.55 + 0.45 * Math.sin(t * 2.2 + n * 40)) : 0
    const k = 1 + wave * 0.12, s = S * k, lift = -wave * cell * 0.1
    c.beginPath()
    c.roundRect(x - s / 2, y - s / 2 + lift, s, s, R * k)
    c.fillStyle = `rgba(255,255,255,${0.035 + awake + wave * 0.3})`
    c.fill()
    if (wave > 0.04) { c.strokeStyle = `rgba(${light},${wave * 0.9})`; c.lineWidth = 2.5; c.stroke() }
  }
}
