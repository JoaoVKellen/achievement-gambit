import { useState } from 'react'
import type { CSSProperties } from 'react'
import { useTheme } from '../theme'
import { IconMoon, IconSearch, IconSun } from './Icons'

/** Altura da barra (igual à do overlay dos botões do Windows no processo principal). */
export const TITLE_BAR_HEIGHT = 36
/** Espaço à direita ocupado pelos botões minimizar/maximizar/fechar do Windows. */
const WINDOW_BUTTONS = 140

const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties
const drag = { WebkitAppRegion: 'drag' } as CSSProperties

/**
 * Barra de título própria, sem moldura nem menu do Windows: arrasta a janela,
 * tem a pesquisa ao centro e o botão de tema (lua/sol) ao lado dos botões da janela.
 */
export function TitleBar({ onSearch, onToggleMode }: { onSearch: (q: string) => void; onToggleMode: () => void }): JSX.Element {
  const t = useTheme()
  const [q, setQ] = useState('')
  const bar: CSSProperties = t.solid
    ? { background: t.side, borderBottom: `1px solid ${t.sep}` }
    : { background: t.dark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.35)', WebkitBackdropFilter: 'blur(30px) saturate(175%)', backdropFilter: 'blur(30px) saturate(175%)', borderBottom: `1px solid ${t.sep}` }
  return (
    <header
      data-testid="title-bar"
      style={{ position: 'sticky', top: 0, zIndex: 20, height: TITLE_BAR_HEIGHT, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 12, padding: `0 ${WINDOW_BUTTONS}px 0 16px`, color: t.sub, ...bar, ...drag }}
    >
      <span style={{ fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap' }}>Achievement Gambit</span>
      <div style={{ flex: 1, display: 'flex', justifyContent: 'center', minWidth: 0 }}>
        <form
          role="search" onSubmit={(e) => { e.preventDefault(); onSearch(q.trim()) }}
          style={{ display: 'flex', alignItems: 'center', gap: 8, width: 360, maxWidth: '100%', height: 26, boxSizing: 'border-box', padding: '0 10px', borderRadius: 8, background: t.fill, border: `1px solid ${t.sep}`, ...noDrag }}
        >
          <IconSearch size={13} />
          <input
            type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar jogos" aria-label="Procurar jogos"
            style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', color: t.text, font: 'inherit', fontSize: 12 }}
          />
        </form>
      </div>
      <button
        type="button" onClick={onToggleMode}
        aria-label={t.dark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'} title={t.dark ? 'Tema claro' : 'Tema escuro'}
        style={{ width: 30, height: 26, border: 0, borderRadius: 8, background: 'transparent', color: t.text, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', ...noDrag }}
      >
        {t.dark ? <IconSun /> : <IconMoon />}
      </button>
    </header>
  )
}
