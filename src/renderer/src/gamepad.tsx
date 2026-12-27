import { useEffect, useRef, useState } from 'react'
import { PadRepeater, detectPadKind, heldActions, type PadAction, type PadKind, type SwitchConfirm } from '../../shared/gamepad'

export type PadEvent = PadAction | 'view+menu'

interface PadsOptions {
  /** ação de um comando (já com a repetição das direções) */
  onAction?: (a: PadEvent, kind: PadKind) => void
  /** um comando passou a estar ligado (o Chromium só o mostra depois do primeiro botão) */
  onConnect?: (kind: PadKind) => void
  /** o último comando foi desligado */
  onDisconnect?: () => void
  switchConfirm?: SwitchConfirm
  /** com outra janela à frente (o jogo, na Steam Deck) os botões não são para a app */
  paused?: () => boolean
}

type GetPads = () => (Gamepad | null)[]
const readPads: GetPads = () => (typeof navigator !== 'undefined' && navigator.getGamepads ? Array.from(navigator.getGamepads()) : [])

/**
 * Lê os comandos ligados a cada fotograma (Gamepad API do Chromium: Xbox, PlayStation e Switch,
 * por cabo ou Bluetooth) e devolve o tipo do último usado, para os símbolos dos botões.
 * Pára sozinho quando a janela está escondida (o requestAnimationFrame deixa de correr).
 */
export function usePads(opts: PadsOptions, getPads: GetPads = readPads): { kind: PadKind | null; connected: boolean } {
  const ref = useRef(opts)
  ref.current = opts
  const [kind, setKind] = useState<PadKind | null>(null)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const repeaters = new Map<number, PadRepeater>()
    const known = new Set<number>()
    let last: PadKind | null = null
    let frame = 0
    const tick = (): void => {
      const pads = getPads().filter((p): p is Gamepad => !!p && p.connected)
      const now = performance.now()
      for (const p of pads) {
        const k = detectPadKind(p.id)
        if (!known.has(p.index)) {
          known.add(p.index)
          setConnected(true)
          ref.current.onConnect?.(k)
        }
        let rep = repeaters.get(p.index)
        if (!rep) repeaters.set(p.index, (rep = new PadRepeater()))
        const held = heldActions(p.buttons.map((b) => b.pressed), p.axes, k, ref.current.switchConfirm)
        const acts = rep.step(held, now)
        if (ref.current.paused?.()) continue
        if (acts.length > 0 && k !== last) {
          last = k
          setKind(k)
        }
        for (const a of acts) ref.current.onAction?.(a, k)
      }
      for (const i of [...known]) {
        if (!pads.some((p) => p.index === i)) {
          known.delete(i)
          repeaters.delete(i)
          if (known.size === 0) {
            setConnected(false)
            ref.current.onDisconnect?.()
          }
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [getPads])

  return { kind, connected }
}
