import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { OVERLAY_WIDGETS, WIDGET_LABELS, clampPct, defaultPosition, type OverlayLayout, type OverlayWidgetId } from '../../shared/overlayLayout'
import { api } from './data'
import { PANEL_CSS, tintVar } from './consolas/cssOverlay'
import { SCENE_CSS, useSceneLook, type LitProps } from './sceneLook'
import { fmtLongDate } from './format'
import { Cover, Eq, ISLAND_CSS, IdleIsland, IslandPanel, ON_DARK, useMedia } from './components/MusicIsland'
import { IslandNewsFace, NEWS_CSS, NEWS_SIZE, islandSide, useIslandNews } from './components/IslandNews'
import { TRACKER_CSS, TrackerWidget } from './components/TrackerWidget'
import { PlaylistBrowser, canBrowse, useMusicLibrary } from './components/Playlists'
import {
  ChatWidget, FriendsWidget, SessionWidget, TimeWidget, WIDGET_CSS, rgba, slotStyle,
  useDiscordChat, useNow, useOverlayData, useOverlayEvents, useOverlayLayout
} from './components/OverlayWidgets'

/** ?overlay=1 é o quick overlay; ?overlay=pinned, os widgets fixos por cima do jogo. */
export const overlayMode = (search: string): 'quick' | 'pinned' | null => {
  const v = new URLSearchParams(search).get('overlay')
  return v === '1' ? 'quick' : v === 'pinned' ? 'pinned' : null
}
/** Lê ?overlay=1 do endereço da janela. */
export const isOverlay = (search: string): boolean => overlayMode(search) === 'quick'

/** Steam Deck, Modo de Jogo: o overlay só se vê; não recebe toques, rato nem teclas. */
export const isViewOnly = (search: string): boolean => new URLSearchParams(search).get('deck') === '1'

const CSS = `
html,body{margin:0;background:transparent;overflow:hidden}
/* os widgets saem da ilha e voltam para ela; por ser transição, fechar a meio dá meia volta sem saltos */
.ov-slot{transition:transform .5s cubic-bezier(.3,1.2,.5,1),opacity .26s ease,--s .9s,--ink .5s,--sub .5s}
.ov-slot.d1{transition-delay:.03s,.03s,0s,0s,0s}.ov-slot.d2{transition-delay:.06s,.06s,0s,0s,0s}.ov-slot.d3{transition-delay:.09s,.09s,0s,0s,0s}
.ov-side{transition:opacity .3s ease,--s .9s,--ink .5s,--sub .5s}
.ov-veil{position:absolute;inset:0;transition:opacity .3s ease;pointer-events:none}
[data-fase=fora] .ov-slot{transition-duration:.28s,.24s,.9s,.5s,.5s;transition-timing-function:cubic-bezier(.5,0,.8,.4);transition-delay:0s}
[data-fase=fora] .ov-slot:not([data-widget=musica]){opacity:0;transform:translate(var(--dx,0px),var(--dy,0px)) scale(.14)}
[data-fase=fora] .ov-slot[data-widget=musica],[data-fase=fora] .ov-side,[data-fase=fora] .ov-veil{opacity:0}
.ov-island{transition:width .4s cubic-bezier(.34,1.3,.64,1),height .4s cubic-bezier(.34,1.3,.64,1),border-radius .4s ease}
.ov-isl{border-radius:26px}
.ov-isl:focus-visible{outline:2px solid var(--acc);outline-offset:3px}
.ov-slot.arr{outline:2px dashed var(--acc);outline-offset:6px;border-radius:28px;cursor:grab;touch-action:none}
.ov-slot.arr.drag{cursor:grabbing;outline-style:solid}
.ov-tag{position:absolute;top:-34px;left:0;height:24px;padding:0 10px;border-radius:12px;background:var(--btn);color:#fff;font-size:12px;font-weight:600;display:inline-flex;align-items:center;white-space:nowrap}
@media (prefers-reduced-motion: reduce){.ov-island{transition:none}.ov-slot{transition:opacity .2s ease}[data-fase=fora] .ov-slot:not([data-widget=musica]){transform:none}}
`

