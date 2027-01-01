interface Point { x: number; y: number }
/** arrasta: passou a vir com o rato; largou: acabou o arrasto; clique: carregou e largou no mesmo sítio */
export type GripEvent = 'arrasta' | 'largou' | 'clique'

const DRAG = 4
/** um aviso da janela do pet pode chegar este tempo depois do clique, com o PC ocupado */
const LATE_MS = 1500

/**
 * A mão no pet. O botão do rato lê-se aqui a cada quadro, sem esperar pelo aviso da janela do pet:
 * com o PC ocupado esse aviso chega tarde, já com o rato fora dele. O aviso fica para quando o
 * Windows não diz como está o botão (uma janela de administrador à frente).
 */
export class Grip {
  held = false
  private dragging = false
  private from: Point = { x: 0, y: 0 }
  /** o botão já se viu em baixo desde que se agarrou */
  private down = false
  private before = false
  private taken = -Infinity
  /** o rato está no pet, e a janela do pet é a que apanha o clique */
  private ready: Point | null = null
  private lastReady: Point | null = null
  private readyAt = -Infinity

  /** no fim de cada quadro: onde está o rato, se um clique agora for do pet; senão null */
  aim(at: Point | null, now: number): void {
    this.ready = at
    if (at) { this.lastReady = at; this.readyAt = now }
  }
  /** no início de cada quadro. main: o botão principal está em baixo; any: um qualquer */
  look(cur: Point, main: boolean, any: boolean, now: number): GripEvent | null {
    if (!this.held && main && !this.before && this.ready) { this.begin(this.ready); this.taken = now }
    this.before = main
    if (!this.held) return null
    if (any) this.down = true
    if (this.down && !any) return this.end()
    if (this.dragging || Math.hypot(cur.x - this.from.x, cur.y - this.from.y) <= DRAG) return null
    this.dragging = true
    return 'arrasta'
  }
  /** a janela do pet diz que carregaram nela */
  pressed(now: number): void {
    if (this.held || now - this.taken < LATE_MS || !this.lastReady || now - this.readyAt > LATE_MS) return
    this.begin(this.lastReady)
  }
  /** a janela do pet diz que largaram; com o botão em baixo, o aviso é de um clique anterior */
  released(any: boolean): GripEvent | null { return this.held && !any ? this.end() : null }
  reset(): void {
    this.held = this.dragging = this.down = this.before = false
    this.ready = this.lastReady = null
    this.taken = this.readyAt = -Infinity
  }

  private begin(from: Point): void { this.held = true; this.dragging = this.down = false; this.from = from }
  private end(): GripEvent {
    const was = this.dragging
    this.held = this.dragging = this.down = false
    return was ? 'largou' : 'clique'
  }
}
