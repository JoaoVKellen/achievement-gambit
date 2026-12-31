/**
 * As cenas das partículas do cartão e do cabeçalho. Cada uma diz como uma partícula nasce, anda e se desenha;
 * o motor (motor.ts) trata do resto: vento, rato, salva de abertura e quantidade.
 */
import type { ParticleKey } from '../../../shared/cosmetics'

export interface Particula {
  x: number; y: number; z: number; s: number; r: number; vr: number; f: number; vf: number
  /** empurrão do rato */
  ix: number; iy: number
  /** posição anterior */
  ox: number; oy: number
  vx: number; vy: number; v: number
  t: number; d: number; q: number; w: number; n: number; bx: number; by: number
  /** lugar na lista */
  i: number
  lado: number
  especial: boolean
  cores: readonly string[]
  letras: string[]
}
export interface Palco {
  w: number; h: number
  /** segundos desde a salva, e os deste passo */
  t: number; d: number
  vento: number
  /** null: a cor da própria cena */
  cor: string | null
  /** rato dentro do painel; mx null: está fora */
  mx: number | null; my: number
  /** tempestade: próximo relâmpago, força do clarão e onde cai */
  prox: number; clarao: number; rx: number
}
type G = CanvasRenderingContext2D
export interface Cena {
  /** quantas partículas para esta área */
  n: (area: number, w: number) => number
  /** soma luz em vez de tapar */
  soma?: boolean
  /** as partículas não morrem: vivem no painel */
  fica?: boolean
  /** a quantidade não multiplica (colunas) */
  coluna?: boolean
  nasce: (p: Particula, e: Palco) => void
  /** como nasce na salva de abertura */
  salva?: (p: Particula, e: Palco) => void
  /** false: acabou */
  anda: (p: Particula, d: number, e: Palco) => boolean
  pinta: (p: Particula, g: G, e: Palco) => void
  /** por cima de todas */
  depois?: (g: G, e: Palco) => void
}

const TAU = Math.PI * 2
export const rnd = (a = 1, b?: number): number => (b === undefined ? Math.random() * a : a + Math.random() * (b - a))
const pick = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)]

/** Um brilho redondo já desenhado, por cor: muito mais leve do que um degradê por partícula. */
const sprites = new Map<string, HTMLCanvasElement | null>()
function sprite(c: string): HTMLCanvasElement | null {
  let s = sprites.get(c)
  if (s === undefined) {
    s = document.createElement('canvas')
    s.width = s.height = 64
    let g: G | null = null
    try { g = s.getContext('2d') } catch { /* sem canvas */ }
    if (g) {
      const d = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      d.addColorStop(0, c)
      d.addColorStop(1, 'transparent')
      g.fillStyle = d
      g.fillRect(0, 0, 64, 64)
    } else s = null
    if (sprites.size > 40) sprites.clear()
    sprites.set(c, s)
  }
  return s
}
function brilho(g: G, x: number, y: number, r: number, c: string, a: number): void {
  const s = sprite(c)
  if (!s || a <= 0) return
  g.globalAlpha = Math.min(1, a)
  g.drawImage(s, x - r, y - r, r * 2, r * 2)
}

function raio(g: G, x0: number, y0: number, x1: number, y1: number, amp: number, ramos = false): void {
  const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 13))
  const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1
  const lados: [number, number][] = []
  g.beginPath()
  g.moveTo(x0, y0)
  for (let i = 1; i <= n; i++) {
    const k = i / n, d = i === n ? 0 : rnd(-amp, amp)
    const x = x0 + (x1 - x0) * k + (nx / l) * d, y = y0 + (y1 - y0) * k + (ny / l) * d
    g.lineTo(x, y)
    if (ramos && Math.random() < 0.22) lados.push([x, y])
  }
  g.stroke()
  if (lados.length === 0) return
  const w = g.lineWidth
  g.lineWidth = w * 0.6
  for (const [x, y] of lados) raio(g, x, y, x + rnd(-40, 40), y + rnd(10, 50), amp * 0.6)
  g.lineWidth = w
}

