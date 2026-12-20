import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useEffect, useState, type CSSProperties, type FocusEvent, type MouseEvent } from 'react'
import type { AmbientPalette, OverlayView } from '../../shared/api'
import { api } from './data'
import { IconChat, IconTrophy } from './components/Icons'
import { fmtLongDate, fmtNum, fmtPct } from './format'
import { Cover, Eq, ISLAND_CSS, IdleIsland, IslandPanel, ON_DARK, useMedia } from './components/MusicIsland'
import { PlaylistBrowser, canBrowse, useMusicLibrary } from './components/Playlists'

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
.ov-btn{font:inherit;color:inherit;background:none;border:0;cursor:pointer;border-radius:999px}
.ov-btn:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.ov-frame{position:absolute;inset:clamp(20px,4vh,44px) clamp(24px,3.2vw,56px);display:grid;grid-template-rows:auto 1fr auto;pointer-events:none}
.ov-top{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:start;gap:20px}
.ov-top>*{margin-top:0}
.ov-isl{border-radius:26px}
.ov-isl:focus-visible{outline:2px solid var(--acc);outline-offset:3px}
@media (prefers-reduced-motion: reduce){.ov-in,.ov-island{animation:none;transition:none}}
`

const rgba = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
const duration = (secs: number): string => {
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60)
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m} min`
}

