import { useEffect, useRef } from 'react'
import type { ParticleKey } from '../../../shared/cosmetics'
import type { ProfileCustom } from '../../../shared/profileCustom'
import { Motor, aCada } from '../particulas/motor'

/** Mais nitidez do que isto não se nota em pontos a mexer, e custa. */
const MAX_SCALE = 1.5

/**
 * Partículas por cima do painel onde estão; fogem do rato que passa nesse painel.
 * A app do telemóvel também as usa: este ficheiro não importa imagens.
 * `replay` muda para repetir a salva de abertura.
 */
export function Particles({ kind, color, amount, speed, replay = 0, where }: {
  kind: Exclude<ParticleKey, 'nenhuma'>; color: string | null; /** percentagens */ amount: number; speed: number; replay?: number; where: 'cartao' | 'cabecalho'
}): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const motor = useRef<Motor | null>(null)
  const op = { quantidade: amount / 100, velocidade: speed / 100, cor: color }
  const now = useRef(op)
  now.current = op

  useEffect(() => {
    const cv = ref.current
    const host = cv?.parentElement
    if (!cv || !host) return
    let g: CanvasRenderingContext2D | null = null
    try { g = cv.getContext('2d') } catch { /* sem canvas */ }
    if (!g) return
    const m = new Motor(g, { cena: kind, ...now.current })
    motor.current = m
    const measure = (): void => {
      const w = cv.offsetWidth, h = cv.offsetHeight
      const k = Math.min(MAX_SCALE, window.devicePixelRatio || 1)
      const W = Math.round(w * k), H = Math.round(h * k)
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
      m.mede(w, h, k)
    }
    measure()
    const move = (e: PointerEvent): void => {
      const b = cv.getBoundingClientRect()
      // o cartão pode estar encolhido ou inclinado: conta-se em proporção
      if (b.width > 0 && b.height > 0) m.rato(((e.clientX - b.left) / b.width) * cv.offsetWidth, ((e.clientY - b.top) / b.height) * cv.offsetHeight)
    }
    const leave = (): void => m.rato(null)
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', leave)
    const size = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    size?.observe(cv)
    let stop: (() => void) | null = null
    const run = (on: boolean): void => {
      if (on && !stop) stop = aCada((d) => m.passo(d))
      else if (!on && stop) { stop(); stop = null }
    }
    // fora do ecrã não gasta nada
    const view = typeof IntersectionObserver === 'function' ? new IntersectionObserver((l) => run(l[l.length - 1].isIntersecting)) : null
    if (view) view.observe(cv)
    else run(true)
    return () => {
      run(false)
      size?.disconnect()
      view?.disconnect()
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerleave', leave)
      motor.current = null
    }
  }, [kind])
  useEffect(() => { motor.current?.afina({ quantidade: amount / 100, velocidade: speed / 100, cor: color }) }, [amount, speed, color])
  useEffect(() => { if (replay > 0) motor.current?.recomeca() }, [replay])
  return <canvas ref={ref} data-testid="particulas" data-kind={kind} data-where={where} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 3 }} />
}

/** As partículas de uma personalização neste sítio, ou null; as de um tema com código não são destas. */
export function particlesOf(c: Pick<ProfileCustom, 'particles' | 'particlesAt'>, where: 'cartao' | 'cabecalho'): string | null {
  return c.particles === 'nenhuma' || (c.particlesAt !== 'ambos' && c.particlesAt !== where) ? null : c.particles
}
