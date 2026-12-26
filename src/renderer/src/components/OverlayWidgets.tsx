import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { AmbientPalette, ChatMessage, DiscordView, FriendView, OverlayEvent, OverlayView, SendMessageResult } from '../../../shared/api'
import { WIDGET_SIZE, defaultOverlayLayout, type OverlayLayout, type OverlayWidgetId } from '../../../shared/overlayLayout'
import { api } from '../data'
import { fmtNum, fmtPct } from '../format'
import { Avatar } from '../look'
import { useSendQueue } from '../sendQueue'
import { IconChat, IconTrophy } from './Icons'

/** Peças do quick overlay e dos widgets fixos por cima do jogo (proposta v13). */

export const steamHeader = (appId: number): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`

export const rgba = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

export const duration = (secs: number): string => {
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60)
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m} min`
}

export const clock = (d: Date): string => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

export const WIDGET_CSS = `
.ov-w{background:linear-gradient(150deg,rgba(255,255,255,0.16) 0%,rgba(255,255,255,0.06) 50%,var(--tint) 100%),rgba(16,18,24,0.58);border:1px solid rgba(255,255,255,0.14);box-shadow:inset 0 1px 0 rgba(255,255,255,0.28),0 10px 30px rgba(0,0,0,0.22);border-radius:28px;color:#F2F4F8}
.ov-btn{font:inherit;color:inherit;background:none;border:0;cursor:pointer;border-radius:999px}
.ov-btn:focus-visible,.ov-slot:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.ov-in{animation:ovIn .42s cubic-bezier(.2,.8,.2,1) both}
@keyframes ovIn{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}
.ov-fade{animation:ovFade .3s ease both}
@keyframes ovFade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.ov-input{flex:1;min-width:0;height:36px;padding:0 12px;border-radius:12px;border:1px solid rgba(255,255,255,0.16);background:rgba(0,0,0,0.25);color:#F2F4F8;font:inherit;font-size:14px}
.ov-input:focus{outline:2px solid var(--acc);outline-offset:0}
.ov-friends::-webkit-scrollbar{height:4px}
.ov-friends::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.22);border-radius:4px}
.ov-friends::-webkit-scrollbar-track{background:transparent}
@media (prefers-reduced-motion: reduce){.ov-in,.ov-fade{animation:none}}
`

export const LABEL: CSSProperties = { fontSize: 13, fontWeight: 600, color: 'var(--sub, rgba(255,255,255,0.66))' }
export const BOX: CSSProperties = { padding: 22, minHeight: 150, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }

