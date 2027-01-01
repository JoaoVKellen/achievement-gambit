import { useMemo, useRef, useState } from 'react'

const MAX_STEPS = 60
/** pausa que separa dois gestos no mesmo cursor */
const PAUSE_MS = 700
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Fotografias de antes de cada mudança, para voltar atrás. */
export class History<T> {
  private steps: T[] = []
  private undone: T[] = []
  private last = { key: null as string | null, at: 0 }
  private busy = false
  /** now: como está antes de mudar; key: o que se está a arrastar, ou null numa escolha de um só toque */
  note(now: T, key: string | null, at: number): void {
    const goes = this.busy || (key !== null && key === this.last.key && at - this.last.at < PAUSE_MS)
    this.last = { key, at }
    // um toque pode mudar duas coisas (o tema e o banner): conta uma vez
    this.busy = true
    queueMicrotask(() => { this.busy = false })
    this.undone = []
    if (goes || (this.steps.length > 0 && same(this.steps[this.steps.length - 1], now))) return
    this.steps = [...this.steps.slice(1 - MAX_STEPS), now]
  }
  can(now: T): boolean { return this.steps.some((s) => !same(s, now)) }
  canRedo(now: T): boolean { return this.undone.some((s) => !same(s, now)) }
  /** a fotografia mais recente que é diferente de agora */
  back(now: T): T | null { return this.go(this.steps, this.undone, now) }
  /** o que se anulou por último */
  forward(now: T): T | null { return this.go(this.undone, this.steps, now) }
  private go(from: T[], to: T[], now: T): T | null {
    this.last = { key: null, at: 0 }
    for (;;) {
      const s = from.pop()
      if (s === undefined) return null
      if (same(s, now)) continue
      to.push(now)
      return s
    }
  }
  clear(): void { this.steps = []; this.undone = []; this.last = { key: null, at: 0 } }
}

export interface Undo<T> { can: boolean; canRedo: boolean; note: (key?: string | null) => void; back: () => T | null; forward: () => T | null; clear: () => void }
/** O mesmo, num ecrã: now é como está agora. */
export function useUndo<T>(now: T): Undo<T> {
  const h = useMemo(() => new History<T>(), [])
  const [, draw] = useState(0)
  const latest = useRef(now)
  latest.current = now
  return {
    can: h.can(now),
    canRedo: h.canRedo(now),
    note: (key = null) => { h.note(latest.current, key, Date.now()); draw((n) => n + 1) },
    back: () => { const s = h.back(latest.current); draw((n) => n + 1); return s },
    forward: () => { const s = h.forward(latest.current); draw((n) => n + 1); return s },
    clear: () => { h.clear(); draw((n) => n + 1) }
  }
}
