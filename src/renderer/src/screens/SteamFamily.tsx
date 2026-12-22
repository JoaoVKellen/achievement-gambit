import { useState, type ReactNode } from 'react'
import type { ConnectSteamFamilyResult, SteamFamilyStatus, SteamFamilyView } from '../../../shared/api'
import { api } from '../data'
import { pane, rad } from '../glass'
import { useTheme } from '../theme'

const ERRORS: Record<Extract<ConnectSteamFamilyResult, { ok: false }>['error'], string> = {
  cancelado: 'A janela da Steam foi fechada antes do fim. Nada foi guardado.',
  offline: 'Sem ligação à Steam. Tenta outra vez daqui a pouco.',
  recusado: 'Entraste, mas a Steam recusou mostrar a família. Carrega em Ligar outra vez.',
  erro: 'Não foi possível ligar a Steam Family. Tenta outra vez.'
}

/** Depois de entrar: a conta ficou ligada, mas pode não haver família ou a Steam pode não ter respondido. */
function connectedFeedback(status: SteamFamilyStatus): { ok: boolean; text: string } {
  if (status === 'sem-familia') return { ok: false, text: 'A conta ficou ligada, mas não está em nenhuma família da Steam. Entraste com a conta certa? Vê o passo 1 do Guia.' }
  if (status === 'erro') return { ok: false, text: 'A conta ficou ligada, mas a Steam não respondeu ao pedido dos jogos. A app volta a tentar sozinha.' }
  return { ok: true, text: 'Steam Family ligada. Os jogos partilhados aparecem na Biblioteca com a etiqueta Família.' }
}

export function familyStatusText(f: SteamFamilyView): string {
  switch (f.status) {
    case 'desligado':
      return 'Não ligada'
    case 'sem-familia':
      return 'Ligada, mas esta conta não está em nenhuma família da Steam. Vê o passo 1 do Guia.'
    case 'expirada':
      return 'A sessão da Steam acabou. Liga outra vez.'
    case 'erro':
      return 'A Steam não respondeu na última recolha. Volta a tentar sozinha.'
    case 'ligado': {
      const who = f.name ? `Família "${f.name}"` : 'Ligada'
      return f.gameCount === null ? `${who} · a ler os jogos…` : `${who} · ${f.gameCount} ${f.gameCount === 1 ? 'jogo partilhado' : 'jogos partilhados'}`
    }
  }
}

/** O guia, por ordem: primeiro a família na Steam, depois a ligação na app, e o que fazer se correr mal. */
function FamilyGuide({ f }: { f: SteamFamilyView }): JSX.Element {
  const t = useTheme()
  const link = (href: string, label: string): ReactNode => (
    <a href={href} target="_blank" rel="noreferrer" style={{ color: t.accentText }}>{label}</a>
  )
  const list = { margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 } as const
  const title = { margin: '6px 0 0', fontSize: 14, fontWeight: 700 } as const
  const connect = f.status === 'expirada' ? 'Ligar outra vez' : 'Ligar'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: 1.55 }}>
      <p style={{ margin: 0 }}>Os jogos que a tua família da Steam partilha contigo aparecem na Biblioteca, ao lado dos teus. Primeiro precisas de uma família na Steam, depois ligas a tua conta aqui.</p>

      <h3 style={title}>1. Na Steam: ter uma família</h3>
      <p style={{ margin: 0, color: t.sub }}>Se já estás numa família da Steam, salta para o passo 2.</p>
      <ul style={list}>
        <li><strong>Para criar:</strong> abre a {link('https://store.steampowered.com/account/familymanagement', 'gestão da família na Steam')} (na Steam: o teu nome, em cima à direita › Detalhes da conta › gestão da família). Cria a família, dá-lhe um nome e convida as outras pessoas, como adulto ou criança. Se alguém não aparecer para convidar, adiciona primeiro essa pessoa aos teus amigos na Steam.</li>
        <li><strong>Para entrar numa:</strong> pede que te convidem. Abre o convite no sino das notificações da Steam, aceita e confirma no email que a Steam te envia. Confirma que o convite é para adulto: uma conta de criança não consegue sair sozinha.</li>
        <li>A família tem no máximo 6 pessoas, contigo, e é para quem vive na mesma casa. Escolhe bem: um adulto que saia só pode criar ou entrar noutra um ano depois de ter entrado nesta.</li>
      </ul>

      <h3 style={title}>2. Aqui: ligar a tua conta</h3>
      {f.status === 'ligado' || f.status === 'sem-familia' || f.status === 'erro' ? (
        <p style={{ margin: 0 }}>Já está feito: a tua conta está ligada.</p>
      ) : (
        <ol style={list}>
          <li>Carrega em <strong>{connect}</strong>, aqui em cima, e depois em <strong>Continuar</strong>.</li>
          <li>Abre-se uma janela com a página oficial da Steam. Entra com a tua conta, a que está na família, deixa marcada a opção de a Steam se lembrar de ti e confirma no Steam Guard se a Steam pedir.</li>
          <li>Espera que a janela feche sozinha, um ou dois segundos depois de entrares. Se a fechares antes, a ligação não fica feita.</li>
        </ol>
      )}

      <h3 style={title}>3. Ver os jogos</h3>
      <p style={{ margin: 0 }}>Abre a Biblioteca: os jogos da família têm a etiqueta <strong>Família</strong>. Jogar e Instalar abrem a Steam, como nos teus.</p>

      <h3 style={title}>Se correr mal</h3>
      <ul style={{ ...list, color: t.sub }}>
        <li><strong>Diz que a conta não está em nenhuma família:</strong> faz o passo 1 com a mesma conta e carrega em <strong>Atualizar</strong>, em cima, no cartão da Steam. Se entraste com a conta errada, carrega em Desligar e liga outra vez.</li>
        <li><strong>A Steam não te deixa entrar na família:</strong> ou não reconhece que vivem na mesma casa, ou ainda falta tempo de espera, teu ou do lugar que alguém deixou vago. A Steam diz quanto falta.</li>
        <li><strong>Falta um jogo:</strong> nem todos os jogos permitem partilha. Os grátis e os que tu também tens não levam a etiqueta.</li>
        <li><strong>O jogo está bloqueado:</strong> alguém da família está a jogá-lo. Espera que acabe, ou joga outro.</li>
        <li><strong>Já tens a chave da Steam na app:</strong> não chega para a família. A Steam só mostra estes jogos a quem entra na conta.</li>
        <li><strong>Aparece "Ligar outra vez":</strong> a sessão da Steam acabou. Repete o passo 2.</li>
        <li><strong>Queres retirar o acesso:</strong> carrega em Desligar. A sessão guardada é apagada e os jogos da família que nunca jogaste nem instalaste saem da Biblioteca.</li>
      </ul>
    </div>
  )
}

