import type { Draw } from './LiveCanvas'
import { quick, rnd, smooth } from './cor'
import { logoPath } from './marca'

/** quantas forças diferentes têm os pontos de luz */
const STEPS = 20

/** Convés: um mar de pontos de luz visto do navio, com o logótipo a nascer no horizonte como uma lua. light em "r,g,b". */
export const swell = (light: string): Draw => (c, w, h, t) => {
  const hz = h * 0.6, cx = w / 2, S = Math.min(w, h) * 0.3, up = quick(t, 0.25, 1.75), ly = hz + S * 0.62 - up * S * 1.42, on = smooth(t, 0.2, 1.1)
  for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(230,244,240,${(0.12 + 0.5 * rnd(i, 3)) * (0.6 + 0.4 * Math.sin(t * 2 + i)) * smooth(t, 0, 0.6)})`; c.beginPath(); c.arc(rnd(i, 1) * w, rnd(i, 2) * hz * 0.95, 0.6 + rnd(i, 4), 0, 7); c.fill() }
  const halo = c.createRadialGradient(cx, ly, 0, cx, ly, S * 2.3)
  halo.addColorStop(0, `rgba(${light},${0.42 * on})`); halo.addColorStop(1, `rgba(${light},0)`)
  c.save(); c.beginPath(); c.rect(0, 0, w, hz); c.clip()
  c.fillStyle = halo; c.fillRect(0, 0, w, hz)
  logoPath(c, cx, ly, S); c.fillStyle = `rgba(${light},${on})`; c.fill()
  c.restore()
  // linhas de pontos, das mais longe para as mais perto
  // juntos por cor e força: mudar de cor a cada ponto custava mais do que o resto da cena toda
  const bins: number[][] = Array.from({ length: 2 * STEPS }, () => [])
  const ROWS = 46, push = 5 * (1 - Math.exp(-0.9 * t)) + t * 0.7
  for (let r = 0; r < ROWS; r++) {
    const z = (r + 1 - (push % 1)) / ROWS, near = z ** 2.1, y0 = hz + (h - hz) * 1.12 * near, k = Math.floor(push) - r, gap = 13 + 46 * near, n = Math.ceil(w / gap / 2) + 1
    for (let q = -n; q <= n; q++) {
      const X = q * gap, wave = Math.sin(q * 0.32 + k * 0.5 + t * 1.5) + 0.6 * Math.sin(q * 0.13 - k * 0.37 + t * 1.1) + 0.4 * Math.sin(q * 0.7 + k * 0.9)
      const path = Math.exp(-((X / (S * (0.32 + 1.1 * near))) ** 2)) * on * (0.55 + 0.45 * Math.sin(k * 1.9 + q * 1.3 + t * 5))
      const a = smooth(t, 0, 0.7) * (0.1 + 0.32 * near + 0.16 * wave * (0.3 + near)) + 0.75 * path
      if (a < 0.03) continue
      const size = (0.7 + 2.1 * near) * (1 + 0.3 * wave) + 1.4 * path
      bins[(path > 0.45 ? STEPS : 0) + Math.ceil(Math.min(1, a) * STEPS) - 1].push(cx + X - size, y0 - wave * (h - hz) * 0.075 * (0.15 + near) - size, size * 2)
    }
  }
  bins.forEach((d, i) => {
    c.fillStyle = `rgba(${i < STEPS ? light : '240,255,246'},${((i % STEPS) + 0.5) / STEPS})`
    for (let q = 0; q < d.length; q += 3) c.fillRect(d[q], d[q + 1], d[q + 2], d[q + 2])
  })
  c.fillStyle = `rgba(${light},${0.35 * on})`; c.fillRect(0, hz - 0.75, w, 1.5)
}
