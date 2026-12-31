import { useEffect, useRef, type CSSProperties } from 'react'
import { useMotion } from '../components/Cosmetics'

/** Desenha um fotograma: tamanho em píxeis da app e segundos desde que a cena começou. */
export type Draw = (c: CanvasRenderingContext2D, w: number, h: number, t: number) => void

/** um ecrã a 150% ou a 200% não precisa de mais píxeis do que isto para uma cena em movimento */
const MAX_DPR = 1.5

/** O segundo da cena em que as novas começam. O arranque de um tema deixa aqui o dele, para o fundo da app continuar o mesmo movimento. */
export const sceneClock = { current: 6 }

/**
 * Uma cena desenhada em direto. Pára com um jogo à frente, com a janela escondida ou com "reduzir movimento"
 * (fica o último fotograma), e não passa de `fps` desenhos por segundo.
 */
export function LiveCanvas({ draw, fps = 30, start = sceneClock.current, className, style }: { draw: Draw; fps?: number; start?: number; className?: string; style?: CSSProperties }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const moves = useMotion()
  // o relógio da cena continua onde ficou: ao voltar de um jogo não há saltos
  const clock = useRef(start)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const c = el.getContext('2d')
    if (!c) return
    let w = 0, h = 0, raf = 0, last = 0
    const paint = (): void => {
      if (w === 0 || h === 0) return
      const k = el.width / w
      c.setTransform(k, 0, 0, k, 0, 0)
      c.clearRect(0, 0, w, h)
      draw(c, w, h, clock.current)
    }
    const size = new ResizeObserver(([e]) => {
      w = e.contentRect.width
      h = e.contentRect.height
      const k = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      el.width = Math.max(1, Math.round(w * k))
      el.height = Math.max(1, Math.round(h * k))
      paint()
    })
    size.observe(el)
    const gap = 1000 / fps - 2
    const step = (now: number): void => {
      raf = requestAnimationFrame(step)
      if (now - last < gap) return
      clock.current += last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      paint()
    }
    if (moves) raf = requestAnimationFrame(step)
    return () => { size.disconnect(); cancelAnimationFrame(raf) }
  }, [draw, fps, moves])
  return <canvas ref={ref} aria-hidden="true" className={className} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', ...style }} />
}
