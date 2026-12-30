import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { pane, rad } from '../glass'
import { useTheme, type Theme } from '../theme'

/** Botões das linhas das Definições: discreto (de origem), principal ou só texto. */
export function rowButton(t: Theme, kind: 'normal' | 'principal' | 'texto' = 'normal'): CSSProperties {
  const look = kind === 'principal' ? { border: '1px solid transparent', background: t.accentBtn, color: t.onAccent }
    : kind === 'texto' ? { border: '1px solid transparent', background: 'transparent', color: t.accentText }
      : { border: `1px solid ${t.edge}`, background: t.fill, color: t.text }
  return { height: 36, padding: '0 14px', borderRadius: rad(12), font: 'inherit', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer', ...look }
}

/** Painel de linhas: cada filho é uma linha, com um traço fino entre elas. */
export function Rows({ children, style }: { children: ReactNode; style?: CSSProperties }): JSX.Element {
  const t = useTheme()
  return <div className="ag-rows ag-pane fino" style={{ borderRadius: rad(16), overflow: 'hidden', ...pane(t), ...style, '--ag-sep': t.sep } as CSSProperties}>{children}</div>
}

/** Uma definição: nome e explicação à esquerda, controlo à direita; below fica por baixo, a toda a largura. */
export function Row({ title, name, help, children, below, dim = false }: {
  title: ReactNode; help?: ReactNode; children?: ReactNode; below?: ReactNode; dim?: boolean
  /** o nome na pesquisa das Definições, quando o título muda com o que está escolhido */
  name?: string
}): JSX.Element {
  const t = useTheme()
  return (
    <div data-setting={name ?? (typeof title === 'string' ? title : undefined)} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 24px', padding: '14px 18px', opacity: dim ? 0.5 : 1 }}>
      <div style={{ flex: '1 1 240px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{title}</span>
        {help && <span style={{ fontSize: 13, lineHeight: 1.45, color: t.sub, maxWidth: 560 }}>{help}</span>}
      </div>
      {children && <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, maxWidth: '100%' }}>{children}</div>}
      {below && <div style={{ flexBasis: '100%', minWidth: 0 }}>{below}</div>}
    </div>
  )
}

/** Interruptor: por baixo é uma caixa de verificação normal, com teclado e leitor de ecrã. */
export function Switch({ label, checked, onChange, describedBy }: { label: string; checked: boolean; onChange: (v: boolean) => void; describedBy?: string }): JSX.Element {
  const t = useTheme()
  return (
    <input
      type="checkbox" className="ag-switch" aria-label={label} aria-describedby={describedBy} checked={checked} onChange={(e) => onChange(e.target.checked)}
      style={{ '--sw-on': t.accentBtn, '--sw-knob-on': t.onAccent, '--sw-off': t.fill, '--sw-knob-off': t.sub, '--sw-edge': t.sub, '--sw-ring': t.ring } as CSSProperties}
    />
  )
}

/** Linha com interruptor; carregar em qualquer sítio da linha também muda. */
export function SwitchRow({ title, help, checked, onChange }: { title: string; help?: string; checked: boolean; onChange: (v: boolean) => void }): JSX.Element {
  const t = useTheme()
  const id = useId()
  return (
    <label data-setting={title} style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '14px 18px', cursor: 'pointer' }}>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{title}</span>
        {help && <span id={id} style={{ fontSize: 13, lineHeight: 1.45, color: t.sub, maxWidth: 560 }}>{help}</span>}
      </span>
      <Switch label={title} checked={checked} onChange={onChange} describedBy={help ? id : undefined} />
    </label>
  )
}

export const Chevron = ({ open }: { open: boolean }): JSX.Element => (
  <svg className="ag-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', transform: open ? 'rotate(180deg)' : 'none' }}>
    <path d="m6 9 6 6 6-6" />
  </svg>
)

/** o que ficou aberto ou fechado, enquanto a app está aberta */
const foldMemory = new Map<string, boolean>()
/** deixa um grupo aberto para quando aparecer */
export const openFold = (id: string): void => { foldMemory.set(id, true) }

/** Grupo que abre e fecha; fechado, o resumo diz o que está escolhido lá dentro. */
export function Fold({ id, title, summary, initialOpen = false, children }: { id: string; title: string; summary?: ReactNode; initialOpen?: boolean; children: ReactNode }): JSX.Element {
  const t = useTheme()
  const [open, setOpen] = useState(foldMemory.get(id) ?? initialOpen)
  const toggle = (): void => { foldMemory.set(id, !open); setOpen(!open) }
  return (
    <section id={id} data-setting={title}>
      <Rows>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
          <button
            type="button" className="ag-fold" aria-expanded={open} aria-label={title} onClick={toggle}
            style={{ width: '100%', minHeight: 56, display: 'flex', alignItems: 'center', gap: 16, padding: '10px 18px', border: 0, background: 'transparent', color: t.text, font: 'inherit', letterSpacing: 'inherit', textAlign: 'left', cursor: 'pointer' }}
          >
            <span style={{ flex: 'none' }}>{title}</span>
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'right', fontFamily: 'var(--ag-body, inherit)', fontSize: 13, fontWeight: 400, letterSpacing: 'normal', color: t.sub }}>{open ? null : summary}</span>
            <Chevron open={open} />
          </button>
        </h2>
        {open && children}
      </Rows>
    </section>
  )
}

