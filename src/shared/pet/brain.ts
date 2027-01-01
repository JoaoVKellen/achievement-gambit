import { CHORES, type Chore } from './house'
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
/** A casa do pet, no perfil: anda lá dentro e vai à cama, à taça, à banheira e à bola. */
export interface PetHome {
  left: number
  right: number
  top: number
  floor: number
  /** onde assenta os pés (dormir e banho) ou o que tem ao lado (comer e brincar) */
  spots: Record<Chore, { x: number; y: number }>
  /** está à vista: só então lá vai sozinho */
  near: boolean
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
  /** só no perfil */
  home?: PetHome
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

export interface Particle { k: 'z' | 'po' | 'h' | 'n' | 'c' | 'b' | 'm'; x: number; y: number; vx: number; vy: number; t: number; d: number; s: number; c?: string }
/** O que a janela do pet desenha. x e y são do ecrã. */
export interface PetFrame {
  pet: PetId
  row: number
  col: number
  x: number
  y: number
  dir: 1 | -1
  scale: number
  /** ampliação do desenho deste pet, para todos parecerem do mesmo tamanho */
  fit: number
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
  /** o que está a fazer em casa */
  chore: Chore | null
  /** está em casa, ou a meio de um salto lá dentro ou para lá */
  home: boolean
  /** a parte da frente da banheira tapa-o */
  tub: boolean
}

/** altura do pet sentado no desenho */
export const SIT = 268
const GRAVITY = 2100
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v))
const FREE: PetState[] = ['parado', 'andar', 'dormir', 'feliz', 'festa', 'canta', 'comer', 'banho', 'aterra', 'tonto', 'cheio']
const NAUGHTY: PetState[] = ['aspira', 'sopra', 'voar', 'empurra', 'busca', 'leva']
const AIR: PetState[] = ['cair', 'trepar', 'agarrado', 'voar', 'empurra', 'busca', 'leva']

type Goal = { k: 'subir'; id: string; off: number } | { k: 'parede'; d: 1 | -1 } | { k: 'janela'; id: string } | { k: 'empurrar'; id: string; d: 1 | -1 } | { k: 'levar'; id: string; x: number; y: number } | { k: 'casa'; z: Chore; run: boolean }

