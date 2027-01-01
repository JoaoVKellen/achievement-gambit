import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from 'react'
import { rad } from '../../glass'
import { useTheme } from '../../theme'
import { GROUPS, type GroupId } from './menus'

/** O que o painel diz aos grupos: qual está aberto e o que está escolhido em cada um. */
export interface Fold { open: GroupId | null; toggle: (id: GroupId) => void; value: (id: GroupId) => string }
export const FoldCtx = createContext<Fold>({ open: null, toggle: () => undefined, value: () => '' })

export function Chevron({ to }: { to: 'direita' | 'esquerda' | 'baixo' | 'cima' }): JSX.Element {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ flex: '0 0 auto', display: 'block', transform: `rotate(${{ baixo: 0, esquerda: 90, cima: 180, direita: -90 }[to]}deg)` }}><path d="m6 9 6 6 6-6" /></svg>
  )
}

/** Um grupo de opções do editor: o nome vem de menus.ts; abre e fecha, e fechado diz o que está escolhido. */
export function Block({ id, hint, children }: { id: GroupId; hint?: string; children: ReactNode }): JSX.Element {
  const t = useTheme()
  const fold = useContext(FoldCtx)
  const { name, flat } = GROUPS[id]
  const body = <>{hint && <span style={{ fontSize: 12, color: t.sub, lineHeight: 1.4 }}>{hint}</span>}{children}</>
  if (flat) return <div data-group={id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{body}</div>
  const open = fold.open === id
  const value = open ? '' : fold.value(id)
  return (
    <div data-group={id} style={{ flex: '0 0 auto', borderRadius: rad(14), border: `1px solid ${t.sep}`, background: open ? 'transparent' : t.fill, overflow: 'hidden' }}>
      <h3 style={{ margin: 0, font: 'inherit' }}>
        <button type="button" aria-expanded={open} aria-label={name} aria-description={value || undefined} onClick={() => fold.toggle(id)}
          style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 46, padding: '6px 12px 6px 14px', border: 0, background: 'transparent', color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
          <span style={{ flex: '0 0 auto', fontSize: 14, fontWeight: 650 }}>{name}</span>
          <span style={{ flex: 1, minWidth: 0, textAlign: 'right', fontSize: 12, color: t.sub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</span>
          <span style={{ color: t.sub }}><Chevron to={open ? 'cima' : 'baixo'} /></span>
        </button>
      </h3>
      {open && <div className="pe-opens" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '2px 14px 16px' }}>{body}</div>}
    </div>
  )
}

/** Um grupo sempre aberto, para o que só aparece dentro de um menu (os blocos do perfil). */
export function Part({ title, hint, children }: { title: string; hint?: string; children: ReactNode }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 14px 16px', borderRadius: rad(14), border: `1px solid ${t.sep}` }}>
      <h3 style={{ margin: 0, fontSize: 14, fontWeight: 650 }}>{title}</h3>
      {hint && <span style={{ marginTop: -6, fontSize: 12, color: t.sub, lineHeight: 1.4 }}>{hint}</span>}
      {children}
    </div>
  )
}

/** Um ecrã dentro de um menu: o painel mostra o nome dele no topo, e o "Voltar" e o Esc saem dele primeiro. */
export interface Inner { name: string; back: () => void }
export const InnerCtx = createContext<(s: Inner | null) => void>(() => undefined)
export function InnerScreen({ name, onBack, children }: { name: string; onBack: () => void; children: ReactNode }): JSX.Element {
  const show = useContext(InnerCtx)
  const back = useRef(onBack)
  back.current = onBack
  useLayoutEffect(() => {
    show({ name, back: () => back.current() })
    return () => show(null)
  }, [name, show])
  return <>{children}</>
}