/** Definições › Lojas e contas › Steam Family: os jogos que a família partilha contigo, na Biblioteca. */
export function SteamFamilySection({ f }: { f: SteamFamilyView }): JSX.Element {
  const t = useTheme()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const btn = { height: 36, padding: '0 16px', borderRadius: rad(999), font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' } as const

  async function connect(): Promise<void> {
    setConfirming(false)
    setBusy(true)
    let r: ConnectSteamFamilyResult
    try { r = await api().connectSteamFamily() } catch { r = { ok: false, error: 'erro' } }
    setBusy(false)
    setFeedback(r.ok ? connectedFeedback(r.status) : { ok: false, text: ERRORS[r.error] })
  }
  async function disconnect(): Promise<void> {
    setBusy(true)
    try { await api().disconnectSteamFamily(); setFeedback(null) } catch { setFeedback({ ok: false, text: 'Não foi possível desligar.' }) }
    setBusy(false)
  }

  const bad = f.status === 'expirada' || f.status === 'erro'
  const action = f.status === 'desligado' ? 'Ligar' : f.status === 'expirada' ? 'Ligar outra vez' : null
  return (
    <section id="steam-family" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ borderRadius: rad(20), padding: 16, display: 'flex', flexDirection: 'column', gap: 12, ...pane(t) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ width: 110, fontSize: 14, fontWeight: 700 }}>Steam Family</span>
          <span role={bad ? 'status' : undefined} style={{ flex: '1 1 200px', fontSize: 14, color: bad ? t.warn : f.status === 'ligado' ? t.text : t.sub }}>{familyStatusText(f)}</span>
          <button type="button" className="ag-chip" aria-label="Guia da Steam Family" aria-expanded={open} onClick={() => setOpen(!open)} style={{ ...btn, border: `1px solid ${t.edge}`, background: t.glass, color: t.text }}>Guia</button>
          {action && (
            <button type="button" className="ag-btn" disabled={busy} onClick={() => setConfirming(true)} style={{ ...btn, border: 0, background: t.accentBtn, color: t.onAccent, opacity: busy ? 0.6 : 1 }}>
              {busy ? 'A ligar…' : action}
            </button>
          )}
          {f.status !== 'desligado' && (
            <button type="button" className="ag-chip" disabled={busy} onClick={() => void disconnect()} style={{ ...btn, border: `1px solid ${t.edge}`, background: t.glass, color: t.text }}>Desligar</button>
          )}
        </div>
        {confirming && (
          <div role="dialog" aria-label="Ligar a Steam Family" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: rad(12), background: t.accentSoft }}>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
              Vais entrar na página oficial da Steam. A sessão fica guardada só neste PC e serve apenas para ler os jogos que a tua família partilha contigo. A app nunca vê a tua palavra-passe.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ag-btn" onClick={() => void connect()} style={{ ...btn, border: 0, background: t.accentBtn, color: t.onAccent }}>Continuar</button>
              <button type="button" onClick={() => setConfirming(false)} style={{ ...btn, border: `1px solid ${t.edge}`, background: 'transparent', color: t.text }}>Cancelar</button>
            </div>
          </div>
        )}
        {feedback && <p role={feedback.ok ? 'status' : 'alert'} style={{ margin: 0, fontSize: 13, color: feedback.ok ? t.green : t.warn }}>{feedback.text}</p>}
        {open && <FamilyGuide f={f} />}
      </div>
    </section>
  )
}
