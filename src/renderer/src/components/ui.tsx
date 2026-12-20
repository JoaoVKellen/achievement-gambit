import type { CSSProperties, ReactNode } from 'react'
import { useTheme } from '../theme'

export function Segmented<T extends string>({
  options, value, onChange, label
}: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }): JSX.Element {
  const t = useTheme()
  return (
    <div role="group" aria-label={label} style={{ display: 'flex', alignSelf: 'flex-start', padding: 3, borderRadius: 10, background: t.fill, flexWrap: 'wrap' }}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value} type="button" aria-pressed={on} onClick={() => onChange(o.value)}
            style={{ height: 32, padding: '0 16px', border: 0, borderRadius: 8, background: on ? t.surface : 'transparent', color: t.text, font: 'inherit', fontSize: 13, fontWeight: on ? 600 : 500, cursor: 'pointer' }}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Panel({ children, style }: { children: ReactNode; style?: CSSProperties }): JSX.Element {
  const t = useTheme()
  return <div style={{ borderRadius: 16, background: t.surface, border: `1px solid ${t.sep}`, overflow: 'hidden', ...style }}>{children}</div>
}

export function StatTile({ label, value, color }: { label: string; value: string; color?: string }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ borderRadius: 14, background: t.surface, border: `1px solid ${t.sep}`, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 12, color: t.sub }}>{label}</span>
      <span style={{ fontSize: 22, fontWeight: 700, color }}>{value}</span>
    </div>
  )
}

export function PageTitle({ children }: { children: ReactNode }): JSX.Element {
  return <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em' }}>{children}</h1>
}

export function SectionTitle({ children }: { children: ReactNode }): JSX.Element {
  return <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: '-0.01em' }}>{children}</h2>
}

export function Empty({ children }: { children: ReactNode }): JSX.Element {
  const t = useTheme()
  return <p style={{ margin: 0, padding: 24, fontSize: 14, color: t.sub }}>{children}</p>
}

export function Screen({ children, gap = 28, top = 36 }: { children: ReactNode; gap?: number; top?: number }): JSX.Element {
  return (
    <main style={{ flex: '999 1 560px', minWidth: 0, boxSizing: 'border-box', padding: `${top}px 40px 48px`, display: 'flex', flexDirection: 'column', gap }}>
      {children}
    </main>
  )
}

export function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }): JSX.Element {
  const t = useTheme()
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, width: 280, maxWidth: '100%', height: 38, boxSizing: 'border-box', padding: '0 12px', borderRadius: 10, background: t.fill, color: t.sub }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input
        type="search" placeholder="Procurar jogos" aria-label="Procurar jogos" value={value} onChange={(e) => onChange(e.target.value)}
        style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', font: 'inherit', fontSize: 14, color: t.text }}
      />
    </label>
  )
}
