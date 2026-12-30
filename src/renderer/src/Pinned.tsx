import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { hotkeyLabel } from '../../shared/hotkey'
import { NEWS_MS, OVERLAY_WIDGETS, WIDGET_LABELS, type OverlayLayout, type OverlayWidgetId } from '../../shared/overlayLayout'
import { SCENE_PINNED_MS } from '../../shared/sceneLight'
import { api } from './data'
import { PANEL_CSS, tintVar } from './consolas/cssOverlay'
import { fmtLongDate, fmtNum } from './format'
import { Avatar } from './look'
import { SCENE_CSS, useSceneLook } from './sceneLook'
import { IconChat, IconTrophy } from './components/Icons'
import { IslandNewsFace, NEWS_CSS, NEWS_SIZE, islandSide, useIslandNews } from './components/IslandNews'
import { Cover, Eq, ISLAND_CSS, IslandPanel, NoteIcon, useMedia } from './components/MusicIsland'
import { Progress, TRACKER_CSS, TrackerLines, pinnedItems, trackerValue } from './components/TrackerWidget'
import {
  ChatWidget, LABEL, Pill, WIDGET_CSS, clock, duration, slotStyle, useDiscordChat, useNow, useOverlayData, useOverlayEvents, useOverlayLayout
} from './components/OverlayWidgets'

const CSS = `html,body{margin:0;background:transparent;overflow:hidden}
.pn-bub{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 12px;border-radius:20px;font-size:13px;font-weight:600;white-space:nowrap;box-sizing:border-box;cursor:default}
.pn-card{width:290px;border-radius:22px;box-sizing:border-box;overflow:hidden}
.pn-min{width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;background:var(--track,rgba(255,255,255,0.10))}
.pn-min:hover{background:rgba(255,255,255,0.2)}
.pn-tab{position:fixed;width:8px;height:46px;padding:0;border:0;cursor:pointer;background:linear-gradient(180deg,var(--acc),rgba(255,255,255,0.55));box-shadow:0 4px 14px rgba(0,0,0,0.35);transition:width .15s ease}
.pn-tab:hover,.pn-tab:focus-visible{width:16px}
.pn-badge{min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#ED4245;color:#FFFFFF;font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}
@media (prefers-reduced-motion: reduce){.pn-tab{transition:none}}
`

/** quanto tempo o widget aberto espera depois de o rato sair (para se poder ir até aos botões) */
const CLOSE_MS = 300

/**
 * Widgets fixos por cima do jogo (proposta v13): pequenos, meio transparentes e sem apanhar os
 * cliques. Mensagens novas do Discord aparecem uns segundos; o atalho do chat abre a caixa de escrever.
 */
