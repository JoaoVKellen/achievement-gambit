import { PETS, type Mischief, type PetId } from './settings'

/**
 * O comportamento dos pets, sem Electron nem Windows: decide para onde vai, o que faz e que quadro do desenho mostra.
 * As medidas são em pontos do ecrã, com o y dos pés. Quem o usa dá-lhe o mundo e mexe nas janelas por ele.
 */
export interface Rect { x: number; y: number; w: number; h: number }
/** topo de uma janela (ou de um widget) onde o pet se pode sentar */
export interface Platform {
  id: string
  x: number
  y: number
  w: number
  /** parte do topo que está à vista (o resto está tapado por outras janelas) */
  from?: number
  to?: number
}
const seen = (p: Platform): [number, number] => [p.from ?? p.x, p.to ?? p.x + p.w]
export interface PetWorld {
  /** onde pode andar; o fundo é o chão */
  area: { left: number; top: number; right: number; bottom: number }
  platforms: Platform[]
  /** janelas em que pode mexer agora (já sem as proibidas) */
  targets: ({ id: string } & Rect)[]
  /** por cima de um jogo: os cliques são do jogo e não há traquinices */
  game: boolean
  /** num jogo com o overlay aberto: o rato é nosso e o pet não se esbate */
  touch?: boolean
}
/** Mexer nas janelas. Devolver false ou null acaba a traquinice. */
export interface PetHands {
  /** onde está a janela agora; null se fechou, se minimizou ou se passou a estar em uso */
  rect(id: string): Rect | null
  move(id: string, x: number, y: number): boolean
  /** a janela encolhe até à boca e fica minimizada */
  swallow(id: string, mouth: { x: number; y: number }, dir: 1 | -1): void
  /** level de 0 a 1; mouth enquanto sopra */
  ice(id: string, level: number, mouth: { x: number; y: number } | null): void
}
export interface PetOptions {
  pet: PetId
  size: number
  quiet: boolean
  /** a traquinice que pode fazer, ou null */
  may: Mischief | null
  /** segundos, no mínimo, entre traquinices */
  every: number
  /** movimento reduzido no Windows: fica quieto */
  calm: boolean
}
export type PetState =
  | 'parado' | 'andar' | 'dormir' | 'feliz' | 'festa' | 'canta' | 'comer' | 'banho' | 'salto' | 'cair' | 'aterra' | 'tonto' | 'trepar' | 'agarrado'
  | 'aspira' | 'cheio' | 'sopra' | 'voar' | 'empurra' | 'busca' | 'leva'

export interface Particle { k: 'z' | 'po' | 'h' | 'n' | 'c'; x: number; y: number; vx: number; vy: number; t: number; d: number; s: number; c?: string }
/** O que a janela do pet desenha. x e y são do ecrã. */
export interface PetFrame {
  pet: PetId
  row: number
  col: number
  x: number
  y: number
  dir: 1 | -1
  scale: number
  sx: number
  sy: number
  rot: number
  alpha: number
  /** pendurado: o y é o do sítio por onde está agarrado */
  hang: number | null
  /** distância ao chão, para a sombra; null sem sombra */
  shadow: number | null
  /** a bolacha a cair, de 0 a 1 */
  snack: number | null
  parts: Particle[]
}

/** altura do pet sentado no desenho */
export const SIT = 268
const GRAVITY = 2100
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v))
const KIT = { parado: 0, feliz: 1, dormir: 2, andar: 3, correr: 4, trepar: 5, ar: 6, agarrado: 7, comer: 8, banho: 9 }
const GEL = { parado: 0, feliz: 1, dormir: 2, banho: 4, saltar: 5, aspirar: 6, agarrado: 7, ar: 8 }
const FREE: PetState[] = ['parado', 'andar', 'dormir', 'feliz', 'festa', 'canta', 'comer', 'banho', 'aterra', 'tonto', 'cheio']
const NAUGHTY: PetState[] = ['aspira', 'sopra', 'voar', 'empurra', 'busca', 'leva']
const AIR: PetState[] = ['cair', 'trepar', 'agarrado', 'voar', 'empurra', 'busca', 'leva']

