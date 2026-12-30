import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { GameCard } from '../../shared/api'
import { quickResults } from '../../shared/quickSearch'
import { rootStyle } from './appStyle'
import { Cover } from './components/GameArt'
import { GENERAL_ONLY, api, useData } from './data'
import { rad } from './glass'
import { actionLabel } from './launch'
import { DEFAULT_APPEARANCE, ThemeContext, makeTheme } from './theme'
import { styleOf } from '../../shared/appStyle'

export const isQuickSearch = (search: string): boolean => new URLSearchParams(search).get('rapida') === '1'

/** A janela da procura rápida: escrever duas letras, Enter, e o jogo abre. */
export function QuickSearchView(): JSX.Element {
  const { data } = useData((a) => a.getSettings(), [], 'settings', GENERAL_ONLY)
  const { data: games } = useData((a) => a.getLibrary({}), [], 'rapida', GENERAL_ONLY)
  const appearance = data?.appearance ?? DEFAULT_APPEARANCE
  const t = useMemo(() => makeTheme({ ...appearance, look: 'solido' }), [appearance])
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => api().onOverlayEvent((e) => {
    if (e.kind !== 'opening') return
    setQuery('')
    setAt(0)
    input.current?.focus()
  }), [])
  const found = games ? quickResults(query, games) : []
  const chosen = Math.min(at, found.length - 1)
  const open = (g: GameCard | undefined, page: boolean): void => {
    if (g) void api().quickOpen(g.id, !page && g.installed ? 'jogar' : 'pagina').catch(() => undefined)
  }
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (found.length > 0) setAt((chosen + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length)
    } else if (e.key === 'Enter' && !e.repeat) {
      e.preventDefault()
      open(found[chosen], e.ctrlKey)
    }
  }
  const nothing = games && found.length === 0 ? (query.trim() ? 'Nenhum jogo teu com esse nome.' : 'Escreve o nome de um jogo.') : null
  return (
    <ThemeContext.Provider value={t}>
      <div
        className="ag-root" onMouseDown={(e) => { if (e.target === e.currentTarget) void api().quickClose().catch(() => undefined) }}
        style={{ ...rootStyle(styleOf(appearance)), height: '100vh', boxSizing: 'border-box', padding: 12, background: 'transparent', color: t.text }}
      >
        <div style={{ borderRadius: rad(18), overflow: 'hidden', background: t.surface, border: `${t.line}px solid ${t.edge}`, boxShadow: '0 8px 12px rgba(0,0,0,0.35)' }}>
          <input
            ref={input} autoFocus type="text" role="combobox" aria-label="Procurar um jogo" aria-expanded={found.length > 0} aria-controls="rapida-lista" aria-autocomplete="list"
            aria-activedescendant={found[chosen] ? `rapida-${found[chosen].id}` : undefined}
            placeholder="Que jogo queres abrir?" value={query} spellCheck={false} onChange={(e) => { setQuery(e.target.value); setAt(0) }} onKeyDown={onKeyDown}
            style={{ width: '100%', height: 60, boxSizing: 'border-box', padding: '0 20px', border: 0, outline: 0, background: 'transparent', color: t.text, font: 'inherit', fontSize: 19 }}
          />
          <div id="rapida-lista" role="listbox" aria-label={query.trim() ? 'Jogos encontrados' : 'Jogos recentes'} style={{ borderTop: found.length > 0 ? `1px solid ${t.sep}` : 0, padding: found.length > 0 ? 8 : 0 }}>
            {found.map((g, i) => {
              const on = i === chosen
              const action = g.installed ? actionLabel(g) : 'Ver página'
              return (
                <div
                  key={g.id} id={`rapida-${g.id}`} role="option" aria-selected={on} aria-label={`${g.name}, ${action}`} onMouseMove={() => { if (!on) setAt(i) }} onClick={(e) => open(g, e.ctrlKey)}
                  style={{ display: 'flex', alignItems: 'center', gap: 14, height: 56, padding: '0 12px', borderRadius: rad(12), background: on ? t.accentSoft : 'transparent', cursor: 'pointer' }}
                >
                  <Cover g={g} style={{ flex: 'none', width: 82, height: 38, borderRadius: rad(6), objectFit: 'cover' }} />
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 15, fontWeight: 600 }}>{g.name}</span>
                  <span style={{ flex: 'none', fontSize: 13, color: on ? t.accentText : t.sub }}>{action}</span>
                </div>
              )
            })}
          </div>
          {nothing && <p role="status" style={{ margin: 0, padding: '0 20px 18px', fontSize: 14, color: t.sub }}>{nothing}</p>}
          {found.length > 0 && <p style={{ margin: 0, padding: '0 20px 12px', fontSize: 12, color: t.sub }}>Enter abre o jogo. Ctrl+Enter abre a página dele. Esc fecha.</p>}
        </div>
      </div>
    </ThemeContext.Provider>
  )
}