/** Quick overlay por cima do jogo: hora, música, sessão, próxima conquista e Discord. */
export function OverlayView(): JSX.Element {
  const [view, setView] = useState<OverlayView | null>(null)
  const { media, control } = useMedia(1000)
  const [palette, setPalette] = useState<AmbientPalette | null>(null)
  const [open, setOpen] = useState(false)
  const [lists, setLists] = useState(false)
  const { lib, reload: reloadLib } = useMusicLibrary()
  const [now, setNow] = useState(() => new Date())
  // cada abertura volta a animar a entrada
  const [round, setRound] = useState(0)

  useEffect(() => {
    const load = (): void => {
      setNow(new Date())
      void api().getOverlay().then(setView).catch(() => undefined)
    }
    // cada abertura (a janela volta a ficar visível) anima a entrada; os dados novos não
    const shown = (): void => {
      if (document.visibilityState !== 'visible') return
      setRound((r) => r + 1)
      setOpen(false)
      setLists(false)
    }
    load()
    document.addEventListener('visibilitychange', shown)
    const off = api().onDataChanged(load)
    return () => { document.removeEventListener('visibilitychange', shown); off() }
  }, [])

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(tick)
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
  const vars = { '--acc': acc, '--btn': btn, '--ag-eq': acc, '--ag-btn': btn, '--tint': rgba(palette?.button ?? '#3D63D6', 0.10) } as CSSProperties
  const close = (): void => { void api().closeOverlay() }
  const stop = (e: MouseEvent): void => e.stopPropagation()
  const sessionSecs = view?.sessionStartedAt ? Math.max(0, Math.floor(now.getTime() / 1000) - view.sessionStartedAt) : 0
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const label: CSSProperties = { fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', color: 'rgba(255,255,255,0.66)' }
  const box: CSSProperties = { padding: 22, minHeight: 150, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }
  // a ilha abre ao passar o rato (ou ao receber o foco do teclado) e volta a fechar quando sai
  const closeIsland = (): void => { setOpen(false); setLists(false) }
  const leaveIsland = (e: FocusEvent<HTMLDivElement>): void => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeIsland()
  }
  const browse = canBrowse(lib)
  const toggleLists = (): void => { setLists((v) => !v); reloadLib() }
  // as playlists caem por baixo da ilha, no mesmo vidro; a faixa de cima liga-as à ilha para o rato não a fechar
  const playlistsPane = lists && browse && (
    <div onClick={stop} style={{ position: 'absolute', top: '100%', left: '50%', transform: 'translateX(-50%)', width: 420, paddingTop: 10, zIndex: 5 }}>
      <div className="ov-w ag-drop" role="dialog" aria-label="Playlists do Spotify" style={{ borderRadius: 24, overflow: 'hidden' }}>
        <PlaylistBrowser lib={lib} media={media} colors={ON_DARK} onRetry={reloadLib} maxHeight={360} />
      </div>
    </div>
  )
  const ach = view?.achievements ?? { total: 0, unlocked: 0 }
  const noNext = !view?.game
    ? 'Sem jogo para mostrar.'
    : ach.total === 0
      ? 'Ainda não há lista de conquistas para este jogo.'
      : ach.unlocked >= ach.total
        ? `Já tens as ${fmtNum(ach.total)} conquistas deste jogo.`
        : `Faltam ${fmtNum(ach.total - ach.unlocked)} conquistas.`

  return (
    <div
      key={round} data-testid="overlay" onClick={close}
      style={{ ...vars, position: 'fixed', inset: 0, fontFamily: 'Inter, system-ui, sans-serif', color: '#F2F4F8', userSelect: 'none',
        background: `radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.42) 100%), linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 55%, ${rgba(palette?.button ?? '#10121A', 0.35)} 100%)` }}
    >
      <style>{CSS + ISLAND_CSS}</style>

      <div className="ov-frame">
        <div className="ov-top">
          {/* data e hora, à maneira do ecrã bloqueado do iPhone */}
          <div className="ov-in" style={{ justifySelf: 'start', minWidth: 0, textShadow: '0 2px 18px rgba(0,0,0,0.35)' }}>
            <div style={{ fontSize: 'clamp(15px, 1.4vw, 20px)', fontWeight: 500, color: 'rgba(255,255,255,0.88)', lineHeight: '40px', whiteSpace: 'nowrap' }}>{fmtLongDate(now)}</div>
            <div data-testid="overlay-time" style={{ fontSize: 'clamp(56px, 6.6vw, 96px)', fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1 }}>{time}</div>
          </div>

          {/* ilha da música: abre ao passar o rato, fecha quando o rato sai; sem música, só a nota
              (com o Spotify ligado, a nota e o botão das playlists mostram a lista por baixo) */}
          {!media ? (
            <div className="ov-in" onMouseLeave={() => { if (lists) closeIsland() }} onBlur={leaveIsland}
              style={{ position: 'relative', justifySelf: 'center', pointerEvents: 'auto' }}>
              <IdleIsland height={40} wide={198} fontSize={13} color="#FFFFFF" sub="rgba(255,255,255,0.72)"
                className="ov-w" style={{ borderRadius: 20 }} expanded={lists}
                onOpen={browse ? () => { if (lists) closeIsland(); else { setLists(true); reloadLib() } } : undefined} />
              {playlistsPane}
            </div>
          ) : (
            <div
              role="group" tabIndex={0} data-testid="overlay-island"
              aria-label={`Música: ${media.title}${media.artist ? `, ${media.artist}` : ''}`}
              className={`ov-isl ov-in${media.playing ? '' : ' ag-paused'}`}
              onMouseEnter={() => setOpen(true)} onMouseLeave={closeIsland}
              onFocus={() => setOpen(true)} onBlur={leaveIsland}
              onClick={(e) => { stop(e); setOpen(true) }}
              style={{ position: 'relative', pointerEvents: 'auto', cursor: 'default', justifySelf: 'center' }}
            >
              <div className="ov-island ov-w" style={{ overflow: 'hidden', width: open ? 420 : 280, height: open ? 112 : 40, borderRadius: open ? 26 : 20 }}>
                {!open ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 40, padding: '0 14px 0 8px', boxSizing: 'border-box' }}>
                    <Cover src={media.cover} size={26} radius={13} />
                    <div style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#fff' }}>
                      {media.title}{media.artist && <span style={{ color: 'rgba(255,255,255,0.6)', fontWeight: 500 }}> · {media.artist}</span>}
                    </div>
                    <Eq height={16} />
                  </div>
                ) : (
                  <IslandPanel media={media} onControl={control} playlistsOn={lists} onTogglePlaylists={browse ? toggleLists : undefined} />
                )}
              </div>
              {open && playlistsPane}
            </div>
          )}

          <button type="button" className="ov-btn ov-w ov-in" onClick={(e) => { stop(e); close() }}
            style={{ justifySelf: 'end', pointerEvents: 'auto', height: 40, padding: '0 16px', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>
            Fechar · {view?.hotkey ?? 'Ctrl+Shift+G'}
          </button>
        </div>
        <div />

        {/* widgets */}
        {/* três caixas iguais: mesma largura, mesma altura, alinhadas em cima e em baixo */}
        <div data-testid="overlay-widgets" onClick={stop} style={{ pointerEvents: 'auto', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 20, alignItems: 'stretch' }}>
          <section className="ov-w ov-in d1" aria-label="Esta sessão" style={box}>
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
              <div style={{ fontSize: 15, marginTop: 10, color: 'rgba(255,255,255,0.8)', lineHeight: 1.45 }}>Nenhum jogo aberto.{view?.game ? ' A mostrar o último que jogaste.' : ''}</div>
            )}
            {view?.game && <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 10 }}>{view.game.name}</div>}
          </section>

          <section className="ov-w ov-in d2" aria-label="Próxima conquista" style={box}>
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
                    {ach.total > 0 && <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>{fmtNum(ach.unlocked)} de {fmtNum(ach.total)} feitas</div>}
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
              <div style={{ fontSize: 15, marginTop: 10, color: 'rgba(255,255,255,0.8)', lineHeight: 1.45 }}>{noNext}</div>
            )}
          </section>

          <section className="ov-w ov-in d3" aria-label="Discord" style={box}>
            <div style={{ ...label, display: 'flex', alignItems: 'center', gap: 8 }}><IconChat size={14} /> DISCORD</div>
            <div style={{ fontSize: 14, marginTop: 12, color: 'rgba(255,255,255,0.82)', lineHeight: 1.5 }}>
              Os amigos online e as mensagens aparecem aqui quando ligares a conta do Discord.
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

