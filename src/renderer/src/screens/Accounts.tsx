import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AccountId, AccountView, AutoDetectView, ConnectAccountResult } from '../../../shared/api'
import { api } from '../data'
import { glass, pane, rad } from '../glass'
import { useTheme } from '../theme'

export const ACCOUNT_NAMES: Record<AccountId, string> = { gog: 'GOG', epic: 'Epic Games', xbox: 'Xbox', ubisoft: 'Ubisoft Connect', ea: 'EA app', rockstar: 'Rockstar Games', psn: 'PlayStation', nintendo: 'Nintendo' }

const CONNECT_ERRORS: Record<NonNullable<ConnectAccountResult['error']>, string> = {
  cancelado: 'A janela de login foi fechada antes de terminar. Nada foi guardado.',
  cifra: 'O Windows não permitiu guardar a autorização de forma segura.',
  offline: 'Sem ligação à loja. Tenta outra vez daqui a pouco.',
  erro: 'Algo correu mal ao ligar a conta. Tenta outra vez; se repetir, a loja pode ter mudado o login.'
}

export function accountStatusText(a: AccountView): string {
  switch (a.status) {
    case 'ligado': return `Ligado como ${a.userName ?? '…'}${a.gameCount !== null ? ` · ${a.gameCount} jogos` : ''}`
    case 'expirada': return 'Ligação expirada'
    case 'erro': return `Erro na última recolha${a.userName ? ` (${a.userName})` : ''}`
    default: return 'Não ligado'
  }
}

interface Guide {
  gives: string
  missing: string
  steps: ReactNode[]
  revoke: ReactNode
}

