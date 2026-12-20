import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useEffect, useState } from 'react'
import type { ToastPayload } from '../../shared/api'
import { IconTrophy } from './components/Icons'
import { fmtNum } from './format'
import { DEFAULT_APPEARANCE, RARITY, makeTheme, type Theme } from './theme'
import { playChosenSound } from './sound'

/** Lê o conteúdo do pop-up do endereço da janela (?toast=...). */
export function readToast(search: string): ToastPayload | null {
  try {
    const raw = new URLSearchParams(search).get('toast')
    if (!raw) return null
    const p = JSON.parse(raw) as ToastPayload
    if (p && (p.kind === 'unlock' || p.kind === 'summary')) return p
  } catch {
    // endereço estranho: nada a mostrar
  }
  return null
}

const TOAST_CSS = `
@keyframes agToastIn{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}
.ag-toast{animation:agToastIn .45s cubic-bezier(.34,1.56,.64,1) both}
@media (prefers-reduced-motion: reduce){.ag-toast{animation:none}}
`

function themeFor(dark: boolean): Theme {
  return makeTheme({ ...DEFAULT_APPEARANCE, mode: dark ? 'escuro' : 'claro', look: 'solido' })
}

/** Pop-up de conquista desbloqueada, numa janela própria por cima do jogo. */
export function ToastView({ toast }: { toast: ToastPayload }): JSX.Element {
  const t = themeFor(toast.dark)
  const [iconFailed, setIconFailed] = useState(false)
  // o som escolhido em Definições › Notificações toca quando o pop-up aparece
  useEffect(() => {
    let cancelled = false
    playChosenSound(() => cancelled)
    return () => {
      cancelled = true
    }
  }, [])
  const card = {
    position: 'absolute' as const, inset: 6, boxSizing: 'border-box' as const, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px',
    borderRadius: 18, background: toast.dark ? 'rgba(30,33,40,0.96)' : 'rgba(241,243,246,0.97)',
    border: `1px solid ${toast.dark ? 'rgba(255,255,255,0.10)' : 'rgba(20,26,40,0.10)'}`,
    boxShadow: '0 10px 28px rgba(0,0,0,0.35)', color: t.text, fontFamily: 'Inter, system-ui, sans-serif', overflow: 'hidden'
  }
  if (toast.kind === 'summary') {
    return (
      <div className="ag-toast" role="status" style={card}>
        <style>{TOAST_CSS}</style>
        <Badge t={t} bg={t.accentSoft} fg={t.accentText} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: t.accentText }}>Conquistas desbloqueadas</div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>E mais {fmtNum(toast.count)} {toast.count === 1 ? 'conquista' : 'conquistas'}</div>
          <div style={{ fontSize: 12, color: t.sub }}>Vê tudo no ecrã Conquistas.</div>
        </div>
        <Xp t={t} xp={toast.xp} />
      </div>
    )
  }
  const r = RARITY[toast.rarityTier]
  return (
    <div className="ag-toast" role="status" style={card}>
      <style>{TOAST_CSS}</style>
      {toast.iconUrl && !iconFailed ? (
        <img
          src={toast.iconUrl} alt="" width={56} height={56} onError={() => setIconFailed(true)}
          style={{ flex: '0 0 auto', width: 56, height: 56, borderRadius: 12, objectFit: 'cover' }}
        />
      ) : (
        <Badge t={t} bg={r.bg(t)} fg={r.fg(t)} />
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: t.accentText, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {toast.test ? 'Notificação de teste' : 'Conquista desbloqueada'} · {toast.gameName}
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{toast.name}</div>
        {toast.description && (
          <div style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{toast.description}</div>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
        <Xp t={t} xp={toast.xp} />
        {toast.rarityTier !== 'sem-dados' && (
          <span style={{ fontSize: 11, fontWeight: 600, color: r.fg(t) }}>
            {r.label}{toast.rarityPct !== null ? ` · ${toast.rarityPct.toLocaleString('pt-PT', { maximumFractionDigits: 1 })}%` : ''}
          </span>
        )}
      </div>
    </div>
  )
}

function Badge({ t, bg, fg }: { t: Theme; bg: string; fg: string }): JSX.Element {
  return (
    <div aria-hidden="true" style={{ flex: '0 0 auto', width: 56, height: 56, borderRadius: 12, background: bg, color: fg, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${t.sep}` }}>
      <IconTrophy size={28} />
    </div>
  )
}

function Xp({ t, xp }: { t: Theme; xp: number }): JSX.Element {
  return (
    <span style={{ padding: '3px 9px', borderRadius: 999, background: t.accentBtn, color: '#FFFFFF', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>
      +{fmtNum(xp)} XP
    </span>
  )
}
