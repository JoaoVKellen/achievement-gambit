import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react'
import type { AmbientPalette, MediaState, OverlayView } from '../../shared/api'
import { api } from './data'
import { IconChat, IconTrophy } from './components/Icons'
import { fmtLongDate, fmtNum, fmtPct } from './format'

/** Lê ?overlay=1 do endereço da janela. */
export const isOverlay = (search: string): boolean => new URLSearchParams(search).get('overlay') === '1'

const steamHeader = (appId: number): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`

const CSS = `
html,body{margin:0;background:transparent;overflow:hidden}
.ov-w{background:linear-gradient(150deg,rgba(255,255,255,0.16) 0%,rgba(255,255,255,0.06) 50%,var(--tint) 100%),rgba(16,18,24,0.58);border:1px solid rgba(255,255,255,0.14);box-shadow:inset 0 1px 0 rgba(255,255,255,0.28),0 10px 30px rgba(0,0,0,0.22);border-radius:28px;color:#F2F4F8}
.ov-in{animation:ovIn .42s cubic-bezier(.2,.8,.2,1) both}
.ov-in.d1{animation-delay:.04s}.ov-in.d2{animation-delay:.08s}.ov-in.d3{animation-delay:.12s}
@keyframes ovIn{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}
.ov-island{transition:width .4s cubic-bezier(.34,1.3,.64,1),height .4s cubic-bezier(.34,1.3,.64,1),border-radius .4s ease}
.ov-eq span{display:inline-block;width:3px;margin:0 1px;border-radius:2px;background:var(--acc);animation:ovEq 1s ease-in-out infinite alternate}
.ov-eq span:nth-child(2){animation-delay:.2s}.ov-eq span:nth-child(3){animation-delay:.4s}.ov-eq span:nth-child(4){animation-delay:.1s}
@keyframes ovEq{from{height:4px}to{height:14px}}
.ov-paused .ov-eq span{animation:none;height:4px}
.ov-btn{font:inherit;color:inherit;background:none;border:0;cursor:pointer;border-radius:999px}
.ov-btn:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
@media (prefers-reduced-motion: reduce){.ov-in,.ov-island,.ov-eq span{animation:none;transition:none}}
`

const rgba = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const duration = (secs: number): string => {
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60)
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m} min`
}

