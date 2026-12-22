import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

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
