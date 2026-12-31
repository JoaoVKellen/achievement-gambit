import { rad } from '../glass'
import { useEffect, useRef, useState } from 'react'
import type { ChatMessage, DiscordView, FriendView } from '../../../shared/api'
import { api, useData } from '../data'
import { Avatar } from '../look'
import { useTheme } from '../theme'
import { IconChat, IconUser } from '../components/Icons'
import { Empty, PageTitle, Panel, Screen, SectionTitle } from '../components/ui'
import { STATUS_LABEL, useFriendCard } from '../components/FriendCard'
import { CHAT_LIMIT } from '../components/OverlayWidgets'
import { useSendQueue } from '../sendQueue'
import { FriendProfileScreen } from './FriendProfile'
import { PLATE_CSS, Plate } from '../placas/Plate'

const SEND_ERRORS = {
  vazio: 'Escreve uma mensagem.',
  'nao-amigo': 'Só podes falar com amigos do Discord.',
  desligado: 'Liga o Discord primeiro.',
  limite: 'O Discord limita as mensagens da app: tenta daqui a um bocado.',
  falhou: 'A mensagem não foi enviada.'
} as const

function since(ms: number, now: number): string {
  const min = Math.max(1, Math.round((now - ms) / 60_000))
  return min < 60 ? `há ${min} min` : `há ${Math.floor(min / 60)} h ${min % 60} min`
}