type Goal = { k: 'subir'; id: string; off: number } | { k: 'parede'; d: 1 | -1 } | { k: 'janela'; id: string } | { k: 'empurrar'; id: string; d: 1 | -1 } | { k: 'levar'; id: string; x: number; y: number }

export class PetBrain {
  x = 0
  y = 0
  vx = 0
  vy = 0
  dir: 1 | -1 = 1
  state: PetState = 'cair'
  /** janela em cima da qual está */
  on: string | null = null
  private off = 0
  private T = 0
  private dur = 1
  private phase = 0
  private squash = 0
  private spring = 0
  private rot = 0
  private alpha = 1
  private blink = 2
  private stroke = 0
  private now = 0
  private tx = 0
  private run = false
  private climbTo = 0
  private hang = 0
  private goal: Goal | null = null
  private parts: Particle[] = []
  private nextMischief: number
  private mouse = { x: -9999, y: -9999 }

  constructor(private o: PetOptions, private world: PetWorld, private hands: PetHands, private rnd: () => number = Math.random) {
    this.nextMischief = o.every
    this.x = (world.area.left + world.area.right) / 2
    this.y = world.area.top
  }

  private get k(): number { return this.o.size / SIT }
  private R(a: number, b: number): number { return a + this.rnd() * (b - a) }
  private pick<T>(l: T[]): T | undefined { return l[Math.floor(this.rnd() * l.length)] }
  private set(s: PetState, dur = 1): void { this.state = s; this.T = 0; this.dur = dur }
  private drop(vx = 0, vy = 0): void { this.goal = null; this.on = null; this.vx = vx; this.vy = vy; this.set('cair') }
  get busy(): boolean { return NAUGHTY.includes(this.state) || this.goal?.k === 'janela' }
  /** segundos a que se pode voltar a desenhar: a dormir quase para */
  get wait(): number { return this.parts.length > 0 ? 1 / 30 : this.state === 'dormir' ? 1 / 6 : this.state === 'parado' && Math.abs(this.squash) < 0.004 ? 1 / 15 : 1 / 30 }

  setOptions(o: PetOptions): void {
    const was = this.o
    this.o = o
    if (o.every !== was.every) this.nextMischief = Math.min(this.nextMischief, this.now + o.every)
    if (o.pet !== was.pet) { this.stop(); if (FREE.includes(this.state)) this.set('feliz', 1.2) }
    else if (!o.may && this.busy) this.stop()
    if (o.quiet !== was.quiet && FREE.includes(this.state)) { this.goal = null; this.choose() }
  }

  setWorld(w: PetWorld): void {
    const a = w.area, b = this.world.area, entered = w.game && !this.world.game
    this.world = w
    if (entered && this.busy) this.stop()
    // mudou de ecrã, de chão ou de tamanho: cai para o sítio novo
    if (a.left !== b.left || a.right !== b.right || a.top !== b.top || a.bottom !== b.bottom) {
      this.x = clamp(this.x, a.left + this.o.size * 0.4, a.right - this.o.size * 0.4)
      if (this.state !== 'agarrado' && !this.on) { this.y = clamp(this.y, a.top, a.bottom); if (this.y < a.bottom) this.drop() }
    }
  }

  /** Larga o que estiver a fazer às janelas. */
  stop(): void {
    if (NAUGHTY.includes(this.state) || this.state === 'trepar') this.drop()
    else this.goal = null
  }

