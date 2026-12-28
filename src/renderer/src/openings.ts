import { openingOf, type OpeningKey } from '../../shared/cosmetics'
import { fxSrc, openingSrc, overSrc } from './cosmeticArt'
import { calm } from './components/motion'

/**
 * Aberturas do perfil, pintadas numa tela por cima da janela: de t=0 (tudo tapado) a t=1 (nada).
 * Ao contrário, fecham. Nada pisca mais de três vezes por segundo, e um clique, Esc ou um botão do comando salta tudo.
 */
type G = CanvasRenderingContext2D
type Art = Record<string, HTMLImageElement | undefined>
type Point = [number, number]
type Paint = (g: G, w: number, h: number, t: number, art: Art) => void

const PI2 = Math.PI * 2
const lin = (a: number, b: number, t: number): number => Math.max(0, Math.min(1, (t - a) / (b - a)))
const ease = (a: number, b: number, t: number): number => { const x = lin(a, b, t); return x * x * (3 - 2 * x) }
/** clarão curto à volta de um instante */
const pulse = (t: number, at: number, width: number): number => Math.exp(-(((t - at) / width) ** 2))
/** sorte sempre igual, para cada pedaço não saltar de sítio entre desenhos */
const seeded = (s: number) => (): number => (s = (s * 16807) % 2147483647) / 2147483647

function cover(g: G, im: HTMLImageElement | undefined, w: number, h: number, zoom = 1): void {
  if (!im?.naturalWidth) return
  const r = Math.max(w / im.naturalWidth, h / im.naturalHeight) * zoom
  const a = im.naturalWidth * r
  const b = im.naturalHeight * r
  g.drawImage(im, (w - a) / 2, (h - b) / 2, a, b)
}
function hole(g: G, x: number, y: number, r: number, soft: number): void {
  if (r <= 0) return
  g.save()
  g.globalCompositeOperation = 'destination-out'
  const q = g.createRadialGradient(x, y, r * (1 - soft), x, y, r)
  q.addColorStop(0, '#000')
  q.addColorStop(1, 'transparent')
  g.fillStyle = q
  g.beginPath(); g.arc(x, y, r, 0, PI2); g.fill()
  g.restore()
}
function light(g: G, x: number, y: number, r: number, color: string, alpha: number): void {
  if (alpha <= 0 || r <= 0) return
  g.save()
  g.globalAlpha = Math.min(1, alpha)
  const q = g.createRadialGradient(x, y, 0, x, y, r)
  q.addColorStop(0, color)
  q.addColorStop(1, 'transparent')
  g.fillStyle = q
  g.fillRect(x - r, y - r, 2 * r, 2 * r)
  g.restore()
}
function embers(g: G, w: number, h: number, t: number, n: number, color: string, seed: number): void {
  const r = seeded(seed)
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.fillStyle = color
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, v = 0.5 + r(), z = 1 + r() * 2.6, f = r()
    const u = (t * 1.3 * v + f) % 1
    g.globalAlpha = Math.sin(u * Math.PI) * 0.9
    g.beginPath(); g.arc(x + Math.sin((u + f) * 7) * 22, y + h * 0.3 - u * h * 0.6, z, 0, PI2); g.fill()
  }
  g.restore()
}
/** escurece o perfil por trás do que já está pintado */
function dim(g: G, w: number, h: number, alpha: number): void {
  if (alpha <= 0) return
  g.save()
  g.globalCompositeOperation = 'destination-over'
  g.fillStyle = `rgba(0,0,0,${alpha})`
  g.fillRect(0, 0, w, h)
  g.restore()
}
const flash = (g: G, w: number, h: number, rgb: string, alpha: number): void => { g.fillStyle = `rgba(${rgb},${alpha})`; g.fillRect(0, 0, w, h) }

