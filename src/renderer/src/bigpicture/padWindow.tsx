import { createContext, useContext } from 'react'
import type { PadGlyphs } from '../../../shared/gamepad'
import type { PadEvent } from '../gamepad'
import { PadGlyph } from './pieces'

/**
 * No Big Picture, uma janela aberta por cima fica com os botões do comando todos: cima e baixo escolhem, A carrega,
 * B cancela e X liga ou desliga a caixa "lembrar". Vale para qualquer janela com role="dialog" e aria-modal, e para
 * as que tiverem data-janela. O botão que cancela leva data-cancelar; sem ele, B faz o mesmo que o Esc.
 */
const WINDOWS = '[role="dialog"][aria-modal="true"], [data-janela]'
const CHOICES = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'

/** A janela de cima, sem contar com as do próprio Big Picture, que tratam dos seus botões. */
export function openWindow(): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>(WINDOWS)].filter((w) => !w.closest('[data-testid="big-picture"]'))
  return all[all.length - 1] ?? null
}

/** Dá o botão à janela aberta; false quando não há nenhuma. */
export function padWindow(a: PadEvent): boolean {
  const win = openWindow()
  if (!win) return false
  const list = [...win.querySelectorAll<HTMLElement>(CHOICES)]
  const at = list.indexOf(document.activeElement as HTMLElement)
  if (a === 'confirm') (list[at] ?? list[0])?.click()
  else if (a === 'back') {
    const cancel = win.querySelector<HTMLElement>('[data-cancelar]')
    if (cancel) cancel.click()
    else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  } else if (a === 'search') win.querySelector<HTMLElement>('input[type="checkbox"]')?.click()
  else if (a === 'up' || a === 'down' || a === 'left' || a === 'right') {
    const by = a === 'up' || a === 'left' ? -1 : 1
    const next = list[at < 0 ? 0 : at + by]
    if (next) next.focus()
    // um texto comprido, com um botão só: anda a página
    else win.scrollBy?.({ top: by * 120 })
  }
  return true
}

/** Os símbolos do comando ligado, dentro do Big Picture; null fora dele ou sem comando. */
export const PadContext = createContext<PadGlyphs | null>(null)

/** O que cada botão faz, no fundo de uma janela. */
export function PadHints({ confirm, back, search }: { confirm?: string; back?: string; search?: string }): JSX.Element | null {
  const g = useContext(PadContext)
  if (!g) return null
  const all = [['confirm', confirm], ['back', back], ['search', search]] as const
  return (
    <div className="bp-dicas" data-testid="pad-hints">
      {all.map(([which, label]) => label && <span key={which}><PadGlyph g={g} which={which} size={18} />{label}</span>)}
    </div>
  )
}

/** As janelas da app são feitas para se lerem ao pé: no Big Picture crescem, e vê-se bem o que está escolhido. */
export const PAD_WINDOW_CSS = `
[data-bp] :is(.ag-pane[role=dialog],[data-janela]){zoom:1.45;max-height:calc(100vh/1.45 - 40px);overflow-y:auto!important;scrollbar-width:none}
@media (min-width:1600px){[data-bp] :is(.ag-pane[role=dialog],[data-janela]){zoom:2;max-height:calc(50vh - 40px)}}
@media (min-width:3000px){[data-bp] :is(.ag-pane[role=dialog],[data-janela]){zoom:3.8;max-height:calc(100vh/3.8 - 40px)}}
[data-bp] :is(.ag-pane[role=dialog],[data-janela]) :is(button,input,a):focus{outline:3px solid currentColor;outline-offset:2px}
.bp-dicas{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:13px}
.bp-dicas>span{display:inline-flex;align-items:center;gap:7px}
.bp-dicas>span>span{color:inherit!important;border-color:currentColor!important}
.bp-dicas>span:first-child>span{background:transparent!important;border:2px solid currentColor!important}
`