  /** Faz já a traquinice, se puder; false se não houver janela ou permissão. */
  mischief(): boolean {
    const m = this.o.may, w = this.world
    if (!m || w.game || !FREE.includes(this.state)) return false
    const t = this.pick(w.targets.filter((x) => m !== 'levar' && m !== 'empurrar' ? true : x.w < (w.area.right - w.area.left) * 0.85))
    if (!t) return false
    this.nextMischief = this.now + this.o.every * this.R(1, 1.5)
    this.on = null
    if (m === 'levar') { this.goal = { k: 'levar', id: t.id, x: 0, y: 0 }; this.set('busca', 20); return true }
    if (m === 'empurrar') { this.goal = { k: 'empurrar', id: t.id, d: t.x + t.w / 2 < (w.area.left + w.area.right) / 2 ? 1 : -1 }; this.set('voar', 20); return true }
    this.goal = { k: 'janela', id: t.id }
    if (this.y < w.area.bottom - 2) { this.vx = this.vy = 0; this.set('cair') } else this.walkToWindow(t)
    return true
  }

  private walkToWindow(r: Rect): void {
    const a = this.world.area, side = r.x + r.w / 2 > (a.left + a.right) / 2 ? -1 : 1
    this.walk(clamp(r.x + (side > 0 ? r.w + 70 : -70), a.left + 70, a.right - 70), true)
  }
  private walk(x: number, run: boolean): void {
    const a = this.world.area
    this.tx = clamp(x, a.left + 40, a.right - 40)
    this.run = run
    this.dir = this.tx > this.x ? 1 : -1
    this.set('andar', 40)
  }

  /** acabou o que estava a fazer: escolhe outra coisa */
  private choose(): void {
    const { area: a, platforms } = this.world, W = a.right - a.left
    if (this.goal?.k === 'janela' && !this.o.quiet) {
      const r = this.hands.rect(this.goal.id)
      if (r) return this.walkToWindow(r)
    }
    this.goal = null
    if (this.o.quiet) {
      if (this.on || this.x < a.left + 130 || this.x > a.right - 130) return this.set('dormir', 1e9)
      return this.walk(this.x < a.left + W / 2 ? a.left + 90 : a.right - 90, false)
    }
    if (this.o.calm) return this.set('parado', 6)
    if (this.now >= this.nextMischief && this.mischief()) return
    const r = this.rnd()
    const p = this.on ? platforms.find((x) => x.id === this.on) : undefined
    if (p) {
      if (r < 0.45) return this.set('parado', this.R(4, 9))
      if (r < 0.7) return this.set('dormir', this.R(12, 30))
      if (r < 0.86) { const [l, e] = seen(p); return this.walk(this.R(l + 30, e - 30), false) }
      this.dir = this.x < p.x + p.w / 2 ? -1 : 1
      return this.drop(this.dir * this.R(140, 240), -430)
    }
    if (this.o.pet === 'fenix' && this.rnd() < 0.16) return this.set('canta', 2.8)
    if (r < 0.3) return this.set('parado', this.R(3, 8))
    if (r < 0.42) return this.set('dormir', this.R(12, 30))
    if (r < 0.46) return this.set('feliz', 1.7)
    if (r < 0.66) {
      const t = this.pick(platforms)
      if (t) {
        const [l, e] = seen(t), x = this.R(l + (e - l) * 0.2, l + (e - l) * 0.8)
        this.goal = { k: 'subir', id: t.id, off: x - t.x }
        return this.walk(clamp(x + (x > a.left + W / 2 ? -1 : 1) * this.R(80, 170), a.left + 60, a.right - 60), this.rnd() < 0.5)
      }
    }
    if (r < 0.78 && this.o.pet === 'kitsu') {
      const d = this.rnd() < 0.5 ? 1 : -1
      this.goal = { k: 'parede', d }
      return this.walk(d > 0 ? a.right - 62 : a.left + 62, true)
    }
    this.walk(this.R(a.left + 60, a.right - 60), this.rnd() < 0.4)
  }

