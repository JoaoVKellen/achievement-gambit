import type { Draw } from './LiveCanvas'
import { rnd, unit } from './cor'
import { logoCells } from './marca'

const GLYPHS = '01<>/|=+-*#:.{}[]$%&'
/** Terminal: letras ao calhas que se vão fixando, linha a linha, até formarem o logótipo. */
export const decode = (color: string): Draw => {
  const ROWS = 25, cells = logoCells(ROWS)
  return (c, w, h, t) => {
    const s = (Math.min(w, h) * 0.4) / ROWS, cx = w / 2, cy = h * 0.42
    c.font = `${s * 1.32}px VT323, monospace`
    c.textAlign = 'center'; c.textBaseline = 'middle'
    cells.forEach((q, i) => {
      const x = cx + q.x * s, y = cy + q.y * s, set = 0.75 + q.row * 0.038 + rnd(i, 1) * 0.3
      if (t < set - 0.55) return
      if (t < set) {
        c.fillStyle = `rgba(${color},${0.25 + 0.45 * rnd(i, Math.floor(t * 20))})`
        c.fillText(GLYPHS[Math.floor(rnd(i, Math.floor(t * 24)) * GLYPHS.length)], x, y)
        return
      }
      const hot = unit(1 - (t - set) / 0.25)
      c.fillStyle = `rgba(${color},${0.82 + 0.18 * hot})`; c.fillRect(x - s * 0.44, y - s * 0.44, s * 0.88, s * 0.88)
      if (hot > 0) { c.fillStyle = `rgba(255,255,255,${hot})`; c.fillRect(x - s * 0.44, y - s * 0.44, s * 0.88, s * 0.88) }
    })
    c.textAlign = 'start'; c.textBaseline = 'alphabetic'
  }
}
