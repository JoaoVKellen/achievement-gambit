import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useEffect, useState } from 'react'
import '@fontsource/cinzel/400.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/pixelify-sans/400.css'
import type { ToastPayload } from '../../shared/api'
import { ACCENTS, TOAST_STYLES, isConsole, isOwnTheme, type ToastShape } from '../../shared/appStyle'
import { ConsoleToast } from './consolas/ConsoleToast'
import { UrsoToast } from './urso/UrsoToast'
import '@fontsource/jersey-20/400.css'
import { IconFlag, IconTag, IconTrophy } from './components/Icons'
import { fmtNum, fmtPrice } from './format'
import { DEFAULT_APPEARANCE, RARITY, makeTheme, type Theme } from './theme'
import { playChosenSound } from './sound'
import { tagToastTitle } from './toastText'

/** Lê o conteúdo do pop-up do endereço da janela (?toast=...). */
export function readToast(search: string): ToastPayload | null {
  try {
    const raw = new URLSearchParams(search).get('toast')
    if (!raw) return null
    const p = JSON.parse(raw) as ToastPayload
    if (p && (p.kind === 'unlock' || p.kind === 'summary' || p.kind === 'price' || p.kind === 'challenge' || p.kind === 'tag')) return p
  } catch {
    // endereço estranho: nada a mostrar
  }
  return null
}

/** Estilo, cor e lado do aviso, também no endereço; sem eles é o cartão de sempre. */
export interface ToastStyling { style: ToastShape; color: string; side: 'esquerdo' | 'centro' | 'direito' }
export function readToastStyling(search: string): ToastStyling {
  const q = new URLSearchParams(search)
  const style = q.get('estilo')
  const color = q.get('cor')
  const side = q.get('lado')
  return {
    style: isConsole(style) || isOwnTheme(style) ? style : TOAST_STYLES.map((o) => o.key).find((k): k is Exclude<typeof k, 'tema'> => k !== 'tema' && k === style) ?? 'ilha',
    color: color && /^[0-9a-f]{6}$/i.test(color) ? `#${color}` : ACCENTS.ouro.dark,
    side: side === 'esquerdo' || side === 'centro' ? side : 'direito'
  }
}

/** O que dizem os avisos com estilo próprio: uma linha principal, outra pequena e o XP. */
export function toastLines(p: Exclude<ToastPayload, { kind: 'price' }>): { title: string; line: string; xp: number | null } {
  switch (p.kind) {
    case 'unlock': return { title: p.name, line: p.test ? 'notificação de teste' : `conquista desbloqueada · ${p.gameName}`, xp: p.xp }
    case 'summary': return { title: `Mais ${fmtNum(p.count)} ${p.count === 1 ? 'conquista' : 'conquistas'}`, line: 'conquistas desbloqueadas', xp: p.xp }
    case 'challenge': return { title: p.title, line: 'desafio cumprido', xp: p.xp }
    case 'tag': if (p.what === 'roupa') return { title: p.names.join(', '), line: p.names.length === 1 ? 'roupa nova para os pets' : 'roupas novas para os pets', xp: null }
      if (p.what === 'pet') return { title: p.names.join(', '), line: p.names.length === 1 ? 'pet novo' : 'pets novos', xp: null }
      return { title: tagToastTitle(p.names), line: p.names.length === 1 ? 'etiqueta nova' : 'etiquetas novas', xp: null }
  }
}

const oneLine = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const