  private arrive(): void {
    const g = this.goal, a = this.world.area
    if (g?.k === 'subir') {
      const p = this.world.platforms.find((x) => x.id === g.id)
      if (p) { this.dir = p.x + g.off > this.x ? 1 : -1; return this.set('salto', 0.32) }
    }
    if (g?.k === 'janela') {
      const r = this.hands.rect(g.id)
      if (r) {
        this.dir = r.x + r.w / 2 > this.x ? 1 : -1
        return this.o.may === 'congelar' ? this.set('sopra', 3.1) : this.set('aspira', 1.9)
      }
    }
    this.goal = null
    if (g?.k === 'parede') { this.dir = g.d; this.climbTo = a.top + (a.bottom - a.top) * this.R(0.2, 0.6); return this.set('trepar', 60) }
    if (this.o.quiet) return this.set('dormir', 1e9)
    this.set('parado', this.R(2, 5))
  }

  private leap(p: Platform, off: number): void {
    const up = Math.max(60, this.y - p.y + 60)
    this.vy = -Math.sqrt(2 * GRAVITY * up)
    const t = -this.vy / GRAVITY + Math.sqrt((2 * Math.max(1, p.y - this.y + up)) / GRAVITY)
    this.vx = (p.x + off - this.x) / t
    this.dir = this.vx >= 0 ? 1 : -1
    this.on = null
    this.set('cair')
  }

  private land(y: number, on: string | null): void {
    const v = this.vy, k = this.k
    this.y = y
    this.vx = this.vy = 0
    this.on = on
    this.spring = clamp(v / 260, 1.5, 6)
    if (v > 500) for (let i = 0; i < 7; i++) this.parts.push({ k: 'po', x: this.x + this.R(-60, 60) * k, y: y - 3, vx: this.R(-70, 70), vy: this.R(-40, -8), t: 0, d: this.R(0.35, 0.7), s: this.R(3, 6) })
    if (v > 1500) this.set('tonto', 2.2)
    else this.set('aterra', 0.26)
  }

  /** voa em linha reta; true quando chega */
  private fly(x: number, y: number, step: number): boolean {
    const dx = x - this.x, dy = y - this.y, l = Math.hypot(dx, dy)
    if (l <= step) { this.x = x; this.y = y; return true }
    this.x += (dx / l) * step
    this.y += (dy / l) * step
    return false
  }

