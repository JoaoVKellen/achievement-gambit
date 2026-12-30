import type { Draw } from './LiveCanvas'
import { rnd } from './cor'

const GLYPHS = '01<>/|=+-*#:.{}[]$%&OUROX'
/** Um monitor de fósforo com fita de vídeo: letras a cair, faixas de ruído a subir e saltos de imagem. power: 0,5 calmo, 1 normal, 1,6 forte. */
export const phosphor = (color: string, power: number): Draw => (c, w, h, t) => {
  const s = 18
  c.font = `${s}px VT323, monospace`
  c.textBaseline = 'top'
  for (let i = 0; i * s < w; i++) {
    if (rnd(i, 2) < 0.52) continue
    const v = 3 + rnd(i, 4) * 6, len = 8 + Math.floor(rnd(i, 5) * 16), rows = h / s, head = (rnd(i, 6) * 80 + t * v) % (rows + len + 14)
    for (let j = 0; j < len; j++) {
      const y = Math.floor(head) - j
      if (y < 0 || y > rows) continue
      c.fillStyle = `rgba(${color},${(j ? 0.2 * (1 - j / len) : 0.5) * power})`
      c.fillText(GLYPHS[Math.floor(rnd(i * 7 + y, Math.floor(t * (j ? 0.4 : 9)))* GLYPHS.length)], i * s, y * s)
    }
  }
  // faixa de ruído da fita
  const y = h * 1.15 - ((t * h) / 7) % (h * 1.4)
  for (let k = 0; k < 26; k++) { c.fillStyle = `rgba(${color},${0.07 * power * (1 + rnd(k, Math.floor(t * 24)))})`; c.fillRect(rnd(k, Math.floor(t * 18)) * w * 0.4 - 40, y + k * 3, w * (0.4 + rnd(k, 9) * 0.8), 1.6) }
  const g = c.createLinearGradient(0, y - 90, 0, y + 80)
  g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(0.7, `rgba(${color},${0.07 * power})`); g.addColorStop(1, `rgba(${color},0)`)
  c.fillStyle = g; c.fillRect(0, y - 90, w, 170)
  // salto de imagem de vez em quando
  if (rnd(Math.floor(t * 3), 1) > 1 - 0.07 * power) for (let k = 0; k < 5; k++) { c.fillStyle = `rgba(${color},.16)`; c.fillRect(0, rnd(k, Math.floor(t * 12)) * h, w, 3 + 16 * rnd(k, 2)) }
}
