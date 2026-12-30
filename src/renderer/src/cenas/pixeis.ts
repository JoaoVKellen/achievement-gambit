import type { Draw } from './LiveCanvas'
import { rnd, unit } from './cor'
import { logoCells } from './marca'

/** Cartucho: estrelas e serras a passar em quadradinhos, e o logótipo a cair peça a peça até encaixar. As cores são "r,g,b". */
export const blocks = (body: string, hill: string): Draw => {
  const ROWS = 20, cells = logoCells(ROWS)
  return (c, w, h, t) => {
    const q = Math.max(3, Math.round(h / 160)), px = (v: number): number => Math.round(v / q) * q
    for (let i = 0; i < 150; i++) {
      const layer = i % 3, x = w - ((rnd(i, 1) * w + t * (26 + 60 * layer)) % (w + 20)), y = rnd(i, 2) * h * 0.84
      if (rnd(i, Math.floor(t * 3)) > 0.93) continue
      c.fillStyle = `rgba(255,246,223,${0.28 + 0.27 * layer})`
      const z = layer === 2 ? q : Math.max(2, q - 1)
      c.fillRect(px(x), px(y), z, z)
      if (layer === 2 && i % 9 === 2) { c.fillStyle = 'rgba(255,246,223,.35)'; c.fillRect(px(x) - q, px(y), q * 3, q); c.fillRect(px(x), px(y) - q, q, q * 3) }
    }
    for (const [base, amp, v, a] of [[0.86, 0.09, 40, 0.5], [0.93, 0.07, 95, 1]] as const) {
      c.fillStyle = `rgba(${hill},${a})`
      const s = q * 4
      for (let x = 0; x < w + s; x += s) {
        const u = Math.floor((x + t * v) / s), top = h * base - Math.round((Math.sin(u * 0.13) + Math.sin(u * 0.31 + 2) * 0.6 + rnd(u, 4) * 0.35) * h * amp * 0.45 / s) * s
        c.fillRect(px(x - ((t * v) % s)), top, s + 1, h)
      }
    }
    const cell = Math.max(4, Math.round((h * 0.4) / ROWS)), cx = Math.round(w / 2), cy = Math.round(h * 0.42)
    for (const b of cells) {
      // as linhas de baixo chegam primeiro
      const lands = 0.35 + (ROWS - 1 - b.row) * 0.043 + rnd(b.x + 40, b.row) * 0.09, u = unit((t - lands + 0.32) / 0.32)
      if (u === 0) continue
      const x = cx + b.x * cell - cell / 2, end = cy + b.y * cell - cell / 2, y = u === 1 ? end : end - Math.round(((1 - u * u) * (end + cell)) / cell) * cell
      const flash = u === 1 && t - lands < 0.07
      c.fillStyle = flash ? '#FFFFFF' : `rgb(${body})`; c.fillRect(x, y, cell, cell)
      if (!flash) { c.fillStyle = 'rgba(255,255,255,.38)'; c.fillRect(x, y, cell, Math.ceil(cell / 5)); c.fillRect(x, y, Math.ceil(cell / 5), cell); c.fillStyle = 'rgba(20,16,40,.3)'; c.fillRect(x, y + cell - Math.ceil(cell / 5), cell, Math.ceil(cell / 5)); c.fillRect(x + cell - Math.ceil(cell / 5), y, Math.ceil(cell / 5), cell) }
    }
    // já completo: um brilho em degraus passa por cima
    const s = t - 1.55
    if (s > 0 && s < 0.6) for (const b of cells) if (Math.abs(b.x + b.y - Math.floor(-20 + s * 70)) <= 1) { c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(cx + b.x * cell - cell / 2, cy + b.y * cell - cell / 2, cell, cell) }
  }
}