  step(dt: number): void {
    const { area: a, platforms } = this.world, k = this.k, S = this.o.size, move = PETS[this.o.pet].move
    this.now += dt
    this.T += dt
    const over = this.T > this.dur
    switch (this.state) {
      case 'andar': {
        const v = S * (move === 'anda' ? (this.run ? 2.7 : 0.72) : move === 'voa' ? (this.run ? 2.2 : 1.1) : this.run ? 1.7 : 0.8), d = this.tx - this.x
        if (Math.abs(d) <= v * dt) { this.x = this.tx; this.arrive() } else {
          this.x += Math.sign(d) * v * dt
          this.phase += (v * dt) / (S * (move === 'anda' ? (this.run ? 0.29 : 0.19) : 0.42))
        }
        break
      }
      case 'trepar': {
        const v = S * 0.62
        this.x = this.dir > 0 ? a.right - 110 * k : a.left + 110 * k
        this.y -= v * dt
        this.phase += (v * dt) / (S * 0.13)
        if (this.y < this.climbTo) { this.dir = this.dir > 0 ? -1 : 1; this.drop(this.dir * this.R(170, 460), -360) }
        break
      }
      case 'cair': {
        const before = this.y, m = S * 0.4
        this.vy += GRAVITY * dt
        this.x += this.vx * dt
        this.y += this.vy * dt
        if (this.x < a.left + m || this.x > a.right - m) { this.x = clamp(this.x, a.left + m, a.right - m); this.vx *= -0.45; this.dir = this.dir > 0 ? -1 : 1 }
        if (this.vy > 0) {
          const p = this.goal?.k === 'janela' || this.vy >= 1900 ? undefined : platforms.find((q) => before <= q.y + 3 && this.y >= q.y && this.x > seen(q)[0] + 6 && this.x < seen(q)[1] - 6)
          if (p) { this.off = this.x - p.x; this.land(p.y, p.id) } else if (this.y >= a.bottom) this.land(a.bottom, null)
        }
        break
      }
      case 'aspira': {
        const g = this.goal
        if (g?.k === 'janela' && this.T >= 0.45) {
          this.goal = null
          if (this.hands.rect(g.id)) this.hands.swallow(g.id, { x: this.x + this.dir * 50 * k, y: this.y - 102 * k }, this.dir)
          else { this.set('parado', 1); break }
        }
        if (over) { this.spring = 5; this.set('cheio', 2.2) }
        break
      }
      case 'sopra': {
        const g = this.goal
        if (g?.k === 'janela' && this.T > 0.6) {
          if (!this.hands.rect(g.id)) { this.goal = null; this.set('parado', 1); break }
          const done = this.T >= 2.3
          this.hands.ice(g.id, done ? 1 : (this.T - 0.6) / 1.7, done ? null : { x: this.x + this.dir * 118 * k, y: this.y - 128 * k })
          if (done) this.goal = null
        }
        if (over) this.choose()
        break
      }
      case 'busca': {
        const g = this.goal, r = g?.k === 'levar' ? this.hands.rect(g.id) : null
        if (g?.k !== 'levar' || !r || over) { this.drop(); break }
        const x = r.x + r.w / 2
        if (Math.abs(x - this.x) > 8) this.dir = x > this.x ? 1 : -1
        if (this.fly(x, r.y + 6, 340 * dt)) {
          const W = a.right - a.left, H = a.bottom - a.top
          const side = (d: number): number => clamp(r.x + d * this.R(0.22, 0.42) * W, a.left + 8, Math.max(a.left + 8, a.right - r.w - 8))
          const p = side(1), q = side(-1), low = Math.min(a.top + S * 1.2 + 10, a.bottom - 60)
          g.x = (Math.abs(p - r.x) > Math.abs(q - r.x) ? p : q) + r.w / 2
          g.y = clamp(a.top + H * this.R(0.15, 0.55), low, Math.max(low, a.bottom - r.h - 20)) + 6
          this.set('leva', 20)
        }
        break
      }
      case 'leva': {
        const g = this.goal, r = g?.k === 'levar' ? this.hands.rect(g.id) : null
        if (g?.k !== 'levar' || !r || over) { this.drop(); break }
        if (Math.abs(g.x - this.x) > 8) this.dir = g.x > this.x ? 1 : -1
        const there = this.fly(g.x, g.y, 230 * dt), x = this.x - r.w / 2
        if (!this.hands.move(g.id, x, this.y - 6 + (there ? 0 : Math.sin(this.T * 8) * 2.5))) { this.drop(); break }
        if (there) { this.goal = null; this.on = g.id; this.off = r.w / 2; this.y -= 6; this.set('feliz', 1.4) }
        break
      }
      case 'voar': {
        const g = this.goal, r = g?.k === 'empurrar' ? this.hands.rect(g.id) : null
        if (g?.k !== 'empurrar' || !r || over) { this.drop(); break }
        const x = g.d > 0 ? r.x - 146 * k : r.x + r.w + 146 * k, y = r.y + Math.min(r.h * 0.6, 150)
        this.dir = Math.hypot(x - this.x, y - this.y) > 60 ? (x > this.x ? 1 : -1) : g.d
        if (this.fly(x, y, 330 * dt)) { this.dir = g.d; this.set('empurra', 2.2) }
        break
      }
      case 'empurra': {
        const g = this.goal, r = g?.k === 'empurrar' ? this.hands.rect(g.id) : null
        // às arrancadas, e nunca para fora do ecrã
        const nx = r && g?.k === 'empurrar' ? clamp(r.x + Math.max(0, Math.sin(this.T * 9)) * 170 * dt * g.d, a.left + 8, Math.max(a.left + 8, a.right - r.w - 8)) : 0
        if (!r || over || (nx !== r.x && !this.hands.move(this.goalId(), nx, r.y))) { this.drop(-this.dir * 120, -200); break }
        this.x = this.dir > 0 ? nx - 146 * k : nx + r.w + 146 * k
        break
      }
      case 'salto': if (over) {
        const g = this.goal, p = g?.k === 'subir' ? platforms.find((x) => x.id === g.id) : undefined
        this.goal = null
        if (p && g?.k === 'subir') this.leap(p, clamp(g.off, 10, Math.max(10, p.w - 10)))
        else this.choose()
      }
        break
      case 'agarrado': {
        const d = Math.max(dt, 0.001)
        this.vx += ((this.mouse.x - this.x) / d - this.vx) * 0.3
        this.vy += ((this.mouse.y - this.hang) / d - this.vy) * 0.3
        this.x = this.mouse.x
        this.hang = this.mouse.y
        this.y = this.hang + 330 * k
        break
      }
      default: if (over) this.choose()
    }
    if (!AIR.includes(this.state)) this.stand()
    this.settle(dt)
  }