export function PinnedView(): JSX.Element {
  const { view, vars, palette } = useOverlayData()
  const [layout, setLayout] = useOverlayLayout()
  const chat = useDiscordChat()
  const now = useNow()
  const { media, control } = useMedia(2000)
  // v15: os fixos ficam encolhidos; passar o rato abre um (e a janela apanha os cliques só por cima dele)
  const [open, setOpen] = useState<OverlayWidgetId | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const interactive = useRef(false)
  const [overIsland, setOverIsland] = useState(false)
  const setInteractive = (on: boolean): void => {
    if (interactive.current === on) return
    interactive.current = on
    void api().setPinnedInteractive(on).catch(() => undefined)
  }
  const cancelClose = (): void => { if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null } }
  const enter = (id: OverlayWidgetId): void => { cancelClose(); setOpen(id); setInteractive(true) }
  const leave = (): void => {
    setInteractive(false)
    cancelClose()
    closeTimer.current = setTimeout(() => { closeTimer.current = null; setOpen(null); setOverIsland(false) }, CLOSE_MS)
  }
  // rede de segurança: se o rato sair sem passar pelo fim do widget, os cliques voltam logo ao jogo
  const leaveRef = useRef(leave)
  leaveRef.current = leave
  useEffect(() => {
    const onMove = (e: MouseEvent): void => {
      if (!interactive.current) return
      const el = e.target as Element | null
      if (!el?.closest?.('[data-hit]')) leaveRef.current()
    }
    window.addEventListener('mousemove', onMove)
    return () => { window.removeEventListener('mousemove', onMove); if (closeTimer.current) clearTimeout(closeTimer.current) }
  }, [])
  const saveLayout = (next: OverlayLayout): void => {
    setLayout(next)
    void api().setOverlayLayout(next).catch(() => undefined)
  }
  const minimize = (id: OverlayWidgetId): void => {
    cancelClose()
    setOpen(null)
    setOverIsland(false)
    setInteractive(false)
    if (!layout.minimized.includes(id)) saveLayout({ ...layout, minimized: [...layout.minimized, id] })
  }
  const restore = (id: OverlayWidgetId): void => {
    setInteractive(false)
    saveLayout({ ...layout, minimized: layout.minimized.filter((x) => x !== id) })
  }
  const [chatting, setChatting] = useState(false)
  const [toast, setToast] = useState<{ friendId: string; text: string; at: number } | null>(null)
  const [newsUntil, setNewsUntil] = useState(0)
  const [unreadBy, setUnreadBy] = useState<Record<string, number>>({})
  const unread = Object.values(unreadBy).reduce((a, b) => a + b, 0)
  const addUnread = (id: string): void => setUnreadBy((all) => ({ ...all, [id]: (all[id] ?? 0) + 1 }))
  /** quantas vezes se viu no overlay a conversa com cada amigo */
  const seen = useRef(new Map<string, number>())
  const input = useRef<HTMLInputElement>(null)
  /** quem escreveu enquanto se falava com outro: passa a escolhido quando a caixa fechar */
  const nextFriend = useRef<string | null>(null)
  const toastsOn = useRef(layout.chatToasts)
  toastsOn.current = layout.chatToasts
  // a ilha: em repouso só a nota musical; cresce quando há novidade e volta a encolher
  // a escrever no chat a ilha está escondida: a novidade espera em vez de se perder
  const { news: islandNews, push, done, noMessages } = useIslandNews(overIsland || chatting)
  const islandOn = useRef(layout.island)
  islandOn.current = layout.island

  useOverlayEvents((e) => {
    if (e.kind === 'chat') {
      setChatting(true)
      setUnreadBy({})
      setToast(null)
      noMessages()
      setTimeout(() => input.current?.focus(), 0)
    } else if (e.kind === 'chat-end') {
      setChatting(false)
      if (nextFriend.current) { chat.pick(nextFriend.current); nextFriend.current = null }
    } else if (e.kind === 'news') {
      for (const t of e.items) push({ kind: 'toast', toast: t })
    } else if (e.kind === 'progress') {
      setNewsUntil(Date.now() + NEWS_MS)
      if (islandOn.current) push(e)
    } else if (e.kind === 'seen') {
      seen.current.set(e.friendId, (seen.current.get(e.friendId) ?? 0) + 1)
      setUnreadBy((all) => ({ ...all, [e.friendId]: 0 }))
      setToast((x) => (x?.friendId === e.friendId ? null : x))
      noMessages(e.friendId)
    } else if (e.kind === 'message') {
      if (chatting) {
        // a escrever: a conversa aberta já mostra a mensagem, e a de outro amigo não muda o destinatário a meio
        if (e.friendId === chat.friend?.id) return
        nextFriend.current = e.friendId
        addUnread(e.friendId)
        return
      }
      // a próxima resposta vai para quem escreveu
      chat.pick(e.friendId)
      addUnread(e.friendId)
      setNewsUntil(Date.now() + NEWS_MS)
      if (!toastsOn.current) return
      const views = seen.current.get(e.friendId)
      void api().getDiscordChat(e.friendId).then((msgs) => {
        // viu-se no overlay enquanto se lia o texto
        if (seen.current.get(e.friendId) !== views) return
        const last = [...msgs].reverse().find((m) => !m.mine)
        if (!last) return
        if (islandOn.current) push({ kind: 'message', friendId: e.friendId, text: last.text })
        else setToast({ friendId: e.friendId, text: last.text, at: Date.now() })
      }).catch(() => undefined)
    }
  })

  // a mensagem fica 6 s à vista
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), NEWS_MS)
    return () => clearTimeout(id)
  }, [toast])

  // música nova também é novidade (com "só com novidades", aparece uns segundos)
  const track = media ? `${media.title}|${media.artist ?? ''}` : null
  useEffect(() => {
    if (!track) return
    setNewsUntil(Date.now() + NEWS_MS)
    push({ kind: 'track' })
  }, [track, push])
  // o jogo acabou de abrir: a ilha diz o nome, uma vez por sessão
  const greeted = useRef<number | null>(null)
  const session = view?.running ? view.sessionStartedAt : null
  const gameName = view?.game?.name ?? null
  useEffect(() => {
    if (session === null || !gameName || greeted.current === session) return
    greeted.current = session
    if (Date.now() / 1000 - session < 90) push({ kind: 'game', name: gameName })
  }, [session, gameName, push])

  const news = now.getTime() < newsUntil || !!toast
  const showPinned = !layout.onlyNews || news
  const pos = (id: OverlayWidgetId): CSSProperties => slotStyle(id, layout.widgets[id].x, layout.widgets[id].y, true)
  const friendsOnline = (chat.discord?.status === 'ligado' ? chat.discord.friends : []).filter((f) => f.status !== 'offline')
  const toastFriend = toast ? chat.discord?.friends.find((f) => f.id === toast.friendId) ?? null : null

  const tracked = pinnedItems(view?.tracker)

  const pills: Record<OverlayWidgetId, () => ReactNode> = {
    hora: () => (
      <div role="group" aria-label="Hora" style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.02em', textShadow: 'var(--halo, 0 2px 14px rgba(0,0,0,0.5))' }}>{clock(now)}</div>
    ),
    musica: () => media && (
      <Pill label={`Música: ${media.title}`} style={{ paddingLeft: 8 }}>
        <Cover src={media.cover} size={26} radius={13} />
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {media.title}{media.artist && <span style={{ color: 'var(--sub, rgba(255,255,255,0.6))', fontWeight: 500 }}> · {media.artist}</span>}
        </span>
        {media.playing && <Eq height={14} />}
      </Pill>
    ),
    sessao: () => view?.running && view.sessionStartedAt !== null && (
      <Pill label="Esta sessão">
        <span>{duration(Math.max(0, Math.floor(now.getTime() / 1000) - view.sessionStartedAt))}</span>
        <span style={{ color: 'var(--acc)' }}>+{fmtNum(view.sessionXp)} XP</span>
      </Pill>
    ),
    conquista: () => tracked.length > 0 && (layout.trackerLines ? <TrackerLines items={tracked} /> : (
      <Pill label="Conquistas">
        <IconTrophy size={16} />
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{tracked[0].name}</span>
        <span style={{ color: 'var(--acc)' }}>{trackerValue(tracked[0])}</span>
      </Pill>
    )),
    chat: () => chat.discord?.status === 'ligado' && (
      <Pill label="Chat do Discord">
        <IconChat size={16} />
        <span>{unread > 0 ? (unread === 1 ? '1 mensagem nova' : `${fmtNum(unread)} mensagens novas`) : chat.friend ? chat.friend.name : 'Discord'}</span>
      </Pill>
    ),
    amigos: () => chat.discord?.status === 'ligado' && (
      <Pill label="Amigos online">
        <span style={{ display: 'inline-flex' }}>
          {friendsOnline.slice(0, 3).map((f, i) => (
            <span key={f.id} style={{ marginLeft: i ? -8 : 0 }}><Avatar url={f.avatarUrl} name={f.name} emblem={null} size={24} /></span>
          ))}
        </span>
        <span>{friendsOnline.length === 1 ? '1 online' : `${fmtNum(friendsOnline.length)} online`}</span>
      </Pill>
    )
  }

  /** encolhido: só o essencial, numa bolha pequena */
  const bubbles: Record<OverlayWidgetId, () => ReactNode> = {
    hora: () => <div className="ov-w pn-bub" role="group" aria-label="Hora" style={{ fontVariantNumeric: 'tabular-nums' }}>{clock(now)}</div>,
    musica: () => media && (
      <div className="ov-w pn-bub" role="group" aria-label={`Música: ${media.title}`} style={{ padding: '0 10px 0 7px' }}>
        <Cover src={media.cover} size={28} radius={14} />
        {media.playing ? <Eq height={14} /> : <span style={{ fontSize: 11, color: 'var(--sub, rgba(255,255,255,0.7))' }}>Pausa</span>}
      </div>
    ),
    sessao: () => view?.running && view.sessionStartedAt !== null && (
      <div className="ov-w pn-bub" role="group" aria-label="Esta sessão" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {duration(Math.max(0, Math.floor(now.getTime() / 1000) - view.sessionStartedAt))}
      </div>
    ),
    conquista: () => tracked.length > 0 && (layout.trackerLines ? <TrackerLines items={tracked} /> : (
      <div className="ov-w pn-bub" role="group" aria-label="Conquistas">
        <IconTrophy size={16} />
        <span style={{ color: 'var(--acc)' }}>{trackerValue(tracked[0])}</span>
      </div>
    )),
    chat: () => chat.discord?.status === 'ligado' && (
      <div className="ov-w pn-bub" role="group" aria-label="Chat do Discord">
        <IconChat size={16} />
        {unread > 0 && <span className="pn-badge" aria-label={unread === 1 ? '1 mensagem nova' : `${unread} mensagens novas`}>{unread > 99 ? '99+' : unread}</span>}
      </div>
    ),
    amigos: () => chat.discord?.status === 'ligado' && (
      <div className="ov-w pn-bub" role="group" aria-label="Amigos online" style={{ paddingLeft: 7 }}>
        <span style={{ display: 'inline-flex' }}>
          {friendsOnline.slice(0, 3).map((f, i) => (
            <span key={f.id} style={{ marginLeft: i ? -8 : 0 }}><Avatar url={f.avatarUrl} name={f.name} emblem={null} size={24} /></span>
          ))}
        </span>
        <span>{fmtNum(friendsOnline.length)}</span>
      </div>
    )
  }

  /** aberto (rato por cima): o widget inteiro, com o botão de minimizar */
  const card = (id: OverlayWidgetId, body: ReactNode): ReactNode => (
    <section className="ov-w pn-card" aria-label={WIDGET_LABELS[id]}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 10px 0 16px' }}>
        <span style={{ ...LABEL, flex: 1 }}>{WIDGET_LABELS[id]}</span>
        <button type="button" className="ov-btn pn-min" aria-label={`Minimizar ${WIDGET_LABELS[id]}`} title="Minimizar" onClick={() => minimize(id)}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
      </div>
      {body}
    </section>
  )
  const secs = view?.sessionStartedAt ? Math.max(0, Math.floor(now.getTime() / 1000) - view.sessionStartedAt) : 0
  const cards: Record<OverlayWidgetId, () => ReactNode> = {
    hora: () => card('hora', (
      <div style={{ padding: '4px 16px 16px' }}>
        <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{clock(now)}</div>
        <div style={{ fontSize: 13, color: 'var(--sub, rgba(255,255,255,0.75))' }}>{fmtLongDate(now)}</div>
      </div>
    )),
    musica: () => card('musica', <IslandPanel media={media} onControl={control} />),
    sessao: () => card('sessao', (
      <div style={{ padding: '4px 16px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{duration(secs)}</div>
        <div style={{ display: 'flex', gap: 14, fontSize: 13, color: 'var(--ink, rgba(255,255,255,0.85))' }}>
          {view?.game && <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{view.game.name}</span>}
          <span style={{ color: 'var(--acc)', whiteSpace: 'nowrap' }}>+{fmtNum(view?.sessionXp ?? 0)} XP</span>
          <span style={{ whiteSpace: 'nowrap' }}>{view?.sessionUnlocks === 1 ? '1 conquista' : `${fmtNum(view?.sessionUnlocks ?? 0)} conquistas`}</span>
        </div>
      </div>
    )),
    conquista: () => card('conquista', (
      <div style={{ padding: '4px 16px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {tracked.map((a) => (
          <div key={a.id}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>{a.name}</div>
            {a.description && <div style={{ fontSize: 12, color: 'var(--ink, rgba(255,255,255,0.8))', lineHeight: 1.4 }}>{a.description}</div>}
            {a.progress ? <Progress a={a} /> : a.rarityPct !== null && <div style={{ fontSize: 12, color: 'var(--sub, rgba(255,255,255,0.75))' }}>{trackerValue(a)} dos jogadores têm</div>}
          </div>
        ))}
        <button type="button" className="ov-btn tk-pill" onClick={() => saveLayout({ ...layout, trackerLines: !layout.trackerLines })} style={{ alignSelf: 'flex-start' }}>
          {layout.trackerLines ? 'Encolher para uma bolha' : 'Mostrar em linhas'}
        </button>
      </div>
    )),
    chat: () => card('chat', (
      <div style={{ padding: '6px 14px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 600 }}>{chat.friend ? chat.friend.name : 'Discord'}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {chat.msgs.length === 0 && <span style={{ fontSize: 12, color: 'var(--sub, rgba(255,255,255,0.66))' }}>Ainda não há mensagens.</span>}
          {chat.msgs.slice(-3).map((m) => (
            <div key={m.id} style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '85%', padding: '5px 10px', borderRadius: 12, fontSize: 12, lineHeight: 1.35, background: m.mine ? 'var(--cta, var(--btn))' : 'var(--track, rgba(255,255,255,0.12))', color: m.mine ? 'var(--on-cta, #FFFFFF)' : 'var(--ink, #FFFFFF)', overflowWrap: 'anywhere' }}>{m.text}</div>
          ))}
        </div>
        <button type="button" className="ov-btn" onClick={() => { setOpen(null); setInteractive(false); setUnreadBy({}); void api().startPinnedChat() }}
          style={{ height: 32, borderRadius: 10, background: 'var(--cta, var(--btn))', color: 'var(--on-cta, #FFFFFF)', fontSize: 13, fontWeight: 600 }}>
          Responder · {hotkeyLabel(layout.chatHotkey)}
        </button>
      </div>
    )),
    amigos: () => card('amigos', (
      <ul style={{ listStyle: 'none', margin: 0, padding: '6px 14px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {friendsOnline.length === 0 && <li style={{ fontSize: 13, color: 'var(--sub, rgba(255,255,255,0.75))' }}>Ninguém online agora.</li>}
        {friendsOnline.slice(0, 5).map((f) => (
          <li key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Avatar url={f.avatarUrl} name={f.name} emblem={null} size={26} />
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{f.name}</span>
              <span style={{ display: 'block', fontSize: 11, color: 'var(--sub, rgba(255,255,255,0.62))', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.playing ? `A jogar ${f.playing.name}` : 'Online'}</span>
            </span>
          </li>
        ))}
      </ul>
    ))
  }

  // o vidro segue a luz do jogo; aos fixos basta ler de vez em quando, e logo que algo abre ou chega
  const root = useRef<HTMLDivElement>(null)
  const { lit } = useSceneLook(root, palette, { enabled: layout.followLight && !view?.skin, every: SCENE_PINNED_MS, opacity: layout.opacity, trigger: `${open}|${toast?.at ?? 0}|${chatting}|${showPinned}|${islandNews?.id ?? 0}` })
  // com a luz do jogo, a opacidade escolhida fica no vidro e o texto mantém-se inteiro
  const fade = (id: string): number => (lit(id)['data-lit'] ? 1 : layout.opacity / 100)

  const visible = (id: OverlayWidgetId): boolean => layout.widgets[id].pinned && !(id === 'chat' && toast) && !(id === 'musica' && layout.island)
  // com a ilha minimizada ou "só com novidades", ela só aparece quando tem o que contar
  const islandRests = showPinned && !layout.minimized.includes('musica')
  const mx = layout.widgets.musica.x, my = layout.widgets.musica.y
  const side = islandSide(mx)
  const panel = overIsland && (!islandNews || islandNews.kind === 'track' || islandNews.kind === 'game')
  const size = islandNews ? NEWS_SIZE[islandNews.kind] : { w: 40, h: 40 }
  const island = layout.island && !chatting && (islandNews || islandRests) && (
    <div className="ov-fade" data-widget="musica" {...lit('musica')} style={{ ...lit('musica').style, ...pos('musica'), height: 40, zIndex: 3, opacity: islandNews || overIsland ? 1 : fade('musica') }}>
      <div style={{ position: 'absolute', left: 0, right: 0, [my > 55 ? 'bottom' : 'top']: 0, display: 'flex', justifyContent: side }}>
        <div data-hit="" data-testid="ilha" style={{ pointerEvents: 'auto', flex: '0 0 auto' }}
          onPointerEnter={() => { cancelClose(); setOverIsland(true); setInteractive(true) }}
          onPointerLeave={leave}>
          {panel ? cards.musica() : (
            <div className="ov-w is-box" role="group" aria-label={media ? `Música: ${media.title}` : 'Ilha do Ourox'}
              style={{ width: size.w, height: size.h, borderRadius: size.h > 60 ? 28 : size.h / 2 }}>
              {islandNews ? (
                <IslandNewsFace news={islandNews} view={view} hint={hotkeyLabel(layout.chatHotkey)} onDone={done}
                  friend={islandNews.kind === 'message' ? chat.discord?.friends.find((f) => f.id === islandNews.friendId) ?? null : null}
                  track={media && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: '100%', padding: '0 14px 0 7px', fontSize: 13, fontWeight: 600 }}>
                      <Cover src={media.cover} size={26} radius={13} />
                      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{media.title}{media.artist && <span style={{ color: 'var(--sub, rgba(255,255,255,0.7))', fontWeight: 500 }}> · {media.artist}</span>}</span>
                      {media.playing && <Eq height={14} />}
                    </div>
                  )} />
              ) : <div className="is-face" style={{ height: '100%', display: 'grid', placeItems: 'center' }}><NoteIcon size={18} /></div>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
  return (
    <div ref={root} data-testid="pinned" data-tema={view?.skin} style={{ ...vars, ...tintVar(view?.tint), position: 'fixed', inset: 0, pointerEvents: 'none', fontFamily: 'Inter, system-ui, sans-serif', color: '#F2F4F8', userSelect: 'none' }}>
      <style>{WIDGET_CSS + CSS + ISLAND_CSS + SCENE_CSS + NEWS_CSS + PANEL_CSS + TRACKER_CSS}</style>
      <div style={{ position: 'absolute', inset: 'clamp(20px,4vh,44px) clamp(24px,3.2vw,56px)' }}>
        {island}
        {/* com uma mensagem à vista, ela ocupa o lugar da pílula do chat */}
        {showPinned && !chatting && OVERLAY_WIDGETS.filter((id) => visible(id) && !layout.minimized.includes(id)).map((id) => {
          if (!layout.collapse) {
            // como antes: pílulas que nunca apanham o rato
            const body = pills[id]()
            if (!body) return null
            return <div key={id} className="ov-fade" data-widget={id} {...lit(id)} style={{ ...lit(id).style, ...pos(id), opacity: fade(id) }}>{body}</div>
          }
          const isOpen = open === id
          const body = isOpen ? cards[id]() : bubbles[id]()
          if (!body) return null
          const w = layout.widgets[id]
          // abre para dentro do ecrã: os da direita crescem para a esquerda, os de baixo para cima
          const anchor: CSSProperties = { position: 'absolute', [w.x > 50 ? 'right' : 'left']: 0, [w.y > 55 ? 'bottom' : 'top']: 0 }
          return (
            <div key={id} className="ov-fade" data-widget={id} data-open={isOpen ? '1' : undefined} {...lit(id)} style={{ ...lit(id).style, ...pos(id), height: 40, opacity: isOpen ? 1 : fade(id), zIndex: isOpen ? 2 : 1 }}>
              <div data-hit="" style={{ ...anchor, pointerEvents: 'auto' }} onPointerEnter={() => enter(id)} onPointerLeave={leave}>{body}</div>
            </div>
          )
        })}

        {/* minimizados: uma lingueta na borda do ecrã; clicar volta a mostrar */}
        {showPinned && !chatting && layout.minimized.filter((id) => layout.widgets[id].pinned || (id === 'musica' && layout.island)).map((id) => {
          const left = layout.widgets[id].x <= 50
          return (
            <button key={id} type="button" data-hit="" className="pn-tab ov-fade" data-tab={id} aria-label={`Mostrar ${WIDGET_LABELS[id]}`} title={WIDGET_LABELS[id]}
              onPointerEnter={() => setInteractive(true)} onPointerLeave={() => setInteractive(false)} onClick={() => restore(id)}
              style={{ top: `clamp(8px, ${layout.widgets[id].y}%, calc(100% - 54px))`, [left ? 'left' : 'right']: 0, borderRadius: left ? '0 8px 8px 0' : '8px 0 0 8px', pointerEvents: 'auto', opacity: Math.max(0.6, layout.opacity / 100) }} />
          )
        })}

        {/* mensagem nova: aparece no sítio do chat, sem transparência */}
        {toast && !chatting && (
          <div role="status" aria-label="Mensagem nova" className="ov-w ov-fade" data-peca="mensagem" {...lit('mensagem')}
            style={{ ...lit('mensagem').style, ...pos('chat'), width: 320, padding: 12, borderRadius: 20, display: 'flex', gap: 10, alignItems: 'flex-start', boxSizing: 'border-box' }}>
            <Avatar url={toastFriend?.avatarUrl ?? null} name={toastFriend?.name ?? '?'} emblem={null} size={32} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{toastFriend?.name ?? 'Discord'}</div>
              <div style={{ fontSize: 13, color: 'var(--ink, rgba(255,255,255,0.88))', lineHeight: 1.4, overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{toast.text}</div>
              <div style={{ fontSize: 11, color: 'var(--sub, rgba(255,255,255,0.55))', marginTop: 4 }}>{hotkeyLabel(layout.chatHotkey)} para responder</div>
            </div>
          </div>
        )}

        {/* a escrever (atalho do chat): a caixa apanha o teclado até Esc ou voltar ao jogo; enviar não a fecha */}
        {chatting && (
          <div className="ov-fade" data-peca="escrever" {...lit('escrever')} style={{ ...lit('escrever').style, ...slotStyle('chat', layout.widgets.chat.x, layout.widgets.chat.y), pointerEvents: 'auto' }}>
            <ChatWidget chat={chat} inputRef={input} autoFocus />
            <div style={{ fontSize: 12, color: 'var(--sub, rgba(255,255,255,0.75))', marginTop: 8, textAlign: 'right', textShadow: 'var(--halo, 0 1px 8px rgba(0,0,0,0.6))' }}>Enter envia · Esc volta ao jogo</div>
          </div>
        )}
      </div>
    </div>
  )
}
