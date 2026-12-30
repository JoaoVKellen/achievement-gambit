import type { Draw } from './LiveCanvas'
import { rnd, smooth } from './cor'
import { logoPath } from './marca'

/** Cassete: a fita entra, a imagem salta e assenta, com duas bobinas a rodar. As cores do logótipo separam-se até a imagem ficar certa. */
export const tape = (blue: string): Draw => (c, w, h, t) => {
  const cx = w / 2, cy = h * 0.46, S = Math.min(w, h) * 0.34, tick = Math.floor(t * 30)
  const snow = 1 - smooth(t, 0.35, 0.75), glitch = (rnd(Math.floor(t * 7), 3) > 0.86 ? 0.35 : 0) + 1.1 * (1 - smooth(t, 0.4, 1.45))
  // bobinas, com a fita a passar por baixo do logótipo
  const on = smooth(t, 0.45, 1), R = S * 0.36, spin = t * 1.6 + 5 * (1 - Math.exp(-1.4 * t)), ry = cy + S * 0.08
  c.globalAlpha = on
  c.strokeStyle = '#FFFFFF'; c.lineWidth = 3
  const far = Math.min(w * 0.31, S * 1.75)
  c.beginPath(); c.moveTo(cx - far - R * 0.9, ry + R * 0.42); c.lineTo(cx - far * 0.62, cy + S * 0.86); c.lineTo(cx + far * 0.62, cy + S * 0.86); c.lineTo(cx + far + R * 0.9, ry + R * 0.42); c.stroke()
  ;[-1, 1].forEach((d) => {
    const x = cx + d * far, wound = R * (d < 0 ? 1.32 - 0.05 * t : 0.98 + 0.05 * t)
    c.fillStyle = 'rgba(6,9,60,.92)'; c.beginPath(); c.arc(x, ry, wound, 0, 7); c.fill(); c.stroke()
    c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(x, ry, R * 0.56, 0, 7); c.fill()
    c.fillStyle = `rgb(${blue})`; c.beginPath(); c.arc(x, ry, R * 0.4, 0, 7); c.fill()
    c.fillStyle = '#FFFFFF'
    for (let k = 0; k < 6; k++) { c.save(); c.translate(x, ry); c.rotate(-spin + (k * Math.PI) / 3); c.fillRect(-R * 0.055, -R * 0.44, R * 0.11, R * 0.2); c.restore() }
  })
  c.globalAlpha = 1
  // o logótipo às fatias, cada uma com o seu desvio
  if (t > 0.3) {
    const n = 34, rows = S * 1.1
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < n; i++) {
      const y = cy - rows / 2 + (i * rows) / n, off = (rnd(i, tick) - 0.5) * S * 0.9 * glitch * (rnd(i, tick + 9) > 0.45 ? 1 : 0.15), split = S * (0.006 + 0.09 * glitch)
      c.save(); c.beginPath(); c.rect(0, y, w, rows / n + 1); c.clip()
      for (const [dx, col] of [[-split, '#FF2A4D'], [0, '#28FF5A'], [split, '#2F5BFF']] as const) { logoPath(c, cx + off + dx, cy, S); c.fillStyle = col; c.fill() }
      c.restore()
    }
    c.globalCompositeOperation = 'source-over'
  }
  // faixa de ruído a rolar
  const y = ((t * 0.55 + 0.2) % 1.25) * h - h * 0.1
  for (let k = 0; k < 22; k++) { c.fillStyle = `rgba(255,255,255,${0.16 + 0.5 * rnd(k, tick)})`; c.fillRect(rnd(k, tick + 1) * w * 0.7 - 60, y + k * 3.4, w * (0.08 + rnd(k, tick + 2) * 0.55), 2) }
  c.fillStyle = 'rgba(255,255,255,.09)'; c.fillRect(0, y - 10, w, 92)
  if (snow > 0) {
    c.fillStyle = `rgba(12,14,60,${snow})`; c.fillRect(0, 0, w, h)
    for (let k = 0; k < 1500 * snow; k++) { c.fillStyle = `rgba(255,255,255,${0.2 + 0.7 * rnd(k, tick)})`; c.fillRect(rnd(k, tick + 3) * w, rnd(k, tick + 4) * h, 4 + 26 * rnd(k, tick + 5), 2.5) }
  }
}
