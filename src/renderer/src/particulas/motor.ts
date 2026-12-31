import { CENAS, rnd, type Palco, type Particula } from './cenas'

export interface Opcoes {
  cena: keyof typeof CENAS
  /** 1 = a de origem */
  quantidade: number
  velocidade: number
  /** null: a cor da cena */
  cor: string | null
  /** amostra parada: sem a salva de abertura */
  parada?: boolean
}
/** Nunca mais do que isto, seja qual for o tamanho do painel. */
const TETO = 900
const SALVA = 2.4

const nova = (i: number): Particula => ({
  x: 0, y: 0, z: 1, s: 1, r: 0, vr: 0, f: 0, vf: 0, ix: 0, iy: 0, ox: 0, oy: 0, vx: 0, vy: 0, v: 0, t: 0, d: 1, q: 0, w: 0, n: 0, bx: 0, by: 0, i, lado: 1, especial: false, cores: ['#fff', '#fff'], letras: []
})

/** Uma cena a correr num pincel. Abre com uma salva de 2,4 s e depois acalma. */
export class Motor {
  private ps: Particula[] = []
  private e: Palco = { w: 0, h: 0, t: 0, d: 0, vento: 0, cor: null, mx: null, my: 0, prox: 0.5, clarao: 0, rx: 0 }
  private falta = 0
  private aberta = false
  private escala = 1
  constructor(private g: CanvasRenderingContext2D, private op: Opcoes) {}

  get vivas(): number { return this.ps.length }
  mede(w: number, h: number, escala = 1): void { this.e.w = w; this.e.h = h; this.escala = escala }
  rato(x: number | null, y = 0): void { this.e.mx = x; this.e.my = y }
  /** Mudar a cor, a quantidade ou a velocidade não recomeça a cena. */
  afina(op: Omit<Opcoes, 'cena'>): void { this.op = { ...this.op, ...op } }
  recomeca(): void { this.ps = []; this.e.t = 0; this.e.prox = 0.5; this.e.clarao = 0; this.falta = 0; this.aberta = false }

  private cria(i: number, salva = false): Particula {
    const c = CENAS[this.op.cena]
    const p = nova(i)
    c.nasce(p, this.e)
    if (salva && this.op.parada && this.op.cena === 'morcegos') { p.w = 0; p.x = rnd(this.e.w); p.z = 1.2 }
    else if (salva && !this.op.parada) c.salva?.(p, this.e)
    return p
  }

  passo(segundos: number): void {
    const { g, e, op } = this
    const c = CENAS[op.cena]
    g.setTransform(this.escala, 0, 0, this.escala, 0, 0)
    g.clearRect(0, 0, e.w, e.h)
    if (e.w < 1 || e.h < 1) return
    const d = segundos * op.velocidade
    e.d = d
    e.t += d
    e.cor = op.cor
    // vento com rajadas, igual para todas
    e.vento = Math.sin(e.t * 0.31) * 16 + Math.max(0, Math.sin(e.t * 0.47 + 1)) ** 6 * 90
    const salva = Math.max(0, 1 - e.t / SALVA)
    const alvo = Math.min(TETO, Math.round(c.n(e.w * e.h, e.w) * (c.coluna ? 1 : op.quantidade) * (c.fica ? 1 : 1 + salva * 1.4)))
    if (!this.aberta) {
      this.aberta = true
      for (let i = 0; i < alvo; i++) {
        const p = this.cria(i, true)
        if (!c.fica && (!c.salva || op.parada)) p.y = p.oy = p.y < 0 ? rnd(-e.h * 0.5, e.h * 0.7) : rnd(e.h * 0.3, e.h * 1.4)
        this.ps.push(p)
      }
    }
    this.falta = Math.min(6, this.falta + alvo * d * 0.6)
    while (this.ps.length < alvo && (this.falta >= 1 || c.fica)) { this.falta--; this.ps.push(this.cria(this.ps.length)) }
    if (this.ps.length > alvo && c.fica) this.ps.length = alvo
    const trava = Math.max(0, 1 - 2.4 * d)
    this.ps = this.ps.filter((p) => {
      p.ix *= trava
      p.iy *= trava
      // o rato empurra o que está perto
      if (e.mx !== null) {
        const x = p.x - e.mx, y = p.y - e.my, l = Math.hypot(x, y)
        if (l > 0 && l < 76) { const k = (1 - l / 76) * 900 * d; p.ix += (x / l) * k; p.iy += (y / l) * k }
      }
      if (!c.anda(p, d, e)) return false
      g.save()
      if (c.soma) g.globalCompositeOperation = 'lighter'
      c.pinta(p, g, e)
      g.restore()
      return true
    })
    if (c.depois) { g.save(); c.depois(g, e); g.restore() }
  }
}

/* ───────────── um só relógio para todos os painéis ───────────── */

const vivos = new Set<(d: number) => void>()
let antes = 0
let pedido = 0
function bate(agora: number): void {
  const d = Math.min(0.05, Math.max(0, (agora - antes) / 1000))
  antes = agora
  vivos.forEach((f) => f(d))
  pedido = vivos.size > 0 ? requestAnimationFrame(bate) : 0
}
/** Chama f em cada fotograma até se cancelar. */
export function aCada(f: (d: number) => void): () => void {
  vivos.add(f)
  if (!pedido) { antes = performance.now(); pedido = requestAnimationFrame(bate) }
  return () => { vivos.delete(f); if (vivos.size === 0 && pedido) { cancelAnimationFrame(pedido); pedido = 0 } }
}

/** Desenho parado de uma cena a meio, para o botão do editor. */
export function amostra(cena: keyof typeof CENAS, lado = 84): string | null {
  const cv = document.createElement('canvas')
  cv.width = cv.height = lado * 2
  let g: CanvasRenderingContext2D | null = null
  try { g = cv.getContext('2d') } catch { /* sem canvas */ }
  if (!g) return null
  const m = new Motor(g, { cena, quantidade: cena === 'tempestade' || cena === 'neve' ? 3 : 7, velocidade: 1, cor: null, parada: true })
  m.mede(lado * 1.5, lado * 1.5, 4 / 3)
  if (cena === 'arcos') m.rato(lado, lado)
  for (let i = 0; i < (CENAS[cena].fica ? 50 : 14); i++) m.passo(1 / 25)
  try { return cv.toDataURL('image/webp', 0.9) } catch { return null }
}