/** Sessão, jogo e cores do jogo; voltam a ler quando os dados mudam. */
export function useOverlayData(): { view: OverlayView | null; vars: CSSProperties; palette: AmbientPalette | null; reload: () => void } {
  const [view, setView] = useState<OverlayView | null>(null)
  const [palette, setPalette] = useState<AmbientPalette | null>(null)
  const load = (): void => { void api().getOverlay().then(setView).catch(() => undefined) }
  useEffect(() => {
    load()
    return api().onDataChanged(load)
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
  const vars = { '--acc': acc, '--btn': btn, '--ag-eq': acc, '--ag-btn': btn, '--tint': rgba(btn, 0.10) } as CSSProperties
  return { view, vars, palette, reload: load }
}

/** O que aparece e onde; volta a ler quando as definições mudam. */
export function useOverlayLayout(): [OverlayLayout, (l: OverlayLayout) => void] {
  const [layout, setLayout] = useState<OverlayLayout>(defaultOverlayLayout)
  useEffect(() => {
    let live = true
    const load = (): void => { void api().getOverlayLayout().then((l) => { if (live) setLayout(l) }).catch(() => undefined) }
    load()
    const off = api().onDataChanged(load)
    return () => { live = false; off() }
  }, [])
  return [layout, setLayout]
}

/** Avisos do processo principal (arrumar, escrever no chat, mensagem nova). */
export function useOverlayEvents(cb: (e: OverlayEvent) => void): void {
  const ref = useRef(cb)
  ref.current = cb
  useEffect(() => api().onOverlayEvent((e) => ref.current(e)), [])
}

export function useNow(ms = 1000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

/** Onde fica um widget: % do ecrã, sem sair pelas bordas. */
export function slotStyle(id: OverlayWidgetId, x: number, y: number, compact = false): CSSProperties {
  const { w, h } = WIDGET_SIZE[id]
  const width = compact ? Math.min(w, 300) : w
  return {
    position: 'absolute',
    left: `clamp(0px, ${x}%, calc(100% - ${width}px))`,
    top: `clamp(0px, ${y}%, calc(100% - ${compact ? 56 : h}px))`,
    width
  }
}

// ---------- Discord ----------

const SEND_ERRORS: Record<Exclude<SendMessageResult, { ok: true }>['error'], string> = {
  vazio: 'Escreve uma mensagem.',
  'nao-amigo': 'Só podes falar com amigos do Discord.',
  desligado: 'Liga o Discord primeiro.',
  limite: 'O Discord limita as mensagens da app: tenta daqui a um bocado.',
  falhou: 'A mensagem não foi enviada.'
}

const online = (f: FriendView): boolean => f.status !== 'offline'

const STATUS_ORDER: Record<FriendView['status'], number> = { online: 0, idle: 1, dnd: 2, offline: 3 }
const STATUS_DOT: Record<FriendView['status'], string | null> = { online: '#3BA55C', idle: '#FAA61A', dnd: '#ED4245', offline: null }
const STATUS_TEXT: Record<FriendView['status'], string> = { online: 'online', idle: 'ausente', dnd: 'não incomodar', offline: 'offline' }

/** Todos os amigos: os online primeiro, depois ausentes e ocupados, e no fim os offline; cada grupo por nome. */
export function friendsForChat(friends: FriendView[]): FriendView[] {
  return [...friends].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.name.localeCompare(b.name, 'pt', { sensitivity: 'base' }))
}

export interface DiscordChat {
  discord: DiscordView | null
  friend: FriendView | null
  pick(id: string): void
  msgs: ChatMessage[]
  send(text: string): Promise<string | null>
  /** vai buscar a conversa de novo (mensagem nova) */
  reload(): void
}

/** Amigos, conversa escolhida e enviar. Escolhe sozinho quem escreveu por último, ou o primeiro online. */
export function useDiscordChat(): DiscordChat {
  const [discord, setDiscord] = useState<DiscordView | null>(null)
  const [friendId, setFriendId] = useState<string | null>(null)
  const [msgs, setMsgs] = useState<ChatMessage[]>([])
  useEffect(() => {
    let live = true
    const load = (): void => { void api().getDiscord().then((d) => { if (live) setDiscord(d) }).catch(() => undefined) }
    load()
    const off = api().onDataChanged(load)
    return () => { live = false; off() }
  }, [])
  const friends = discord?.status === 'ligado' ? discord.friends : []
  const friend = friends.find((f) => f.id === friendId) ?? friends.find(online) ?? friends[0] ?? null
  const fid = friend?.id ?? null
  // a conversa que chega tarde de um amigo que já não está escolhido não aparece no do lado
  const current = useRef<string | null>(fid)
  current.current = fid
  const loadChat = (): void => {
    if (!fid) { setMsgs([]); return }
    const asked = fid
    void api().getDiscordChat(asked).then((m) => { if (current.current === asked) setMsgs(m) }).catch(() => undefined)
  }
  useEffect(() => {
    setMsgs([])
    loadChat()
    return api().onDataChanged(loadChat)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fid])
  return {
    discord,
    friend,
    pick: setFriendId,
    msgs,
    reload: loadChat,
    async send(text) {
      if (!fid) return SEND_ERRORS.desligado
      const r = await api().sendDiscordMessage(fid, text).catch(() => ({ ok: false as const, error: 'falhou' as const }))
      if (!r.ok) return SEND_ERRORS[r.error]
      loadChat()
      return null
    }
  }
}

/** Limite do Social SDK: 72 horas, 200 mensagens, e só se os dois já tiverem usado a app. */
export const CHAT_LIMIT = 'O Discord só deixa ver aqui as últimas 72 horas, com amigos que também já usaram o Ourox. O resto está no Discord.'

/** Escrever ao amigo escolhido; Enter envia. */
export function ChatInput({ chat, inputRef, autoFocus = false }: { chat: DiscordChat; inputRef?: React.RefObject<HTMLInputElement>; autoFocus?: boolean }): JSX.Element {
  const { text, setText, error, sending, submit } = useSendQueue('', chat.friend?.id)
  const name = chat.friend?.name ?? ''
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit(chat.send)
          // depois de carregar em "Enviar", o teclado volta à caixa para a mensagem seguinte
          e.currentTarget.querySelector('input')?.focus()
        }}
        style={{ display: 'flex', gap: 8 }}
      >
        <input ref={inputRef} className="ov-input" aria-label="Mensagem" value={text} maxLength={2000} autoFocus={autoFocus}
          onChange={(e) => setText(e.target.value)} placeholder={sending ? 'A enviar…' : name ? `Mensagem para ${name}` : 'Mensagem'} />
        <button type="submit" className="ov-btn" style={{ height: 36, padding: '0 14px', background: 'var(--cta, var(--btn))', color: 'var(--on-cta, #FFFFFF)', fontSize: 13, fontWeight: 600 }}>Enviar</button>
      </form>
      {error && <div role="status" style={{ fontSize: 12, color: '#FFB4A8' }}>{error}</div>}
    </>
  )
}