  private goalId(): string { return this.goal && 'id' in this.goal ? this.goal.id : '' }

  /** acompanha a janela em cima da qual está, ou cai se ela saiu */
  private stand(): void {
    if (!this.on) { this.y = this.world.area.bottom; return }
    const p = this.world.platforms.find((x) => x.id === this.on)
    // acabada de pousar pelo Grifo, a janela só entra na lista na leitura seguinte
    const r = p ?? (this.state === 'feliz' && this.T < 1.2 ? this.hands.rect(this.on) : null)
    if (!r) return this.drop()
    if (this.state === 'andar') this.off = this.x - r.x
    else this.x = r.x + this.off
    // a janela encolheu, ou outra tapou-lhe este bocado
    const [l, e] = p ? seen(p) : [r.x, r.x + r.w]
    if (this.x < l - 4 || this.x > e + 4) return this.drop()
    this.y = r.y
  }

  private settle(dt: number): void {
    const k = this.k
    this.spring += (-this.squash * 420 - this.spring * 20) * dt
    this.squash = clamp(this.squash + this.spring * dt, -0.18, 0.32)
    const lean = this.state === 'agarrado' ? clamp(-this.vx / 1600, -0.6, 0.6) : this.state === 'cair' ? clamp((this.vx * this.vy) / 3e6, -0.35, 0.35) : 0
    this.rot += (lean - this.rot) * (1 - Math.exp(-dt * 9))
    if (this.state === 'dormir' && this.rnd() < dt * 0.3) this.parts.push({ k: 'z', x: this.x + this.dir * 60 * k, y: this.y - 190 * k, vx: this.dir * 8, vy: -20, t: 0, d: 2.4, s: 15 })
    if (this.state === 'canta' && this.rnd() < dt * 4) this.parts.push({ k: 'n', x: this.x + this.dir * 60 * k, y: this.y - 200 * k, vx: this.dir * this.R(10, 30), vy: this.R(-40, -22), t: 0, d: 1.6, s: this.R(17, 25) })
    const near = this.world.game && !this.world.touch && Math.hypot(this.mouse.x - this.x, this.mouse.y - this.y + this.o.size / 2) < this.o.size
    this.alpha += ((near ? 0.18 : 1) - this.alpha) * Math.min(1, dt * 10)
    this.blink -= dt
    if (this.blink < 0) this.blink = this.R(2.5, 6)
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'c') p.vy += 520 * dt }
    this.parts = this.parts.filter((p) => p.t < p.d)
  }

  // ---- o rato e os pedidos de quem o tem

  /** posição do rato; over: está em cima do desenho */
  pointer(x: number, y: number, over: boolean): void {
    const d = Math.hypot(x - this.mouse.x, y - this.mouse.y)
    this.mouse = { x, y }
    if (!over || d > 400 || !['parado', 'andar', 'feliz', 'dormir', 'canta'].includes(this.state)) return
    this.stroke += d
    if (this.stroke > 110) { this.stroke = 0; if (this.state !== 'feliz') { this.goal = null; this.set('feliz', 1.7) } this.heart() }
  }
  grab(): void {
    if (this.state === 'aspira') return
    this.goal = null
    this.on = null
    this.vx = this.vy = 0
    this.hang = this.mouse.y
    this.set('agarrado')
  }
  release(): void {
    if (this.state !== 'agarrado') return
    this.vx = clamp(this.vx, -1500, 1500)
    this.vy = clamp(this.vy, -1500, 1200)
    this.y = Math.min(this.y, this.world.area.bottom - 1)
    this.set('cair')
  }
  /** um clique sem arrastar */
  poke(): void { if (this.act('feliz', 0.86)) this.heart() }
  private act(s: PetState, dur: number): boolean {
    if (!FREE.includes(this.state)) return false
    this.goal = null
    this.set(s, dur)
    return true
  }
  eat(): void { this.act('comer', 2.6) }
  bathe(): void { this.act('banho', 4) }
  /** uma conquista desbloqueada */
  celebrate(): void {
    if (!this.act('festa', 2.4) || this.o.calm) return
    const k = this.k
    for (let i = 0; i < 26; i++) this.parts.push({ k: 'c', x: this.x + this.R(-30, 30), y: this.y - 200 * k, vx: this.R(-90, 90), vy: this.R(-260, -90), t: 0, d: this.R(0.8, 1.4), s: this.R(0, 6), c: ['#ffc861', '#ff7d6b', '#7fe0cf', '#ffffff'][i % 4] })
  }
  private heart(): void { this.parts.push({ k: 'h', x: this.x + this.R(-70, 70) * this.k, y: this.y - 270 * this.k, vx: 0, vy: -30, t: 0, d: 1.2, s: this.R(14, 21) }) }

  // ---- o desenho

  private hop(): number { return Math.abs(Math.sin((this.phase * Math.PI) / 2)) }

  /** linha e coluna na folha do pet */
  private cell(): [number, number] {
    const T = this.T, f = Math.floor, id = this.o.pet, at = (seq: number[], fps: number): number => seq[f(T * fps) % seq.length]
    if (id === 'kitsu') {
      switch (this.state) {
        case 'andar': return [this.run ? KIT.correr : KIT.andar, f(this.phase) % 4]
        case 'trepar': return [KIT.trepar, f(this.phase) % 6]
        case 'cair': return [KIT.ar, this.vy < -260 ? 1 : this.vy < 260 ? 2 : 3]
        case 'salto': return [KIT.ar, 0]
        case 'aterra': return [KIT.ar, 4]
        case 'tonto': return [KIT.ar, T < 0.3 ? 4 : 5]
        case 'agarrado': return [KIT.agarrado, f(T * 7) % 6]
        case 'dormir': return [KIT.dormir, at([0, 0, 1, 1, 3, 1], 1.6)]
        case 'feliz': return [KIT.feliz, f(T * 7) % 6]
        case 'festa': return [KIT.feliz, at([1, 2, 3, 2], 8)]
        case 'comer': return [KIT.comer, Math.min(5, f(T * 3))]
        case 'banho': return [KIT.banho, f(T * 5) % 6]
        default: return [KIT.parado, this.blink < 0.9 ? 1 : 0]
      }
    }
    if (id === 'gelatina') {
      const p = (this.phase / 2) % 1
      switch (this.state) {
        case 'andar': return [GEL.saltar, p < 0.1 ? 0 : p < 0.42 ? 1 : p < 0.76 ? 2 : p < 0.9 ? 3 : 0]
        case 'aspira': return [GEL.aspirar, T < 0.22 ? 0 : T < 0.45 ? 1 : T < 1.52 ? 2 : 3]
        case 'cheio': return this.dur - T > 0.7 ? [GEL.aspirar, 3] : [GEL.ar, 3]
        case 'cair': return this.vy < 0 ? [GEL.saltar, this.vy < -260 ? 1 : 2] : [GEL.ar, 0]
        case 'salto': return [GEL.saltar, 0]
        case 'aterra': return [GEL.saltar, T < 0.14 ? 0 : 3]
        case 'tonto': return [GEL.ar, T < 0.35 ? 1 : 2]
        case 'agarrado': return [GEL.agarrado, f(T * 7) % 4]
        case 'dormir': return [GEL.dormir, at([1, 1, 3, 3, 5, 5], 1.4)]
        case 'feliz': case 'festa': return [GEL.ar, 3]
        case 'comer': return T < 0.5 ? [GEL.aspirar, 0] : T < 0.95 ? [GEL.aspirar, 1] : T < 2 ? [GEL.aspirar, 3] : [GEL.ar, 3]
        case 'banho': return [GEL.banho, f(T * 5) % 6]
        default: return [GEL.parado, this.blink < 0.18 ? 2 : 0]
      }
    }
    // linha 2: andar (a Sombra voa); linha 3: o que cada um tem de seu
    const shadow = id === 'sombra', wings: [number, number] = [shadow ? 2 : 3, at([0, 1, 2, 1], 10)]
    switch (this.state) {
      case 'andar': return shadow || (this.run && id === 'fenix') ? wings : [this.run && id === 'ouro' ? 3 : 2, f(this.phase) % 4]
      case 'voar': case 'busca': case 'leva': return wings
      case 'empurra': return [3, f(T * 6) % 4]
      case 'sopra': return [3, T < 0.6 ? 0 : T < 0.8 ? 1 : T < 2.3 ? 2 : 3]
      case 'canta': return f(T * 3) % 4 === 3 ? [0, 0] : [5, 2]
      case 'cair': return shadow || id === 'fenix' ? (this.vy < -200 ? wings : [5, 1]) : [5, 1 + (f(T * 9) % 2)]
      case 'salto': return [5, 0]
      case 'aterra': return [5, shadow && T < 0.16 ? 2 : 0]
      case 'tonto': return [5, T < 0.4 ? (shadow ? 2 : 0) : 3]
      case 'agarrado': return [4, f(T * 7) % 4]
      case 'dormir': return [1, f(T * 0.8) % 2]
      case 'feliz': case 'festa': return [0, 2]
      case 'comer': return [0, T < 0.7 ? 0 : T < 2.2 ? 3 : 2]
      case 'banho': return [1, (f(T * 2.5) % 2) + 2]
      default: return [0, this.blink < 0.18 ? 1 : 0]
    }
  }

  frame(): PetFrame {
    const [row, col] = this.cell(), k = this.k, s = this.state, id = this.o.pet, T = this.T
    const flying = s === 'andar' && (id === 'sombra' || (id === 'fenix' && this.run))
    const breath = s === 'parado' || s === 'dormir' ? Math.sin(this.now * (s === 'dormir' ? 1.7 : 2.6)) * 0.012 : 0
    const full = s === 'cheio' ? 1 + 0.12 * clamp((this.dur - T) * 2, 0, 1) : s === 'aspira' ? 1 + 0.06 * Math.sin(T * 40) : 1
    const up = s === 'canta' ? Math.abs(Math.sin(T * 5)) * 10
      : s === 'festa' || (s === 'feliz' && id !== 'kitsu') ? Math.abs(Math.sin(T * 8)) * 34
        : flying ? (60 + Math.sin(this.now * 5) * 10) * Math.min(1, T * 3, Math.abs(this.tx - this.x) / 40)
          : s === 'andar' && PETS[id].move === 'salta' ? this.hop() * 95 : 0
    const hanging = s === 'agarrado'
    return {
      pet: id, row, col, x: this.x, y: hanging ? this.hang : this.y - up * k, dir: this.dir, scale: k,
      sx: hanging ? 1 : (1 + this.squash * 0.6) * full, sy: hanging ? 1 : (1 - this.squash + breath) * full, rot: this.rot, alpha: this.alpha,
      hang: hanging ? PETS[id].grip : null,
      shadow: this.on || hanging || s === 'trepar' ? null : Math.max(0, this.world.area.bottom - this.y),
      snack: s === 'comer' && id !== 'kitsu' && T < 0.95 ? Math.min(1, T / 0.85) : null,
      parts: this.parts
    }
  }
}