function guides(link: (href: string, label: string) => ReactNode): Record<AccountId, Guide> {
  return {
    gog: {
      gives: 'A biblioteca completa da conta GOG (jogos instalados e não instalados), com as capas e as conquistas da GOG (ícones, raridade e os teus desbloqueios).',
      missing: 'As horas da GOG ainda não chegam: ficam as medidas pela app. Jogos sem conquistas na GOG usam a lista da Steam do mesmo jogo, marcada "Por confirmar".',
      steps: [
        <>Carrega em <strong>Ligar conta</strong>. Abre-se uma janela com a página oficial de login da GOG (auth.gog.com).</>,
        <>Entra com o teu e-mail e palavra-passe da GOG, como no site. A app nunca vê a palavra-passe.</>,
        <>Se tiveres a verificação em dois passos, escreve o código que a GOG te enviar por e-mail.</>,
        <>A janela fecha-se sozinha e a linha passa a <strong>Ligado como &lt;nome&gt;</strong>. Os jogos aparecem na Biblioteca em poucos segundos.</>
      ],
      revoke: <>Carrega em <strong>Desligar</strong> para apagar a autorização deste PC. Para terminar também a sessão do lado da GOG, muda a palavra-passe em {link('https://www.gog.com/account/settings/security', 'gog.com › Definições › Segurança')}.</>
    },
    epic: {
      gives: 'A biblioteca completa da conta Epic (incluindo os jogos grátis que resgataste), com as capas, as horas oficiais e as conquistas da Epic (ícones, raridade e os teus desbloqueios).',
      missing: 'Jogos sem conquistas na Epic usam a lista da Steam do mesmo jogo, marcada "Por confirmar".',
      steps: [
        <>Carrega em <strong>Ligar conta</strong>. Abre-se uma janela com a página oficial de login da Epic Games (epicgames.com).</>,
        <>Entra como no site: e-mail e palavra-passe, ou o botão da conta que usas (Google, Xbox, PlayStation, Steam…). A app nunca vê a palavra-passe.</>,
        <>Se tiveres a verificação em dois passos, escreve o código que a Epic te pedir.</>,
        <>No fim a Epic mostra por um instante uma página com texto técnico. É normal: a janela fecha-se sozinha e a linha passa a <strong>Ligado como &lt;nome&gt;</strong>.</>
      ],
      revoke: <>Carrega em <strong>Desligar</strong> para apagar a autorização deste PC. Para terminar também a sessão do lado da Epic, usa {link('https://www.epicgames.com/account/password', 'epicgames.com › Conta › Palavra-passe e segurança')}.</>
    },
    xbox: {
      gives: 'Os jogos de PC da app Xbox e da Microsoft Store que já jogaste (incluindo Game Pass), com as horas oficiais e as conquistas Xbox.',
      missing: 'Os jogos de consola ficam de fora, e os jogos que nunca abriste não aparecem: a Xbox só dá o histórico de jogos jogados.',
      steps: [
        <>Carrega em <strong>Ligar conta</strong>. Abre-se uma janela com a página oficial de login da Microsoft (login.live.com).</>,
        <>Entra com a conta Microsoft que usas na Xbox. A app nunca vê a palavra-passe.</>,
        <>Se a Microsoft perguntar se a app pode aceder ao teu perfil Xbox, carrega em <strong>Sim</strong>.</>,
        <>A janela fecha-se sozinha e a linha passa a <strong>Ligado como &lt;gamertag&gt;</strong>. As conquistas aparecem no ecrã Conquistas com a etiqueta Xbox.</>
      ],
      revoke: <>Carrega em <strong>Desligar</strong> para apagar a autorização deste PC. Para retirar também o acesso do lado da Microsoft, vai a {link('https://account.live.com/consent/Manage', 'account.live.com › Aplicações com acesso')}.</>
    },
    ubisoft: {
      gives: 'A biblioteca da conta Ubisoft (jogos de PC) e as conquistas do Ubisoft Connect, com os teus desbloqueios. Os jogos do Ubisoft+ aparecem com a etiqueta "Subscrição".',
      missing: 'As horas da Ubisoft ainda não chegam: ficam as medidas pela app. Jogos sem conquistas no Ubisoft Connect usam a lista da Steam do mesmo jogo, marcada "Por confirmar". As capas aparecem quando o jogo está instalado ou também existe noutra loja.',
      steps: [
        <>Carrega em <strong>Ligar conta</strong>. Abre-se uma janela com a página oficial de login da Ubisoft (connect.ubisoft.com).</>,
        <>Entra com o e-mail e a palavra-passe da Ubisoft. A app nunca vê a palavra-passe.</>,
        <>Se tiveres a verificação em dois passos, escreve o código. Marca <strong>Lembrar-me</strong>, para a Ubisoft não pedir o código outra vez tão cedo.</>,
        <>Quando a página da Ubisoft abrir com a tua conta, a janela fecha-se sozinha e a linha passa a <strong>Ligado como &lt;nome&gt;</strong>.</>
      ],
      revoke: <>Carrega em <strong>Desligar</strong> para apagar a sessão deste PC. Para terminar também as sessões do lado da Ubisoft, muda a palavra-passe em {link('https://account.ubisoft.com/security-settings', 'account.ubisoft.com › Segurança')}.</>
    },
    ea: {
      gives: 'A biblioteca da conta EA (jogos de PC comprados na EA app), com as horas oficiais. Os jogos do EA Play aparecem com a etiqueta "Subscrição".',
      missing: 'Os jogos EA comprados na Steam ou na Epic aparecem pelas contas dessas lojas. Jogos sem conquistas na EA usam a lista da Steam do mesmo jogo, marcada "Por confirmar".',
      steps: [
        <>Carrega em <strong>Ligar conta</strong>. Abre-se uma janela com a página oficial de login da EA (accounts.ea.com), a mesma da EA app.</>,
        <>Entra com o e-mail e a palavra-passe da EA, ou com a conta que usas para entrar (Google, Xbox, PlayStation, Steam…). A app nunca vê a palavra-passe.</>,
        <>Se tiveres a verificação em dois passos, escreve o código que a EA te enviar.</>,
        <>A janela fecha-se sozinha e a linha passa a <strong>Ligado como &lt;nome&gt;</strong>.</>
      ],
      revoke: <>Carrega em <strong>Desligar</strong> para apagar a autorização deste PC. Para terminar também as sessões do lado da EA, usa {link('https://myaccount.ea.com/cp-ui/security/index', 'myaccount.ea.com › Segurança')}.</>
    },
    rockstar: {
      gives: 'As conquistas oficiais do Social Club de GTA V, Red Dead Redemption 2, GTA IV, Max Payne 3 e L.A. Noire, com os teus desbloqueios. Os jogos em que já jogaste entram na Biblioteca.',
      missing: 'A Rockstar não dá as horas nem a lista de jogos comprados. Os jogos da Rockstar comprados na Steam ou na Epic usam as conquistas dessas lojas. Os jogos instalados pelo Rockstar Games Launcher aparecem sempre, mesmo sem ligar a conta.',
      steps: [
        <>Carrega em <strong>Ligar conta</strong>. Abre-se uma janela com a página oficial do Social Club (socialclub.rockstargames.com).</>,
        <>Carrega em <strong>Sign In</strong> e entra com a conta Rockstar. A app nunca vê a palavra-passe.</>,
        <>Marca <strong>Keep me signed in</strong> (manter a sessão iniciada). Sem isto, a Rockstar pede o login outra vez sempre que a app reinicia.</>,
        <>Se tiveres a verificação em dois passos, escreve o código. A janela fecha-se sozinha e a linha passa a <strong>Ligado como &lt;nickname&gt;</strong>.</>
      ],
      revoke: <>Carrega em <strong>Desligar</strong> para apagar a sessão do Social Club guardada neste PC. Para terminar também as sessões do lado da Rockstar, muda a palavra-passe em {link('https://socialclub.rockstargames.com/settings', 'socialclub.rockstargames.com › Definições')}.</>
    },
    psn: {
      gives: 'Os jogos de PS4 e PS5 em que jogaste, com as horas oficiais, e os troféus de PS3, PS4, PS5 e Vita com raridade e data. Os jogos de PS3 e Vita entram pela lista de troféus.',
      missing: 'Os jogos de consola não se lançam a partir do PC: aparecem com a etiqueta PlayStation e "Ver na loja" abre a PlayStation Store. A PSN não dá horas de PS3 nem Vita. A ligação usa a mesma autorização da app PlayStation para telemóvel, que a Sony não publica para outras apps: se a Sony a mudar, a conta passa a "Ligação expirada" e os dados guardados ficam.',
      steps: [
        <>Carrega em <strong>Ligar conta</strong>. Abre-se uma janela com a página oficial de login da Sony (my.account.sony.com).</>,
        <>Entra com o e-mail e a palavra-passe da PlayStation Network. A app nunca vê a palavra-passe.</>,
        <>Se tiveres a verificação em dois passos, escreve o código. Quando a página da PlayStation abrir, a janela lê a sessão, fecha-se sozinha e a linha passa a <strong>Ligado como &lt;ID online&gt;</strong>.</>,
        <>Os troféus chegam aos poucos, até 25 jogos por recolha. Os troféus que ganhares na consola aparecem quando a app voltar a recolher.</>
      ],
      revoke: <>Carrega em <strong>Desligar</strong> para apagar a autorização deste PC. A sessão dura cerca de dois meses; depois a app pede para entrares outra vez. Para terminar também as sessões do lado da Sony, entra em {link('https://www.playstation.com/', 'playstation.com')} e usa Definições da conta › Segurança.</>
    },
    nintendo: {
      gives: 'Os jogos de Nintendo Switch e Switch 2 em que jogaste com a tua Conta Nintendo, com as horas oficiais e a capa de cada um.',
      missing: 'A Nintendo não tem conquistas: estes jogos contam só com as conquistas da app (horas, sessões e dias seguidos). Os jogos de consola não se lançam a partir do PC: aparecem com a etiqueta Nintendo Switch e "Ver na loja" abre a Nintendo eShop. A ligação usa a mesma autorização da app Nintendo Switch para telemóvel, que a Nintendo não publica para outras apps nem prevê nos seus termos: usa-a por tua conta. Se a Nintendo a mudar, a conta passa a "Ligação expirada" e os jogos já guardados ficam.',
      steps: [
        <>Carrega em <strong>Ligar conta</strong>. Abre-se uma janela com a página oficial de login da Nintendo (accounts.nintendo.com).</>,
        <>Entra com o e-mail ou ID de utilizador e a palavra-passe da Conta Nintendo, ou com a conta que usas para entrar (Google, Apple…). A app nunca vê a palavra-passe.</>,
        <>Se tiveres a verificação em dois passos, escreve o código da app de autenticação.</>,
        <>A Nintendo mostra a tua conta com o botão <strong>Selecionar esta pessoa</strong>. Carrega nele: a janela fecha-se sozinha e a linha passa a <strong>Ligado como &lt;alcunha&gt;</strong>.</>
      ],
      revoke: <>Carrega em <strong>Desligar</strong> para apagar a autorização deste PC. A sessão dura cerca de dois anos. Para terminar também as sessões do lado da Nintendo, entra em {link('https://accounts.nintendo.com/', 'accounts.nintendo.com')} e usa Iniciar sessão e segurança.</>
    }
  }
}