/** o chão da casa, como sítio onde se pode estar */
const HOME = 'casa'
/** o chão de tudo, como destino de um salto */
const GROUND = 'chao'
/** dentro da cama ou da banheira; comer e brincar faz-se de pé, ao lado */
const onTop = (z: Chore): boolean => z === 'dormir' || z === 'banho'
const DO: Record<Chore, { state: PetState; time: [number, number] }> = {
  dormir: { state: 'dormir', time: [14, 26] }, comer: { state: 'comer', time: [6, 7.5] }, banho: { state: 'banho', time: [7, 9] }, brincar: { state: 'feliz', time: [5, 7] }
}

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
  private hover = false
  private chore: Chore | null = null
  /** o que faz em casa, a começar pelo que não faz há mais tempo */
  private turns: Chore[] = [...CHORES]
  /** em cima da cama ou dentro da banheira */
  private perch: Chore | null = null
  /** a meio de um salto: só pousa aqui, e em cima disto */
  private only: string | null = null
  private hopTo: Chore | null = null
  /** a sair da banheira */
  private leaving = false

  constructor(private o: PetOptions, private world: PetWorld, private hands: PetHands, private rnd: () => number = Math.random) {
    this.nextMischief = o.every
    this.x = (world.area.left + world.area.right) / 2
    this.y = world.area.top
    const h = world.home
    // se a casa estiver à vista, é lá que o encontram
    if (h?.near) { this.on = HOME; this.x = (h.left + h.right) / 2; this.off = this.x - h.left; this.y = h.floor; this.set('parado', 0.8) }
  }

  private get k(): number { return this.o.size / SIT }
  private R(a: number, b: number): number { return a + this.rnd() * (b - a) }
  private pick<T>(l: T[]): T | undefined { return l[Math.floor(this.rnd() * l.length)] }
  private set(s: PetState, dur = 1, chore: Chore | null = null): void { this.state = s; this.T = 0; this.dur = dur; this.chore = chore }
  private drop(vx = 0, vy = 0): void { this.goal = null; this.on = this.perch = this.only = this.hopTo = null; this.leaving = false; this.vx = vx; this.vy = vy; this.set('cair') }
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
    const a = this.world.area, h = this.on === HOME ? this.world.home : undefined, m = this.o.size * 0.4
    this.tx = h ? clamp(x, h.left + m, h.right - m) : clamp(x, a.left + 40, a.right - 40)
    this.run = run
    this.dir = this.tx > this.x ? 1 : -1
    this.set('andar', 40)
  }

  /** acabou o que estava a fazer: escolhe outra coisa */
  private choose(): void {
    const { area: a, platforms } = this.world, W = a.right - a.left
    // sossegado só não as faz sozinho: a que lhe pediram acaba-se
    if (this.goal?.k === 'janela') {
      const r = this.hands.rect(this.goal.id)
      if (r) return this.walkToWindow(r)
    }
    if (this.goal?.k === 'casa') return this.toChore(this.goal.z, this.goal.run)
    this.goal = null
    if (this.on === HOME && this.world.home) return this.atHome(this.world.home)
    if (this.o.quiet) {
      if (this.on || this.x < a.left + 130 || this.x > a.right - 130) return this.set('dormir', 1e9)
      return this.walk(this.x < a.left + W / 2 ? a.left + 90 : a.right - 90, false)
    }
    if (this.o.calm) return this.set('parado', 6)
    if (this.now >= this.nextMischief && this.mischief()) return
    if (this.world.home?.near && this.rnd() < 0.3) return this.toChore(this.wish())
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

  // ---- a casa

  /** o que lhe apetece fazer em casa: um dos dois que não faz há mais tempo */
  private wish(): Chore { return this.pick(this.turns.slice(0, 2)) as Chore }
  /** vai à cama, à taça, à banheira ou à bola, de onde estiver */
  private toChore(z: Chore, run = false): void {
    const h = this.world.home
    if (!h) { this.goal = null; return this.set('parado', 1) }
    if (this.perch === z) return this.begin(z)
    this.goal = { k: 'casa', z, run }
    if (this.on !== HOME) { this.dir = (h.left + h.right) / 2 > this.x ? 1 : -1; return this.set('salto', 0.32) }
    if (this.perch) return this.hopDown(h)
    this.walk(this.beside(h, z), run)
  }
  /** onde se põe de pé para subir à cama ou à banheira, ou para comer e brincar */
  private beside(h: PetHome, z: Chore): number {
    const s = h.spots[z], S = this.o.size
    if (onTop(z)) return s.x + (this.x < s.x ? -1 : 1) * S * 0.55
    return s.x + (s.x - S * 0.75 < h.left + S * 0.4 ? 1 : -1) * S * 0.72
  }
  private begin(z: Chore): void {
    const { state, time } = DO[z]
    this.goal = null
    this.turns = [...this.turns.filter((c) => c !== z), z]
    this.set(state, this.R(...time), z)
  }
  /** sai da cama ou da banheira para o chão da casa, para o lado que tiver espaço */
  private hopDown(h: PetHome): void {
    const S = this.o.size, d = this.x + S > h.right - S * 0.4 ? -1 : this.x - S < h.left + S * 0.4 ? 1 : this.rnd() < 0.5 ? 1 : -1
    this.leapTo(this.x + d * S * 0.85, h.floor, HOME)
  }
  /** acabou o que fazia em casa */
  private atHome(h: PetHome): void {
    if (this.o.calm) return this.set('parado', 6)
    if (this.perch) return this.hopDown(h)
    const S = this.o.size, r = this.rnd()
    if (r < 0.22) return this.set('parado', this.R(2, 5))
    if (r < 0.58) return this.toChore(this.wish())
    if (r < 0.7) return this.walk(this.R(h.left + S * 0.5, h.right - S * 0.5), false)
    // sai a passear: para um dos blocos mais perto, sem ser o telhado da casa, ou para o chão da página
    const far = (p: Platform): number => Math.hypot(clamp(this.x, seen(p)[0], seen(p)[1]) - this.x, p.y - this.y)
    const p = this.pick(this.world.platforms.filter((q) => !(q.y > h.top - 4 && q.y < h.floor && q.x < h.right && q.x + q.w > h.left)).sort((p, q) => far(p) - far(q)).slice(0, 4))
    if (!p) { const a = this.world.area; return this.leapTo(clamp(this.x + this.R(-160, 160), a.left + S, a.right - S), a.bottom, GROUND) }
    const [l, e] = seen(p)
    this.leapTo(this.R(l + (e - l) * 0.2, l + (e - l) * 0.8), p.y, p.id)
  }
  /** em que sítio está quem cai dentro de casa */
  private spotAt(h: PetHome): Chore | null { return CHORES.find((z) => Math.abs(h.spots[z].x - this.x) < this.o.size * 0.5) ?? null }
  get atHomeNow(): boolean { return this.on === HOME }

  /** Chamado para a cama, a taça, a banheira ou a bola. */
  call(z: Chore): void {
    const h = this.world.home
    if (!h || this.state === 'agarrado') return
    if (this.o.calm) {
      // com o movimento reduzido aparece lá, sem andar nem saltar
      if (!onTop(z)) { this.x = this.beside(h, z); this.dir = h.spots[z].x > this.x ? 1 : -1 }
      this.goal = null
      this.on = HOME
      this.off = this.x - h.left
      this.perch = onTop(z) ? z : null
      return this.begin(z)
    }
    if (this.chore === z) { this.T = 0; return }
    if (this.state === 'trepar') this.drop()
    if (FREE.includes(this.state)) this.toChore(z, true)
    else this.goal = { k: 'casa', z, run: true }
  }

  private arrive(): void {
    const g = this.goal, a = this.world.area, home = this.world.home
    if (g?.k === 'casa' && home && this.on === HOME) {
      const s = home.spots[g.z]
      if (onTop(g.z)) { this.hopTo = g.z; return this.leapTo(s.x, s.y, HOME) }
      this.dir = s.x > this.x ? 1 : -1
      return this.begin(g.z)
    }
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

  private leapTo(x: number, y: number, only: string | null): void {
    const up = Math.max(60, this.y - y + 60)
    this.vy = -Math.sqrt(2 * GRAVITY * up)
    const t = -this.vy / GRAVITY + Math.sqrt((2 * Math.max(1, y - this.y + up)) / GRAVITY)
    this.vx = (x - this.x) / t
    this.dir = this.vx >= 0 ? 1 : -1
    this.leaving = this.perch === 'banho'
    this.on = this.perch = null
    this.only = only
    this.set('cair')
  }

  /** onde pousa quem vai a cair; before: a altura dos pés no passo anterior */
  private landing(before: number): { id: string; x: number; y: number } | undefined {
    const h = this.world.home, hit = (y: number): boolean => before <= y + 3 && this.y >= y
    if (this.only === HOME) {
      if (!h) return undefined
      const y = this.hopTo ? h.spots[this.hopTo].y : h.floor
      return hit(y) ? { id: HOME, x: h.left, y } : undefined
    }
    const p = this.goal?.k === 'janela' || (this.only === null && this.vy >= 1900) ? undefined
      : this.world.platforms.find((q) => (this.only === null || q.id === this.only) && hit(q.y) && this.x > seen(q)[0] + 6 && this.x < seen(q)[1] - 6)
    if (!h || this.only !== null || this.x < h.left + 10 || this.x > h.right - 10) return p
    // largado dentro de casa: em cima da cama ou da banheira fica lá
    const z = this.spotAt(h), top = z && onTop(z) && before <= h.spots[z].y + 3 ? z : null, y = top ? h.spots[top].y : h.floor
    if (!hit(y) || (p && p.y <= y)) return p
    if (z) this.goal = { k: 'casa', z, run: false }
    this.hopTo = top
    return { id: HOME, x: h.left, y }
  }

  private land(y: number, on: string | null): void {
    const v = this.vy, k = this.k, meant = this.only !== null, z = on === HOME ? this.hopTo : null
    this.y = y
    this.vx = this.vy = 0
    this.on = on
    this.only = this.hopTo = null
    this.leaving = false
    this.perch = z
    this.spring = clamp(v / 260, 1.5, 6)
    if (v > 500) for (let i = 0; i < 7; i++) this.parts.push({ k: 'po', x: this.x + this.R(-60, 60) * k, y: y - 3, vx: this.R(-70, 70), vy: this.R(-40, -8), t: 0, d: this.R(0.35, 0.7), s: this.R(3, 6) })
    const g = this.goal
    // chamado para outro sítio a meio do salto: segue para lá
    if (z && g?.k === 'casa' && g.z !== z) this.toChore(g.z, g.run)
    else if (z) this.begin(z)
    else if (v > 1500 && !meant) this.set('tonto', 2.2)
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
    // com o rato em cima espera quieto, para se deixar agarrar
    if (this.hover && this.state === 'andar' && this.goal?.k !== 'janela' && this.goal?.k !== 'casa') { this.goal = null; this.set('parado', 1) }
    if (this.hover && this.state === 'parado') this.T = Math.min(this.T, this.dur - 0.5)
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
        this.x = this.dir > 0 ? a.right - 92 * k : a.left + 92 * k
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
          const p = this.landing(before)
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
        const g = this.goal, p = g?.k === 'subir' ? platforms.find((x) => x.id === g.id) : undefined, h = this.world.home
        // o que ia fazer em casa fica para quando lá chegar
        if (g?.k === 'casa' && h) { this.leapTo(clamp(this.x, h.left + S * 0.6, h.right - S * 0.6), h.floor, HOME); break }
        this.goal = null
        if (p && g?.k === 'subir') this.leapTo(p.x + clamp(g.off, 10, Math.max(10, p.w - 10)), p.y, null)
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
    if (this.on === HOME) {
      const h = this.world.home, s = h && this.perch ? h.spots[this.perch] : null, m = this.o.size * 0.4
      if (!h) return this.drop()
      if (s) { this.x = s.x; this.y = s.y; this.off = s.x - h.left; return }
      if (this.state === 'andar') this.off = this.x - h.left
      this.x = clamp(h.left + this.off, h.left + m, Math.max(h.left + m, h.right - m))
      this.y = h.floor
      return
    }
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
    const S = this.o.size
    if (this.chore === 'banho' && this.rnd() < dt * 6) this.parts.push({ k: 'b', x: this.x + this.R(-0.6, 0.6) * S, y: this.y - this.R(0.45, 0.8) * S, vx: this.R(-10, 10), vy: this.R(-40, -18), t: 0, d: 1.7, s: this.R(2, 4.9) })
    if (this.chore === 'comer' && this.T % 1.6 > 0.5 && this.rnd() < dt * 5) this.parts.push({ k: 'm', x: this.x + this.dir * S * 0.4, y: this.y - S * 0.3, vx: this.R(-30, 30), vy: this.R(-60, -20), t: 0, d: 0.7, s: 4 })
    if (this.chore === 'brincar' && this.rnd() < dt * 1.2) this.heart()
    const near = this.world.game && !this.world.touch && Math.hypot(this.mouse.x - this.x, this.mouse.y - this.y + this.o.size / 2) < this.o.size
    this.alpha += ((near ? 0.18 : 1) - this.alpha) * Math.min(1, dt * 10)
    this.blink -= dt
    if (this.blink < 0) this.blink = this.R(2.5, 6)
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'c' || p.k === 'm') p.vy += (p.k === 'c' ? 520 : 260) * dt }
    this.parts = this.parts.filter((p) => p.t < p.d)
  }

  // ---- o rato e os pedidos de quem o tem

  /** posição do rato; over: está em cima do desenho */
  pointer(x: number, y: number, over: boolean): void {
    const d = Math.hypot(x - this.mouse.x, y - this.mouse.y)
    this.mouse = { x, y }
    this.hover = over
    if (!over || d > 400 || this.goal?.k === 'casa' || !['parado', 'andar', 'feliz', 'dormir', 'canta'].includes(this.state)) return
    this.stroke += d
    if (this.stroke > 110) { this.stroke = 0; if (this.state !== 'feliz') { this.goal = null; this.set('feliz', 1.7) } this.heart() }
  }
  /** o rato está em cima do corpo? Uma forma simples, com um pouco de folga, para não depender do desenho */
  touches(x: number, y: number): boolean {
    const f = this.frame(), S = this.o.size, low = this.state === 'dormir'
    if (f.hang !== null) return false
    return ((x - f.x) / (S * (low ? 0.48 : 0.42))) ** 2 + ((y - f.y + S * (low ? 0.32 : 0.5)) / (S * (low ? 0.36 : 0.54))) ** 2 <= 1
  }
  grab(): void {
    if (this.state === 'aspira') return
    this.goal = null
    this.on = this.perch = this.only = this.hopTo = null
    this.leaving = false
    this.vx = this.vy = 0
    this.hang = this.mouse.y
    this.set('agarrado')
  }
  release(): void {
    if (this.state !== 'agarrado') return
    this.vx = clamp(this.vx, -1500, 1500)
    this.vy = clamp(this.vy, -1500, 1200)
    this.y = Math.min(this.y, this.world.area.bottom - 1)
    const h = this.world.home
    // largado com os pés um pouco abaixo do chão da casa: é lá que fica
    if (h && this.x > h.left + 10 && this.x < h.right - 10 && this.y > h.floor && this.y < h.floor + this.o.size * 0.6) this.y = h.floor - 1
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
    // só da Gelatina: linha 2, saltar; linha 3, aspirar
    if (id === 'gelatina') {
      const p = (this.phase / 2) % 1
      switch (this.state) {
        case 'andar': return [2, p < 0.1 ? 0 : p < 0.42 ? 1 : p < 0.76 ? 2 : p < 0.9 ? 3 : 0]
        case 'aspira': return [3, T < 0.22 ? 0 : T < 0.45 ? 1 : T < 1.52 ? 2 : 3]
        case 'cheio': return this.dur - T > 0.7 ? [3, 3] : [0, 2]
        case 'cair': return this.vy < 0 ? [2, this.vy < -260 ? 1 : 2] : [5, 1]
        case 'salto': return [2, 0]
        case 'aterra': return [2, T < 0.14 ? 0 : 3]
      }
    }
    // linha 2: andar (a Sombra voa); linha 3: o que cada um tem de seu; 6 e 7: trepar (só o Kitsu)
    const shadow = id === 'sombra', wings: [number, number] = [shadow ? 2 : 3, at([0, 1, 2, 1], 10)], climb = f(this.phase) % 8
    switch (this.state) {
      case 'andar': return shadow || (this.run && id === 'fenix') ? wings : [this.run && (id === 'ouro' || id === 'kitsu') ? 3 : 2, f(this.phase) % 4]
      case 'voar': case 'busca': case 'leva': return wings
      case 'empurra': return [3, f(T * 6) % 4]
      case 'sopra': return [3, T < 0.6 ? 0 : T < 0.8 ? 1 : T < 2.3 ? 2 : 3]
      case 'canta': return f(T * 3) % 4 === 3 ? [0, 0] : [5, 2]
      case 'trepar': return [6 + (climb >> 2), climb % 4]
      case 'cair': return id === 'kitsu' ? [5, this.vy < 0 ? 1 : 2] : shadow || id === 'fenix' ? (this.vy < -200 ? wings : [5, 1]) : [5, 1 + (f(T * 9) % 2)]
      case 'salto': return [5, 0]
      case 'aterra': return [5, shadow && T < 0.16 ? 2 : 0]
      case 'tonto': return [5, T < 0.4 ? (shadow ? 2 : 0) : 3]
      case 'agarrado': return [4, f(T * 7) % 4]
      case 'dormir': return [1, f(T * 0.8) % 2]
      case 'feliz': case 'festa': return [0, 2]
      case 'comer': if (this.chore) return [0, T % 1.6 < 0.5 ? 0 : 3]
        return [0, T < 0.7 ? 0 : T < 2.2 ? 3 : 2]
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
      : s === 'festa' || s === 'feliz' ? Math.abs(Math.sin(T * 8)) * 34
        : flying ? (60 + Math.sin(this.now * 5) * 10) * Math.min(1, T * 3, Math.abs(this.tx - this.x) / 40)
          : s === 'andar' && PETS[id].move === 'salta' ? this.hop() * 95 : 0
    const hanging = s === 'agarrado'
    return {
      pet: id, row, col, x: this.x, y: hanging ? this.hang : this.y - up * k, dir: this.dir, scale: k, fit: PETS[id].fit,
      sx: hanging ? 1 : (1 + this.squash * 0.6) * full, sy: hanging ? 1 : (1 - this.squash + breath) * full, rot: this.rot, alpha: this.alpha,
      hang: hanging ? PETS[id].grip : null,
      shadow: this.on === HOME && !this.perch ? 0 : this.on || hanging || s === 'trepar' ? null : Math.max(0, this.world.area.bottom - this.y),
      snack: s === 'comer' && !this.chore && T < 0.95 ? Math.min(1, T / 0.85) : null,
      parts: this.parts,
      chore: this.chore,
      home: this.on === HOME || this.only === HOME,
      // ao entrar e ao sair, só quando os pés já estão abaixo da borda
      tub: this.perch === 'banho' || (this.hopTo === 'banho' && this.vy > 0) || (this.leaving && this.vy < -250)
    }
  }
}