export interface DropdownOption<T extends string> {
  value: T
  label: string
  /** o que se vê na lista e no botão (ex.: o nome na própria letra); o label fica para a pesquisa e o leitor de ecrã */
  node?: ReactNode
}

const LIST_MAX = 320

/**
 * Lista pendente no estilo da app. O foco fica no botão: setas, Home, End, Enter, Esc e escrever a
 * primeira letra. A lista é desenhada por cima da janela, para nenhum painel a cortar.
 */
export function Dropdown<T extends string>({ label, value, options, onChange, disabled = false, width = 200 }: {
  label: string; value: T | ''; options: DropdownOption<T>[]; onChange: (v: T) => void; disabled?: boolean; width?: number
}): JSX.Element {
  const t = useTheme()
  const id = useId()
  const btn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [at, setAt] = useState<CSSProperties>({})
  const current = options.find((o) => o.value === value)

  const show = (): void => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)))
    setOpen(true)
  }
  const pick = (o: DropdownOption<T> | undefined): void => {
    setOpen(false)
    if (o) onChange(o.value)
  }

  useLayoutEffect(() => {
    if (!open || !btn.current) return
    // o botão pode estar a meio da animação do toque, encolhido: conta o tamanho real, à volta do centro
    const { offsetWidth: w, offsetHeight: h } = btn.current
    const r = btn.current.getBoundingClientRect()
    const left = r.left + (r.width - w) / 2
    const top = r.top + (r.height - h) / 2
    const under = window.innerHeight - top - h - 16
    const over = top - 16
    const up = under < Math.min(LIST_MAX, options.length * 38 + 12) && over > under
    setAt({
      left: Math.max(8, Math.min(left, window.innerWidth - w - 8)), width: w, maxHeight: Math.min(LIST_MAX, up ? over : under),
      ...(up ? { bottom: window.innerHeight - top + 6 } : { top: top + h + 6 })
    })
  }, [open, options.length])

  useEffect(() => {
    if (!open) return
    const inside = (n: EventTarget | null): boolean => n instanceof Node && (!!btn.current?.contains(n) || !!list.current?.contains(n))
    const away = (e: Event): void => { if (!inside(e.target)) setOpen(false) }
    const close = (): void => setOpen(false)
    document.addEventListener('pointerdown', away, true)
    // o ecrã deslizou por baixo da lista: ela já não está ao pé do botão
    window.addEventListener('scroll', away, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', away, true)
      window.removeEventListener('scroll', away, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  useEffect(() => {
    if (open) (list.current?.children[active] as HTMLElement | undefined)?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active])

  const onKeyDown = (e: KeyboardEvent): void => {
    const n = options.length
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show() }
      return
    }
    const to = e.key === 'ArrowDown' ? Math.min(n - 1, active + 1) : e.key === 'ArrowUp' ? Math.max(0, active - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null
    if (to !== null) { e.preventDefault(); setActive(to); return }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(options[active]); return }
    // o Esc fecha só a lista; sem isto a app voltava ao ecrã anterior
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); return }
    if (e.key === 'Tab') { setOpen(false); return }
    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const k = e.key.toLowerCase()
      for (let i = 1; i <= n; i++) {
        const j = (active + i) % n
        if (options[j].label.toLowerCase().startsWith(k)) { setActive(j); break }
      }
    }
  }

  return (
    <>
      <button
        ref={btn} type="button" role="combobox" className="ag-drop" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined} disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKeyDown}
        style={{ width, maxWidth: '100%', height: 36, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px 0 14px', borderRadius: rad(12), border: `1px solid ${open ? t.ring : t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, textAlign: 'left', cursor: disabled ? 'default' : 'pointer' }}
      >
        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current ? current.node ?? current.label : 'Escolher'}</span>
        <Chevron open={open} />
      </button>
      {open && createPortal(
        <div
          ref={list} id={id} role="listbox" aria-label={label} className="ag-scrim ag-scroll"
          style={{ position: 'fixed', zIndex: 60, boxSizing: 'border-box', overflowY: 'auto', padding: 5, borderRadius: rad(12), border: `1px solid ${t.edge}`, background: t.surface, color: t.text, boxShadow: '0 18px 44px rgba(8,10,20,.42)', ...at }}
        >
          {options.map((o, i) => {
            const on = o.value === value
            return (
              <div
                key={o.value} id={`${id}-${i}`} role="option" aria-selected={on} aria-label={o.label}
                onPointerMove={() => { if (active !== i) setActive(i) }} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}
                style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 36, boxSizing: 'border-box', padding: '6px 10px', borderRadius: rad(8), background: i === active ? t.accentSoft : 'transparent', color: on ? t.accentText : t.text, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
              >
                <span style={{ flex: 1, minWidth: 0 }}>{o.node ?? o.label}</span>
                {on && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
              </div>
            )
          })}
        </div>,
        btn.current?.closest('.ag-root') ?? document.body
      )}
    </>
  )
}