/** Entrar com o Discord, ou porque não dá (também usado em Contas). */
export function DiscordConnect({ view }: { view: DiscordView }): JSX.Element {
  const t = useTheme()
  const [busy, setBusy] = useState(false)
  const btn = { height: 38, padding: '0 18px', borderRadius: rad(999), border: 0, background: '#5865F2', color: '#FFFFFF', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: busy ? 'default' : 'pointer' } as const
  if (view.status === 'indisponivel') return <p style={{ margin: 0, fontSize: 14, color: t.sub }}>Em breve. {view.detail}</p>
  if (view.status === 'ligado' && view.me) {
    return (
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <Avatar url={view.me.avatarUrl} name={view.me.name} emblem={null} size={32} />
        <span style={{ fontSize: 14, color: t.text }}>Ligado como {view.me.name}</span>
        <button type="button" onClick={() => void api().discordDisconnect()} style={{ ...btn, background: 'transparent', color: t.text, border: `1px solid ${t.sep}` }}>Desligar</button>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <button type="button" disabled={busy || view.status === 'a-ligar'} style={btn}
        onClick={async () => {
          setBusy(true)
          try {
            await api().discordConnect()
          } finally {
            setBusy(false)
          }
        }}>
        {busy || view.status === 'a-ligar' ? 'À espera do Discord…' : 'Entrar com o Discord'}
      </button>
      {view.status === 'erro' && <span role="status" style={{ fontSize: 13, color: t.warn }}>Não foi possível ligar. {view.detail}</span>}
    </div>
  )
}

function Chat({ friend, onClose, initialText = '' }: { friend: FriendView; onClose: () => void; initialText?: string }): JSX.Element {
  const t = useTheme()
  const [msgs, setMsgs] = useState<ChatMessage[]>([])
  const { text, setText, error, sending, submit } = useSendQueue(initialText)
  const list = useRef<HTMLDivElement>(null)
  const live = useRef(true)
  useEffect(() => () => { live.current = false }, [])
  const load = (): void => void api().getDiscordChat(friend.id).then((m) => { if (live.current) setMsgs(m) }).catch(() => undefined)
  useEffect(() => {
    load()
    return api().onDataChanged(load)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friend.id])
  useEffect(() => {
    list.current?.scrollTo?.({ top: list.current.scrollHeight })
  }, [msgs[msgs.length - 1]?.id])
  async function send(message: string): Promise<string | null> {
    const r = await api().sendDiscordMessage(friend.id, message).catch(() => ({ ok: false as const, error: 'falhou' as const }))
    if (!r.ok) return SEND_ERRORS[r.error]
    load()
    return null
  }
  return (
    <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Avatar url={friend.avatarUrl} name={friend.name} emblem={null} size={28} />
        <strong style={{ flex: 1, fontSize: 14, color: t.text }}>{friend.name}</strong>
        <button type="button" aria-label="Fechar conversa" onClick={onClose} style={{ border: 0, background: 'none', color: t.sub, fontSize: 20, cursor: 'pointer' }}>×</button>
      </div>
      <div ref={list} role="log" aria-label={`Conversa com ${friend.name}`} style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <p style={{ margin: 0, fontSize: 13, color: t.sub }}>{msgs.length === 0 ? `Sem mensagens para mostrar. ${CHAT_LIMIT}` : CHAT_LIMIT}</p>
        {msgs.map((m) => (
          <div key={m.id} style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '75%', padding: '7px 12px', borderRadius: rad(12), background: m.mine ? '#5865F2' : t.fill, color: m.mine ? '#FFFFFF' : t.text, fontSize: 14, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {m.text}
          </div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); submit(send) }} style={{ display: 'flex', gap: 8 }}>
        <input aria-label="Mensagem" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder={sending ? 'A enviar…' : `Mensagem para ${friend.name}`}
          style={{ flex: 1, minWidth: 0, height: 38, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14 }} />
        <button type="submit" style={{ height: 38, padding: '0 16px', borderRadius: rad(999), border: 0, background: '#5865F2', color: '#FFFFFF', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Enviar</button>
      </form>
      {error && <p role="status" style={{ margin: 0, fontSize: 13, color: t.warn }}>{error}</p>}
    </Panel>
  )
}

function FriendRow({ f, now, hover, onChat, onProfile }: { f: FriendView; now: number; hover: ReturnType<ReturnType<typeof useFriendCard>['bind']>; onChat: () => void; onProfile: () => void }): JSX.Element {
  const t = useTheme()
  const dot = f.status === 'online' ? t.green : f.status === 'idle' ? t.gold : f.status === 'dnd' ? t.warn : t.sep
  const plate = (f.look?.plate ?? 'nenhuma') !== 'nenhuma'
  const small = { height: 32, padding: '0 12px', borderRadius: rad(999), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 } as const
  return (
    <li className={plate ? 'pl-row' : undefined} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12, padding: plate ? '10px 12px' : '10px 0', borderBottom: `1px solid ${t.sep}` }}>
      {f.look && <Plate look={f.look} owner={f.id} />}
      <div {...hover} style={{ position: 'relative', flex: 1, minWidth: 0 }}>
        <div data-friend-who="" style={{ display: 'flex', alignItems: 'center', gap: 12, width: 'fit-content', maxWidth: '100%' }}>
          <span style={{ position: 'relative' }}>
            <Avatar url={f.avatarUrl} name={f.name} emblem={null} size={36} shape={f.look?.shape} />
            <span aria-hidden style={{ position: 'absolute', right: -1, bottom: -1, width: 11, height: 11, borderRadius: rad(999), background: dot, border: `2px solid ${t.surface}` }} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: t.text }}>{f.name}</div>
            <div style={{ fontSize: 13, color: t.sub }}>
              {f.playing ? `A jogar ${f.playing.name} · ${since(f.playing.since, now)}` : STATUS_LABEL[f.status]}
            </div>
          </div>
        </div>
      </div>
      <div data-friend-actions="" style={{ position: 'relative', display: 'flex', gap: 12 }}>
        <button type="button" onClick={onChat} style={small} aria-label={`Conversar com ${f.name}`}><IconChat size={14} /><span>Conversar</span></button>
        <button type="button" onClick={onProfile} style={small} aria-label={`Ver perfil de ${f.name}`}><IconUser size={14} /><span>Ver perfil</span></button>
      </div>
    </li>
  )
}

