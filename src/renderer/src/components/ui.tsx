import type { CSSProperties, ReactNode } from 'react'
import { glass, pane, rad } from '../glass'
import { useTheme } from '../theme'
import { Slider } from './motion'

export function Segmented<T extends string>({
  options, value, onChange, label
}: {
  /** node: o que se vê no botão (ex.: ícone da loja); o label fica como nome acessível e dica */
  options: { value: T; label: string; node?: ReactNode }[]; value: T; onChange: (v: T) => void; label: string
}): JSX.Element {
  const t = useTheme()
  return (
    <div role="group" aria-label={label} style={{ position: 'relative', display: 'flex', alignSelf: 'flex-start', padding: 4, borderRadius: rad(999), flexWrap: 'wrap', ...glass(t) }}>
      <Slider style={{ borderRadius: rad(999), background: t.accentBtn }} />
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value} type="button" aria-pressed={on} onClick={() => onChange(o.value)} className="ag-chip"
            {...(o.node ? { 'aria-label': o.label, title: o.label } : {})}
            style={{ position: 'relative', height: 34, padding: '0 16px', border: 0, borderRadius: rad(999), background: 'transparent', color: on ? t.onAccent : t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
          >
            {o.node ?? o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Panel({ children, style }: { children: ReactNode; style?: CSSProperties }): JSX.Element {
  const t = useTheme()
  return <div className="ag-pane" style={{ borderRadius: rad(20), overflow: 'hidden', ...pane(t), ...style }}>{children}</div>
}

export function StatTile({ label, value, color }: { label: string; value: string; color?: string }): JSX.Element {
  const t = useTheme()
  return (
    <div className="ag-tile" style={{ borderRadius: rad(20), padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 4, ...pane(t) }}>
      <span style={{ fontSize: 12, color: t.sub }}>{label}</span>
      <span style={{ fontSize: 24, fontWeight: 700, color }}>{value}</span>
    </div>
  )
}

export function PageTitle({ children }: { children: ReactNode }): JSX.Element {
  return <h1 style={{ margin: 0, fontSize: 34, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.1 }}>{children}</h1>
}

export function SectionTitle({ children }: { children: ReactNode }): JSX.Element {
  return <h2 data-setting={typeof children === 'string' ? children : undefined} style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: '-0.01em' }}>{children}</h2>
}

export function Empty({ children }: { children: ReactNode }): JSX.Element {
  const t = useTheme()
  return <p style={{ margin: 0, padding: 24, fontSize: 14, color: t.sub }}>{children}</p>
}

/** home: o Início, que cada tema radical arruma à sua maneira (skins.ts) */
export function Screen({ children, gap = 28, top = 36, home = false }: { children: ReactNode; gap?: number; top?: number; home?: boolean }): JSX.Element {
  const t = useTheme()
  if (t.flow) {
    // Contínuo: o ecrã inteiro é um só painel; as secções separam-se por linhas finas
    return (
      <main className="ag-flow" style={{ flex: '999 1 560px', minWidth: 0, boxSizing: 'border-box', margin: '16px 16px 16px 0', padding: '28px 32px 40px', display: 'flex', flexDirection: 'column', gap: Math.round(gap * 0.75), borderRadius: rad(20), alignSelf: 'flex-start', ...glass(t) }}>
        {children}
      </main>
    )
  }
  return (
    <main className={home ? 'ag-main ag-home' : 'ag-main'} style={{ flex: '999 1 560px', minWidth: 0, boxSizing: 'border-box', padding: `${top - 8}px 40px 48px 28px`, display: 'flex', flexDirection: 'column', gap }}>
      {children}
    </main>
  )
}

export function SearchBox({ value, onChange, placeholder = 'Procurar jogos' }: { value: string; onChange: (v: string) => void; placeholder?: string }): JSX.Element {
  const t = useTheme()
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, width: 300, maxWidth: '100%', height: 40, boxSizing: 'border-box', padding: '0 14px', borderRadius: rad(999), color: t.sub, ...glass(t) }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input
        type="search" placeholder={placeholder} aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
        style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', font: 'inherit', fontSize: 14, color: t.text }}
      />
    </label>
  )
}

/** Filtros em cápsula de vidro (lojas, estados), com várias linhas quando não cabem. */
export function Chips<T extends string>({
  options, value, onChange, label
}: {
  /** node: o que se vê no botão (ex.: ícone da loja); o label fica como nome acessível e dica */
  options: { value: T; label: string; node?: ReactNode }[]; value: T; onChange: (v: T) => void; label: string
}): JSX.Element {
  const t = useTheme()
  return (
    <div role="group" aria-label={label} style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <Slider style={{ borderRadius: rad(999), background: t.accentSoft }} />
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value} type="button" aria-pressed={on} onClick={() => onChange(o.value)} className="ag-chip"
            {...(o.node ? { 'aria-label': o.label, title: o.label } : {})}
            style={{ position: 'relative', height: 32, padding: '0 14px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: on ? 'transparent' : t.glass, color: on ? t.accentText : t.text, ...(on ? {} : { WebkitBackdropFilter: 'blur(20px)', backdropFilter: 'blur(20px)' }), font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
          >
            {o.node ?? o.label}
          </button>
        )
      })}
    </div>
  )
}
