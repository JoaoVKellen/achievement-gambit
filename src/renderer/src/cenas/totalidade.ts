import type { Draw } from './LiveCanvas'
import { quick, rnd, smooth } from './cor'
import { logoPath } from './marca'

/** segundo em que a lua tapa o sol por inteiro */
const FULL = 1.2
/** Eclipse: a lua desliza para a frente do sol, o anel dá o último clarão e a coroa abre-se. ember: a cor do logótipo, "r,g,b". */
export const totality = (ember: string): Draw => (c, w, h, t) => {
  const cx = w / 2, cy = h * 0.48, R = Math.min(w, h) * 0.2, u = smooth(t, -0.1, FULL), dark = smooth(t, 0.35, FULL)
  // céu: do brilho do sol para as estrelas
  const sky = c.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(w, h) * 0.6)
  sky.addColorStop(0, `rgba(255,226,196,${0.55 * (1 - dark)})`); sky.addColorStop(0.5, `rgba(160,120,130,${0.24 * (1 - dark)})`); sky.addColorStop(1, 'rgba(20,22,34,0)')
  c.fillStyle = sky; c.fillRect(0, 0, w, h)
  for (let i = 0; i < 130; i++) { c.fillStyle = `rgba(235,238,255,${dark * (0.2 + 0.6 * rnd(i, 3)) * (0.7 + 0.3 * Math.sin(t * 3 + i))})`; c.beginPath(); c.arc(rnd(i, 1) * w, rnd(i, 2) * h, 0.6 + rnd(i, 4), 0, 7); c.fill() }
  c.globalCompositeOperation = 'lighter'
  const open = quick(t, FULL - 0.05, FULL + 0.9)
  if (open > 0) {
    const halo = c.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 3.1)
    halo.addColorStop(0, `rgba(238,240,255,${0.62 * open})`); halo.addColorStop(0.22, `rgba(206,214,240,${0.2 * open})`); halo.addColorStop(1, 'rgba(180,190,230,0)')
    c.fillStyle = halo; c.fillRect(0, 0, w, h)
    // a coroa: fios de comprimento diferente, com pontas longas perto do equador
    for (let i = 0; i < 260; i++) {
      const a = (i / 260) * Math.PI * 2 + 0.02 * Math.sin(t * 1.1 + i), wing = Math.abs(Math.cos(a - 0.35)) ** 3
      const len = R * (0.35 + 1.1 * rnd(i, 1) ** 2 + 1.5 * wing * rnd(i, 2)) * open * (0.93 + 0.07 * Math.sin(t * 2.3 + i * 1.7)), W = R * (0.012 + 0.05 * rnd(i, 3))
      const x = Math.cos(a), y = Math.sin(a), g = c.createLinearGradient(cx + x * R, cy + y * R, cx + x * (R + len), cy + y * (R + len))
      g.addColorStop(0, `rgba(240,242,255,${0.34 * open})`); g.addColorStop(1, 'rgba(200,210,245,0)')
      c.fillStyle = g; c.beginPath(); c.moveTo(cx + x * R * 0.96 - y * W, cy + y * R * 0.96 + x * W); c.lineTo(cx + x * (R + len), cy + y * (R + len)); c.lineTo(cx + x * R * 0.96 + y * W, cy + y * R * 0.96 - x * W); c.fill()
    }
  }
  // o sol
  const out = 1 - smooth(t, FULL - 0.06, FULL + 0.12)
  if (out > 0) {
    const glow = c.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 2.5)
    glow.addColorStop(0, `rgba(255,214,150,${0.75 * out})`); glow.addColorStop(1, 'rgba(255,170,110,0)')
    c.fillStyle = glow; c.fillRect(0, 0, w, h)
    c.fillStyle = `rgba(255,246,224,${out})`; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill()
  }
  c.globalCompositeOperation = 'source-over'
  // a lua
  const mx = cx + (1 - u) * R * 2.5, my = cy - (1 - u) * R * 1.35
  c.fillStyle = '#07080C'; c.beginPath(); c.arc(mx, my, R * 1.015, 0, 7); c.fill()
  c.save(); c.beginPath(); c.arc(mx, my, R, 0, 7); c.clip()
  for (let i = 0; i < 16; i++) { c.fillStyle = `rgba(255,255,255,${0.012 + 0.018 * rnd(i, 1)})`; c.beginPath(); c.arc(mx + (rnd(i, 2) - 0.5) * R * 1.8, my + (rnd(i, 3) - 0.5) * R * 1.8, R * (0.06 + 0.24 * rnd(i, 4)), 0, 7); c.fill() }
  c.restore()
  // cromosfera e o diamante no último instante
  c.globalCompositeOperation = 'lighter'
  if (open > 0) { c.strokeStyle = `rgba(${ember},${0.75 * open})`; c.lineWidth = 2.4; c.beginPath(); c.arc(cx, cy, R * 1.012, 2.1, 3.7); c.stroke() }
  const flash = Math.exp(-(((t - FULL + 0.02) / 0.17) ** 2))
  if (flash > 0.01) {
    const a = 2.65, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, z = R * (0.5 + 1.9 * flash), g = c.createRadialGradient(x, y, 0, x, y, z)
    g.addColorStop(0, `rgba(255,255,255,${flash})`); g.addColorStop(0.12, `rgba(255,248,236,${0.85 * flash})`); g.addColorStop(1, 'rgba(255,220,180,0)')
    c.fillStyle = g; c.fillRect(x - z, y - z, z * 2, z * 2)
    for (let k = 0; k < 4; k++) { c.save(); c.translate(x, y); c.rotate(0.3 + (k * Math.PI) / 4); const l = z * (k % 2 ? 0.8 : 1.7); c.fillStyle = `rgba(255,255,255,${0.8 * flash})`; c.beginPath(); c.moveTo(-l, 0); c.lineTo(0, -2.2); c.lineTo(l, 0); c.lineTo(0, 2.2); c.fill(); c.restore() }
  }
  c.globalCompositeOperation = 'source-over'
  const lit = smooth(t, FULL + 0.15, FULL + 0.7)
  if (lit > 0) {
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R)
    g.addColorStop(0, `rgba(${ember},${0.34 * lit})`); g.addColorStop(1, `rgba(${ember},0)`)
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill()
    logoPath(c, cx, cy, R * 1.02); c.fillStyle = `rgba(${ember},${lit})`; c.fill()
  }
}