const TROUBLE = [
  'A janela fica em branco: verifica a ligação à internet e tenta outra vez.',
  'Aparece um CAPTCHA: resolve-o na própria janela, como no site.',
  '"Ligação expirada": a loja deixou de aceitar a autorização. Carrega em Ligar outra vez.',
  '"Erro na última recolha": a loja pode ter mudado o serviço. Os jogos já conhecidos continuam na biblioteca.'
]

/** Uma linha por loja, com o guia de ligação no mesmo formato do guia da chave Steam. */
export function AccountRow({ a }: { a: AccountView }): JSX.Element {
  const t = useTheme()
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const name = ACCOUNT_NAMES[a.id]
  const link = (href: string, label: string): ReactNode => <a href={href} target="_blank" rel="noreferrer" style={{ color: t.accentText }}>{label}</a>
  const g = guides(link)[a.id]
  const btn = { height: 36, padding: '0 16px', borderRadius: rad(999), font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' } as const

  async function connect(): Promise<void> {
    setBusy(true)
    setConfirming(false)
    let r: ConnectAccountResult
    try { r = await api().connectAccount(a.id) } catch { r = { ok: false, error: 'erro' } }
    setBusy(false)
    setFeedback(r.ok ? { ok: true, text: `Ligado como ${r.name ?? name}` } : { ok: false, text: CONNECT_ERRORS[r.error ?? 'erro'] })
  }
  async function disconnect(): Promise<void> {
    setBusy(true)
    try { await api().disconnectAccount(a.id); setFeedback(null) } catch { setFeedback({ ok: false, text: 'Não foi possível desligar a conta.' }) }
    setBusy(false)
  }

  const bad = a.status === 'expirada' || a.status === 'erro'
  const action = a.status === 'desligado' ? 'Ligar conta' : a.status === 'expirada' ? 'Ligar outra vez' : null
  return (
    <div style={{ borderRadius: rad(20), padding: 16, display: 'flex', flexDirection: 'column', gap: 12, ...pane(t) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ width: 110, fontSize: 14, fontWeight: 700 }}>{name}</span>
        <span role={bad ? 'status' : undefined} style={{ flex: '1 1 200px', fontSize: 14, color: bad ? t.warn : a.status === 'ligado' ? t.text : t.sub }}>{accountStatusText(a)}</span>
        <button type="button" className="ag-chip" aria-expanded={open} onClick={() => setOpen(!open)} style={{ ...btn, border: `1px solid ${t.edge}`, background: t.glass, color: t.text }}>Guia</button>
        {action && (
          <button type="button" className="ag-btn" disabled={busy} onClick={() => setConfirming(true)} style={{ ...btn, border: 0, background: t.accentBtn, color: t.onAccent, opacity: busy ? 0.6 : 1 }}>
            {busy ? 'A ligar…' : action}
          </button>
        )}
        {(a.status === 'ligado' || a.status === 'erro') && (
          <button type="button" className="ag-chip" disabled={busy} onClick={() => void disconnect()} style={{ ...btn, border: `1px solid ${t.edge}`, background: t.glass, color: t.text }}>Desligar</button>
        )}
      </div>
      {confirming && (
        <div role="dialog" aria-label={`Ligar a conta ${name}`} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: rad(12), background: t.accentSoft }}>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
            Vais entrar na página oficial da {name}. A autorização que a loja devolve dá acesso à tua conta {name} e fica guardada, cifrada, só neste PC. A app nunca vê a tua palavra-passe.
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ag-btn" onClick={() => void connect()} style={{ ...btn, border: 0, background: t.accentBtn, color: t.onAccent }}>Continuar</button>
            <button type="button" onClick={() => setConfirming(false)} style={{ ...btn, border: `1px solid ${t.edge}`, background: 'transparent', color: t.text }}>Cancelar</button>
          </div>
        </div>
      )}
      {feedback && <p role={feedback.ok ? 'status' : 'alert'} style={{ margin: 0, fontSize: 13, color: feedback.ok ? t.green : t.warn }}>{feedback.text}</p>}
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14, lineHeight: 1.55 }}>
          <p style={{ margin: 0 }}><strong>O que esta ligação dá:</strong> {g.gives}</p>
          <p style={{ margin: 0, color: t.sub }}><strong>O que ainda não dá:</strong> {g.missing}</p>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>{g.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          <p style={{ margin: 0 }}><strong>Retirar o acesso:</strong> {g.revoke}</p>
          <p style={{ margin: 0, fontWeight: 600 }}>Se correr mal</p>
          <ul style={{ margin: 0, paddingLeft: 20, color: t.sub }}>{TROUBLE.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
    </div>
  )
}