/** o campo do "Papel a arder" custa a fazer: guarda-se enquanto o ecrã tiver a mesma forma */
let burn: { field: Float32Array; canvas: HTMLCanvasElement } | null = null
function burnField(w: number, h: number): NonNullable<typeof burn> {
  const W = 260
  const H = Math.max(1, Math.round((W * h) / w))
  if (burn?.canvas.height === H) return burn
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const r = seeded(41)
  const noise = (n: number) => {
    const m = Math.ceil((n * H) / W) + 2
    const q = Array.from({ length: (n + 2) * m }, r)
    return (x: number, y: number): number => {
      const X = (x / W) * n, Y = (y / W) * n, i = X | 0, j = Y | 0, a = X - i, b = Y - j
      const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), o = j * (n + 2) + i
      return (q[o] * (1 - u) + q[o + 1] * u) * (1 - v) + (q[o + n + 2] * (1 - u) + q[o + n + 3] * u) * v
    }
  }
  const big = noise(6), mid = noise(15), small = noise(44)
  const field = new Float32Array(W * H)
  const starts = [[0.3, 0.62], [0.74, 0.3], [0.55, 0.85]]
  let lo = Infinity
  let hi = -Infinity
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const v = Math.min(...starts.map(([q, z]) => Math.hypot(x / W - q, ((y / H - z) * H) / W))) * 1.25 + big(x, y) * 0.34 + mid(x, y) * 0.16 + small(x, y) * 0.07
      field[y * W + x] = v
      lo = Math.min(lo, v)
      hi = Math.max(hi, v)
    }
  }
  for (let i = 0; i < field.length; i++) field[i] = (field[i] - lo) / (hi - lo)
  burn = { field, canvas }
  return burn
}

