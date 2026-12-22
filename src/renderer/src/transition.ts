import { flushSync } from 'react-dom'

/**
 * Passagem entre ecrãs: o ecrã antigo funde no novo e, ao abrir ou fechar um jogo, a arte dele viaja
 * entre o cartão e o banner (View Transitions do Chromium). Sem essa API, ou com "reduzir movimento",
 * o ecrã troca logo.
 */
interface ViewTransitionLike { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> }
type StartViewTransition = (update: () => void) => ViewTransitionLike

/** Elementos com a arte de um jogo: <… data-game-art={id}> (cartões, destaque do Início, banner da página do jogo). */
const artOfGame = (root: ParentNode, id: number): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>(`[data-game-art="${id}"]`)]

function onScreen(el: HTMLElement, box: DOMRect): boolean {
  const r = el.getBoundingClientRect()
  return r.height > 0 && r.bottom > box.top && r.top < box.bottom && r.right > box.left && r.left < box.right
}

/** A arte do jogo que está à vista: primeiro a que tem o foco (o cartão em que se carregou). */
export function visibleArt(root: HTMLElement | null, id: number | null): HTMLElement | null {
  if (!root || id === null) return null
  const box = root.getBoundingClientRect()
  const seen = artOfGame(root, id).filter((el) => onScreen(el, box))
  return seen.find((el) => el.contains(document.activeElement)) ?? seen[0] ?? null
}

let undoNames: (() => void)[] = []
function clearNames(): void {
  undoNames.forEach((undo) => undo())
  undoNames = []
}

/** Dá o nome partilhado à arte. Só pode haver um elemento com ele de cada vez. */
function nameArt(el: HTMLElement): void {
  // um cartão acabado de montar com content-visibility: auto ainda não foi desenhado, e o Chromium
  // deixa-o de fora da transição: por isso é que, ao voltar, a arte não encolhia até ao cartão
  const card = el.closest<HTMLElement>('.ag-card')
  const before = card?.style.contentVisibility ?? ''
  el.style.setProperty('view-transition-name', 'game-art')
  if (card) card.style.contentVisibility = 'visible'
  undoNames.push(() => {
    el.style.removeProperty('view-transition-name')
    if (card) card.style.contentVisibility = before
  })
}

/**
 * Troca de ecrã. `update` muda o estado do React; `root` é a zona do conteúdo e `gameId` o jogo
 * que se abre ou fecha (null nas outras passagens).
 */
export function changeScreen(update: () => void, root: HTMLElement | null, gameId: number | null = null): void {
  const start = (document as unknown as { startViewTransition?: StartViewTransition }).startViewTransition
  if (!start || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    update()
    return
  }
  clearNames()
  const from = visibleArt(root, gameId)
  if (from) nameArt(from)
  const vt = start.call(document, () => {
    clearNames()
    flushSync(update)
    const to = from ? visibleArt(root, gameId) : null
    if (to) nameArt(to)
  })
  const mine = (): void => { if (current === vt) clearNames() }
  current = vt
  // uma passagem interrompida por outra rejeita estas promessas: não é erro
  vt.ready.catch(() => undefined)
  vt.updateCallbackDone.catch(() => undefined)
  vt.finished.then(mine, mine)
}
let current: ViewTransitionLike | null = null
