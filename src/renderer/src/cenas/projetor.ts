import type { Draw } from './LiveCanvas'
import { rnd, smooth, unit } from './cor'

/** segundo em que acaba a contagem e o facho apanha o logótipo */
export const ROLL = 0.99
/** Cinema: a contagem do princípio da fita e, depois dela, o facho do projetor cheio de pó. light em "r,g,b". */
export const projector = (light: string): Draw => (c, w, h, t) => {
  const cx = w / 2, cy = h / 2, frame = Math.floor(t * 24)
  if (t < ROLL) {
    const n = 3 - Math.floor(t / (ROLL / 3)), u = (t % (ROLL / 3)) / (ROLL / 3), R = Math.min(w, h) * 0.36, jx = (rnd(frame, 1) - 0.5) * 4, jy = (rnd(frame, 2) - 0.5) * 5
    c.save(); c.translate(jx, jy)
    c.fillStyle = `rgba(${light},${0.8 + 0.08 * rnd(frame, 3)})`; c.fillRect(-10, -10, w + 20, h + 20)
    const vig = c.createRadialGradient(cx, cy, R, cx, cy, Math.hypot(w, h) * 0.62)
    vig.addColorStop(0, 'rgba(10,11,14,0)'); vig.addColorStop(1, 'rgba(10,11,14,.8)'); c.fillStyle = vig; c.fillRect(-10, -10, w + 20, h + 20)
    c.fillStyle = 'rgba(16,18,22,.42)'; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, Math.hypot(w, h), -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); c.fill()
    c.strokeStyle = 'rgba(14,16,20,.92)'; c.lineWidth = 3
    c.beginPath(); c.moveTo(0, cy); c.lineTo(w, cy); c.moveTo(cx, 0); c.lineTo(cx, h); c.stroke()
    for (const r of [R, R * 0.88]) { c.lineWidth = 6; c.strokeStyle = 'rgba(14,16,20,.92)'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke() }
    c.fillStyle = '#0E1014'; c.font = `700 ${R * 1.25}px Figtree, Inter, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), cx, cy + R * 0.06)
    c.textAlign = 'start'; c.textBaseline = 'alphabetic'
    // riscos e pó da película
    for (let i = 0; i < 4; i++) if (rnd(i, frame) > 0.5) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(rnd(i, frame + 5) * w, 0, 1.5, h) }
    for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(14,16,20,.7)'; c.beginPath(); c.arc(rnd(i, frame + 7) * w, rnd(i, frame + 8) * h, 1 + 3 * rnd(i, frame), 0, 7); c.fill() }
    c.restore()
    return
  }
  const s = t - ROLL, on = smooth(s, 0, 0.18) * (rnd(frame, 4) > 0.92 ? 0.86 : 1), px = w * 0.5, py = -h * 0.28
  c.globalCompositeOperation = 'lighter'
  // o facho, em lâminas que tremem
  for (let i = 0; i < 22; i++) {
    const a = -0.62 + (i / 21) * 1.24 + 0.012 * Math.sin(t * 2 + i), L = h * 1.75, k = 0.02 + 0.028 * rnd(i, 1), g = c.createLinearGradient(px, py, px + Math.sin(a) * L, py + Math.cos(a) * L)
    const al = on * (0.05 + 0.1 * (0.5 + 0.5 * Math.sin(t * (0.8 + rnd(i, 2)) + i * 1.9))) * (1 - Math.abs(a) * 0.9)
    g.addColorStop(0, `rgba(${light},${al * 1.6})`); g.addColorStop(0.45, `rgba(${light},${al})`); g.addColorStop(1, `rgba(${light},0)`)
    c.fillStyle = g; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.sin(a - k) * L, py + Math.cos(a - k) * L); c.lineTo(px + Math.sin(a + k) * L, py + Math.cos(a + k) * L); c.fill()
  }
  const pool = c.createRadialGradient(cx, cy, 0, cx, cy, h * 0.62)
  pool.addColorStop(0, `rgba(${light},${0.3 * on + 0.5 * Math.exp(-s * 7)})`); pool.addColorStop(1, `rgba(${light},0)`)
  c.fillStyle = pool; c.fillRect(0, 0, w, h)
  // pó, só visível dentro da luz
  for (let i = 0; i < 260; i++) {
    const x = ((rnd(i, 1) + t * (0.012 + 0.02 * rnd(i, 2)) + 0.03 * Math.sin(t * 0.8 + i)) % 1) * w, y = (((rnd(i, 3) - t * (0.01 + 0.03 * rnd(i, 4))) % 1) + 1) % 1 * h
    const inBeam = unit(1.25 - Math.abs(Math.atan2(x - px, y - py)) / 0.6), z = 0.8 + 2.6 * rnd(i, 5) ** 3
    c.fillStyle = `rgba(${light},${on * inBeam * (0.25 + 0.65 * rnd(i, 6)) * (0.6 + 0.4 * Math.sin(t * 4 + i))})`; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill()
  }
  c.globalCompositeOperation = 'source-over'
}
