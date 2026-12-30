import { useEffect, useRef, useState } from 'react'

/** quantos se viam em cada lista, para voltar de um jogo ao mesmo sítio */
const grown = new Map<string, number>()
/** Ao mudar de ecrã pelo menu, as listas voltam a abrir do princípio. */
export const forgetGrown = (): void => grown.clear()

/** começa a juntar mais antes de se ver o fim */
const AHEAD = 1200

/**
 * Lista comprida por partes: `count` diz quantos mostrar, e o marcador `end`, posto a seguir ao último,
 * junta mais `step` quando se chega perto dele.
 * reset: os filtros; quando mudam, volta às primeiras. memory: guarda o tamanho com este nome.
 */
export function useGrowing(total: number, step: number, reset: string, memory?: string): { count: number; end: JSX.Element | null } {
  const known = typeof IntersectionObserver !== 'undefined'
  const [state, setState] = useState(() => ({ reset, shown: Math.max(step, (memory && grown.get(memory)) || 0) }))
  // filtros novos: já nesta passagem, para nunca desenhar a lista nova com o tamanho da antiga
  const shown = state.reset === reset ? state.shown : step
  if (state.reset !== reset) setState({ reset, shown: step })
  useEffect(() => { if (memory) grown.set(memory, shown) }, [memory, shown])
  const end = useRef<HTMLDivElement>(null)
  const more = known && shown < total
  useEffect(() => {
    const el = end.current
    if (!more || !el) return
    const io = new IntersectionObserver((seen) => {
      if (seen.some((x) => x.isIntersecting)) setState((s) => ({ ...s, shown: s.shown + step }))
    }, { root: el.closest('.ag-scroll'), rootMargin: `${AHEAD}px 0px` })
    io.observe(el)
    return () => io.disconnect()
    // shown: se depois de crescer o fim continuar à vista, volta a crescer
  }, [more, shown, step])
  return { count: known ? Math.min(shown, total) : total, end: more ? <div ref={end} aria-hidden="true" style={{ height: 1 }} /> : null }
}
