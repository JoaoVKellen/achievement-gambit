import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { api, useData } from '../data'
import { fmtDuration } from '../format'
import { glass } from '../glass'
import { activityText, useActivities } from '../launch'
import { useTheme } from '../theme'
import { IslandNewsFace, NEWS_CSS, NEWS_SIZE, useIslandNews } from './IslandNews'

const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties

/** À esquerda da ilha: o jogo aberto e há quanto tempo. Um clique abre a página dele. */
export function SessionBubble({ onOpenGame }: { onOpenGame?: (id: number) => void }): JSX.Element | null {
  const t = useTheme()
  const { data } = useData((a) => a.getOverlay(), [])
  const [now, setNow] = useState(() => Date.now())
  const started = data?.running ? data.sessionStartedAt : null
  useEffect(() => {
    if (started === null) return
    setNow(Date.now())
    const h = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(h)
  }, [started])
  const game = data?.game
  if (!game || started === null) return null
  const time = fmtDuration(now / 1000 - started)
  return (
    <button
      type="button" className="ag-bubble" data-testid="island-session" aria-label={`A jogar ${game.name} há ${time}`} title={game.name} onClick={() => onOpenGame?.(game.id)}
      style={{ ...glass(t, true), ...noDrag, display: 'flex', alignItems: 'center', gap: 7, height: 26, maxWidth: 200, padding: '0 11px', boxSizing: 'border-box', borderRadius: 13, color: t.text, font: 'inherit', fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
    >
      <span className="ag-live-dot" aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 999, background: t.green, flex: '0 0 auto' }} />
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{game.name}</span>
      <span style={{ color: t.sub, fontVariantNumeric: 'tabular-nums' }}>{time}</span>
    </button>
  )
}

const R = 8
const C = 2 * Math.PI * R

/** À direita da ilha: a instalação em curso, num anel. Um clique volta a mostrar os detalhes. */
export function InstallBubble(): JSX.Element | null {
  const t = useTheme()
  const { items, show, useIsland } = useActivities()
  // com a ilha à vista, os pop-ups das instalações podem recolher-se para aqui
  useEffect(() => useIsland(), [useIsland])
  const all = items.filter((a) => a.phase === 'a-instalar')
  const a = all[0]
  if (!a) return null
  const pct = a.percent
  return (
    <button
      type="button" className="ag-bubble" data-testid="island-install" onClick={() => all.forEach((x) => show(x.id))}
      aria-label={`${activityText(a).title} ${a.gameName}${pct !== null ? `, ${pct}%` : ''}`} title={a.gameName}
      style={{ ...glass(t, true), ...noDrag, display: 'flex', alignItems: 'center', gap: 6, height: 26, padding: pct !== null ? '0 10px 0 4px' : '0 4px', boxSizing: 'border-box', borderRadius: 13, color: t.text, font: 'inherit', fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className={pct === null ? 'ag-spin' : undefined}>
        <circle cx="10" cy="10" r={R} fill="none" stroke={t.fill} strokeWidth="2.5" />
        <circle cx="10" cy="10" r={R} fill="none" stroke={t.dark ? t.accentBright : t.accentBtn} strokeWidth="2.5" strokeLinecap="round" transform="rotate(-90 10 10)"
          strokeDasharray={`${(C * (pct ?? 25)) / 100} ${C}`} style={{ transition: 'stroke-dasharray .8s ease' }} />
      </svg>
      {pct !== null && `${pct}%`}
      {all.length > 1 && <span style={{ color: t.sub }}>+{all.length - 1}</span>}
    </button>
  )
}

/** Conquista ganha com a app à vista: a ilha abre-se para a contar e volta ao tamanho dela. */
export function useTitleNews(): { open: boolean; node: JSX.Element | null } {
  const t = useTheme()
  const [hover, setHover] = useState(false)
  const { news, push, done } = useIslandNews(hover)
  const add = useRef(push)
  add.current = push
  useEffect(() => api().onOverlayEvent((e) => { if (e.kind === 'news') for (const toast of e.items) add.current({ kind: 'toast', toast }) }), [])
  if (!news) return { open: false, node: null }
  const size = NEWS_SIZE[news.kind]
  const vars = { '--acc': t.dark ? t.accentBright : t.accentText, '--btn': t.accentBtn, '--sub': t.sub, '--track': t.fill } as CSSProperties
  return {
    open: true,
    node: (
      <div
        data-testid="island-news" className="ag-island-news" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onClick={done}
        style={{ ...glass(t, true), ...vars, ...noDrag, width: size.w, height: size.h, boxSizing: 'border-box', borderRadius: 24, overflow: 'hidden', color: t.text, cursor: 'pointer', boxShadow: `${t.hi}, 0 18px 40px rgba(0,0,0,${t.dark ? 0.35 : 0.16})` }}
      >
        <style>{NEWS_CSS}</style>
        <IslandNewsFace news={news} view={null} friend={null} hint="" onDone={done} />
      </div>
    )
  }
}