function Bubble({ m }: { m: ChatMessage }): JSX.Element {
  return (
    <div style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '80%', padding: '6px 11px', borderRadius: 14, background: m.mine ? 'var(--cta, var(--btn))' : 'var(--track, rgba(255,255,255,0.12))', color: m.mine ? 'var(--on-cta, #FFFFFF)' : 'var(--ink, #FFFFFF)', fontSize: 13, lineHeight: 1.4, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {m.text}
    </div>
  )
}

/** Sem Discord ligado, ou sem amigos: o que dizer no lugar da conversa. */
export function discordEmpty(d: DiscordView | null): string | null {
  if (!d) return 'A ligar ao Discord…'
  if (d.status === 'indisponivel') return 'O Discord não está disponível nesta versão.'
  if (d.status !== 'ligado') return 'Liga o Discord em Definições › Música e Discord para falares com os amigos aqui.'
  if (d.friends.length === 0) return 'Ainda não há amigos do Discord para mostrar.'
  return null
}

/** Chat do Discord: amigos online em cima, a conversa e a caixa de escrever. */
export function ChatWidget({ chat, inputRef, autoFocus }: {
  chat: DiscordChat; inputRef?: React.RefObject<HTMLInputElement>; autoFocus?: boolean
}): JSX.Element {
  const list = useRef<HTMLDivElement>(null)
  const empty = discordEmpty(chat.discord)
  const people = friendsForChat(chat.discord?.friends ?? [])
  const row = useRef<HTMLDivElement>(null)
  // a ler mensagens antigas, a que chega não puxa a conversa para baixo; as minhas e as de outro amigo, sim
  const atEnd = useRef(true)
  const last = chat.msgs[chat.msgs.length - 1]
  useEffect(() => { atEnd.current = true }, [chat.friend?.id])
  useEffect(() => {
    if (!atEnd.current && !last?.mine) return
    atEnd.current = true
    list.current?.scrollTo?.({ top: list.current.scrollHeight })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.id, chat.friend?.id])
  useEffect(() => {
    // o amigo escolhido fica sempre à vista na fila
    const el = row.current?.querySelector<HTMLElement>('[aria-checked="true"]')
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [chat.friend?.id])
  return (
    <section className="ov-w" aria-label="Chat do Discord" style={{ ...BOX, gap: 10, height: WIDGET_SIZE.chat.h }}>
      <div style={{ ...LABEL, display: 'flex', alignItems: 'center', gap: 8 }}><IconChat size={14} /> Discord</div>
      {empty ? (
        <div style={{ fontSize: 14, color: 'var(--ink, rgba(255,255,255,0.82))', lineHeight: 1.5 }}>{empty}</div>
      ) : (
        <>
          <div ref={row} role="radiogroup" aria-label="Com quem falar" className="ov-friends"
            onWheel={(e) => { if (row.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) row.current.scrollLeft += e.deltaY }}
            style={{ display: 'flex', gap: 6, overflowX: 'auto', overflowY: 'hidden', padding: '3px 3px 6px', margin: '-3px -3px -6px', flexShrink: 0, scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.3) transparent' }}>
            {people.map((f) => {
              const on = f.id === chat.friend?.id
              const dot = STATUS_DOT[f.status]
              return (
                <button key={f.id} type="button" role="radio" aria-checked={on} aria-label={f.name} aria-description={STATUS_TEXT[f.status]}
                  title={`${f.name} · ${STATUS_TEXT[f.status]}`} className="ov-btn"
                  onClick={() => chat.pick(f.id)} style={{ position: 'relative', flexShrink: 0, padding: 2, borderRadius: '50%', boxShadow: on ? '0 0 0 2px var(--acc)' : 'none', opacity: on ? 1 : f.status === 'offline' ? 0.45 : 0.85 }}>
                  <Avatar url={f.avatarUrl} name={f.name} emblem={null} size={28} />
                  {dot && <span aria-hidden="true" style={{ position: 'absolute', right: 1, bottom: 1, width: 9, height: 9, borderRadius: '50%', background: dot, boxShadow: '0 0 0 2px var(--s, rgba(20,22,28,0.9))' }} />}
                </button>
              )
            })}
          </div>
          <div ref={list} role="log" aria-label={chat.friend ? `Conversa com ${chat.friend.name}` : 'Conversa'}
            onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24 }}
            style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, scrollbarWidth: 'thin', scrollbarColor: 'var(--track, rgba(255,255,255,0.3)) transparent' }}>
            <div style={{ fontSize: 12, lineHeight: 1.4, color: 'var(--sub, rgba(255,255,255,0.66))' }}>{chat.msgs.length === 0 ? `Sem mensagens para mostrar. ${CHAT_LIMIT}` : CHAT_LIMIT}</div>
            {chat.msgs.map((m) => <Bubble key={m.id} m={m} />)}
          </div>
          <ChatInput chat={chat} inputRef={inputRef} autoFocus={autoFocus} />
        </>
      )}
    </section>
  )
}

