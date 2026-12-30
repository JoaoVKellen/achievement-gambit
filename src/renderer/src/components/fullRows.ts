import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** quantos lugares da grelha o primeiro cartão ocupa (no tema Espectro são dois por dois) */
export interface Lead { cols: number; rows: number }

/**
 * Quantos cartões mostrar para a grelha acabar numa fila cheia. Com três ou mais colunas usa todos os que há;
 * com uma ou duas fica pelos seis de sempre, para não crescer para baixo.
 * cols 0: ainda não se sabe, mostra tudo.
 */
export function fullRows(count: number, cols: number, lead: Lead = { cols: 1, rows: 1 }): number {
  if (cols === 0) return count
  const n = cols < 3 ? Math.min(count, 6) : count
  const extra = lead.cols * lead.rows - 1
  const rows = Math.floor((n + extra) / cols)
  return rows < lead.rows ? n : rows * cols - extra
}

const spanOf = (v: string): number => Number(/span (\d+)/.exec(v)?.[1] ?? 1)

/** Mede a grelha e diz quantos cartões a enchem até ao fim da fila; volta a medir quando a janela ou o tema mudam. */
export function useFullRows<E extends HTMLElement>(count: number): { grid: RefObject<E>; shown: number } {
  const grid = useRef<E>(null)
  const [fit, setFit] = useState<{ cols: number; lead: Lead }>({ cols: 0, lead: { cols: 1, rows: 1 } })
  useLayoutEffect(() => {
    const el = grid.current
    if (!el) return
    const measure = (): void => {
      const s = getComputedStyle(el)
      const tracks = s.gridTemplateColumns
      // só as medidas já calculadas contam ("240px 240px"); sem grelha, cabe tudo
      const cols = s.display === 'grid' && /^[\d.]+px( [\d.]+px)*$/.test(tracks) ? tracks.split(' ').length : 0
      const first = el.firstElementChild ? getComputedStyle(el.firstElementChild) : null
      const lead = { cols: Math.min(spanOf(first?.gridColumnStart ?? ''), cols || 1), rows: spanOf(first?.gridRowStart ?? '') }
      setFit((f) => (f.cols === cols && f.lead.cols === lead.cols && f.lead.rows === lead.rows ? f : { cols, lead }))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [count > 0])
  return { grid, shown: fullRows(count, fit.cols, fit.lead) }
}