export const PAINT: Record<OpeningKey, Paint> = {
  trevas(g, w, h, t, art) {
    const d = Math.hypot(w, h) / 2
    const out = ease(0.54, 0.98, t)
    g.fillStyle = '#000'
    g.fillRect(0, 0, w, h)
    const blink = [0.2, 0.42].reduce((a, x) => a * (1 - 0.92 * pulse(t, x, 0.014)), 1)
    g.save()
    g.globalAlpha = ease(0.03, 0.24, t) * blink
    const zoom = 1.16 - 0.15 * ease(0.05, 0.54, t) + 1.3 * out * out
    cover(g, art.trevas, w, h, zoom)
    g.globalCompositeOperation = 'lighter'
    g.globalAlpha *= 0.85
    cover(g, art.trevas, w, h, zoom)
    g.restore()
    light(g, w / 2, h * 0.48, d * (0.35 + 0.5 * out), 'rgba(190,14,10,.8)', ease(0.42, 0.6, t) * (1 - out) * 0.8)
    const ray = d * 1.75 * ease(0.5, 0.95, t) ** 1.35
    hole(g, w / 2, h * 0.48, ray, 0.55)
    const r = seeded(11)
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * PI2 + r() * 0.3 + t * 0.9, z = d * (0.16 + r() * 0.2), q = ray * (0.72 + r() * 0.25)
      light(g, w / 2 + Math.cos(a) * q, h * 0.48 + Math.sin(a) * q, z, 'rgba(6,5,9,.95)', ease(0.5, 0.6, t) * (1 - ease(0.74, 0.95, t)))
    }
    dim(g, w, h, 0.88 * (1 - ease(0.5, 0.84, t)))
  },
  maos(g, w, h, t, art) {
    // cada mão bate no vidro, a caveira encosta-se, e as mãos escorregam a limpar o escuro
    const hits: [string, number, number][] = [['esq', 0.16, -1], ['dir', 0.3, 1]]
    const slide = ease(0.56, 0.98, t)
    const shake = hits.reduce((a, [, at]) => a + (t > at ? Math.sin((t - at) * 170) * 9 * Math.exp(-(t - at) * 34) : 0), 0)
    g.fillStyle = '#050406'
    g.fillRect(0, 0, w, h)
    light(g, w / 2, h * 0.42, h * 0.75, 'rgba(120,8,14,.75)', ease(0.34, 0.5, t) * (1 - slide) * 0.85)
    hole(g, w / 2, h * 0.46, Math.hypot(w, h) * 0.95 * ease(0.52, 0.9, t) ** 1.3, 0.5)
    g.save()
    g.translate(0, shake)
    const H = h * 1.18, W = (H * 2) / 3, x0 = (w - W) / 2, y0 = h - H
    const skull = ease(0.34, 0.5, t)
    if (art.cav && skull > 0) {
      const z = 0.72 + 0.28 * skull + 0.5 * slide
      g.save()
      g.globalAlpha = skull * (1 - ease(0.62, 0.86, t))
      // o centro da caveira no desenho está a 64 % da largura e 44 % da altura
      g.translate(w / 2, h * 0.36)
      g.scale(z, z)
      g.drawImage(art.cav, -W * 0.64, -H * 0.44, W, H)
      g.restore()
    }
    for (const [name, at, side] of hits) {
      const im = art[name]
      const k = lin(at - 0.045, at, t)
      if (!im || k <= 0) continue
      const z = 1.7 - 0.7 * k * k
      const cx = x0 + W * (side < 0 ? 0.25 : 0.75) + side * Math.min(w * 0.2, W * 0.42)
      const down = slide * h * (side < 0 ? 0.95 : 1.1)
      g.save()
      g.globalAlpha = k * (1 - ease(0.86, 1, t))
      g.translate(cx, y0 + H * 0.7 + down)
      g.rotate(side * (0.05 + slide * 0.12))
      g.scale(z, z)
      g.drawImage(im, -W * (side < 0 ? 0.25 : 0.75), -H * 0.7, W, H)
      g.restore()
    }
    g.restore()
  },
  buraco(g, w, h, t, art) {
    const cx = w / 2, cy = h / 2, d = Math.hypot(w, h) / 2
    const open = ease(0.52, 1, t)
    const im = art.buraco
    g.fillStyle = '#040102'
    g.fillRect(0, 0, w, h)
    // no desenho, o disco preto do meio tem 130 px de raio em 756 de altura
    const r = im?.naturalHeight ? ((2 * d) / im.naturalHeight) * (0.72 + 0.28 * ease(0, 0.5, t) + 7 * open ** 2.2) : 1
    const core = 130 * r
    if (im?.naturalWidth) {
      for (const [turn, alpha, more] of [[2.6, 1, 1], [-1.4, 0.45, 1.25]]) {
        g.save()
        g.globalAlpha = alpha * ease(0.02, 0.24, t)
        if (more !== 1) g.globalCompositeOperation = 'lighter'
        g.translate(cx, cy)
        g.rotate(t * turn)
        g.scale(r * more, r * more)
        g.drawImage(im, -im.naturalWidth / 2, -im.naturalHeight / 2)
        g.restore()
      }
    }
    // riscos de luz puxados para dentro
    const q = seeded(83)
    g.save()
    g.globalCompositeOperation = 'lighter'
    g.lineCap = 'round'
    for (let i = 0; i < 70; i++) {
      const a0 = q() * PI2, speed = 0.8 + q(), phase = q(), hot = q()
      const u = (t * 1.5 * speed + phase) % 1
      const dist = core + (d * 1.1 - Math.min(core, d)) * (1 - u) ** 1.6
      const a = a0 + u * 2.4
      g.globalAlpha = Math.sin(u * Math.PI) * 0.75 * ease(0.1, 0.35, t) * (1 - open)
      g.strokeStyle = hot > 0.6 ? '#FFB27A' : '#E3202B'
      g.lineWidth = 1 + hot * 2
      g.beginPath()
      g.arc(cx, cy, Math.max(1, dist), a, a + 0.1 + 0.16 * u)
      g.stroke()
    }
    g.restore()
    // o perfil aparece dentro do disco
    const see = ease(0.46, 0.62, t)
    if (see > 0) {
      g.save()
      g.globalAlpha = see
      hole(g, cx, cy, core * 1.02, 0.08)
      g.restore()
      dim(g, w, h, 0.7 * (1 - ease(0.55, 0.85, t)))
    }
    light(g, cx, cy, core * 1.5, 'rgba(255,60,30,.55)', pulse(t, 0.52, 0.06) * 0.8)
    const end = 1 - ease(0.9, 1, t)
    if (end < 1) { g.save(); g.globalCompositeOperation = 'destination-in'; g.fillStyle = `rgba(0,0,0,${end})`; g.fillRect(0, 0, w, h); g.restore() }
  },
  portao(g, w, h, t, art) {
    const im = art.portao
    const open = ease(0.34, 0.92, t)
    const shake = t < 0.36 ? Math.sin(t * 190) * 5 * ease(0.14, 0.3, t) : 0
    const zoom = 1.02 + 0.5 * ease(0.3, 1, t)
    g.save()
    g.globalAlpha = 1 - ease(0.84, 1, t)
    g.translate(w / 2, h / 2)
    g.scale(zoom, zoom)
    g.translate(-w / 2 + shake, -h / 2)
    if (im?.naturalWidth) {
      const iw = im.naturalWidth, ih = im.naturalHeight, r = Math.max(w / iw, h / ih), ox = (w - iw * r) / 2, oy = (h - ih * r) / 2
      const a = open * 1.36, N = 74, strip = Math.ceil(iw / 2 / N), half = (iw * r) / 2
      const at = (v: number): Point => { const e = 1 / (1 + v * Math.sin(a) * 0.75); return [v * Math.cos(a) * e, e] }
      // cada porta é cortada em tiras, para rodar com perspetiva
      for (const side of [-1, 1]) {
        for (let i = 0; i < N; i++) {
          const u = i / N, u2 = (i + 1) / N, [x1, e1] = at(u), [x2] = at(u2)
          const sx = side < 0 ? (u * iw) / 2 : iw - (u2 * iw) / 2
          const x = side < 0 ? ox + x1 * half : ox + iw * r - x2 * half
          g.drawImage(im, sx, 0, strip, ih, x - 0.5, h / 2 - (h / 2 - oy) * e1, (x2 - x1) * half + 1.5, ih * r * e1)
        }
      }
      g.globalCompositeOperation = 'source-atop'
      g.fillStyle = `rgba(0,0,0,${0.62 * (1 - ease(0, 0.3, t)) + open * 0.55})`
      g.fillRect(-w, -h, 3 * w, 3 * h)
    }
    g.restore()
    dim(g, w, h, 0.7 * (1 - ease(0.5, 1, t)))
    g.save()
    g.globalCompositeOperation = 'lighter'
    g.globalAlpha = ease(0.08, 0.4, t) * (1 - ease(0.42, 0.74, t)) * 0.85
    const beam = w * (0.07 + 0.3 * open)
    const q = g.createLinearGradient(w / 2 - beam, 0, w / 2 + beam, 0)
    q.addColorStop(0, 'transparent'); q.addColorStop(0.5, '#FF3414'); q.addColorStop(1, 'transparent')
    g.fillStyle = q
    g.fillRect(0, 0, w, h)
    g.restore()
    embers(g, w, h, t, 70 * ease(0.1, 0.4, t) * (1 - ease(0.7, 1, t)), '#FF7A2A', 5)
  },
  invocacao(g, w, h, t, art) {
    const cx = w / 2, cy = h / 2, d = Math.hypot(w, h) / 2, drawn = lin(0.04, 0.44, t), burst = ease(0.58, 1, t), im = art.circulo
    g.fillStyle = '#050307'
    g.fillRect(0, 0, w, h)
    light(g, cx, cy, d, 'rgba(255,120,20,.5)', ease(0.2, 0.56, t))
    hole(g, cx, cy, d * 1.5 * burst, 0.3)
    const s = h * 0.94 * (1 + 0.05 * Math.sin(t * 20) * ease(0.44, 0.5, t) * (1 - burst) + 2.4 * burst * burst)
    for (const [z, v] of [[1, 1], [0.52, -1.6]]) {
      g.save()
      g.globalAlpha = (z < 1 ? 0.55 : 1) * (1 - ease(0.72, 0.98, t))
      g.translate(cx, cy)
      if (drawn < 1) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s, -Math.PI / 2, -Math.PI / 2 + PI2 * drawn); g.closePath(); g.clip() }
      g.rotate(t * 1.5 * v)
      if (im?.naturalWidth) g.drawImage(im, (-s * z) / 2, (-s * z) / 2, s * z, s * z)
      g.restore()
    }
    if (drawn > 0 && drawn < 1) { const a = -Math.PI / 2 + PI2 * drawn; light(g, cx + Math.cos(a) * s * 0.455, cy + Math.sin(a) * s * 0.455, 90, '#FFF3C4', 1) }
    flash(g, w, h, '255,240,200', pulse(t, 0.6, 0.05) * 0.92)
    embers(g, w, h, t, 60 * ease(0.15, 0.5, t) * (1 - ease(0.8, 1, t)), '#FFC04A', 9)
  },
  morcegos(g, w, h, t, art) {
    const im = art.morcego, d = Math.hypot(w, h) / 2, cx = w / 2, cy = h * 0.48, r = seeded(23)
    const moon = ease(0.02, 0.2, t) * (1 - ease(0.3, 0.5, t))
    g.fillStyle = '#07060C'
    g.fillRect(0, 0, w, h)
    light(g, cx, cy, h * 0.62, 'rgba(238,226,196,.96)', moon)
    if (moon > 0) { g.save(); g.globalAlpha = moon; g.fillStyle = '#EFE6CB'; g.beginPath(); g.arc(cx, cy, h * 0.27, 0, PI2); g.fill(); g.restore() }
    hole(g, cx, cy, d * 1.6 * ease(0.4, 0.86, t), 0.25)
    if (!im?.naturalWidth) return
    for (let i = 0; i < 170; i++) {
      const a = r() * PI2, start = 0.1 + r() * 0.34, speed = 0.75 + r() * 0.8, z = 34 + r() * 74, u = lin(start, start + 0.56 / speed, t)
      if (u <= 0 || u >= 1) continue
      const q = d * 1.5 * u ** 1.5, turn = a + Math.sin(u * 5 + i) * 0.35, s = z * (0.25 + u * 3.1)
      g.save()
      g.translate(cx + Math.cos(turn) * q, cy + Math.sin(turn) * q * 0.86)
      g.rotate(Math.sin(i + u * 9) * 0.4)
      g.scale(1, 0.5 + 0.5 * Math.abs(Math.sin(t * 34 + i)))
      g.drawImage(im, -s / 2, -s * 0.32, s, s * 0.64)
      g.restore()
    }
  },
  gelo(g, w, h, t, art) {
    const cx = w * 0.53, cy = h * 0.44, R = Math.hypot(w, h), r = seeded(31), SIDES = 15, RINGS = [0, 0.07, 0.17, 0.32, 0.55, 1.05]
    const P: Point[][] = RINGS.map((a, i) => Array.from({ length: SIDES }, (_, j): Point => {
      const an = ((j + (i % 2) * 0.5 + (r() - 0.5) * 0.62) / SIDES) * PI2, q = a * R * (1 + (r() - 0.5) * 0.32)
      return [cx + Math.cos(an) * q, cy + Math.sin(an) * q]
    }))
    const crack = lin(0.2, 0.44, t)
    const falls = t > 0.46
    if (!falls) {
      g.save()
      g.translate(crack > 0 && crack < 1 ? Math.sin(t * 300) * 3 : 0, 0)
      cover(g, art.gelo, w, h, 1.03)
      g.restore()
      if (crack > 0) {
        g.save()
        g.strokeStyle = '#fff'; g.shadowColor = '#7FE3FF'; g.shadowBlur = 10; g.lineWidth = 2.6
        g.beginPath()
        for (let j = 0; j < SIDES; j++) {
          for (let i = 0; i < 5; i++) {
            if (crack * 5 <= i) continue
            const f = Math.min(1, crack * 5 - i), A = i ? P[i][j] : [cx, cy], D = P[i + 1][j]
            g.moveTo(A[0], A[1]); g.lineTo(A[0] + (D[0] - A[0]) * f, A[1] + (D[1] - A[1]) * f)
            if (f === 1) { g.moveTo(...D); g.lineTo(...P[i + 1][(j + 1) % SIDES]) }
          }
        }
        g.stroke()
        g.restore()
      }
    } else {
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < SIDES; j++) {
          const A = P[i][j], B = P[i][(j + 1) % SIDES], C = P[i + 1][(j + 1) % SIDES], D = P[i + 1][j]
          const mx = (A[0] + B[0] + C[0] + D[0]) / 4, my = (A[1] + B[1] + C[1] + D[1]) / 4
          const u = lin(0.46 + i * 0.035 + r() * 0.06, 1, t), turn = (r() - 0.5) * 3.4, vx = (mx - cx) * 0.5 + (r() - 0.5) * 90, vy = -h * (0.1 + r() * 0.22)
          if (u >= 1) continue
          g.save()
          g.globalAlpha = 1 - ease(0.7, 1, u)
          g.translate(mx + vx * u, my + vy * u + h * 1.9 * u * u)
          g.rotate(turn * u)
          g.scale(1 + u * 0.25, 1 + u * 0.25)
          g.translate(-mx, -my)
          g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.lineTo(...C); g.lineTo(...D); g.closePath()
          g.save(); g.clip(); cover(g, art.gelo, w, h, 1.03); g.restore()
          g.strokeStyle = 'rgba(240,252,255,.85)'
          g.lineWidth = 2
          if (mx > 0 && mx < w && my > 0 && my < h) g.stroke()
          g.restore()
        }
      }
    }
    flash(g, w, h, '235,250,255', pulse(t, 0.47, 0.022) * 0.85)
  },
  fogo(g, w, h, t, art) {
    const { field: f, canvas: c } = burnField(w, h)
    const q = c.getContext('2d')
    if (!q) return
    const D = q.createImageData(c.width, c.height)
    const edge = -0.12 + 1.14 * ease(0.08, 0.98, t) ** 1.15 - Math.sin(t * 160) * 0.006
    g.save()
    g.fillStyle = '#1B1210'
    g.fillRect(0, 0, w, h)
    cover(g, art.banner, w, h, 1.05)
    g.fillStyle = `rgba(20,8,2,${0.35 + 0.3 * ease(0, 0.4, t)})`
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < f.length; i++) { const e = f[i] - edge; D.data[i * 4 + 3] = e < 0 ? 255 : Math.max(0, 255 - e * 9000) }
    q.putImageData(D, 0, 0)
    g.globalCompositeOperation = 'destination-out'
    g.drawImage(c, 0, 0, w, h)
    g.globalCompositeOperation = 'source-over'
    for (let i = 0; i < f.length; i++) {
      const e = f[i] - edge, k = i * 4
      let R = 0, G = 0, B = 0, A = 0
      if (e >= 0 && e < 0.022) { const u = e / 0.022; R = 255; G = 236 - 130 * u; B = 150 - 130 * u; A = 255 }
      else if (e >= 0.022 && e < 0.1) { const u = (e - 0.022) / 0.078; R = 40 + 190 * (1 - u) ** 5; G = 18 + 50 * (1 - u) ** 6; B = 8; A = 240 * (1 - u) }
      else if (e < 0 && e > -0.02) { R = 255; G = 130; B = 30; A = 170 * (1 + e / 0.02) }
      D.data[k] = R; D.data[k + 1] = G; D.data[k + 2] = B; D.data[k + 3] = A
    }
    q.putImageData(D, 0, 0)
    g.globalAlpha = 1 - ease(0.94, 1, t)
    g.drawImage(c, 0, 0, w, h)
    g.restore()
    embers(g, w, h, t, 90 * ease(0.06, 0.3, t) * (1 - ease(0.8, 1, t)), '#FF9A3A', 13)
  },
  corte(g, w, h, t, art) {
    const line = lin(0.2, 0.3, t), apart = ease(0.44, 1, t) ** 1.4, a = -0.42, D = Math.hypot(w, h), cx = w / 2, cy = h / 2
    for (const s of [-1, 1]) {
      g.save()
      g.translate(Math.cos(a) * apart * w * 0.28 * s - Math.sin(a) * s * apart * D * 0.78, Math.cos(a) * s * apart * D * 0.78)
      g.translate(cx, cy)
      g.rotate(a + s * apart * 0.1)
      g.beginPath(); g.rect(-D, s < 0 ? -D : 0, 2 * D, D); g.clip()
      g.rotate(-a)
      g.translate(-cx, -cy)
      g.fillStyle = '#120E10'
      g.fillRect(-w, -h, 3 * w, 3 * h)
      cover(g, art.banner, w, h, 1.12)
      g.fillStyle = `rgba(8,6,8,${0.72 - 0.5 * ease(0.2, 0.34, t)})`
      g.fillRect(-w, -h, 3 * w, 3 * h)
      g.restore()
    }
    if (line > 0 && t < 0.8) {
      const pos = -D * 0.75 + 1.5 * D * line
      g.save()
      g.translate(cx, cy)
      g.rotate(a)
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha = 1 - ease(0.36, 0.62, t)
      for (const [l, color] of [[26, 'rgba(255,60,40,.35)'], [9, 'rgba(255,150,130,.8)'], [3.5, '#fff']] as [number, string][]) {
        g.fillStyle = color
        g.beginPath(); g.moveTo(-D * 0.75, 0); g.lineTo(pos - 60, -l); g.lineTo(pos, 0); g.lineTo(pos - 60, l); g.closePath(); g.fill()
      }
      g.restore()
    }
    flash(g, w, h, '255,255,255', pulse(t, 0.3, 0.02) * 0.8)
  },
  televisao(g, w, h, t) {
    const lw = w * ease(0.1, 0.32, t), lh = Math.max(3, h * ease(0.34, 0.62, t)), x = (w - lw) / 2, y = (h - lh) / 2
    g.fillStyle = '#000'
    g.fillRect(0, 0, w, h)
    if (t < 0.1) { light(g, w / 2, h / 2, 90 * ease(0, 0.1, t), '#fff', 1); return }
    g.clearRect(x, y, lw, lh)
    g.fillStyle = `rgba(225,244,255,${1 - ease(0.4, 0.78, t)})`
    g.fillRect(x, y, lw, lh)
    if (t > 0.4) {
      // a estática só muda de vez em quando e com pouco contraste, para não cintilar
      const r = seeded(1 + Math.round(t * 9)), n = 1 - ease(0.6, 0.95, t)
      g.save()
      g.beginPath(); g.rect(x, y, lw, lh); g.clip()
      for (let i = 0; i < 700 * n; i++) { const v = 70 + ((r() * 110) | 0); g.fillStyle = `rgba(${v},${v},${v},${0.5 * n})`; g.fillRect(r() * w, r() * h, 6 + r() * 46, 3) }
      g.fillStyle = `rgba(0,0,0,${0.42 * (1 - ease(0.75, 1, t))})`
      for (let i = 0; i < h; i += 5) g.fillRect(0, i, w, 2)
      g.fillStyle = `rgba(255,255,255,${0.16 * (1 - ease(0.8, 1, t))})`
      g.fillRect(0, ((t * 2.6) % 1) * h, w, 70)
      g.restore()
    }
    light(g, w / 2, h / 2, lw * 0.6 + 40, 'rgba(160,225,255,.9)', 1 - ease(0.34, 0.56, t))
  },
  pixeis(g, w, h, t, art) {
    const n = 26, z = w / n, m = Math.ceil(h / z), r = seeded(61), colors = ['#F7D25C', '#E8743B', '#C23B4E', '#5B3A8C', '#2E6FB0', '#3FA66B'], im = art.banner
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < n; i++) {
        const p = 0.1 + ((i / n) * 0.5 + (1 - j / m) * 0.28 + r() * 0.2) * 0.78, c = colors[(r() * 6) | 0], u = lin(p, p + 0.1, t)
        if (u >= 1) continue
        const x = i * z, y = j * z
        if (u > 0) {
          const s = z * (1 - u) * 1.12
          g.fillStyle = u < 0.4 ? '#fff' : c
          g.fillRect(x + (z - s) / 2, y + (z - s) / 2 - u * 34, s, s)
          continue
        }
        g.fillStyle = c
        g.fillRect(x, y, z + 1, z + 1)
        if (im?.naturalWidth) {
          const iw = im.naturalWidth, ih = im.naturalHeight, k = Math.max(w / iw, h / ih)
          g.imageSmoothingEnabled = false
          g.drawImage(im, (iw - w / k) / 2 + (x + z / 2) / k, (ih - h / k) / 2 + Math.min(h - 2, y + z / 2) / k, 1, 1, x, y, z + 1, z + 1)
        }
        g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, y, z, 4)
        g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y + z - 4, z, 5)
      }
    }
  },
  interferencia(g, w, h, t, art) {
    // os cortes mudam de sítio três vezes por segundo, não a cada desenho
    const r = seeded(71 + Math.floor(t * 4) * 13), gone = ease(0.5, 1, t), force = ease(0.08, 0.3, t)
    for (let y = 0; y < h;) {
      const a = 8 + r() * 60, hide = r() < gone * 1.15, dx = r() < 0.55 ? (r() - 0.5) * w * 0.42 * force : 0
      const wide = r()
      if (!hide) {
        g.save()
        g.beginPath(); g.rect(0, y, w, a + 1); g.clip()
        g.translate(dx, 0)
        g.fillStyle = '#07080F'
        g.fillRect(-w, y, 3 * w, a + 1)
        g.globalAlpha = 0.25 + 0.75 * force
        cover(g, art.banner, w, h, 1.06)
        if (Math.abs(dx) > 30) for (const [ox, color] of [[16, 'rgba(0,240,255,.35)'], [-16, 'rgba(255,0,110,.35)']] as [number, string][]) { g.fillStyle = color; g.fillRect(ox * force - w * 0.1, y, w * (0.3 + wide * 0.8), a) }
        g.restore()
      }
      y += a
    }
    g.save()
    g.globalAlpha = 0.7
    for (let i = 0; i < 22 * force * (1 - ease(0.8, 1, t)); i++) { g.fillStyle = ['#00F0FF', '#FF006E', '#F9F871', '#fff'][(r() * 4) | 0]; g.fillRect(r() * w, r() * h, 20 + r() * 190, 3 + r() * 13) }
    g.restore()
  }
}