/** Um widget no sítio guardado; a arrumar, arrasta-se com o rato ou com as setas. */
function Slot({ id, layout, arranging, onMove, onMoved, delay, lit, children }: {
  id: OverlayWidgetId; layout: OverlayLayout; arranging: boolean; delay: number; lit: LitProps
  onMove(id: OverlayWidgetId, x: number, y: number): void
  onMoved(): void
  children: ReactNode
}): JSX.Element {
  const w = layout.widgets[id]
  const drag = useRef<{ cx: number; cy: number; x: number; y: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const base: CSSProperties = { ...lit.style, ...slotStyle(id, w.x, w.y), pointerEvents: 'auto' }
  if (!arranging) {
    return (
      <div className={`ov-slot d${delay}`} data-widget={id} data-lit={lit['data-lit']} onClick={(e: MouseEvent) => e.stopPropagation()} style={base}>
        {children}
      </div>
    )
  }
  const start = (e: PointerEvent<HTMLDivElement>): void => {
    drag.current = { cx: e.clientX, cy: e.clientY, x: w.x, y: w.y }
    setDragging(true)
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    if (!d) return
    onMove(id, clampPct(d.x + ((e.clientX - d.cx) / window.innerWidth) * 100, d.x), clampPct(d.y + ((e.clientY - d.cy) / window.innerHeight) * 100, d.y))
  }
  const end = (): void => {
    if (!drag.current) return
    drag.current = null
    setDragging(false)
    onMoved()
  }
  const keys = (e: KeyboardEvent<HTMLDivElement>): void => {
    const step = e.shiftKey ? 5 : 1
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
    if (!dx && !dy) return
    e.preventDefault()
    onMove(id, clampPct(w.x + dx, w.x), clampPct(w.y + dy, w.y))
    onMoved()
  }
  const tag = `${WIDGET_LABELS[id]}${w.pinned ? ' · fixo no jogo' : ''}`
  return (
    <div
      className={`ov-slot arr${dragging ? ' drag' : ''}`} data-widget={id} data-lit={lit['data-lit']} role="button" tabIndex={0}
      aria-label={`Mover ${WIDGET_LABELS[id]}`} aria-roledescription="widget que se arrasta"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onKeyDown={keys}
      style={base}
    >
      <span className="ov-tag">{tag}</span>
      <div style={{ pointerEvents: 'none' }}>{children}</div>
    </div>
  )
}

/** Quick overlay por cima do jogo: cada widget no sítio escolhido, e "Arrumar widgets" para os mudar. */
export function OverlayView({ viewOnly = isViewOnly(window.location.search) }: { viewOnly?: boolean } = {}): JSX.Element {
  const { view, vars, palette, reload } = useOverlayData()
  const [layout, setLayout] = useOverlayLayout()
  const chat = useDiscordChat()
  const now = useNow()
  const { media, control } = useMedia(1000)
  const [open, setOpen] = useState(false)
  const [lists, setLists] = useState(false)
  const { lib, reload: reloadLib } = useMusicLibrary()
  // cada abertura volta a animar a entrada
  const [round, setRound] = useState(0)
  const [arranging, setArranging] = useState(false)
  // fora: os widgets estão dentro da ilha; dentro: cada um no seu lugar
  const [out, setOut] = useState(true)
  useEffect(() => {
    // um instante com tudo na ilha, para o navegador ter de onde partir
    const h = setTimeout(() => setOut(false), 20)
    return () => clearTimeout(h)
  }, [round])
  const { news, push, done } = useIslandNews(false)
  // o atalho do chat com o overlay aberto: mostra o chat (mesmo desligado no overlay) e escreve
  const [chatNow, setChatNow] = useState(false)
  const chatInput = useRef<HTMLInputElement>(null)
  const layoutRef = useRef(layout)
  layoutRef.current = layout

  useEffect(() => {
    const vis = (): void => {
      if (document.visibilityState === 'visible') {
        setRound((r) => r + 1)
        setOpen(false)
        setLists(false)
      } else {
        setOut(true)
        setArranging(false)
        setChatNow(false)
      }
    }
    document.addEventListener('visibilitychange', vis)
    return () => document.removeEventListener('visibilitychange', vis)
  }, [])

  useOverlayEvents((e) => {
    if (e.kind === 'arrange') setArranging(true)
    else if (e.kind === 'chat') { setArranging(false); setChatNow(true); setTimeout(() => chatInput.current?.focus(), 0) }
    else if (e.kind === 'message') chat.reload()
    else if (e.kind === 'closing') { setOut(true); setOpen(false); setLists(false) }
    else if (e.kind === 'opening') setOut(false)
    else if (e.kind === 'progress') push(e)
    else if (e.kind === 'news') for (const toast of e.items) push({ kind: 'toast', toast })
  })

  const close = (): void => { void api().closeOverlay() }
  const stop = (e: MouseEvent): void => e.stopPropagation()
  const move = (id: OverlayWidgetId, x: number, y: number): void => {
    const cur = layoutRef.current
    // já à frente do próximo desenho: guardar logo a seguir (setas) leva a posição nova
    layoutRef.current = { ...cur, widgets: { ...cur.widgets, [id]: { ...cur.widgets[id], x, y } } }
    setLayout(layoutRef.current)
  }
  // com as setas guarda-se a cada toque: só a resposta do último pedido conta (as antigas puxavam o widget para trás)
  const saveSeq = useRef(0)
  const save = (l: OverlayLayout = layoutRef.current): void => {
    const n = ++saveSeq.current
    void api().setOverlayLayout(l).then((saved) => { if (n === saveSeq.current) setLayout(saved) }).catch(() => undefined)
  }
  const reset = (): void => {
    const l = { ...layout, widgets: { ...layout.widgets } }
    for (const id of OVERLAY_WIDGETS) l.widgets[id] = { ...l.widgets[id], ...defaultPosition(id) }
    setLayout(l)
    save(l)
  }

  // a ilha abre ao passar o rato (ou ao receber o foco do teclado) e volta a fechar quando sai
  const closeIsland = (): void => { setOpen(false); setLists(false) }
  const leaveIsland = (e: FocusEvent<HTMLDivElement>): void => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeIsland()
  }
  const browse = canBrowse(lib)
  const toggleLists = (): void => { setLists((v) => !v); reloadLib() }
  // as playlists caem por baixo da ilha, no mesmo vidro; a faixa de cima liga-as à ilha para o rato não a fechar
  const playlistsPane = lists && browse && (
    <div onClick={stop} style={{ position: 'absolute', top: '100%', left: 0, width: 420, paddingTop: 10, zIndex: 5 }}>
      <div className="ov-w ag-drop" role="dialog" aria-label="Playlists do Spotify" style={{ borderRadius: 24, overflow: 'hidden' }}>
        <PlaylistBrowser lib={lib} media={media} colors={ON_DARK} onRetry={reloadLib} maxHeight={360} />
      </div>
    </div>
  )

  const music = news && (news.kind === 'toast' || news.kind === 'progress') ? (
    <div className="ov-w is-box" onClick={stop} style={{ width: NEWS_SIZE[news.kind].w, height: NEWS_SIZE[news.kind].h, borderRadius: 28, flex: '0 0 auto' }}>
      <IslandNewsFace news={news} view={view} friend={null} hint="" onDone={done} />
    </div>
  ) : !media ? (
    <div onMouseLeave={() => { if (lists) closeIsland() }} onBlur={leaveIsland} style={{ position: 'relative' }}>
      <IdleIsland height={40} wide={198} fontSize={13} color="var(--ink, #FFFFFF)" sub="var(--sub, rgba(255,255,255,0.72))"
        className="ov-w" style={{ borderRadius: 20 }} expanded={lists}
        onOpen={browse ? () => { if (lists) closeIsland(); else { setLists(true); reloadLib() } } : undefined} />
      {playlistsPane}
    </div>
  ) : (
    <div
      role="group" tabIndex={0} data-testid="overlay-island"
      aria-label={`Música: ${media.title}${media.artist ? `, ${media.artist}` : ''}`}
      className={`ov-isl${media.playing ? '' : ' ag-paused'}`}
      onMouseEnter={() => setOpen(true)} onMouseLeave={closeIsland}
      onFocus={() => setOpen(true)} onBlur={leaveIsland}
      onClick={(e) => { stop(e); setOpen(true) }}
      style={{ position: 'relative', cursor: 'default', width: 'fit-content', flex: '0 0 auto' }}
    >
      <div className="ov-island ov-w" style={{ overflow: 'hidden', width: out ? 40 : open ? 420 : 280, height: open ? 112 : 40, borderRadius: open ? 26 : 20 }}>
        {!open ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 40, padding: '0 14px 0 8px', boxSizing: 'border-box' }}>
            <Cover src={media.cover} size={26} radius={13} />
            <div style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--ink, #fff)' }}>
              {media.title}{media.artist && <span style={{ color: 'var(--sub, rgba(255,255,255,0.6))', fontWeight: 500 }}> · {media.artist}</span>}
            </div>
            <Eq height={16} />
          </div>
        ) : (
          <IslandPanel media={media} onControl={control} playlistsOn={lists} onTogglePlaylists={browse ? toggleLists : undefined} />
        )}
      </div>
      {open && playlistsPane}
    </div>
  )

  const content: Record<OverlayWidgetId, () => ReactNode> = {
    hora: () => <TimeWidget now={now} date={fmtLongDate(now)} />,
    musica: () => <div style={{ display: 'flex', justifyContent: islandSide(layout.widgets.musica.x) }}>{music}</div>,
    sessao: () => <SessionWidget view={view} now={now} />,
    conquista: () => (
      <TrackerWidget view={view} viewOnly={viewOnly} onChanged={reload} pinned={layout.widgets.conquista.pinned}
        onPin={(pinned) => {
          const cur = layoutRef.current
          const next = { ...cur, widgets: { ...cur.widgets, conquista: { ...cur.widgets.conquista, pinned } } }
          setLayout(next)
          save(next)
        }} />
    ),
    chat: () => <ChatWidget chat={chat} inputRef={chatInput} />,
    amigos: () => <FriendsWidget chat={chat} onPick={(id) => { chat.pick(id); setChatNow(true); setTimeout(() => chatInput.current?.focus(), 0) }} />
  }
  const shown = (id: OverlayWidgetId): boolean => {
    const w = layout.widgets[id]
    // sem toques nem teclas não se escreve nem se escolhe um amigo
    if (viewOnly && (id === 'chat' || id === 'amigos')) return false
    if (arranging) return w.overlay || w.pinned
    return w.overlay || (id === 'chat' && chatNow)
  }
  // a conversa que está à vista já se leu: os fixos não a mostram outra vez como nova ao fechar o overlay
  const chatShown = !arranging && shown('chat')
  const seenFriend = chat.friend?.id
  const lastMsg = chat.msgs[chat.msgs.length - 1]?.id
  useEffect(() => {
    if (!chatShown || !seenFriend || !lastMsg) return
    const mark = (): void => { if (document.visibilityState === 'visible') void api().markChatSeen(seenFriend).catch(() => undefined) }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [chatShown, seenFriend, lastMsg])
  // de onde sai cada widget: o centro da ilha (ou o topo do ecrã, sem ela)
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const slots = [...(root.current?.querySelectorAll<HTMLElement>('.ov-slot') ?? [])]
    const isl = slots.find((s) => s.dataset.widget === 'musica')
    const box = isl?.offsetParent as HTMLElement | null | undefined
    const from = isl ? { x: isl.offsetLeft + isl.offsetWidth / 2, y: isl.offsetTop + 20 } : { x: ((box ?? root.current)?.clientWidth ?? 0) / 2, y: 0 }
    for (const s of slots) {
      s.style.setProperty('--dx', `${Math.round(from.x - s.offsetLeft - s.offsetWidth / 2)}px`)
      s.style.setProperty('--dy', `${Math.round(from.y - s.offsetTop - s.offsetHeight / 2)}px`)
    }
  })
  // o vidro e o texto seguem a luz do que está no ecrã; sem leitura, ficam as cores da capa
  const { light, lit } = useSceneLook(root, palette, { enabled: layout.followLight && !view?.skin, trigger: `${round}|${arranging}|${news?.id ?? 0}` })
  const btn: CSSProperties = { height: 40, padding: '0 16px', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }

  return (
    <div
      ref={root} data-testid="overlay" data-tema={view?.skin} data-fase={out ? 'fora' : 'dentro'} onClick={arranging ? undefined : close}
      style={{ ...vars, ...tintVar(view?.tint), position: 'fixed', inset: 0, fontFamily: 'Inter, system-ui, sans-serif', color: '#F2F4F8', userSelect: 'none' }}
    >
      <div className="ov-veil" aria-hidden="true" style={{ background: light ? 'transparent' : `radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.42) 100%), linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 55%, ${rgba(palette?.button ?? '#10121A', 0.35)} 100%)` }} />
      <style>{WIDGET_CSS + SCENE_CSS + CSS + ISLAND_CSS + NEWS_CSS + PANEL_CSS + TRACKER_CSS}</style>

      <div data-testid="overlay-widgets" style={{ position: 'absolute', inset: 'clamp(20px,4vh,44px) clamp(24px,3.2vw,56px)' }}>
        {OVERLAY_WIDGETS.filter(shown).map((id, i) => (
          <Slot key={id} id={id} layout={layout} arranging={arranging} onMove={move} onMoved={() => save()} delay={Math.min(3, i)} lit={lit(id)}>
            {content[id]()}
          </Slot>
        ))}
      </div>

      {/* Arrumar e fechar ficam sempre no canto, por cima dos widgets */}
      <div className="ov-side" data-peca="botoes" {...lit('botoes')} style={{ ...lit('botoes').style, position: 'absolute', top: 'clamp(20px,4vh,44px)', right: 'clamp(24px,3.2vw,56px)', display: 'flex', gap: 10, zIndex: 10 }}>
        {!viewOnly && !arranging && view?.game && (
          <button type="button" className="ov-btn ov-w" onClick={(e) => { stop(e); if (view.game) void api().openGameInApp(view.game.id).catch(() => undefined) }} style={btn}>Abrir no Ourox</button>
        )}
        {!viewOnly && !arranging && (
          <button type="button" className="ov-btn ov-w" onClick={(e) => { stop(e); setArranging(true) }} style={btn}>Arrumar widgets</button>
        )}
        {viewOnly ? (
          <div className="ov-w" style={{ ...btn, display: 'flex', alignItems: 'center', borderRadius: 20, color: 'var(--ink, #fff)' }}>Fechar · {view?.padCombo ?? 'View + Menu'} · Mantém para voltar ao Ourox</div>
        ) : (
          <button type="button" className="ov-btn ov-w" onClick={(e) => { stop(e); close() }} style={btn}>
            Fechar · {view?.hotkey ?? 'Ctrl+Shift+G'}
          </button>
        )}
      </div>

      {arranging && (
        // centrado por fora: a animação de entrada mexe no transform da barra
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 'clamp(20px,4vh,44px)', display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 10 }}>
          <div role="toolbar" aria-label="Arrumar widgets" className="ov-w ov-fade" onClick={stop} data-peca="arrumar" {...lit('arrumar')}
            style={{ ...lit('arrumar').style, display: 'flex', alignItems: 'center', gap: 14, padding: '8px 8px 8px 20px', borderRadius: 999, pointerEvents: 'auto', whiteSpace: 'nowrap' }}>
            <span style={{ fontSize: 13, color: 'var(--ink, rgba(255,255,255,0.86))' }}>Arrasta cada widget para onde quiseres. Fica no mesmo sítio por cima do jogo.</span>
            <button type="button" className="ov-btn" onClick={reset} style={{ ...btn, height: 36, background: 'var(--track, rgba(255,255,255,0.10))' }}>Repor posições</button>
            <button type="button" className="ov-btn" onClick={() => setArranging(false)} style={{ ...btn, height: 36, background: 'var(--cta, var(--btn))', color: 'var(--on-cta, #fff)' }}>Feito</button>
          </div>
        </div>
      )}
    </div>
  )
}
