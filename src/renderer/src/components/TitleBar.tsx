import type { CSSProperties } from 'react'
import { useTheme } from '../theme'
import { IconMoon, IconSun } from './Icons'
import appIcon from '../assets/app-icon.webp'
import { TitleBarIsland } from './MusicIsland'

/** Altura da barra (igual à do overlay dos botões do Windows no processo principal). */
export const TITLE_BAR_HEIGHT = 36
/** Espaço à direita ocupado pelos botões minimizar/maximizar/fechar do Windows. */
const WINDOW_BUTTONS = 150

const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties
const drag = { WebkitAppRegion: 'drag' } as CSSProperties

/**
 * Barra de título própria, sem moldura nem menu do Windows: arrasta a janela e tem o botão
 * de tema (lua/sol) ao lado dos botões da janela. A pesquisa vive na Biblioteca; o centro
 * tem a ilha da música (dynamic island, proposta v3). Sem fundo nem linha por baixo:
 * a barra corre como parte da janela, sem separação do resto da app.
 */
export function TitleBar({ onToggleMode, onBigPicture, padConnected = false }: { onToggleMode: () => void; onBigPicture?: () => void; padConnected?: boolean }): JSX.Element {
  const t = useTheme()
  return (
    <header
      data-testid="title-bar"
      style={{ flex: '0 0 auto', position: 'relative', zIndex: 20, height: TITLE_BAR_HEIGHT, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 12, padding: `0 ${WINDOW_BUTTONS}px 0 14px`, color: t.sub, background: 'transparent', ...drag }}
    >
      <img src={appIcon} alt="" width={18} height={18} style={{ display: 'block', borderRadius: 5 }} />
      <div style={{ flex: 1 }} />
      <TitleBarIsland accent={t.dark ? t.accentBright : t.accentText} button={t.accentBtn} />
      {onBigPicture && (
        <button
          type="button" onClick={onBigPicture} aria-label="Abrir o Big Picture" title="Big Picture (View + Menu no comando)"
          style={{ height: 26, padding: '0 10px', border: 0, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 7, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer', background: padConnected ? (t.dark ? '#FFFFFF' : t.accentBtn) : 'transparent', color: padConnected ? (t.dark ? '#0B0C10' : '#FFFFFF') : t.sub, ...noDrag }}
        >
          <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><rect x="1" y="1" width="14" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M5 11h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          {padConnected && 'Big Picture'}
        </button>
      )}
      <button
        type="button" onClick={onToggleMode}
        aria-label={t.dark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'} title={t.dark ? 'Tema claro' : 'Tema escuro'}
        style={{ width: 30, height: 26, border: 0, borderRadius: 8, background: 'transparent', color: t.sub, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', ...noDrag }}
      >
        {t.dark ? <IconSun /> : <IconMoon />}
      </button>
    </header>
  )
}