/** Amigos online; clicar num abre a conversa com ele no chat. */
export function FriendsWidget({ chat, onPick }: { chat: DiscordChat; onPick?: (id: string) => void }): JSX.Element {
  const empty = discordEmpty(chat.discord)
  const on = (chat.discord?.friends ?? []).filter(online)
  return (
    <section className="ov-w" aria-label="Amigos online" style={{ ...BOX, minHeight: WIDGET_SIZE.amigos.h, padding: 18, gap: 10 }}>
      <div style={LABEL}>Amigos online{!empty && ` · ${on.length}`}</div>
      {empty ? (
        <div style={{ fontSize: 13, color: 'var(--ink, rgba(255,255,255,0.82))', lineHeight: 1.5 }}>{empty}</div>
      ) : on.length === 0 ? (
        <div style={{ fontSize: 13, color: 'var(--ink, rgba(255,255,255,0.82))' }}>Ninguém online agora.</div>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {on.slice(0, 4).map((f) => (
            <li key={f.id}>
              <button type="button" className="ov-btn" onClick={() => onPick?.(f.id)} style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%', textAlign: 'left', padding: 0, borderRadius: 12 }}>
                <Avatar url={f.avatarUrl} name={f.name} emblem={null} size={28} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{f.name}</span>
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--sub, rgba(255,255,255,0.62))', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.playing ? `A jogar ${f.playing.name}` : 'Online'}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// ---------- sessão, conquista, hora ----------

export function TimeWidget({ now, date }: { now: Date; date: string }): JSX.Element {
  return (
    <div aria-label="Hora" role="group" style={{ textShadow: 'var(--halo, 0 2px 18px rgba(0,0,0,0.35))' }}>
      <div style={{ fontSize: 'clamp(15px, 1.4vw, 20px)', fontWeight: 500, color: 'var(--ink, rgba(255,255,255,0.88))', lineHeight: '34px', whiteSpace: 'nowrap' }}>{date}</div>
      <div data-testid="overlay-time" style={{ fontSize: 'clamp(56px, 6.6vw, 96px)', fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1 }}>{clock(now)}</div>
    </div>
  )
}

export function SessionWidget({ view, now }: { view: OverlayView | null; now: Date }): JSX.Element {
  const secs = view?.sessionStartedAt ? Math.max(0, Math.floor(now.getTime() / 1000) - view.sessionStartedAt) : 0
  return (
    <section className="ov-w" aria-label="Esta sessão" style={BOX}>
      <div style={LABEL}>Esta sessão</div>
      {view?.running ? (
        <>
          <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 6 }}>{duration(secs)}</div>
          <div style={{ display: 'flex', gap: 18, marginTop: 10, fontSize: 14, color: 'var(--ink, rgba(255,255,255,0.88))' }}>
            <span>{view.sessionUnlocks === 1 ? '1 conquista' : `${fmtNum(view.sessionUnlocks)} conquistas`}</span>
            <span style={{ color: 'var(--acc)', fontWeight: 600 }}>+{fmtNum(view.sessionXp)} XP</span>
          </div>
        </>
      ) : (
        <div style={{ fontSize: 15, marginTop: 10, color: 'var(--ink, rgba(255,255,255,0.8))', lineHeight: 1.45 }}>Nenhum jogo aberto.{view?.game ? ' A mostrar o último que jogaste.' : ''}</div>
      )}
      {view?.game && <div style={{ fontSize: 12, color: 'var(--sub, rgba(255,255,255,0.6))', marginTop: 10 }}>{view.game.name}</div>}
    </section>
  )
}

export function NextAchievementWidget({ view }: { view: OverlayView | null }): JSX.Element {
  const ach = view?.achievements ?? { total: 0, unlocked: 0 }
  const noNext = !view?.game
    ? 'Sem jogo para mostrar.'
    : ach.total === 0
      ? 'Ainda não há lista de conquistas para este jogo.'
      : ach.unlocked >= ach.total
        ? `Já tens as ${fmtNum(ach.total)} conquistas deste jogo.`
        : `Faltam ${fmtNum(ach.total - ach.unlocked)} conquistas.`
  const next = view?.next
  return (
    <section className="ov-w" aria-label="Próxima conquista" style={BOX}>
      <div style={LABEL}>Próxima conquista</div>
      {next ? (
        <>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginTop: 12 }}>
            {next.iconUrl
              ? <img src={next.iconUrl} alt="" width={52} height={52} style={{ borderRadius: 14, flex: '0 0 auto' }} />
              : <div style={{ width: 52, height: 52, borderRadius: 14, background: 'linear-gradient(135deg, var(--btn), var(--cta, var(--acc)))', color: '#FFFFFF', display: 'grid', placeItems: 'center', flex: '0 0 auto' }}><IconTrophy size={24} /></div>}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{next.name}</div>
              {next.rarityPct !== null && <div style={{ fontSize: 12, color: 'var(--acc)', fontWeight: 600 }}>{fmtPct(next.rarityPct)} dos jogadores têm</div>}
              {ach.total > 0 && <div style={{ fontSize: 12, color: 'var(--sub, rgba(255,255,255,0.6))' }}>{fmtNum(ach.unlocked)} de {fmtNum(ach.total)} feitas</div>}
            </div>
          </div>
          {next.progress ? (
            <div style={{ marginTop: 14, height: 6, borderRadius: 6, background: 'var(--track, rgba(255,255,255,0.15))' }}>
              <div style={{ width: `${Math.min(100, Math.round((next.progress.current / next.progress.total) * 100))}%`, height: '100%', borderRadius: 6, background: 'var(--acc)' }} />
            </div>
          ) : next.description && (
            <div style={{ fontSize: 13, color: 'var(--sub, rgba(255,255,255,0.75))', marginTop: 12, lineHeight: 1.45 }}>{next.description}</div>
          )}
        </>
      ) : (
        <div style={{ fontSize: 15, marginTop: 10, color: 'var(--ink, rgba(255,255,255,0.8))', lineHeight: 1.45 }}>{noNext}</div>
      )}
    </section>
  )
}

/** Pílula pequena dos widgets fixos. */
export function Pill({ children, label, style }: { children: ReactNode; label: string; style?: CSSProperties }): JSX.Element {
  return (
    <div className="ov-w" role="group" aria-label={label}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 40, padding: '0 14px', borderRadius: 20, fontSize: 13, fontWeight: 600, maxWidth: '100%', boxSizing: 'border-box', whiteSpace: 'nowrap', overflow: 'hidden', ...style }}>
      {children}
    </div>
  )
}
