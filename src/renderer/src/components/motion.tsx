import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { lastOrigin, type OriginRect } from '../origin'

export const calm = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/**
 * Cápsula que desliza até à opção escolhida. Fica dentro de um contentor com position: relative e
 * segue o botão marcado (aria-pressed, aria-selected ou aria-current); os botões têm fundo transparente.
 */
export function Slider({ style, className = '' }: { style: CSSProperties; className?: string }): JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  /** a primeira posição não desliza: a cápsula já nasce no sítio */
  const placed = useRef(false)
  const place = useRef(() => {
    const el = ref.current
    const box = el?.parentElement
    if (!el || !box) return
    const on = box.querySelector<HTMLElement>(':scope > [aria-pressed="true"], :scope > [aria-selected="true"], :scope > [aria-current="page"]')
    if (!on) {
      el.style.opacity = '0'
      placed.current = false
      return
    }
    if (!placed.current) el.style.transition = 'none'
    Object.assign(el.style, { opacity: '1', width: `${on.offsetWidth}px`, height: `${on.offsetHeight}px`, transform: `translate(${on.offsetLeft}px, ${on.offsetTop}px)` })
    if (!placed.current) {
      void el.offsetWidth
      el.style.transition = ''
      placed.current = true
    }
  })
  useLayoutEffect(() => place.current())
  useEffect(() => {
    const box = ref.current?.parentElement
    if (!box || typeof ResizeObserver === 'undefined') return
    // a janela mudou de largura ou o tipo de letra acabou de carregar: os botões mudaram de sítio
    const ro = new ResizeObserver(() => place.current())
    ro.observe(box)
    for (const b of box.querySelectorAll(':scope > button')) ro.observe(b)
    return () => ro.disconnect()
  }, [])
  return <span ref={ref} aria-hidden="true" data-slider="" className={`ag-slider ${className}`} style={{ position: 'absolute', left: 0, top: 0, boxSizing: 'border-box', pointerEvents: 'none', ...style }} />
}

/**
 * Troca de imagem sem vazio: a antiga fica por baixo até a nova carregar e acabar de aparecer.
 * A primeira aparece logo. onFail: a imagem não existe (quem chama escolhe outra).
 */
export function useFade(art: string | null, fadeMs: number, onFail?: (art: string) => void): { shown: boolean; under: string | null } {
  const [shown, setShown] = useState<string | null>(art)
  const [below, setBelow] = useState<string | null>(null)
  const now = useRef<string | null>(art)
  const fail = useRef(onFail)
  fail.current = onFail
  useEffect(() => {
    if (now.current === art) return
    const show = (): void => {
      setBelow(now.current)
      now.current = art
      setShown(art)
    }
    if (art === null) { show(); return }
    const img = new Image()
    img.onload = show
    img.onerror = () => { if (fail.current) fail.current(art); else show() }
    img.src = art
    return () => { img.onload = null; img.onerror = null }
  }, [art])
  useEffect(() => {
    if (!below) return
    const h = window.setTimeout(() => setBelow(null), fadeMs)
    return () => window.clearTimeout(h)
  }, [below, fadeMs])
  const under = shown !== art ? shown : below
  return { shown: shown === art, under: under === art ? null : under }
}

/** Número (ou barra) que cresce do valor anterior até ao novo, a abrandar no fim. */
export function useGrow(to: number, { from, ms = 900 }: { from?: number; ms?: number } = {}): number {
  const [n, setN] = useState(() => (from === undefined || calm() ? to : from))
  const now = useRef(n)
  useEffect(() => {
    const start = now.current
    const put = (v: number): void => { now.current = v; setN(v) }
    if (start === to) return
    if (calm()) { put(to); return }
    const t0 = Date.now()
    const h = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / ms)
      put(k >= 1 ? to : start + (to - start) * (1 - (1 - k) ** 3))
      if (k >= 1) clearInterval(h)
    }, 33)
    return () => clearInterval(h)
  }, [to, ms])
  return n
}

/** Verdadeiro com a janela à vista: o que se anima espera por isso, para não se gastar com a janela escondida. */
export function useWindowVisible(): boolean {
  const [on, setOn] = useState(() => document.visibilityState !== 'hidden')
  useEffect(() => {
    const f = (): void => setOn(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  return on
}

const POP_IN_MS = 260
const POP_OUT_MS = 180

/** De que forma um painel cabe no botão: encolhido e deslocado até ao centro dele. */
function towards(el: HTMLElement, o: OriginRect): string {
  const r = el.getBoundingClientRect()
  const dx = o.left + o.width / 2 - (r.left + r.width / 2)
  const dy = o.top + o.height / 2 - (r.top + r.height / 2)
  return `translate(${Math.round(dx)}px, ${Math.round(dy)}px) scale(.2)`
}

/** Uma cópia sem interação do painel fechado encolhe de volta ao botão. */
function leave(el: HTMLElement, r: DOMRect, to: OriginRect | null): void {
  const host = document.querySelector('[data-testid="app-root"]')
  if (!host || r.width === 0) return
  const ghost = el.cloneNode(true) as HTMLElement
  for (const a of ['role', 'aria-label', 'aria-modal', 'id']) ghost.removeAttribute(a)
  for (const v of ghost.querySelectorAll('video, audio, iframe')) v.remove()
  ghost.setAttribute('aria-hidden', 'true')
  ghost.inert = true
  Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, right: 'auto', bottom: 'auto', width: `${r.width}px`, height: `${r.height}px`, margin: '0', boxSizing: 'border-box', pointerEvents: 'none', zIndex: '70' })
  host.append(ghost)
  const a = ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: to ? towards(ghost, to) : 'translateY(12px) scale(.96)' }], { duration: POP_OUT_MS, easing: 'cubic-bezier(.5,0,.8,.4)' })
  a.onfinish = () => ghost.remove()
  a.oncancel = () => ghost.remove()
}

/**
 * Painel que nasce do botão que o abriu e volta para ele ao fechar. Usa-se como ref do painel.
 * Ao fechar, o React tira logo o painel; quem volta ao botão é uma cópia sem interação.
 */
export function usePop(): (el: HTMLElement | null) => void {
  const from = useRef<OriginRect | null>(null)
  const node = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const el = node.current
    if (!el || calm() || !el.animate) return
    from.current = lastOrigin()
    const start = from.current ? towards(el, from.current) : 'translateY(12px) scale(.96)'
    const enter = el.animate([{ opacity: 0, transform: start }, { opacity: 1, transform: 'none' }], { duration: POP_IN_MS, easing: 'cubic-bezier(.2,.85,.25,1)' })
    return () => {
      // fechado a meio da entrada: mede-se no tamanho final, não encolhido
      enter.cancel()
      const r = el.getBoundingClientRect()
      // só depois de o React o tirar mesmo da página (em desenvolvimento os efeitos correm duas vezes)
      queueMicrotask(() => { if (!el.isConnected) leave(el, r, from.current) })
    }
  }, [])
  const ref = useRef((el: HTMLElement | null): void => { if (el) node.current = el })
  return ref.current
}

/** Há animações neste ambiente e o jogador não as desligou. */
export const canMove = (): boolean => !calm() && typeof Element.prototype.animate === 'function'
