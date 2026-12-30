import type { Draw } from './LiveCanvas'

const LINES = 64
const STEPS = 56

/** A seda do tema Onda: muitas linhas finas entre duas margens que se cruzam, e onde se juntam a luz soma-se. */
export const silk = (rgb: string, power = 1): Draw => (c, w, h, t) => {
  c.globalCompositeOperation = 'lighter'
  c.lineWidth = Math.max(1.4, h / 520)
  const y = (x: number, u: number, k: number): number => {
    const s = t * 0.16 + k * 2.1
    return h * (0.62 + k * 0.05) + h * 0.12 * Math.sin(x * 3.1 + s + u * 1.5) + h * 0.07 * Math.sin(x * 5.3 - s * 1.4 + u * 3.1) * (0.5 + u) + h * 0.13 * (u - 0.5) * Math.sin(x * 2.2 + s * 0.8 + k)
  }
  for (const k of [0, 1]) {
    const g = c.createLinearGradient(0, 0, w, 0), a = (k ? 0.075 : 0.12) * power
    g.addColorStop(0, `rgba(${rgb},${a * 0.25})`); g.addColorStop(0.35, `rgba(${rgb},${a})`); g.addColorStop(0.7, `rgba(${rgb},${a * 0.8})`); g.addColorStop(1, `rgba(${rgb},${a * 0.3})`)
    c.strokeStyle = g
    for (let i = 0; i < LINES; i++) {
      const u = i / (LINES - 1)
      c.beginPath()
      for (let q = 0; q <= STEPS; q++) { const x = q / STEPS; if (q) c.lineTo(x * w, y(x, u, k)); else c.moveTo(0, y(0, u, k)) }
      c.stroke()
    }
  }
  // pó de luz a subir devagar
  for (let i = 0; i < 46; i++) {
    const n = Math.abs(Math.sin(i * 91.7) * 9631.3) % 1, m = Math.abs(Math.sin(i * 47.3) * 5531.7) % 1
    const x = ((n + t * 0.004 * (1 + m)) % 1) * w, py = h * (0.9 - ((m + t * 0.008 * (0.5 + n)) % 1) * 0.62)
    c.fillStyle = `rgba(${rgb},${0.5 * power * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i)))})`
    c.beginPath(); c.arc(x, py, 0.7 + n * 1.5, 0, 7); c.fill()
  }
  c.globalCompositeOperation = 'source-over'
}
