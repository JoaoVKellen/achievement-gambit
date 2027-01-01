import { useRef, type MouseEvent, type MutableRefObject, type ReactNode } from 'react'
import { useTheme } from '../../theme'
import { place, type MenuKey, type Place } from './menus'

/** As partes do cabeçalho, da que fica por cima para a que fica por baixo, e o que cada uma abre. */
const PARTS: { at: string; part: string; to: Place }[] = [
  { at: '.pf-stk', part: 'autocolantes', to: place('banner', 'autocolantes') },
  { at: '[data-testid=avatar-frame]', part: 'foto', to: place('foto') },
  { at: '.pf-titulo', part: 'titulo', to: place('nome', 'titulo') },
  { at: '.pf-name', part: 'nome', to: place('nome') },
  { at: '.pf-tags', part: 'etiquetas', to: place('etiquetas') },
  { at: '.pf-medals', part: 'medalhas', to: place('banner', 'cabecalho') },
  { at: '.pf-ban', part: 'banner', to: place('banner') }
]
/** passar o rato daqui é arrastar o banner, não é carregar nele */
const STILL = 5

const on = (k: string, point = k): string => `:is([data-over=${k}],[data-point=${point}])`
export const TOUCH_CSS = `
.pf-touch :is([data-testid=avatar-frame],.pf-name,.pf-titulo,.pf-tags,.pf-medals){border-radius:14px;outline:2px solid transparent;outline-offset:4px;transition:outline-color .15s}
.pf-touch:is([data-over=foto],[data-over=nome],[data-over=titulo],[data-over=etiquetas],[data-over=medalhas]) :is([data-testid=profile-banner],.pf-ban,.pf-id){cursor:pointer!important}
.pf-touch${on('foto')} [data-testid=avatar-frame],.pf-touch${on('nome')} .pf-name,.pf-touch${on('titulo', 'nome')} .pf-titulo,.pf-touch${on('etiquetas')} .pf-tags,.pf-touch[data-over=medalhas] .pf-medals{outline-color:var(--pf-aim)}
.pf-touch .pf-headbox{transition:box-shadow .15s}
.pf-touch[data-point=banner] .pf-headbox{box-shadow:0 0 0 2px var(--pf-aim)}
@media (prefers-reduced-motion:reduce){.pf-touch *{transition:none!important}}`

/** aponta no cabeçalho o que um menu muda, sem redesenhar o perfil */
export const pointAt = (el: HTMLElement | null, menu: MenuKey | null): void => {
  if (!el) return
  if (menu) el.dataset.point = menu
  else delete el.dataset.point
}

/** A editar, carregar numa parte do cabeçalho abre o menu dela. */
export function TouchParts({ editing, box, onOpen, children }: { editing: boolean; box: MutableRefObject<HTMLDivElement | null>; onOpen: (p: Place) => void; children: ReactNode }): JSX.Element {
  const t = useTheme()
  const from = useRef<[number, number]>([0, 0])
  if (!editing) return <div ref={box}>{children}</div>
  // pela posição: em alguns cabeçalhos o banner fica por cima do texto
  const find = (e: MouseEvent<HTMLDivElement>): (typeof PARTS)[number] | undefined => {
    const target = e.target as Element
    if (!target.closest('.pf-stk') && target.closest('button,input,label,a')) return undefined
    return PARTS.find(({ at }) => [...e.currentTarget.querySelectorAll(at)].some((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    }))
  }
  return (
    <div ref={box} className="pf-touch" style={{ ['--pf-aim' as string]: t.ring }}
      onPointerDownCapture={(e) => { from.current = [e.clientX, e.clientY] }}
      onPointerMove={(e) => { const k = e.buttons ? undefined : find(e)?.part; if (k) e.currentTarget.dataset.over = k; else delete e.currentTarget.dataset.over }}
      onPointerLeave={(e) => { delete e.currentTarget.dataset.over }}
      onClick={(e) => { if (Math.hypot(e.clientX - from.current[0], e.clientY - from.current[1]) <= STILL) { const to = find(e)?.to; if (to) onOpen(to) } }}
    >
      <style>{TOUCH_CSS}</style>
      {children}
    </div>
  )
}
