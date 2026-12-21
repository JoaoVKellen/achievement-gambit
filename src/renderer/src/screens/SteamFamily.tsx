import { useState } from 'react'
import type { ConnectSteamFamilyResult, SteamFamilyView } from '../../../shared/api'
import { api } from '../data'
import { pane } from '../glass'
import { useTheme } from '../theme'

const ERRORS: Record<Extract<ConnectSteamFamilyResult, { ok: false }>['error'], string> = {
  cancelado: 'A janela da Steam foi fechada antes do fim. Nada foi guardado.',
  offline: 'Sem ligação à Steam. Tenta outra vez daqui a pouco.',
  erro: 'Não foi possível ligar a Steam Family. Tenta outra vez.'
}

export function familyStatusText(f: SteamFamilyView): string {
  switch (f.status) {
    case 'desligado':
      return 'Não ligada'
    case 'sem-familia':
      return 'Ligada, mas esta conta não está em nenhuma família da Steam'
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

/** Definições › Lojas e contas › Steam Family: os jogos que a família partilha contigo, na Biblioteca. */
export function SteamFamilySection({ f }: { f: SteamFamilyView }): JSX.Element {
  const t = useTheme()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const btn = { height: 36, padding: '0 16px', borderRadius: 999, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' } as const

  async function connect(): Promise<void> {
    setConfirming(false)
    setBusy(true)
    let r: ConnectSteamFamilyResult
    try { r = await api().connectSteamFamily() } catch { r = { ok: false, error: 'erro' } }
    setBusy(false)
    setFeedback(r.ok ? { ok: true, text: 'Steam Family ligada. Os jogos partilhados aparecem na Biblioteca com a etiqueta Família.' } : { ok: false, text: ERRORS[r.error] })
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
      <div style={{ borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, ...pane(t) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ width: 110, fontSize: 15, fontWeight: 700 }}>Steam Family</span>
          <span role={bad ? 'status' : undefined} style={{ flex: '1 1 200px', fontSize: 14, color: bad ? t.warn : f.status === 'ligado' ? t.text : t.sub }}>{familyStatusText(f)}</span>
          <button type="button" className="ag-chip" aria-label="Guia da Steam Family" aria-expanded={open} onClick={() => setOpen(!open)} style={{ ...btn, border: `1px solid ${t.edge}`, background: t.glass, color: t.text }}>Guia</button>
          {action && (
            <button type="button" className="ag-btn" disabled={busy} onClick={() => setConfirming(true)} style={{ ...btn, border: 0, background: t.accentBtn, color: '#FFFFFF', opacity: busy ? 0.6 : 1 }}>
              {busy ? 'A ligar…' : action}
            </button>
          )}
          {f.status !== 'desligado' && (
            <button type="button" className="ag-chip" disabled={busy} onClick={() => void disconnect()} style={{ ...btn, border: `1px solid ${t.edge}`, background: t.glass, color: t.text }}>Desligar</button>
          )}
        </div>
        {confirming && (
          <div role="dialog" aria-label="Ligar a Steam Family" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 14, background: t.accentSoft }}>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
              Vais entrar na página oficial da Steam. A sessão fica guardada só neste PC e serve apenas para ler os jogos que a tua família partilha contigo. A app nunca vê a tua palavra-passe.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ag-btn" onClick={() => void connect()} style={{ ...btn, border: 0, background: t.accentBtn, color: '#FFFFFF' }}>Continuar</button>
              <button type="button" onClick={() => setConfirming(false)} style={{ ...btn, border: `1px solid ${t.edge}`, background: 'transparent', color: t.text }}>Cancelar</button>
            </div>
          </div>
        )}
        {feedback && <p role={feedback.ok ? 'status' : 'alert'} style={{ margin: 0, fontSize: 13, color: feedback.ok ? t.green : t.warn }}>{feedback.text}</p>}
        {open && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: 1.55 }}>
            <p style={{ margin: 0 }}><strong>O que dá:</strong> os jogos que as outras pessoas da tua família Steam partilham contigo aparecem na Biblioteca, com a etiqueta Família. Jogar e Instalar abrem a Steam, como nos teus.</p>
            <p style={{ margin: 0, color: t.sub }}><strong>O que fica de fora:</strong> os jogos que a família excluiu da partilha e os grátis. Os teus jogos continuam a vir da tua conta.</p>
            <p style={{ margin: 0, color: t.sub }}>A chave da Steam não chega para isto: a Steam só mostra a biblioteca da família a quem tem sessão iniciada no site. Por isso é preciso entrar uma vez. A sessão costuma durar semanas; quando acabar, aparece "Ligar outra vez".</p>
            <p style={{ margin: 0 }}><strong>Retirar o acesso:</strong> carrega em Desligar. A sessão da Steam guardada na app é apagada e os jogos da família que nunca jogaste saem da Biblioteca.</p>
          </div>
        )}
      </div>
    </section>
  )
}
