import { clamp, easeOut, many, ramp, sheet, smooth, type ScenePlayer, type Stage } from './desenho'

/** Um urso de pixel art a pescar: o cartão desfaz-se em quadrados, passa o vídeo e o urso fica a pescar no canto. */
const CELL_W = 149
/** a folha do canto: 24 imagens de 300 px, 6 por linha, que vão e voltam */
const FRAME = 300
const FRAMES = 24

const hash = (x: number, y: number): number => {
  let n = (x * 374761393 + y * 668265263) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export function pesca({ W, H }: Stage): ScenePlayer {
  const rows = Math.round((CELL_W * H) / W)
  const cell = W / CELL_W
  const r = W / 300
  const [small, sg] = sheet(CELL_W, rows)
  const drops = many(34, 5, (n) => ({ a: n(), b: n(), c: n(), d: n() }))
  const grid = (x: number): number => Math.round(x / (2 * cell)) * 2 * cell
  const pixel = 2 * cell

  return {
    length: 7.3, videoAt: 0.45,
    paint(g, t, { video, corner }) {
      const open = ramp(t, 0.1, 0.75)
      const shut = ramp(t, 6.45, 7.15)
      const s = t - 0.45
      g.imageSmoothingEnabled = false
      if (open > 0 && shut < 1 && video.readyState >= 2) {
        // aproxima-se quando ele puxa e treme com o salto do peixe
        const jump = s - 3.95
        const shake = jump > 0 && jump < 0.5 ? Math.exp(-jump * 8) * 5 * r : 0
        const zoom = 1.02 + 0.06 * smooth(ramp(s, 2.5, 3.9)) * (1 - smooth(ramp(s, 4.9, 6)))
        const w = video.videoWidth, h = video.videoHeight
        const k = Math.max(W / w, H / h) * zoom
        const at = [(W - w * k) / 2 + Math.sin(jump * 70) * shake, (H - h * k) * 0.6 + Math.cos(jump * 83) * shake, w * k, h * k] as const
        g.save()
        if (open < 1 || shut > 0) {
          g.beginPath()
          for (let y = 0; y < rows; y += 8) for (let x = 0; x < CELL_W; x += 8) {
            const comes = hash(x, y) * 0.45 + (1 - y / rows) * 0.55
            const goes = hash(y, x) * 0.45 + (y / rows) * 0.55
            if (open * 1.02 > comes && shut * 1.02 <= goes) g.rect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(8 * cell) + 1, Math.ceil(8 * cell) + 1)
          }
          g.clip()
        }
        // começa em quadrados grandes e vai ganhando definição
        const block = [16, 11, 7, 4, 2][Math.floor(ramp(t, 0.3, 0.85) * 4.99)]
        if (t < 0.85) {
          const bw = Math.max(1, Math.round((CELL_W * 2) / block)), bh = Math.max(1, Math.round((rows * 2) / block))
          sg.imageSmoothingEnabled = true
          sg.clearRect(0, 0, CELL_W, rows)
          sg.drawImage(video, (at[0] / W) * bw, (at[1] / H) * bh, (at[2] / W) * bw, (at[3] / H) * bh)
          g.drawImage(small, 0, 0, Math.min(bw, CELL_W), Math.min(bh, rows), 0, 0, W, H)
        } else {
          g.imageSmoothingEnabled = true
          g.drawImage(video, ...at)
        }
        g.restore()
        g.imageSmoothingEnabled = false
        // salpicos que saem do vídeo e batem no vidro do cartão
        if (jump > 0 && jump < 1.5) for (const p of drops) {
          const u = ramp(jump, p.d * 0.12, 0.7 + p.a * 0.6)
          if (u <= 0 || u >= 1) continue
          const size = (p.a > 0.6 ? 2 : 1) * pixel
          g.fillStyle = p.c > 0.5 ? '#ffffff' : '#bfe4ec'
          g.fillRect(grid(W * (0.74 + (p.b - 0.6) * 0.9 * u)), grid(H * 0.86 - Math.sin(u * 2.7) * H * (0.16 + p.c * 0.5)), size, size)
        }
        // brilhos à volta dele quando abraça o peixe
        const hug = s - 5.1
        if (hug > 0) for (const p of drops.slice(0, 12)) {
          const u = (hug * (0.8 + p.a * 0.5) + p.b) % 1
          const a = p.c * 6.283
          const m = Math.sin(u * 3.14) > 0.7 ? 2 : 1
          const x = grid(W * (0.4 + Math.cos(a) * (0.34 + p.d * 0.1)))
          const y = grid(H * (0.52 + Math.sin(a) * (0.22 + p.d * 0.06)) - u * 14 * r)
          g.fillStyle = p.a > 0.5 ? '#fff6c0' : '#ffd84a'
          g.globalAlpha = Math.min(1, hug * 4) * (1 - shut)
          g.fillRect(x - m * pixel, y, (m * 2 + 1) * pixel, pixel)
          g.fillRect(x, y - m * pixel, pixel, (m * 2 + 1) * pixel)
          g.globalAlpha = 1
        }
      }
      // depois fica no canto, a pescar com calma
      const rest = ramp(t, 6.75, 7.5)
      if (rest > 0 && corner) {
        const n = Math.floor((t * 8) % (FRAMES * 2 - 2))
        const i = n < FRAMES ? n : FRAMES * 2 - 2 - n
        const w = W * 0.32
        const x = W * 0.655
        const y = H - w * 0.985 - 3 * r + (1 - easeOut(rest)) * 40 * r
        const q = Math.max(1, Math.round(1.5 * r))
        const water = H - 13 * r
        const tip = [x + w * 0.972, y + w * 0.115]
        const bob = [Math.min(W - 10 * r, tip[0] + w * 0.02), water + Math.sin(t * 2) * 1.2 * r + (t % 6 > 5.6 ? 3 * r : 0)]
        g.globalAlpha = rest
        for (let px = 0; px < W; px += q) for (let py = 0; water + py < H; py += q) {
          const wave = Math.sin((px * 0.045) / r + t * 1.6 + (py * 0.6) / r)
          g.fillStyle = wave > 0.8 && py < 7 * r ? '#8fc4d8' : py < q ? '#5f9ab6' : '#33607e'
          g.fillRect(px, water + py, q, q)
        }
        g.imageSmoothingEnabled = true
        g.drawImage(corner, (i % 6) * FRAME, Math.floor(i / 6) * FRAME, FRAME, FRAME, x, y, w, w)
        g.imageSmoothingEnabled = false
        g.strokeStyle = '#eef4f6'
        g.lineWidth = 0.8 * r
        g.beginPath()
        g.moveTo(tip[0], tip[1])
        g.quadraticCurveTo(tip[0] + 2 * r, (tip[1] + bob[1]) / 2, bob[0], bob[1] - 5 * r)
        g.stroke()
        for (const [color, bx, by, bw, bh] of [['#e2463c', -2, -3, 4, 2], ['#ffffff', -2, -1, 4, 1], ['#7a4a26', -0.5, -5, 1, 2]] as const) {
          g.fillStyle = color
          g.fillRect(bob[0] + bx * q, bob[1] + by * q, bw * q, bh * q)
        }
        const wave = (t * 0.7) % 1
        g.strokeStyle = `rgba(207,234,242,${0.8 * (1 - wave)})`
        g.lineWidth = r
        g.beginPath()
        g.ellipse(bob[0], bob[1] + q, (4 + wave * 12) * r, (1 + wave * 2.4) * r, 0, 0, 7)
        g.stroke()
        g.globalAlpha = 1
      }
      g.imageSmoothingEnabled = true
      return clamp(ramp(t, 0, 0.3) * 0.5 * (1 - ramp(t, 6.4, 7.1)))
    }
  }
}
