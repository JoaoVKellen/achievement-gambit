import { useEffect, useRef, useState } from 'react'
import type { ChatMessage, DiscordView, FriendProfile, FriendStatus, FriendView } from '../../../shared/api'
import { api, useData } from '../data'
import { fmtNum } from '../format'
import { Avatar } from '../look'
import { useTheme } from '../theme'
import { IconChat, IconUser } from '../components/Icons'
import { Empty, PageTitle, Panel, Screen, SectionTitle } from '../components/ui'

const STATUS_LABEL: Record<FriendStatus, string> = { online: 'Online', idle: 'Ausente', dnd: 'Não incomodar', offline: 'Offline' }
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
  const btn = { height: 38, padding: '0 18px', borderRadius: 999, border: 0, background: '#5865F2', color: '#FFFFFF', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: busy ? 'default' : 'pointer' } as const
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

function Chat({ friend, onClose }: { friend: FriendView; onClose: () => void }): JSX.Element {
  const t = useTheme()
  const [msgs, setMsgs] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [err, setErr] = useState<string | null>(null)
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
  }, [msgs.length])
  async function send(): Promise<void> {
    setErr(null)
    const r = await api().sendDiscordMessage(friend.id, text).catch(() => ({ ok: false as const, error: 'falhou' as const }))
    if (r.ok) {
      setText('')
      load()
    } else setErr(SEND_ERRORS[r.error])
  }
  return (
    <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Avatar url={friend.avatarUrl} name={friend.name} emblem={null} size={28} />
        <strong style={{ flex: 1, fontSize: 15, color: t.text }}>{friend.name}</strong>
        <button type="button" aria-label="Fechar conversa" onClick={onClose} style={{ border: 0, background: 'none', color: t.sub, fontSize: 18, cursor: 'pointer' }}>×</button>
      </div>
      <div ref={list} role="log" aria-label={`Conversa com ${friend.name}`} style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {msgs.length === 0 && <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Ainda não há mensagens. O que escreveres aparece também no Discord.</p>}
        {msgs.map((m) => (
          <div key={m.id} style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '75%', padding: '7px 12px', borderRadius: 14, background: m.mine ? '#5865F2' : t.fill, color: m.mine ? '#FFFFFF' : t.text, fontSize: 14, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {m.text}
          </div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send() }} style={{ display: 'flex', gap: 8 }}>
        <input aria-label="Mensagem" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder={`Mensagem para ${friend.name}`}
          style={{ flex: 1, minWidth: 0, height: 38, padding: '0 12px', borderRadius: 10, border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14 }} />
        <button type="submit" style={{ height: 38, padding: '0 16px', borderRadius: 999, border: 0, background: '#5865F2', color: '#FFFFFF', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Enviar</button>
      </form>
      {err && <p role="status" style={{ margin: 0, fontSize: 13, color: t.warn }}>{err}</p>}
    </Panel>
  )
}

function FriendProfilePanel({ friend, onClose }: { friend: FriendView; onClose: () => void }): JSX.Element {
  const t = useTheme()
  const [p, setP] = useState<FriendProfile | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    api().getFriendProfile(friend.id).then((x) => live && setP(x)).catch(() => live && setP(null))
    return () => { live = false }
  }, [friend.id])
  const stat = (label: string, value: string): JSX.Element => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 90 }}>
      <span style={{ fontSize: 20, fontWeight: 700, color: t.text }}>{value}</span>
      <span style={{ fontSize: 12, color: t.sub }}>{label}</span>
    </div>
  )
  return (
    <Panel style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar url={p?.discordAvatarUrl ?? friend.avatarUrl} name={friend.name} emblem={null} size={44} />
        <div style={{ flex: 1 }}>
          <strong style={{ fontSize: 17, color: t.text }}>{friend.name}</strong>
          {p && <div style={{ fontSize: 13, color: t.sub }}>Nível {p.level}{p.title ? ` · ${p.title}` : ''}</div>}
        </div>
        <button type="button" aria-label="Fechar perfil" onClick={onClose} style={{ border: 0, background: 'none', color: t.sub, fontSize: 18, cursor: 'pointer' }}>×</button>
      </div>
      {p === undefined && <p style={{ margin: 0, fontSize: 13, color: t.sub }}>A carregar…</p>}
      {p === null && <p style={{ margin: 0, fontSize: 14, color: t.sub }}>Ainda não tem o Gambit, ou não partilha o perfil.</p>}
      {p && (
        <>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            {stat('jogos', fmtNum(p.stats.games))}
            {stat('horas', fmtNum(Math.round(p.stats.hours)))}
            {stat('conquistas', fmtNum(p.stats.achievements))}
            {stat('lendárias', fmtNum(p.stats.legendary))}
          </div>
          {p.favorite && <p style={{ margin: 0, fontSize: 14, color: t.text }}>Favorito: <strong>{p.favorite.name}</strong> · {fmtNum(Math.round(p.favorite.hours))} h · {p.favorite.pct}%</p>}
          {p.showcase.length > 0 && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {p.showcase.map((a, i) => (
                <div key={i} title={`${a.name} · ${a.gameName}`} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 10px', borderRadius: 10, background: t.fill, fontSize: 13, color: t.text }}>
                  {a.iconUrl && <img src={a.iconUrl} alt="" width={24} height={24} style={{ borderRadius: 6 }} />}
                  <span>{a.name}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Panel>
  )
}

function FriendRow({ f, now, onChat, onProfile }: { f: FriendView; now: number; onChat: () => void; onProfile: () => void }): JSX.Element {
  const t = useTheme()
  const dot = f.status === 'online' ? t.green : f.status === 'idle' ? t.gold : f.status === 'dnd' ? t.warn : t.sep
  const small = { height: 32, padding: '0 12px', borderRadius: 999, border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 } as const
  return (
    <li style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: `1px solid ${t.sep}` }}>
      <span style={{ position: 'relative' }}>
        <Avatar url={f.avatarUrl} name={f.name} emblem={null} size={36} />
        <span aria-hidden style={{ position: 'absolute', right: -1, bottom: -1, width: 11, height: 11, borderRadius: 99, background: dot, border: `2px solid ${t.surface}` }} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: t.text }}>{f.name}</div>
        <div style={{ fontSize: 13, color: t.sub }}>
          {f.playing ? `A jogar ${f.playing.name} · ${since(f.playing.since, now)}` : STATUS_LABEL[f.status]}
        </div>
      </div>
      <button type="button" onClick={onChat} style={small} aria-label={`Conversar com ${f.name}`}><IconChat size={14} />Conversar</button>
      <button type="button" onClick={onProfile} style={small} aria-label={`Ver perfil de ${f.name}`}><IconUser size={14} />Ver perfil</button>
    </li>
  )
}

/** Amigos do Discord: quem está a jogar no Gambit, online e offline, com chat e perfil Gambit. */
export function Friends(): JSX.Element {
  const t = useTheme()
  const { data: view, reload } = useData((a) => a.getDiscord(), [])
  const [open, setOpen] = useState<{ kind: 'chat' | 'perfil'; id: string } | null>(null)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    // os estados dos amigos mudam sem aviso: volta a ler de 30 em 30 s
    const id = setInterval(() => {
      setNow(Date.now())
      reload()
    }, 30_000)
    return () => clearInterval(id)
  }, [reload])
  if (!view) return <Screen><PageTitle>Amigos</PageTitle></Screen>
  const friend = open ? view.friends.find((f) => f.id === open.id) : undefined
  const groups: [string, FriendView[]][] = [
    ['A jogar no Gambit', view.friends.filter((f) => f.playing)],
    ['Online', view.friends.filter((f) => !f.playing && f.status !== 'offline')],
    ['Offline', view.friends.filter((f) => !f.playing && f.status === 'offline')]
  ]
  return (
    <Screen>
      <PageTitle>Amigos</PageTitle>
      {view.status !== 'ligado' ? (
        <Panel style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 15, color: t.text }}>Entra com o Discord para veres os teus amigos, falares com eles e abrires o perfil Gambit de quem também usa a app.</p>
          <DiscordConnect view={view} />
        </Panel>
      ) : (
        <>
          {friend && open?.kind === 'chat' && <Chat key={friend.id} friend={friend} onClose={() => setOpen(null)} />}
          {friend && open?.kind === 'perfil' && <FriendProfilePanel friend={friend} onClose={() => setOpen(null)} />}
          {view.friends.length === 0 && <Empty>Ainda não tens amigos no Discord.</Empty>}
          {groups.filter(([, list]) => list.length > 0).map(([title, list]) => (
            <section key={title} aria-label={title} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <SectionTitle>{title} · {list.length}</SectionTitle>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {list.map((f) => (
                  <FriendRow key={f.id} f={f} now={now} onChat={() => setOpen({ kind: 'chat', id: f.id })} onProfile={() => setOpen({ kind: 'perfil', id: f.id })} />
                ))}
              </ul>
            </section>
          ))}
          <p style={{ margin: 0, fontSize: 12, color: t.sub }}>O Discord só mostra o jogo dos amigos que também usam o Gambit. Dos outros vês se estão online.</p>
        </>
      )}
    </Screen>
  )
}
