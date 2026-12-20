import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useTheme } from '../theme'
import { IconMoon, IconSearch, IconSun } from './Icons'
import appIcon from '../assets/app-icon.webp'

/** Altura da barra (igual à do overlay dos botões do Windows no processo principal). */
export const TITLE_BAR_HEIGHT = 36
/** Espaço à direita ocupado pelos botões minimizar/maximizar/fechar do Windows. */
const WINDOW_BUTTONS = 150

const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties
const drag = { WebkitAppRegion: 'drag' } as CSSProperties

/**
 * Barra de título própria, sem moldura nem menu do Windows: arrasta a janela,
 * tem a pesquisa ao centro (Ctrl+K) e o botão de tema (lua/sol) ao lado dos botões da janela.
 */
export function TitleBar({ onSearch, onToggleMode }: { onSearch: (q: string) => void; onToggleMode: () => void }): JSX.Element {
  const t = useTheme()
  const [q, setQ] = useState('')
  const [focus, setFocus] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); input.current?.select() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // a barra tem a cor da barra lateral, para a janela parecer uma só peça
  const bar: CSSProperties = { background: t.side, borderBottom: `1px solid ${t.sep}` }
  const field: CSSProperties = {
    background: focus ? (t.dark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.62)') : (t.dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.38)'),
    border: `1px solid ${focus ? t.ring : t.sep}`,
    boxShadow: focus ? `0 0 0 3px ${t.accentSoft}` : 'none'
  }
  return (
    <header
      data-testid="title-bar"
      style={{ flex: '0 0 auto', position: 'relative', zIndex: 20, height: TITLE_BAR_HEIGHT, boxSizing: 'border-box', display: 'grid', gridTemplateColumns: '1fr minmax(0, 460px) 1fr', alignItems: 'center', gap: 12, padding: `0 ${WINDOW_BUTTONS}px 0 14px`, color: t.sub, ...bar, ...drag }}
    >
      <img src={appIcon} alt="" width={18} height={18} style={{ display: 'block', borderRadius: 5 }} />
      <form
        role="search" className="ag-search" onSubmit={(e) => { e.preventDefault(); onSearch(q.trim()) }}
        style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', height: 26, boxSizing: 'border-box', padding: '0 6px 0 11px', borderRadius: 999, color: t.sub, ...field, ...noDrag }}
      >
        <IconSearch size={13} />
        <input
          ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar na biblioteca" aria-label="Procurar jogos"
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          onKeyDown={(e) => { if (e.key === 'Escape') { setQ(''); input.current?.blur() } }}
          style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', color: t.text, font: 'inherit', fontSize: 12 }}
        />
        {q ? (
          <button type="button" aria-label="Limpar a pesquisa" onClick={() => { setQ(''); input.current?.focus() }}
            style={{ width: 18, height: 18, border: 0, borderRadius: 999, background: t.fill, color: t.sub, fontSize: 12, lineHeight: '18px', padding: 0, cursor: 'pointer' }}>×</button>
        ) : !focus && (
          <kbd aria-hidden style={{ fontFamily: 'inherit', fontSize: 10, fontWeight: 600, padding: '2px 6px', borderRadius: 6, background: t.fill, color: t.sub }}>Ctrl K</kbd>
        )}
      </form>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button" onClick={onToggleMode}
          aria-label={t.dark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'} title={t.dark ? 'Tema claro' : 'Tema escuro'}
          style={{ width: 30, height: 26, border: 0, borderRadius: 8, background: 'transparent', color: t.sub, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', ...noDrag }}
        >
          {t.dark ? <IconSun /> : <IconMoon />}
        </button>
      </div>
    </header>
  )
}
