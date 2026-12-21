import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { hotkeyLabel } from '../../shared/hotkey'
import { NEWS_MS, OVERLAY_WIDGETS, type OverlayWidgetId } from '../../shared/overlayLayout'
import { api } from './data'
import { fmtNum } from './format'
import { Avatar } from './look'
import { IconChat, IconTrophy } from './components/Icons'
import { Cover, Eq, ISLAND_CSS, useMedia } from './components/MusicIsland'
import {
  ChatWidget, Pill, WIDGET_CSS, clock, duration, slotStyle, useDiscordChat, useNow, useOverlayData, useOverlayEvents, useOverlayLayout
} from './components/OverlayWidgets'

const CSS = 'html,body{margin:0;background:transparent;overflow:hidden}'

/**
 * Widgets fixos por cima do jogo (proposta v13): pequenos, meio transparentes e sem apanhar os
 * cliques. Mensagens novas do Discord aparecem uns segundos; o atalho do chat abre a caixa de escrever.
 */
export function PinnedView(): JSX.Element {
  const { view, vars } = useOverlayData()
  const [layout] = useOverlayLayout()
  const chat = useDiscordChat()
  const now = useNow()
  const { media } = useMedia(2000)
  const [chatting, setChatting] = useState(false)
  const [toast, setToast] = useState<{ friendId: string; text: string; at: number } | null>(null)
  const [newsUntil, setNewsUntil] = useState(0)
  const [unread, setUnread] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const toastsOn = useRef(layout.chatToasts)
  toastsOn.current = layout.chatToasts

  useOverlayEvents((e) => {
    if (e.kind === 'chat') {
      setChatting(true)
      setUnread(0)
      setToast(null)
      setTimeout(() => input.current?.focus(), 0)
    } else if (e.kind === 'chat-end') {
      setChatting(false)
    } else if (e.kind === 'message') {
      // a próxima resposta vai para quem escreveu
      chat.pick(e.friendId)
      setUnread((u) => u + 1)
      setNewsUntil(Date.now() + NEWS_MS)
      if (!toastsOn.current) return
      void api().getDiscordChat(e.friendId).then((msgs) => {
        const last = [...msgs].reverse().find((m) => !m.mine)
        if (last) setToast({ friendId: e.friendId, text: last.text, at: Date.now() })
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
    if (track) setNewsUntil(Date.now() + NEWS_MS)
  }, [track])

  const news = now.getTime() < newsUntil || !!toast
  const showPinned = !layout.onlyNews || news
  const pos = (id: OverlayWidgetId): CSSProperties => slotStyle(id, layout.widgets[id].x, layout.widgets[id].y, true)
  const friendsOnline = (chat.discord?.status === 'ligado' ? chat.discord.friends : []).filter((f) => f.status !== 'offline')
  const toastFriend = toast ? chat.discord?.friends.find((f) => f.id === toast.friendId) ?? null : null

  const pills: Record<OverlayWidgetId, () => ReactNode> = {
    hora: () => (
      <div role="group" aria-label="Hora" style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.02em', textShadow: '0 2px 14px rgba(0,0,0,0.5)' }}>{clock(now)}</div>
    ),
    musica: () => media && (
      <Pill label={`Música: ${media.title}`} style={{ paddingLeft: 8 }}>
        <Cover src={media.cover} size={26} radius={13} />
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {media.title}{media.artist && <span style={{ color: 'rgba(255,255,255,0.6)', fontWeight: 500 }}> · {media.artist}</span>}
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
    conquista: () => view?.next && (
      <Pill label="Próxima conquista">
        <IconTrophy size={16} />
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{view.next.name}</span>
        {view.next.progress && <span style={{ color: 'var(--acc)' }}>{Math.min(100, Math.round((view.next.progress.current / view.next.progress.total) * 100))}%</span>}
      </Pill>
    ),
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

  return (
    <div data-testid="pinned" style={{ ...vars, position: 'fixed', inset: 0, pointerEvents: 'none', fontFamily: 'Inter, system-ui, sans-serif', color: '#F2F4F8', userSelect: 'none' }}>
      <style>{WIDGET_CSS + CSS + ISLAND_CSS}</style>
      <div style={{ position: 'absolute', inset: 'clamp(20px,4vh,44px) clamp(24px,3.2vw,56px)' }}>
        {/* com uma mensagem à vista, ela ocupa o lugar da pílula do chat */}
        {showPinned && !chatting && OVERLAY_WIDGETS.filter((id) => layout.widgets[id].pinned && !(id === 'chat' && toast)).map((id) => {
          const body = pills[id]()
          if (!body) return null
          return <div key={id} className="ov-fade" data-widget={id} style={{ ...pos(id), opacity: layout.opacity / 100 }}>{body}</div>
        })}

        {/* mensagem nova: aparece no sítio do chat, sem transparência */}
        {toast && !chatting && (
          <div role="status" aria-label="Mensagem nova" className="ov-w ov-fade"
            style={{ ...pos('chat'), width: 320, padding: 12, borderRadius: 20, display: 'flex', gap: 10, alignItems: 'flex-start', boxSizing: 'border-box' }}>
            <Avatar url={toastFriend?.avatarUrl ?? null} name={toastFriend?.name ?? '?'} emblem={null} size={32} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{toastFriend?.name ?? 'Discord'}</div>
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.88)', lineHeight: 1.4, overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{toast.text}</div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 4 }}>{hotkeyLabel(layout.chatHotkey)} para responder</div>
            </div>
          </div>
        )}

        {/* a escrever (atalho do chat): a caixa apanha o teclado até enviar, Esc ou voltar ao jogo */}
        {chatting && (
          <div className="ov-fade" style={{ ...slotStyle('chat', layout.widgets.chat.x, layout.widgets.chat.y), pointerEvents: 'auto' }}>
            <ChatWidget chat={chat} inputRef={input} autoFocus maxMsgs={5} onSent={() => { void api().endPinnedChat() }} />
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 8, textAlign: 'right', textShadow: '0 1px 8px rgba(0,0,0,0.6)' }}>Enter envia · Esc volta ao jogo</div>
          </div>
        )}
      </div>
    </div>
  )
}
