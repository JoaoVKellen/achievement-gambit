import type { Draw } from './LiveCanvas'
import { rnd } from './cor'

const TURNS = [[1, 0], [0, 1], [-1, 0], [0, -1]]
interface Bit { x: number; y: number; dx: number; dy: number; ball: boolean; pipe: number }
/** os canos, passo a passo, numa grelha de cols por rows */
function route(cols: number, rows: number, pipes: number, steps: number): Bit[] {
  const at = Array.from({ length: pipes }, (_, i) => ({ x: Math.floor(rnd(i, 1) * cols), y: Math.floor(rnd(i, 2) * rows), d: Math.floor(rnd(i, 3) * 4) }))
  const out: Bit[] = []
  for (let s = 0; s < steps; s++) at.forEach((p, i) => {
    const old = p.d
    if (rnd(s * 7 + i, 5) > 0.6) p.d = (p.d + (rnd(s, i + 9) > 0.5 ? 1 : 3)) % 4
    for (let k = 0; k < 4; k++) { const [dx, dy] = TURNS[p.d]; if (p.x + dx >= 0 && p.x + dx < cols && p.y + dy >= 0 && p.y + dy < rows) break; p.d = (p.d + 1) % 4 }
    const [dx, dy] = TURNS[p.d]
    out.push({ x: p.x, y: p.y, dx, dy, ball: old !== p.d || s === 0, pipe: i })
    p.x += dx; p.y += dy
  })
  return out
}

/** Secretária antiga: a proteção de ecrã dos canos, a encher o ecrã aos cotovelos. colors: "r,g,b" de cada cano. */
export const pipes = (colors: string[]): Draw => {
  let key = '', bits: Bit[] = []
  return (c, w, h, t) => {
    const s = h / 9, cols = Math.ceil(w / s), n = colors.length
    if (key !== `${cols}`) { key = `${cols}`; bits = route(cols, 9, n, 90) }
    const now = t * 21, R = s * 0.17
    c.lineCap = 'butt'
    for (let i = 0; i < bits.length && i / n < now; i++) {
      const b = bits[i], u = Math.min(1, now - i / n), x = (b.x + 0.5) * s, y = (b.y + 0.5) * s, X = x + b.dx * s * u, Y = y + b.dy * s * u, col = colors[b.pipe]
      const [nx, ny] = b.dx ? [0, 1] : [1, 0]
      const g = c.createLinearGradient(x - nx * R, y - ny * R, x + nx * R, y + ny * R)
      g.addColorStop(0, `rgb(${col})`); g.addColorStop(0.3, '#FFFFFF'); g.addColorStop(0.5, `rgb(${col})`); g.addColorStop(1, '#0A0A0A')
      c.strokeStyle = g; c.lineWidth = R * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke()
      if (b.ball) {
        const o = c.createRadialGradient(x - R * 0.5, y - R * 0.55, R * 0.1, x, y, R * 1.5)
        o.addColorStop(0, '#FFFFFF'); o.addColorStop(0.35, `rgb(${col})`); o.addColorStop(1, '#0A0A0A')
        c.fillStyle = o; c.beginPath(); c.arc(x, y, R * 1.45, 0, 7); c.fill()
      }
    }
  }
}