/** as imagens de cada abertura, pelo nome que a pintura usa */
const FILES: Partial<Record<OpeningKey, Record<string, () => string | undefined>>> = {
  trevas: { trevas: () => openingSrc('trevas') },
  maos: { cav: () => overSrc('maos-cav'), esq: () => overSrc('maos-esq'), dir: () => overSrc('maos-dir') },
  buraco: { buraco: () => openingSrc('buraco') },
  portao: { portao: () => openingSrc('portao') },
  invocacao: { circulo: () => openingSrc('circulo') },
  gelo: { gelo: () => openingSrc('gelo') },
  morcegos: { morcego: () => fxSrc('morcego') }
}

async function loadArt(kind: OpeningKey, banner: string | null): Promise<Art> {
  const urls: Record<string, string | undefined | null> = { banner }
  for (const [k, f] of Object.entries(FILES[kind] ?? {})) urls[k] = f()
  const out: Art = {}
  await Promise.all(Object.entries(urls).map(async ([k, url]) => {
    if (!url) return
    const im = new Image()
    im.src = url
    // uma imagem que não carrega deixa a abertura sem ela, não a impede
    await im.decode?.().catch(() => undefined)
    if (im.naturalWidth > 0) out[k] = im
  }))
  return out
}

/** ao fechar é mais curta, e depois a tela desaparece sobre o ecrã seguinte */
const CLOSE_RATE = 0.72
const FADE_MS = 220
const LOAD_MS = 1500
const anyButton = (): boolean => [...(navigator.getGamepads?.() ?? [])].some((p) => p?.buttons.some((b) => b.pressed))