function StyledToast({ toast, look }: { toast: Exclude<ToastPayload, { kind: 'price' }>; look: ToastStyling }): JSX.Element {
  const { title, line, xp } = toastLines(toast)
  if (look.style === 'urso') return <><style>{TOAST_CSS}</style><UrsoToast toast={toast} title={title} line={line} /></>
  if (isConsole(look.style)) return <><style>{TOAST_CSS}</style><ConsoleToast kind={look.style} tint={look.color} toast={toast} title={title} line={line} /></>
  if (look.style === 'epico') {
    return (
      <div className="ag-toast-epico" role="status" data-style="epico" style={{ position: 'absolute', inset: '14px 0', boxSizing: 'border-box', padding: '0 14%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, textAlign: 'center', color: '#F3E9D2', fontFamily: 'Cinzel, Georgia, serif', background: 'linear-gradient(90deg, rgba(12,9,5,0), rgba(12,9,5,0.92) 18% 82%, rgba(12,9,5,0))' }}>
        <style>{TOAST_CSS}</style>
        <div className="ag-toast-epico-title" style={{ maxWidth: '100%', fontSize: 44, lineHeight: 1.15, fontWeight: 700, color: look.color, ...oneLine }}>{title}</div>
        <div style={{ maxWidth: '100%', fontSize: 16, ...oneLine }}>{line}{xp !== null && ` · +${fmtNum(xp)} XP`}</div>
      </div>
    )
  }
  if (look.style === 'cartucho') {
    return (
      <div className="ag-toast" role="status" data-style="cartucho" style={{ position: 'absolute', inset: 8, boxSizing: 'border-box', padding: '12px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, background: '#30344F', color: '#FFF6DF', border: '4px solid #FFF6DF', outline: '4px solid #1B1D2E', fontFamily: '"Pixelify Sans", system-ui, sans-serif', fontSize: 18, lineHeight: 1.3 }}>
        <style>{TOAST_CSS}</style>
        <div style={{ fontSize: 14, color: '#C6C8DE', ...oneLine }}>{line}</div>
        <div style={{ fontSize: 22, ...oneLine }}>{title}</div>
        {xp !== null && <div style={{ color: look.color }}>+{fmtNum(xp)} XP</div>}
      </div>
    )
  }
  const radius = look.side === 'direito' ? '30px 0 0 30px' : look.side === 'esquerdo' ? '0 30px 30px 0' : 30
  return (
    <div className="ag-toast" role="status" data-style="minimo" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: look.side === 'direito' ? 'flex-end' : look.side === 'esquerdo' ? 'flex-start' : 'center', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <style>{TOAST_CSS}</style>
      <div style={{ boxSizing: 'border-box', maxWidth: '100%', height: 44, padding: '0 18px 0 14px', borderRadius: radius, background: look.color, color: '#14110B', display: 'flex', alignItems: 'center', gap: 9, fontSize: 14, fontWeight: 700 }}>
        <span aria-hidden="true" style={{ display: 'flex', flex: '0 0 auto' }}><IconTrophy size={20} /></span>
        <span style={{ minWidth: 0, ...oneLine }}>{title}</span>
      </div>
    </div>
  )
}

const TOAST_CSS = `
@keyframes agToastIn{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}
.ag-toast{animation:agToastIn .45s cubic-bezier(.34,1.56,.64,1) both}
@keyframes agToastEpic{from{opacity:0;clip-path:inset(0 50%)}to{opacity:1;clip-path:inset(0)}}
@keyframes agToastEpicText{from{letter-spacing:.3em;opacity:0}to{letter-spacing:.04em;opacity:1}}
.ag-toast-epico{animation:agToastEpic .7s cubic-bezier(.2,.8,.2,1) both}
.ag-toast-epico-title{letter-spacing:.04em;animation:agToastEpicText 1.2s cubic-bezier(.2,.8,.2,1) .15s both}
@media (prefers-reduced-motion: reduce){.ag-toast,.ag-toast-epico,.ag-toast-epico-title{animation:none}}
`

function themeFor(dark: boolean): Theme {
  return makeTheme({ ...DEFAULT_APPEARANCE, mode: dark ? 'escuro' : 'claro', look: 'solido' })
}

/** Pop-up de conquista desbloqueada, numa janela própria por cima do jogo. */
export function ToastView({ toast, look }: { toast: ToastPayload; look?: ToastStyling }): JSX.Element {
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
  if (look && look.style !== 'ilha' && toast.kind !== 'price') return <StyledToast toast={toast} look={look} />
  const card = {
    position: 'absolute' as const, inset: 6, boxSizing: 'border-box' as const, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px',
    borderRadius: 18, background: toast.dark ? 'rgba(30,33,40,0.96)' : 'rgba(241,243,246,0.97)',
    border: `1px solid ${toast.dark ? 'rgba(255,255,255,0.10)' : 'rgba(20,26,40,0.10)'}`,
    boxShadow: '0 10px 28px rgba(0,0,0,0.35)', color: t.text, fontFamily: 'Inter, system-ui, sans-serif', overflow: 'hidden'
  }
  if (toast.kind === 'price') {
    return (
      <div className="ag-toast" role="status" style={card}>
        <style>{TOAST_CSS}</style>
        {toast.imageUrl && !iconFailed ? (
          <img
            src={toast.imageUrl} alt="" width={92} height={43} onError={() => setIconFailed(true)}
            style={{ flex: '0 0 auto', width: 92, height: 43, borderRadius: 10, objectFit: 'cover' }}
          />
        ) : (
          <Badge t={t} bg={t.accentSoft} fg={t.accentText} icon={<IconTag size={26} />} />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: t.accentText }}>Chegou ao teu preço alvo</div>
          <div style={{ fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{toast.title}</div>
          <div style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {toast.shop} · alvo {fmtPrice(toast.target, 'EUR')}
          </div>
        </div>
        <span style={{ padding: '4px 10px', borderRadius: 999, background: t.accentBtn, color: '#FFFFFF', fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
          {fmtPrice(toast.price, toast.currency)}
        </span>
      </div>
    )
  }
  if (toast.kind === 'challenge') {
    return (
      <div className="ag-toast" role="status" style={card}>
        <style>{TOAST_CSS}</style>
        <Badge t={t} bg={t.accentSoft} fg={t.accentText} icon={<IconFlag size={26} />} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: t.accentText }}>Desafio cumprido</div>
          <div style={{ fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{toast.title}</div>
          {toast.rewardTitle && (
            <div style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Ganhaste o título «{toast.rewardTitle}»
            </div>
          )}
        </div>
        <Xp t={t} xp={toast.xp} />
      </div>
    )
  }
  if (toast.kind === 'tag') {
    return (
      <div className="ag-toast" role="status" style={card}>
        <style>{TOAST_CSS}</style>
        <Badge t={t} bg={t.accentSoft} fg={t.accentText} icon={<IconTag size={26} />} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: t.accentText }}>{toast.what === 'roupa' ? 'Roupa nova para os pets' : toast.what === 'pet' ? (toast.names.length === 1 ? 'Abriste um pet' : 'Abriste pets novos') : toast.names.length === 1 ? 'Etiqueta nova' : 'Etiquetas novas'}</div>
          <div style={{ fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{toast.what ? toast.names.join(', ') : tagToastTitle(toast.names)}</div>
          <div style={{ fontSize: 12, color: t.sub }}>{toast.what === 'roupa' ? 'Veste-a nas Definições ou no perfil.' : toast.what === 'pet' ? 'Escolhe-o nas Definições ou no perfil.' : `Abre o Perfil para a${toast.names.length === 1 ? '' : 's'} mostrares.`}</div>
        </div>
      </div>
    )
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

function Badge({ t, bg, fg, icon }: { t: Theme; bg: string; fg: string; icon?: JSX.Element }): JSX.Element {
  return (
    <div aria-hidden="true" style={{ flex: '0 0 auto', width: 56, height: 56, borderRadius: 12, background: bg, color: fg, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${t.sep}` }}>
      {icon ?? <IconTrophy size={28} />}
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
