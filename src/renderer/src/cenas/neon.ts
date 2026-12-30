import type { Draw } from './LiveCanvas'
import { rnd } from './cor'

/** a força das luzes em cada escolha (Brilho do Néon, Efeitos do Terminal) */
export const POWER: Record<string, number> = { suave: 0.6, calmo: 0.5, normal: 1, forte: 1.55, treme: 1.1 }
export type NeonScene = 'sol' | 'cidade' | 'chuva' | 'tunel'

/** onde fica o ponto de fuga em cada cenário, em fração da largura: à direita, para o menu não o tapar */
export const NEON_EYE: Record<NeonScene, number> = { sol: 0.62, cidade: 0.62, chuva: 0.62, tunel: 0.56 }

/** Os cenários do tema Néon, nas duas cores do tema ("r,g,b"). power: 0,6 suave, 1 normal, 1,5 forte. */
export const neon = (kind: NeonScene, a: string, b: string, power: number, flicker: boolean, eye: { x: number } = { x: NEON_EYE[kind] }): Draw => (c, w, h, t) => {
  const p = power * (flicker && rnd(Math.floor(t * 9)) > 0.86 ? 0.45 : 1)
  const al = (v: number): number => Math.min(1, v * p)
  if (kind === 'tunel') {
    const cx = w * eye.x, cy = h * 0.46
    c.lineWidth = 1.6
    for (let i = 0; i < 16; i++) {
      const z = ((i - t * 0.7) % 16 + 16) % 16, k = 1 / (z * 0.32 + 0.22), s = Math.min(w, h) * 0.24 * k, turn = z * 0.09 + t * 0.03
      const f = Math.min(1, (16 - z) / 5) * Math.min(1, z / 1.5)
      c.strokeStyle = `rgba(${i % 2 ? a : b},${al(0.5 * f)})`
      c.beginPath()
      for (let q = 0; q <= 6; q++) { const g = turn + (q / 6) * Math.PI * 2; const x = cx + Math.cos(g) * s * 1.5, y = cy + Math.sin(g) * s; if (q) c.lineTo(x, y); else c.moveTo(x, y) }
      c.stroke()
    }
    return
  }
  const hz = h * (kind === 'chuva' ? 0.7 : 0.6)
  // céu
  const sky = c.createLinearGradient(0, 0, 0, hz)
  sky.addColorStop(0, `rgba(${b},0)`); sky.addColorStop(1, `rgba(${a},${al(0.22)})`)
  c.fillStyle = sky; c.fillRect(0, 0, w, hz)
  for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,255,255,${0.5 * rnd(i, 3) * (0.5 + 0.5 * Math.sin(t * (0.6 + rnd(i, 5)) + i))})`; c.fillRect(rnd(i, 1) * w, rnd(i, 2) * hz * 0.8, 1.6, 1.6) }
  if (kind === 'sol') {
    const R = h * 0.25, x = w * eye.x, y = hz - R * 0.32
    const halo = c.createRadialGradient(x, y, R * 0.6, x, y, R * 2.3)
    halo.addColorStop(0, `rgba(${a},${al(0.34)})`); halo.addColorStop(1, `rgba(${a},0)`)
    c.fillStyle = halo; c.fillRect(x - R * 2.4, y - R * 2.4, R * 4.8, R * 4.8)
    c.save(); c.beginPath(); c.arc(x, y, R, 0, 7); c.clip()
    const g = c.createLinearGradient(0, y - R, 0, y + R)
    g.addColorStop(0, `rgba(${b},${al(0.9)})`); g.addColorStop(0.55, `rgba(${a},${al(0.92)})`)
    c.fillStyle = g
    let top = y - R
    for (let i = 0; top < hz; i++) { const band = i < 1 ? R * 0.95 : Math.max(2, R * (0.13 - i * 0.012)); c.fillRect(x - R, top, R * 2, band); top += band + 2 + i * 1.5 }
    c.restore()
  } else {
    for (const [layer, col, k] of [[0, b, 0.3], [1, a, 0.62]] as [number, string, number][]) {
      const step = w / (30 - layer * 8)
      for (let i = -1; i * step < w + step; i++) {
        const n = rnd(i, 11 + layer), H = h * (0.1 + n * (0.34 - layer * 0.1)), x = i * step, W = step * (0.72 + 0.28 * rnd(i, 4))
        c.fillStyle = layer ? 'rgba(6,4,16,.94)' : 'rgba(10,7,26,.86)'
        c.fillRect(x, hz - H, W, H)
        c.strokeStyle = `rgba(${col},${al(k)})`; c.lineWidth = 1.2; c.strokeRect(x, hz - H, W, H + 4)
        for (let q = 0; q < 12; q++) {
          if (rnd(i * 13 + q, layer) < 0.45) continue
          c.fillStyle = `rgba(${rnd(q, i) > 0.5 ? a : b},${al((0.16 + 0.4 * rnd(q, i + 2)) * (rnd(i + q, Math.floor(t * 0.4 + rnd(i, q) * 9)) > 0.12 ? 1 : 0.1))})`
          c.fillRect(x + W * (0.16 + 0.27 * (q % 3)), hz - H + 9 + Math.floor(q / 3) * H * 0.2, W * 0.16, Math.max(2, H * 0.07))
        }
      }
    }
  }
  // chão: grelha a andar
  const floor = c.createLinearGradient(0, hz, 0, h)
  floor.addColorStop(0, `rgba(${a},${al(0.3)})`); floor.addColorStop(0.25, `rgba(${b},${al(0.05)})`); floor.addColorStop(1, `rgba(${b},0)`)
  c.fillStyle = floor; c.fillRect(0, hz, w, h - hz)
  c.lineWidth = 1.5
  const cx = w * eye.x
  for (let i = -26; i <= 26; i++) { c.strokeStyle = `rgba(${b},${al(0.34)})`; c.beginPath(); c.moveTo(cx + i * w * 0.018, hz); c.lineTo(cx + i * w * 0.16, h); c.stroke() }
  for (let i = 0; i < 16; i++) { const z = (i + ((t * 0.55) % 1)) / 16, y = hz + (h - hz) * z ** 2.4; c.strokeStyle = `rgba(${b},${al(0.12 + 0.5 * z)})`; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke() }
  c.strokeStyle = `rgba(${a},${al(0.95)})`; c.lineWidth = 2; c.beginPath(); c.moveTo(0, hz); c.lineTo(w, hz); c.stroke()
  if (kind === 'chuva') {
    c.lineWidth = 1.2
    for (let i = 0; i < 130; i++) {
      const v = 0.7 + rnd(i, 7) * 0.7, y = ((rnd(i, 8) + t * v) % 1.1) * h, x = rnd(i, 9) * w * 1.1 - y * 0.08
      c.strokeStyle = `rgba(${i % 3 ? b : a},${al(0.16 + 0.26 * rnd(i, 6))})`
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y + 22 + 26 * v); c.stroke()
    }
  }
}