/** Quick overlay por cima do jogo: hora, música, sessão, próxima conquista e Discord. */
export function OverlayView(): JSX.Element {
  const [view, setView] = useState<OverlayView | null>(null)
  const [media, setMedia] = useState<MediaState | null>(null)
  const [palette, setPalette] = useState<AmbientPalette | null>(null)
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState(() => new Date())
  // cada abertura volta a animar a entrada
  const [round, setRound] = useState(0)

  useEffect(() => {
    const load = (): void => {
      setRound((r) => r + 1)
      setNow(new Date())
      void api().getOverlay().then(setView).catch(() => undefined)
    }
    load()
    return api().onDataChanged(load)
  }, [])

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000)
    let live = true
    const poll = (): void => { void api().getMedia().then((m) => { if (live) setMedia(m) }).catch(() => undefined) }
    poll()
    const h = setInterval(() => { if (document.visibilityState !== 'hidden') poll() }, 1000)
    return () => { live = false; clearInterval(tick); clearInterval(h) }
  }, [])

  const art = view?.game ? (view.game.steamAppId !== null ? steamHeader(view.game.steamAppId) : view.game.coverUrl) : null
  useEffect(() => {
    if (!art) return
    let live = true
    void api().getArtPalette(art).then((p) => { if (live) setPalette(p) }).catch(() => undefined)
    return () => { live = false }
  }, [art])

  const acc = palette?.accentDark ?? '#8CA9FF'
  const btn = palette?.button ?? '#3D63D6'
  const vars = { '--acc': acc, '--btn': btn, '--tint': rgba(palette?.button ?? '#3D63D6', 0.10) } as CSSProperties
  const close = (): void => { void api().closeOverlay() }
  const stop = (e: MouseEvent): void => e.stopPropagation()
  const control = (cmd: 'toggle' | 'next' | 'previous') => (e: MouseEvent): void => {
    e.stopPropagation()
    if (cmd === 'toggle' && media) setMedia({ ...media, playing: !media.playing })
    void api().mediaControl(cmd)
  }

  const pos = media ? Math.min(media.duration || Infinity, media.position + (media.playing && media.updatedAt ? Math.max(0, (Date.now() - media.updatedAt) / 1000) : 0)) : 0
  const pct = media && media.duration > 0 ? Math.min(100, (pos / media.duration) * 100) : 0
  const sessionSecs = view?.sessionStartedAt ? Math.max(0, Math.floor(now.getTime() / 1000) - view.sessionStartedAt) : 0
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const label: CSSProperties = { fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', color: 'rgba(255,255,255,0.66)' }

  return (
    <div
      key={round} data-testid="overlay" onClick={close}
      style={{ ...vars, position: 'fixed', inset: 0, fontFamily: 'Inter, system-ui, sans-serif', color: '#F2F4F8', userSelect: 'none',
        background: `radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.42) 100%), linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 55%, ${rgba(palette?.button ?? '#10121A', 0.35)} 100%)` }}
    >
      <style>{CSS}</style>

      {/* data e hora, à maneira do ecrã bloqueado do iPhone */}
      <div className="ov-in" style={{ position: 'absolute', left: 56, top: 44, textShadow: '0 2px 18px rgba(0,0,0,0.35)' }}>
        <div style={{ fontSize: 20, fontWeight: 500, color: 'rgba(255,255,255,0.88)' }}>{fmtLongDate(now)}</div>
        <div data-testid="overlay-time" style={{ fontSize: 96, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1 }}>{time}</div>
      </div>

      {/* ilha da música */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 36, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
        <div
          role="button" tabIndex={0} aria-label={media ? `${media.title}, ${media.artist}` : 'Nada a tocar'} aria-expanded={open}
          className={`ov-island ov-in${media?.playing ? '' : ' ov-paused'}`}
          onClick={(e) => { stop(e); setOpen((o) => !o) }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen((o) => !o) } }}
          style={{ pointerEvents: 'auto', cursor: 'pointer', background: 'rgba(6,7,10,0.92)', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 12px 34px rgba(0,0,0,0.45)', overflow: 'hidden',
            width: open ? 380 : 280, height: open ? 222 : 40, borderRadius: open ? 30 : 20 }}
        >
          {!open ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 40, padding: '0 14px' }}>
              <Cover src={media?.cover ?? null} size={24} radius={6} />
              <div style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: media ? '#fff' : 'rgba(255,255,255,0.6)' }}>
                {media ? `${media.title}${media.artist ? ` · ${media.artist}` : ''}` : 'Nada a tocar'}
              </div>
              {media && <span className="ov-eq" aria-hidden="true" style={{ display: 'flex', alignItems: 'center', height: 16 }}><span /><span /><span /><span /></span>}
            </div>
          ) : (
            <div style={{ padding: '18px 20px' }}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <Cover src={media?.cover ?? null} size={58} radius={14} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{media?.title ?? 'Nada a tocar'}</div>
                  <div style={{ fontSize: 13, color: '#A3A8B5', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{media ? media.artist || media.album : 'Põe música no Spotify ou noutra app'}</div>
                </div>
                {media && <span className="ov-eq" aria-hidden="true" style={{ display: 'flex', alignItems: 'center', height: 18 }}><span /><span /><span /><span /></span>}
              </div>
              <div style={{ marginTop: 14, height: 4, borderRadius: 4, background: 'rgba(255,255,255,0.15)' }}>
                <div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: '#fff' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#A3A8B5', marginTop: 5 }}>
                <span>{media ? mmss(pos) : '0:00'}</span><span>{media && media.duration ? `-${mmss(Math.max(0, media.duration - pos))}` : ''}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 34, fontSize: 22, marginTop: 4 }}>
                <button type="button" className="ov-btn" aria-label="Anterior" disabled={!media} onClick={control('previous')}>⏮</button>
                <button type="button" className="ov-btn" aria-label={media?.playing ? 'Pausa' : 'Tocar'} disabled={!media} onClick={control('toggle')}
                  style={{ width: 42, height: 42, background: '#fff', color: '#06070A', fontSize: 16 }}>{media?.playing ? '❚❚' : '▶'}</button>
                <button type="button" className="ov-btn" aria-label="Seguinte" disabled={!media} onClick={control('next')}>⏭</button>
              </div>
              <div style={{ textAlign: 'center', fontSize: 11, color: '#7D8391', marginTop: 8 }}>{media ? `${media.app} · música do Windows` : 'Música do Windows'}</div>
            </div>
          )}
        </div>
      </div>

      <button type="button" className="ov-btn ov-w ov-in" onClick={(e) => { stop(e); close() }}
        style={{ position: 'absolute', right: 40, top: 44, padding: '10px 16px', fontSize: 13, fontWeight: 600 }}>
        Fechar · {view?.hotkey ?? 'Ctrl+Shift+G'}
      </button>

      {/* widgets */}
      <div onClick={stop} style={{ position: 'absolute', left: 56, right: 56, bottom: 44, display: 'grid', gridTemplateColumns: '1fr 1.15fr 1.3fr', gap: 20, alignItems: 'end' }}>
        <section className="ov-w ov-in d1" aria-label="Esta sessão" style={{ padding: 22 }}>
          <div style={label}>ESTA SESSÃO</div>
          {view?.running ? (
            <>
              <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 6 }}>{duration(sessionSecs)}</div>
              <div style={{ display: 'flex', gap: 18, marginTop: 10, fontSize: 14, color: 'rgba(255,255,255,0.88)' }}>
                <span>{view.sessionUnlocks === 1 ? '1 conquista' : `${fmtNum(view.sessionUnlocks)} conquistas`}</span>
                <span style={{ color: 'var(--acc)', fontWeight: 600 }}>+{fmtNum(view.sessionXp)} XP</span>
              </div>
            </>
          ) : (
            <div style={{ fontSize: 15, marginTop: 10, color: 'rgba(255,255,255,0.8)', lineHeight: 1.45 }}>Nenhum jogo aberto pelo Gambit.{view?.game ? ' A mostrar o último jogado.' : ''}</div>
          )}
          {view?.game && <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 10 }}>{view.game.name}</div>}
        </section>

        <section className="ov-w ov-in d2" aria-label="Próxima conquista" style={{ padding: 22 }}>
          <div style={label}>PRÓXIMA CONQUISTA</div>
          {view?.next ? (
            <>
              <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginTop: 12 }}>
                {view.next.iconUrl
                  ? <img src={view.next.iconUrl} alt="" width={52} height={52} style={{ borderRadius: 14, flex: '0 0 auto' }} />
                  : <div style={{ width: 52, height: 52, borderRadius: 14, background: 'linear-gradient(135deg, var(--btn), var(--acc))', display: 'grid', placeItems: 'center', flex: '0 0 auto' }}><IconTrophy size={24} /></div>}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>{view.next.name}</div>
                  {view.next.rarityPct !== null && <div style={{ fontSize: 12, color: 'var(--acc)', fontWeight: 600 }}>{fmtPct(view.next.rarityPct)} dos jogadores têm</div>}
                </div>
              </div>
              {view.next.progress ? (
                <div style={{ marginTop: 14, height: 6, borderRadius: 6, background: 'rgba(255,255,255,0.15)' }}>
                  <div style={{ width: `${Math.round((view.next.progress.current / view.next.progress.total) * 100)}%`, height: '100%', borderRadius: 6, background: 'var(--acc)' }} />
                </div>
              ) : view.next.description && (
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 12, lineHeight: 1.45 }}>{view.next.description}</div>
              )}
            </>
          ) : (
            <div style={{ fontSize: 15, marginTop: 10, color: 'rgba(255,255,255,0.8)' }}>{view?.game ? 'Já tens todas as conquistas deste jogo.' : 'Sem jogo para mostrar.'}</div>
          )}
        </section>

        <section className="ov-w ov-in d3" aria-label="Discord" style={{ padding: '20px 22px' }}>
          <div style={{ ...label, display: 'flex', alignItems: 'center', gap: 8 }}><IconChat size={14} /> DISCORD</div>
          <div style={{ fontSize: 14, marginTop: 12, color: 'rgba(255,255,255,0.82)', lineHeight: 1.5 }}>
            Os amigos online e as mensagens aparecem aqui quando ligares a conta do Discord.
          </div>
        </section>
      </div>
    </div>
  )
}

function Cover({ src, size, radius }: { src: string | null; size: number; radius: number }): JSX.Element {
  return src
    ? <img src={src} alt="" width={size} height={size} style={{ borderRadius: radius, objectFit: 'cover', flex: '0 0 auto' }} />
    : <div aria-hidden="true" style={{ width: size, height: size, borderRadius: radius, flex: '0 0 auto', background: 'linear-gradient(135deg, var(--btn), var(--acc))' }} />
}