const AUTO_NAMES: Record<AutoDetectView['platform'], string> = { battlenet: 'Battle.net' }

export function autoDetectText(a: AutoDetectView): string {
  if (a.installed === 0) return 'Deteção automática: nenhum jogo instalado encontrado'
  return `Deteção automática: ${a.installed} ${a.installed === 1 ? 'jogo instalado' : 'jogos instalados'}`
}

/** Lojas sem conta para ligar: a app encontra os jogos instalados pelo launcher delas neste PC. */
export function AutoDetectRow({ a }: { a: AutoDetectView }): JSX.Element {
  const t = useTheme()
  const [busy, setBusy] = useState(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  const name = AUTO_NAMES[a.platform]
  async function scan(): Promise<void> {
    if (busy) return
    setBusy(true)
    try { await api().refresh() } catch { /* o próximo ciclo tenta outra vez */ }
    if (alive.current) setBusy(false)
  }
  return (
    <div style={{ borderRadius: rad(20), padding: 16, display: 'flex', flexDirection: 'column', gap: 8, ...pane(t) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ width: 110, fontSize: 14, fontWeight: 700 }}>{name}</span>
        <span style={{ flex: '1 1 200px', fontSize: 14, color: a.installed > 0 ? t.text : t.sub }}>{autoDetectText(a)}</span>
        <button
          type="button" className="ag-chip" disabled={busy} onClick={() => void scan()}
          style={{ height: 36, padding: '0 16px', borderRadius: rad(999), font: 'inherit', fontSize: 14, fontWeight: 600, cursor: busy ? 'default' : 'pointer', border: `1px solid ${t.edge}`, background: t.glass, color: t.text, opacity: busy ? 0.6 : 1 }}
        >
          {busy ? 'A procurar…' : 'Procurar agora'}
        </button>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        Não há conta para ligar: a app encontra sozinha os jogos instalados pelo launcher da {name} neste PC. As conquistas vêm da lista da Steam do mesmo jogo.
      </p>
    </div>
  )
}
