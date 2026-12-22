/** Onde se carregou pela última vez: o que se abre a seguir nasce daí. */
export interface OriginRect { left: number; top: number; width: number; height: number; at: number }

/** um clique mais antigo do que isto já não é o que abriu o painel */
const FRESH_MS = 1500
let last: OriginRect | null = null

const rectOf = (el: Element): OriginRect | null => {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height, at: Date.now() } : null
}

/** Começa a ouvir os cliques da janela (rato, teclado e comando, porque todos acabam num clique). */
export function trackOrigin(): () => void {
  const onClick = (e: MouseEvent): void => {
    const el = e.target instanceof Element ? e.target.closest('button, a, [role="button"]') : null
    const r = el && rectOf(el)
    if (r) last = r
  }
  window.addEventListener('click', onClick, true)
  return () => window.removeEventListener('click', onClick, true)
}

export function lastOrigin(): OriginRect | null {
  return last && Date.now() - last.at < FRESH_MS ? last : null
}

/** O retângulo da arte deste jogo que está à vista (cartão ou destaque), para crescer a partir dela. */
export function artOrigin(gameId: number): OriginRect | null {
  for (const el of document.querySelectorAll(`[data-game-art="${gameId}"]`)) {
    const r = rectOf(el)
    if (r && r.top < window.innerHeight && r.top + r.height > 0) return r
  }
  return lastOrigin()
}

/** clip-path que deixa ver só o retângulo de origem. */
export function clipFrom(o: OriginRect, radius = 20): string {
  const right = window.innerWidth - o.left - o.width
  const bottom = window.innerHeight - o.top - o.height
  const px = (n: number): string => `${Math.max(0, Math.round(n))}px`
  return `inset(${px(o.top)} ${px(right)} ${px(bottom)} ${px(o.left)} round ${radius}px)`
}