let stopCurrent: (() => void) | null = null
/**
 * Passa uma abertura por cima da janela. `reverse` fecha: `onDone` corre com tudo tapado (é aí que se muda de ecrã).
 * Devolve como a parar já; também para com um clique, Esc ou um botão do comando.
 */
export function playOpening({ kind, banner = null, reverse = false, onDone }: { kind: string; banner?: string | null; reverse?: boolean; onDone?: () => void }): () => void {
  stopCurrent?.()
  const def = openingOf(kind)
  const canvas = document.createElement('canvas')
  const g = def && !calm() ? canvas.getContext('2d') : null
  if (!def || !g) { onDone?.(); return () => undefined }
  canvas.dataset.testid = 'abertura'
  canvas.dataset.kind = kind
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = `position:fixed;inset:0;width:100%;height:100%;z-index:900;transition:opacity ${FADE_MS}ms`
  document.body.append(canvas)
  let over = false
  let raf = 0
  let held = anyButton()
  const finish = (): void => {
    if (over) return
    over = true
    cancelAnimationFrame(raf)
    window.removeEventListener('keydown', onKey, true)
    if (stopCurrent === finish) stopCurrent = null
    canvas.style.pointerEvents = 'none'
    canvas.style.opacity = '0'
    window.setTimeout(() => canvas.remove(), FADE_MS)
    onDone?.()
  }
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish() } }
  canvas.addEventListener('pointerdown', finish)
  window.addEventListener('keydown', onKey, true)
  stopCurrent = finish
  const paint = (t: number, art: Art): void => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight
    const k = Math.min(1.5, window.devicePixelRatio || 1)
    if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k) }
    g.setTransform(k, 0, 0, k, 0, 0)
    g.clearRect(0, 0, w, h)
    if (t >= 1) return
    g.save()
    PAINT[def.key](g, w, h, t, art)
    g.restore()
  }
  if (!reverse) { canvas.style.background = '#050507' }
  const ms = def.ms * (reverse ? CLOSE_RATE : 1)
  void Promise.race([loadArt(def.key, banner), new Promise<Art>((r) => window.setTimeout(() => r({}), LOAD_MS))]).then((art) => {
    if (over) return
    canvas.style.background = ''
    let start = 0
    const step = (now: number): void => {
      if (over) return
      start ||= now
      const pressed = anyButton()
      if (pressed && !held) { finish(); return }
      held = pressed
      const x = Math.min(1, (now - start) / ms)
      paint(reverse ? 1 - x : x, art)
      if (x < 1) raf = requestAnimationFrame(step)
      else finish()
    }
    raf = requestAnimationFrame(step)
  })
  return finish
}
