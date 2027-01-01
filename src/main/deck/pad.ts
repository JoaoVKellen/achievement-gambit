import { closeSync, constants, openSync, readFileSync, readSync } from 'node:fs'
import { DEFAULT_PAD_COMBO, type PadButton, type PadCombo } from '../../shared/padCombo'

/**
 * Os botões do comando com um jogo à frente. No Modo de Jogo não há atalhos globais, por isso lê-se o
 * comando diretamente do Linux (evdev). Só interessa a combinação escolhida em Definições; o jogo também a recebe.
 */

const EV_SYN = 0
/** o Linux perdeu botões pelo caminho */
const SYN_DROPPED = 3
const EV_KEY = 1
export const BTN_SOUTH = 0x130
export const BTN_VIEW = 0x13a
export const BTN_MENU = 0x13b
/** os mesmos nomes que o Linux dá aos botões do comando que a Steam mostra aos jogos */
const CODES: Record<PadButton, number> = {
  a: BTN_SOUTH, b: 0x131, x: 0x133, y: 0x134, l1: 0x136, r1: 0x137, view: BTN_VIEW, menu: BTN_MENU, l3: 0x13d, r3: 0x13e
}
/** struct input_event em 64 bits: 16 bytes de hora, tipo, código, valor */
const EVENT_SIZE = 24

const POLL_MS = 40
const RESCAN_MS = 3000
/** a Steam pode mostrar o mesmo comando duas vezes: dois toques seguidos contam como um */
const DEBOUNCE_MS = 500
/** manter a combinação carregada este tempo é outro pedido: trocar entre o jogo e o Ourox */
export const HOLD_MS = 900

/** Um código está no mapa de teclas do /proc/bus/input/devices (palavras de 64 bits, a última é a primeira). */
export function hasKey(bitmap: string, code: number): boolean {
  const words = bitmap.trim().split(/\s+/).reverse()
  const word = words[Math.floor(code / 64)]
  return !!word && ((BigInt(`0x${word}`) >> BigInt(code % 64)) & 1n) === 1n
}

/** Os /dev/input/event* que são comandos de jogo. */
export function gamepadEvents(devices: string): string[] {
  const out: string[] = []
  for (const block of devices.split(/\n\s*\n/)) {
    const keys = /^B: KEY=(.+)$/m.exec(block)?.[1]
    const event = /^H: Handlers=.*\b(event\d+)\b/m.exec(block)?.[1]
    if (keys && event && hasKey(keys, BTN_SOUTH) && hasKey(keys, BTN_VIEW) && hasKey(keys, BTN_MENU)) out.push(`/dev/input/${event}`)
  }
  return out
}

/** Segue os botões de um comando e diz quando a combinação acabou de ficar completa. */
export class ComboTracker {
  private held = new Set<number>()
  /** a combinação está carregada neste momento */
  on = false

  constructor(private combo: () => PadCombo = () => DEFAULT_PAD_COMBO) {}

  push(buf: Buffer, length: number): boolean {
    let fired = false
    for (let at = 0; at + EVENT_SIZE <= length; at += EVENT_SIZE) {
      const type = buf.readUInt16LE(at + 16)
      const code = buf.readUInt16LE(at + 18)
      // não se sabe o que ficou carregado: começa de novo, senão um botão ficava preso
      if (type === EV_SYN && code === SYN_DROPPED) { this.held.clear(); this.on = false }
      if (type !== EV_KEY) continue
      if (buf.readInt32LE(at + 20) === 0) this.held.delete(code)
      else this.held.add(code)
      const on = this.combo().every((b) => this.held.has(CODES[b]))
      if (on && !this.on) fired = true
      this.on = on
    }
    return fired
  }
}

export interface PadIo {
  devices(): string
  open(path: string): number
  /** bytes lidos; 0 sem nada novo; lança se o comando foi desligado */
  read(fd: number, buf: Buffer): number
  close(fd: number): void
}

export const nodePadIo: PadIo = {
  devices: () => readFileSync('/proc/bus/input/devices', 'utf8'),
  // sem bloquear: uma leitura à espera prendia uma das poucas linhas de trabalho do Node
  open: (path) => openSync(path, constants.O_RDONLY | constants.O_NONBLOCK),
  read(fd, buf) {
    try {
      return readSync(fd, buf, 0, buf.length, null)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'EAGAIN') return 0
      throw e
    }
  },
  close: (fd) => closeSync(fd)
}

/** Chama `onCombo` quando se carrega na combinação (View + Menu, se não se escolher outra), em qualquer comando ligado. Devolve quem o pára. */
export function watchPadCombo(onCombo: () => void, opts: { combo?: () => PadCombo; onHold?: () => void; io?: PadIo; now?: () => number; log?: (m: string) => void } = {}): () => void {
  const io = opts.io ?? nodePadIo
  const now = opts.now ?? Date.now
  const open = new Map<string, { fd: number; combo: ComboTracker }>()
  const denied = new Set<string>()
  const buf = Buffer.alloc(EVENT_SIZE * 64)
  let scannedAt = Number.NEGATIVE_INFINITY
  let firedAt = Number.NEGATIVE_INFINITY
  let heldFrom: number | null = null

  const drop = (path: string): void => {
    const d = open.get(path)
    open.delete(path)
    if (d) try { io.close(d.fd) } catch { /* já fechado */ }
  }
  const scan = (): void => {
    let paths: string[]
    try { paths = gamepadEvents(io.devices()) } catch { return }
    for (const p of [...open.keys()]) if (!paths.includes(p)) drop(p)
    for (const p of paths) {
      if (open.has(p)) continue
      try {
        open.set(p, { fd: io.open(p), combo: new ComboTracker(opts.combo) })
        denied.delete(p)
        opts.log?.(`Comando a ser lido: ${p}`)
      } catch (e) {
        if (!denied.has(p)) opts.log?.(`Comando sem acesso (${p}): ${String(e)}`)
        denied.add(p)
      }
    }
  }
  const timer = setInterval(() => {
    const t = now()
    if (t - scannedAt >= RESCAN_MS) { scannedAt = t; scan() }
    let fired = false
    for (const [path, d] of [...open]) {
      try {
        for (let n = io.read(d.fd, buf); n > 0; n = io.read(d.fd, buf)) if (d.combo.push(buf, n)) fired = true
      } catch {
        drop(path)
      }
    }
    if (fired && t - firedAt >= DEBOUNCE_MS) { firedAt = t; heldFrom = t; onCombo() }
    if (heldFrom !== null) {
      if (![...open.values()].some((d) => d.combo.on)) heldFrom = null
      else if (t - heldFrom >= HOLD_MS) { heldFrom = null; opts.onHold?.() }
    }
  }, POLL_MS)
  return () => {
    clearInterval(timer)
    for (const p of [...open.keys()]) drop(p)
  }
}