const bola = (g: G, x: number, y: number, r: number): void => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
const folha = (g: G, s: number): void => { g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * 0.8, -s * 0.5, s * 0.6, s * 0.6, 0, s); g.bezierCurveTo(-s * 0.6, s * 0.6, -s * 0.8, -s * 0.5, 0, -s) }
const petala = (g: G, s: number): void => {
  g.beginPath(); g.moveTo(0, s); g.bezierCurveTo(-s * 1.1, s * 0.2, -s * 0.8, -s, -s * 0.12, -s * 0.8)
  g.lineTo(0, -s * 0.62); g.lineTo(s * 0.12, -s * 0.8); g.bezierCurveTo(s * 0.8, -s, s * 1.1, s * 0.2, 0, s)
}

/** cai a rodar em três eixos: a largura do desenho muda com a inclinação */
const queda = (cores: readonly (readonly string[])[], forma: (g: G, s: number) => void, nervura = false): Cena => ({
  n: (a) => a / 7000,
  nasce: (p, e) => { p.z = rnd(0.55, 1.35); p.x = rnd(-40, e.w + 40); p.y = -20; p.s = 7 * p.z; p.r = rnd(TAU); p.vr = rnd(-1.4, 1.4); p.f = rnd(TAU); p.vf = rnd(1.2, 3); p.cores = pick(cores) },
  anda: (p, d, e) => {
    p.f += p.vf * d
    p.r += p.vr * d
    p.x += (e.vento * p.z + Math.sin(p.f) * 26 + p.ix) * d
    p.y += (34 * p.z + Math.cos(p.f * 2) * 12 + p.iy) * d
    return p.y < e.h + 20
  },
  pinta: (p, g, e) => {
    const k = Math.cos(p.f)
    g.globalAlpha = p.z < 0.75 ? 0.55 : 0.95
    g.translate(p.x, p.y)
    g.rotate(p.r)
    g.scale(Math.max(0.16, Math.abs(k)), 1)
    forma(g, p.s)
    g.fillStyle = e.cor ?? (k > 0 ? p.cores[0] : p.cores[1])
    g.fill()
    if (nervura) { g.globalAlpha *= 0.5; g.strokeStyle = '#00000066'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -p.s); g.lineTo(0, p.s * 1.3); g.stroke() }
  }
})

const LETRAS = [...'01<>/=+*#ΔΞΨΩXYZ7359']
const FESTA = ['#FF5C7A', '#FFD34E', '#4FD1FF', '#7CE38B', '#FF9A4A', '#fff']
const PIXEIS = ['#7CF7FF', '#B48CFF', '#fff', '#FF7AC6']