/** Amigos do Discord: quem está a jogar no Ourox, online e offline, com chat e perfil Ourox. openId: abre logo no perfil deste amigo. */
export function Friends({ openId = null }: { openId?: string | null } = {}): JSX.Element {
  const t = useTheme()
  const { data: view, reload } = useData((a) => a.getDiscord(), [], 'discord', ['discord'])
  const [open, setOpen] = useState<{ kind: 'chat' | 'perfil'; id: string; text?: string } | null>(openId ? { kind: 'perfil', id: openId } : null)
  const [now, setNow] = useState(Date.now())
  const hover = useFriendCard(view?.friends ?? [], (id) => setOpen({ kind: 'perfil', id }))
  useEffect(() => {
    // os estados dos amigos mudam sem aviso: volta a ler de 30 em 30 s
    const id = setInterval(() => {
      setNow(Date.now())
      reload()
    }, 30_000)
    return () => clearInterval(id)
  }, [reload])
  const connected = view?.status === 'ligado'
  useEffect(() => {
    if (!connected) return
    // com os amigos à vista (lista ou perfil), o que eles mudam aparece em segundos
    const ask = (): void => { if (document.visibilityState !== 'hidden') void api().refreshFriends().catch(() => undefined) }
    ask()
    const id = setInterval(ask, 15_000)
    document.addEventListener('visibilitychange', ask)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', ask)
    }
  }, [connected])
  if (!view) return <Screen><PageTitle>Amigos</PageTitle></Screen>
  const friend = open ? view.friends.find((f) => f.id === open.id) : undefined
  // "Ver perfil": o perfil inteiro do amigo, no lugar da lista
  if (friend && open?.kind === 'perfil' && view.status === 'ligado') {
    return <FriendProfileScreen friend={friend} onBack={() => setOpen(null)} onChat={(text) => setOpen({ kind: 'chat', id: friend.id, text })} />
  }
  // um link para o perfil de alguém: só se veem os dos amigos
  const stranger = openId !== null && open?.id === openId && view.friends.length > 0 && !friend
  const groups: [string, FriendView[]][] = [
    ['A jogar no Ourox', view.friends.filter((f) => f.playing)],
    ['Online', view.friends.filter((f) => !f.playing && f.status !== 'offline')],
    ['Offline', view.friends.filter((f) => !f.playing && f.status === 'offline')]
  ]
  return (
    <Screen>
      <style>{PLATE_CSS}</style>
      <PageTitle>Amigos</PageTitle>
      {view.status !== 'ligado' ? (
        <Panel style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 14, color: t.text }}>Entra com o Discord para veres os teus amigos, falares com eles e abrires o perfil Ourox de quem também usa a app.</p>
          <DiscordConnect view={view} />
        </Panel>
      ) : (
        <>
          {friend && open?.kind === 'chat' && <Chat key={friend.id} friend={friend} initialText={open.text} onClose={() => setOpen(null)} />}
          {stranger && <p role="status" style={{ margin: 0, fontSize: 14, color: t.text }}>Este perfil só abre a amigos, e vocês ainda não são amigos no Discord.</p>}
          {view.friends.length === 0 && <Empty>Ainda não tens amigos no Discord.</Empty>}
          {groups.filter(([, list]) => list.length > 0).map(([title, list]) => (
            <section key={title} aria-label={title} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <SectionTitle>{title} · {list.length}</SectionTitle>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {list.map((f) => (
                  <FriendRow key={f.id} f={f} now={now} hover={hover.bind(f)} onChat={() => setOpen({ kind: 'chat', id: f.id })} onProfile={() => setOpen({ kind: 'perfil', id: f.id })} />
                ))}
              </ul>
            </section>
          ))}
          <p style={{ margin: 0, fontSize: 12, color: t.sub }}>O Discord só mostra o jogo dos amigos que também usam o Ourox. Dos outros vês se estão online.</p>
          {hover.card}
        </>
      )}
    </Screen>
  )
}
