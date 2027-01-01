import type { Particle, PetFrame } from '../../../shared/pet/brain'

export const FW = 400, FH = 360
const TAU = Math.PI * 2

function particle(g: CanvasRenderingContext2D, p: Particle): void {
  g.globalAlpha = Math.max(0, Math.min(1, (p.d - p.t) * 2.5)) * (p.k === 'po' ? 0.5 : 1)
  g.save()
  g.translate(p.x, p.y)
  if (p.k === 'po') { g.fillStyle = '#ffe6c4'; g.beginPath(); g.arc(0, 0, p.s * (1 + p.t), 0, TAU); g.fill() } else if (p.k === 'c') {
    g.fillStyle = p.c ?? '#fff'; g.rotate(p.t * 7 + p.s); g.fillRect(-4, -2.5, 8, 5)
  } else if (p.k === 'b') {
    // bola de sabão em pixel art, como a banheira
    const r = Math.round(p.s)
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const d = Math.hypot(i, j)
      if (d <= r + 0.3) { g.fillStyle = d > r - 0.7 ? '#DFF6FF' : 'rgba(191,234,255,.24)'; g.fillRect(i * 2, j * 2, 2, 2) }
    }
    if (r > 2) { g.fillStyle = '#FFF'; g.fillRect((2 - r) * 2, (2 - r) * 2, 2, 2) }
  } else if (p.k === 'm') {
    g.fillStyle = '#C98244'; g.fillRect(-2, -2, p.s, p.s)
  } else if (p.k === 'h') {
    const k = (p.s / 20) * Math.min(1, p.t * 6)
    g.translate(Math.sin(p.t * 4) * 4, 0); g.scale(k, k)
    g.fillStyle = '#ff6f8f'; g.strokeStyle = '#8c1f43'; g.lineWidth = 2
    g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-16, -4, -8, -14, 0, -6); g.bezierCurveTo(8, -14, 16, -4, 0, 8); g.fill(); g.stroke()
  } else if (p.k === 'n') {
    g.translate(Math.sin(p.t * 5) * 5, 0); g.scale(p.s / 20, p.s / 20); g.lineCap = g.lineJoin = 'round'
    for (const [c, l] of [['#4a2340', 8], ['#ffd873', 3.5]] as const) {
      g.strokeStyle = g.fillStyle = c; g.lineWidth = l
      g.beginPath(); g.ellipse(-4, 8, 4.5, 3.2, -0.4, 0, TAU); g.fill(); g.stroke()
      g.beginPath(); g.moveTo(1, 7); g.lineTo(1, -10); g.quadraticCurveTo(9, -7, 8, 0); g.stroke()
    }
  } else {
    g.fillStyle = '#fff'; g.strokeStyle = '#2a2f5c'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.font = `700 ${p.s}px Inter,"Segoe UI",sans-serif`
    g.strokeText('z', 0, 0); g.fillText('z', 0, 0)
  }
  g.restore()
}

/** A folha pronta a desenhar; `top` é o espaço a mais por cima de cada quadro, para os chapéus. */
export interface Sheet { img: HTMLImageElement | HTMLCanvasElement; top: number }

/** Desenha o pet numa tela cujo canto está em (ox, oy) do ecrã. */
export function drawPet(g: CanvasRenderingContext2D, { img, top }: Sheet, f: PetFrame, ox: number, oy: number): void {
  const k = f.scale
  g.save()
  g.translate(-ox, -oy)
  g.imageSmoothingQuality = 'high'
  if (f.shadow !== null) {
    const h = Math.min(1, f.shadow / 260), floor = f.y + f.shadow
    g.globalAlpha = 0.26 * (1 - h) * f.alpha; g.fillStyle = '#080a20'
    g.beginPath(); g.ellipse(f.x, floor - 1, 112 * k * (1 - h * 0.5), 13 * k, 0, 0, TAU); g.fill()
  }
  g.save()
  g.globalAlpha = f.alpha
  g.translate(f.x, f.y)
  if (f.hang === null) {
    if (f.rot) { g.translate(0, -130 * k); g.rotate(f.rot); g.translate(0, 130 * k) }
    g.scale(f.sx, f.sy)
  } else g.rotate(f.rot)
  g.scale(f.dir * k, k)
  g.drawImage(img, f.col * FW, f.row * (FH + top), FW, FH + top, (-FW / 2) * f.fit, ((f.hang === null ? 6 - FH : -f.hang) - top) * f.fit, FW * f.fit, (FH + top) * f.fit)
  if (f.snack !== null) {
    const x = 62 - f.snack * 18, y = -330 + f.snack * f.snack * 215, r = 24 * (1 - f.snack * 0.35)
    g.fillStyle = '#d9954a'; g.strokeStyle = '#6b3b16'; g.lineWidth = 5
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke()
    g.fillStyle = '#6b3b16'
    for (const [a, b] of [[-8, -6], [7, -8], [0, 7]]) { g.beginPath(); g.arc(x + a, y + b, 3.6, 0, TAU); g.fill() }
  }
  g.restore()
  for (const p of f.parts) particle(g, p)
  g.restore()
}
