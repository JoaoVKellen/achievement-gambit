import type { Draw } from './LiveCanvas'
import { rnd, smooth, unit } from './cor'

/** BD: uma explosão recortada atrás do logótipo, que rebenta em `hit` e fica a tremer. As cores são CSS. */
export const burst = (hit: number, fill: string, ink: string, inner: string): Draw => (c, w, h, t) => {
  const s = t - hit
  if (s <= 0) return
  const pop = s < 0.16 ? 1.22 * smooth(s, 0, 0.16) : 1.22 - 0.22 * smooth(s, 0.16, 0.34), beat = Math.floor(t * 8)
  const star = (R: number, n: number, seed: number, color: string, dx = 0, dy = 0): void => {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - 0.12, k = i % 2 ? 0.68 + 0.05 * rnd(i, seed) : 0.95 + 0.26 * rnd(i, seed) + 0.03 * rnd(i, beat)
      const x = w / 2 + dx + Math.cos(a) * R * k * 1.28, y = h / 2 + dy + Math.sin(a) * R * k
      if (i) c.lineTo(x, y); else c.moveTo(x, y)
    }
    c.closePath(); c.fill()
  }
  const R = Math.min(w, h) * 0.36 * pop
  star(R, 17, 3, ink, 14 * pop, 16 * pop); star(R * 1.035, 17, 3, ink); star(R, 17, 3, fill); star(R * 0.74, 15, 8, ink); star(R * 0.715, 15, 8, inner)
  // estilhaços
  for (let i = 0; i < 26; i++) {
    const a = rnd(i, 1) * 6.283, d = R * (1 + 2.1 * (1 - Math.exp(-3.4 * s)) * (0.5 + 0.7 * rnd(i, 2))), z = (6 + 16 * rnd(i, 4)) * unit(1.35 - s)
    c.save(); c.translate(w / 2 + Math.cos(a) * d * 1.25, h / 2 + Math.sin(a) * d); c.rotate(a + s * 5 * (rnd(i, 5) - 0.5))
    c.fillStyle = i % 2 ? ink : fill; c.beginPath(); c.moveTo(-z, -z * 0.5); c.lineTo(z, 0); c.lineTo(-z * 0.6, z * 0.7); c.fill(); c.restore()
  }
}