export const CENAS: Record<Exclude<ParticleKey, 'nenhuma'>, Cena> = {
  petalas: queda([['#FFD3E0', '#F29AB8'], ['#FFE6EE', '#F7B3C9'], ['#FBB6CC', '#E67FA4']], petala),
  folhas: queda([['#F08A32', '#A9481A'], ['#D9482B', '#8C2414'], ['#F2B544', '#B4761B']], folha, true),
  neve: {
    n: (a) => a / 1500,
    nasce: (p, e) => { p.z = rnd() ** 2 * 1.5 + 0.3; p.x = rnd(-60, e.w + 60); p.y = -8; p.f = rnd(TAU) },
    anda: (p, d, e) => { p.f += d; p.x += (e.vento * 1.3 * p.z + Math.sin(p.f) * 9 + p.ix) * d; p.y += (52 * p.z + p.iy) * d; return p.y < e.h + 8 },
    pinta: (p, g, e) => {
      const r = 1.7 * p.z + 0.5, c = e.cor ?? '#fff'
      if (p.z > 1.2) { brilho(g, p.x, p.y, r * 2.6, c, 0.75); return }
      g.globalAlpha = 0.35 + p.z * 0.45
      g.fillStyle = c
      bola(g, p.x, p.y, r)
    }
  },
  brasas: {
    soma: true, n: (a) => a / 2600,
    nasce: (p, e) => { p.x = p.ox = rnd(e.w); p.y = p.oy = e.h + 6; p.v = rnd(28, 90); p.f = rnd(TAU); p.s = rnd(0.7, 2.3); p.t = 0; p.d = rnd(2, 5.5) },
    anda: (p, d, e) => {
      p.t += d
      p.ox = p.x
      p.oy = p.y
      p.x += (Math.sin(p.y * 0.022 + p.f + e.t) * 34 + e.vento + p.ix) * d
      p.y += (-p.v + p.iy) * d
      return p.t < p.d && p.y > -8
    },
    pinta: (p, g, e) => {
      const a = Math.max(0, Math.min(1, (p.d - p.t) * 1.2) * (0.6 + 0.4 * Math.sin(e.t * 17 + p.f)))
      brilho(g, p.x, p.y, p.s * 6, e.cor ?? '#FF6A1F', a * 0.55)
      g.globalAlpha = a
      g.strokeStyle = '#FFE2A0'
      g.lineWidth = p.s
      g.lineCap = 'round'
      g.beginPath(); g.moveTo(p.ox, p.oy); g.lineTo(p.x, p.y - 0.5); g.stroke()
    }
  },
  tempestade: {
    n: (a) => a / 1300,
    nasce: (p, e) => { p.z = rnd(0.5, 1.3); p.x = rnd(-20, e.w + 120); p.y = -30; p.q = 0 },
    anda: (p, d, e) => {
      if (p.q) { p.q += d * 3.4; return p.q < 2 }
      p.x -= 95 * p.z * d
      p.y += 640 * p.z * d
      if (p.y > e.h - rnd(14)) { p.y = e.h - rnd(12); p.q = 1 }
      return true
    },
    pinta: (p, g, e) => {
      g.strokeStyle = e.cor ?? '#CFE2FF'
      if (p.q) { const k = p.q - 1; g.globalAlpha = Math.max(0, 1 - k) * 0.6; g.lineWidth = 0.9; g.beginPath(); g.ellipse(p.x, p.y, 2 + k * 8, 1 + k * 2.4, 0, 0, TAU); g.stroke(); return }
      g.globalAlpha = 0.18 + p.z * 0.3
      g.lineWidth = p.z
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + 3.4 * p.z, p.y - 23 * p.z); g.stroke()
    },
    depois: (g, e) => {
      if (e.t > e.prox) { e.prox = e.t + rnd(3, 7); e.clarao = 1; e.rx = rnd(0.15, 0.85) * e.w }
      if (e.clarao <= 0) return
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha = e.clarao * 0.22
      g.fillStyle = '#BFD4FF'
      g.fillRect(0, 0, e.w, e.h)
      if (e.clarao > 0.45) { g.globalAlpha = e.clarao; g.strokeStyle = '#fff'; g.shadowColor = '#7FA8FF'; g.shadowBlur = 14; g.lineWidth = 1.8; raio(g, e.rx, -5, e.rx + rnd(-30, 30), e.h * 0.62, 9, true); g.shadowBlur = 0 }
      e.clarao = Math.max(0, e.clarao - e.d * 2.3)
    }
  },
  pirilampos: {
    soma: true, fica: true, n: (a) => a / 6500,
    nasce: (p, e) => { p.x = rnd(e.w); p.y = rnd(e.h); p.f = rnd(TAU); p.r = rnd(TAU); p.s = rnd(0.8, 1.7) },
    anda: (p, d, e) => {
      p.r += rnd(-3, 3) * d
      p.f += d * 1.7
      p.x += (Math.cos(p.r) * 20 + p.ix) * d
      p.y += (Math.sin(p.r) * 15 + p.iy) * d
      if (p.x < 4 || p.x > e.w - 4 || p.y < 4 || p.y > e.h - 4) p.r = Math.atan2(e.h / 2 - p.y, e.w / 2 - p.x)
      return true
    },
    pinta: (p, g, e) => {
      const a = Math.max(0, Math.sin(p.f)) ** 1.6
      brilho(g, p.x, p.y, 15 * p.s, e.cor ?? '#D9FF6B', a * 0.6)
      g.globalAlpha = 0.25 + a * 0.75
      g.fillStyle = '#FFFFD8'
      bola(g, p.x, p.y, 1.3 * p.s)
    }
  },
  bolhas: {
    n: (a) => a / 7500,
    nasce: (p, e) => { p.s = rnd(3, 13); p.x = rnd(e.w); p.y = e.h + 16; p.f = rnd(TAU); p.q = 0 },
    anda: (p, d, e) => {
      if (p.q) { p.q += d * 3; return p.q < 2 }
      p.f += d * 2
      p.x += (Math.sin(p.f) * 13 + e.vento * 0.4) * d
      p.y -= (22 + 120 / p.s) * d
      if (e.mx !== null && Math.hypot(p.x - e.mx, p.y - e.my) < p.s + 9) p.q = 1
      return p.y > -18
    },
    pinta: (p, g, e) => {
      const c = e.cor ?? '#BDEBFF'
      if (p.q) {
        const k = p.q - 1
        g.strokeStyle = c
        g.globalAlpha = Math.max(0, 1 - k)
        g.lineWidth = 1.2
        for (let i = 0; i < 8; i++) {
          const x = Math.cos((i / 8) * TAU) * p.s, y = Math.sin((i / 8) * TAU) * p.s
          g.beginPath(); g.moveTo(p.x + x * (1 + k), p.y + y * (1 + k)); g.lineTo(p.x + x * (1.25 + k * 1.3), p.y + y * (1.25 + k * 1.3)); g.stroke()
        }
        return
      }
      const w = 1 + Math.sin(p.f * 2) * 0.05
      g.translate(p.x, p.y)
      g.scale(w, 2 - w)
      const d = g.createRadialGradient(0, 0, p.s * 0.55, 0, 0, p.s)
      d.addColorStop(0, 'transparent')
      d.addColorStop(1, c)
      g.globalAlpha = 0.6
      g.fillStyle = d
      bola(g, 0, 0, p.s)
      g.globalAlpha = 0.95
      g.strokeStyle = '#fff'
      g.lineWidth = 1.2
      g.lineCap = 'round'
      g.beginPath(); g.arc(0, 0, p.s * 0.7, 3.5, 4.4); g.stroke()
    }
  },
  codigo: {
    fica: true, coluna: true, n: (_, w) => w / 14,
    nasce: (p, e) => { p.x = p.i * 14 + 5; p.y = rnd(-e.h, e.h * 0.4); p.v = rnd(60, 170); p.n = Math.round(rnd(7, 18)); p.letras = Array.from({ length: 20 }, () => pick(LETRAS)) },
    anda: (p, d, e) => {
      p.y += p.v * d
      if (Math.random() < 0.12) p.letras[Math.floor(rnd(20))] = pick(LETRAS)
      if (p.y - p.n * 13 > e.h) { p.y = rnd(-80, 0); p.v = rnd(60, 170) }
      return true
    },
    pinta: (p, g, e) => {
      g.font = '700 12px "Chakra Petch",monospace'
      const topo = Math.floor(p.y / 13)
      for (let i = 0; i < p.n; i++) {
        const y = p.y - i * 13
        if (y < -13 || y > e.h + 13) continue
        g.globalAlpha = (1 - i / p.n) * 0.85
        g.fillStyle = i ? e.cor ?? '#4BFF9B' : '#fff'
        g.fillText(p.letras[(((topo - i) % 20) + 20) % 20], p.x, y)
      }
    }
  },
  confetis: {
    n: (a) => a / 5200,
    nasce: (p, e) => { p.x = rnd(e.w); p.y = -12; p.vx = 0; p.vy = rnd(20, 60); p.r = rnd(TAU); p.f = rnd(TAU); p.vf = rnd(4, 9); p.cores = [pick(FESTA)]; p.s = rnd(4, 7.5) },
    salva: (p, e) => { const l = p.i % 2 === 1; p.x = l ? e.w + 4 : -4; p.y = e.h * 0.85; p.vx = (l ? -1 : 1) * rnd(90, 420); p.vy = rnd(-620, -260) },
    anda: (p, d, e) => {
      p.f += p.vf * d
      p.r += d
      p.vx *= 1 - 1.5 * d
      p.vy += (62 - p.vy) * 1.5 * d
      p.x += (p.vx + e.vento + Math.sin(p.f * 0.5) * 18 + p.ix) * d
      p.y += (p.vy + p.iy) * d
      return p.y < e.h + 14
    },
    pinta: (p, g, e) => {
      const k = Math.cos(p.f)
      g.translate(p.x, p.y)
      g.rotate(p.r)
      g.scale(1, k)
      g.globalAlpha = 0.95
      g.fillStyle = e.cor ?? p.cores[0]
      g.fillRect(-p.s / 2, -p.s * 0.8, p.s, p.s * 1.6)
      g.globalAlpha = Math.abs(k) * 0.35
      g.fillStyle = '#fff'
      g.fillRect(-p.s / 2, -p.s * 0.8, p.s, p.s * 1.6)
    }
  },
  cometas: {
    soma: true, fica: true, n: (a) => a / 2600,
    nasce: (p, e) => { p.especial = p.i % 16 === 0; p.x = rnd(e.w); p.y = rnd(e.h); p.f = rnd(TAU); p.s = rnd(0.5, 1.7); p.w = rnd(1, 7) },
    anda: (p, d, e) => {
      p.f += d * 2.4
      if (!p.especial) return true
      p.w -= d
      if (p.w < 0) {
        p.x -= 430 * d
        p.y += 235 * d
        if (p.w < -1.3) { p.w = rnd(1.5, 7); p.x = rnd(e.w * 0.4, e.w * 1.3); p.y = rnd(-20, e.h * 0.3) }
      }
      return true
    },
    pinta: (p, g, e) => {
      const c = e.cor ?? '#CFE0FF'
      if (p.especial) {
        if (p.w > 0) return
        const a = Math.max(0, Math.min(1, (1.3 + p.w) * 2)), l = g.createLinearGradient(p.x, p.y, p.x + 84, p.y - 46)
        l.addColorStop(0, '#fff'); l.addColorStop(0.2, c); l.addColorStop(1, 'transparent')
        g.globalAlpha = a
        g.strokeStyle = l
        g.lineWidth = 2
        g.lineCap = 'round'
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + 84, p.y - 46); g.stroke()
        brilho(g, p.x, p.y, 9, c, a)
        return
      }
      const a = 0.25 + 0.75 * Math.sin(p.f) ** 2
      g.globalAlpha = a
      g.fillStyle = c
      bola(g, p.x, p.y, p.s)
      if (p.s > 1.45) { g.globalAlpha = a * 0.7; g.fillRect(p.x - 5, p.y - 0.4, 10, 0.8); g.fillRect(p.x - 0.4, p.y - 5, 0.8, 10) }
    }
  },
  morcegos: {
    n: (a) => Math.min(16, a / 26000 + 3),
    nasce: (p, e) => { p.lado = Math.random() < 0.5 ? 1 : -1; p.x = p.lado > 0 ? -24 : e.w + 24; p.y = rnd(e.h * 0.1, e.h * 0.95); p.z = rnd(0.5, 1.25); p.v = rnd(60, 130); p.f = rnd(TAU); p.w = rnd(0, 5) },
    salva: (p) => { p.w = rnd(0, 0.7) },
    anda: (p, d, e) => {
      if ((p.w -= d) > 0) return true
      p.f += d * 15
      p.x += (p.lado * p.v * p.z + p.ix) * d
      p.y += (Math.sin(p.f * 0.16) * 44 - 16 + p.iy) * d
      return p.x > -30 && p.x < e.w + 30
    },
    pinta: (p, g, e) => {
      if (p.w > 0) return
      const a = Math.sin(p.f) * 7, s = 13
      g.globalAlpha = 0.96
      g.translate(p.x, p.y)
      g.scale(p.z, p.z)
      g.fillStyle = '#0B0910'
      g.strokeStyle = e.cor ?? '#C9B2FF'
      g.lineWidth = 0.9
      g.beginPath()
      for (const l of [1, -1]) {
        g.moveTo(0, -3)
        g.quadraticCurveTo(l * s * 0.5, -a - 5, l * s, -a)
        g.quadraticCurveTo(l * s * 0.82, -a * 0.4 + 3, l * s * 0.62, 1 - a * 0.3)
        g.quadraticCurveTo(l * s * 0.45, 0, l * s * 0.3, 4)
        g.lineTo(0, 5)
      }
      g.fill()
      g.stroke()
      g.beginPath(); g.ellipse(0, 0, 2.3, 4.6, 0, 0, TAU); g.moveTo(-2, -3); g.lineTo(-1.7, -7); g.lineTo(0, -4); g.lineTo(1.7, -7); g.lineTo(2, -3); g.fill()
    }
  },
  arcos: {
    soma: true, fica: true, n: () => 5,
    nasce: (p) => { p.w = rnd(2); p.t = 0 },
    anda: (p, d, e) => {
      p.w -= d
      if (p.w < 0) {
        p.w = rnd(0.5, 2.6)
        p.t = rnd(0.16, 0.42)
        const l = Math.floor(rnd(4))
        const at = (): [number, number] => ([[rnd(e.w), 0], [e.w, rnd(e.h)], [rnd(e.w), e.h], [0, rnd(e.h)]] as [number, number][])[l]
        ;[p.x, p.y] = at()
        ;[p.bx, p.by] = at()
      }
      p.t -= d
      return true
    },
    pinta: (p, g, e) => {
      const c = e.cor ?? '#6FB6FF', liga = e.mx !== null && p.i < 2
      if (p.t <= 0 && !liga) return
      const [x, y] = liga ? [p.i ? e.w : 0, e.h * (p.i ? 0.7 : 0.25)] : [p.x, p.y]
      const bx = liga ? e.mx ?? 0 : p.bx, by = liga ? e.my : p.by
      g.shadowColor = c
      g.shadowBlur = 13
      g.strokeStyle = c
      g.globalAlpha = rnd(0.5, 1)
      g.lineWidth = 2.6
      raio(g, x, y, bx, by, 9, true)
      g.strokeStyle = '#fff'
      g.lineWidth = 0.9
      raio(g, x, y, bx, by, 7)
    }
  },
  nevoa: {
    fica: true, n: (a) => Math.min(44, a / 8000 + 14),
    nasce: (p, e) => { p.x = rnd(e.w); p.y = e.h * rnd(0.55, 1.05); p.s = rnd(90, 210); p.f = rnd(TAU); p.v = rnd(7, 21) * pick([1, -1]) },
    anda: (p, d, e) => {
      p.f += d * 0.5
      p.x += (p.v + e.vento * 0.3 + p.ix * 0.5) * d
      if (p.x < -p.s) p.x = e.w + p.s
      if (p.x > e.w + p.s) p.x = -p.s
      return true
    },
    pinta: (p, g, e) => { g.translate(p.x, p.y + Math.sin(p.f) * 9); g.scale(1.5, 0.6); brilho(g, 0, 0, p.s, e.cor ?? '#DCE4F2', 0.075 + 0.035 * Math.sin(p.f)) }
  },
  desfazer: {
    n: (a) => a / 1900,
    nasce: (p, e) => {
      p.s = pick([4, 4, 8, 12]); p.x = Math.round(rnd(e.w) / 4) * 4; p.y = e.h - Math.round((rnd() ** 2 * e.h * 0.4) / 4) * 4
      p.t = 0; p.d = rnd(1.2, 3.2); p.v = rnd(14, 70); p.cores = [pick(PIXEIS)]
    },
    anda: (p, d) => { p.t += d; p.y -= p.v * p.t * d; p.x += p.ix * d; return p.t < p.d },
    pinta: (p, g, e) => {
      const k = p.t / p.d, s = Math.max(2, Math.round((p.s * (1 - k * 0.6)) / 2) * 2)
      g.globalAlpha = Math.max(0, Math.min(1, p.t * 5) * (1 - k) * 0.9)
      g.fillStyle = e.cor ?? p.cores[0]
      g.fillRect(Math.round(p.x / 2) * 2, Math.round(p.y / 4) * 4, s, s)
    }
  },
  poeira: {
    soma: true, fica: true, n: (a) => a / 900,
    nasce: (p, e) => { p.x = p.ox = rnd(e.w); p.y = p.oy = rnd(e.h); p.s = rnd(0.4, 1.5); p.f = rnd(TAU); p.vx = p.vy = 0 },
    anda: (p, d, e) => {
      const a = Math.sin(p.x * 0.011 + e.t * 0.35) * 2.4 + Math.cos(p.y * 0.013 - e.t * 0.27) * 2.4
      p.vx += (Math.cos(a) * 34 - p.vx) * 2 * d
      p.vy += (Math.sin(a) * 26 - 7 - p.vy) * 2 * d
      p.x += (p.vx + p.ix) * d
      p.y += (p.vy + p.iy) * d
      p.f += d * 3
      if (p.x < -4 || p.x > e.w + 4 || p.y < -4 || p.y > e.h + 4) { p.x = rnd(e.w); p.y = rnd(e.h) }
      return true
    },
    pinta: (p, g, e) => {
      const b = Math.sin(p.f) ** 6
      g.globalAlpha = 0.35 + b * 0.65
      g.fillStyle = e.cor ?? (b > 0.6 ? '#FFF3C4' : '#E2B24E')
      bola(g, p.x, p.y, p.s * (1 + b * 0.7))
      if (b > 0.9 && p.s > 1.2) brilho(g, p.x, p.y, 8, e.cor ?? '#FFE08A', 0.7)
    }
  }
}
