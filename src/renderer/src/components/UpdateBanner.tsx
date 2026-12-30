import { useEffect, useState } from 'react'
import type { WhatsNew as Notes } from '../../../shared/api'
import { api, useData } from '../data'
import { glass, rad } from '../glass'
import { useTheme } from '../theme'
import { PadHints } from '../bigpicture/padWindow'
import { usePop } from './motion'
import { ProgressBar } from './ProgressBar'

/** Aviso fixo assim que há uma versão nova: mostra o download e, quando pronta, o botão para instalar. */
export function UpdateBanner(): JSX.Element | null {
  const t = useTheme()
  const st = useData((a) => a.getUpdateState(), [], undefined, ['atualizacao'])
  const [later, setLater] = useState(false)
  const [busy, setBusy] = useState(false)
  const u = st.data
  if (!u || later) return null
  return (
    <div
      role="status"
      className="ag-recap"
      style={{
        ...glass(t, true),
        position: 'fixed', right: 24, bottom: 24, zIndex: 50, width: 340, padding: 16, borderRadius: rad(20),
        display: 'flex', flexDirection: 'column', gap: 10, color: t.text
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 14 }}>{u.ready ? `Versão ${u.version} pronta` : `Há uma versão nova: ${u.version}`}</div>
      {u.ready ? (
        <div style={{ fontSize: 13, color: t.sub }}>
          Já está descarregada. Instala agora (a app reinicia sozinha) ou fecha a app quando quiseres e ela atualiza-se.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 13, color: t.sub }}>A descarregar… {u.percent}%</span>
          <ProgressBar value={u.percent} max={100} height={5} />
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button
          type="button" onClick={() => setLater(true)}
          style={{ height: 34, padding: '0 14px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}
        >
          Mais tarde
        </button>
        {u.ready && (
          <button
            type="button" disabled={busy} onClick={() => { setBusy(true); api().installUpdate().catch(() => setBusy(false)) }}
            style={{ height: 34, padding: '0 14px', borderRadius: rad(999), border: 'none', background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
          >
            {busy ? 'A reiniciar…' : 'Instalar agora'}
          </button>
        )}
      </div>
    </div>
  )
}

const SHOW_NOTES = 'ourox:novidades'
/** Volta a abrir as novidades da versão instalada (Definições do Big Picture). */
export const showNotes = (): void => { window.dispatchEvent(new Event(SHOW_NOTES)) }

/** Novidades da versão instalada, uma vez depois de atualizar, ou quando se pede. */
export function WhatsNew(): JSX.Element | null {
  const wn = useData((a) => a.getWhatsNew(), [])
  const [closed, setClosed] = useState(false)
  const [again, setAgain] = useState<Notes | null>(null)
  useEffect(() => {
    const on = (): void => { void api().getReleaseNotes().then(setAgain, () => undefined) }
    window.addEventListener(SHOW_NOTES, on)
    return () => window.removeEventListener(SHOW_NOTES, on)
  }, [])
  if (again) return <WhatsNewDialog version={again.version} items={again.items} onClose={() => setAgain(null)} />
  const n = wn.data
  if (!n || closed) return null
  const close = (): void => {
    setClosed(true)
    void api().dismissWhatsNew()
  }
  return <WhatsNewDialog version={n.version} items={n.items} onClose={close} />
}

function WhatsNewDialog({ version, items, onClose }: { version: string; items: string[]; onClose: () => void }): JSX.Element {
  const t = useTheme()
  const pop = usePop()
  return (
    <div className="ag-scrim" style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.35)' }}>
      <div
        className="ag-pane" role="dialog" aria-modal="true" aria-label={`Novidades da versão ${version}`} ref={pop}
        style={{ ...glass(t, true), width: 440, maxWidth: 'calc(100vw - 48px)', padding: 24, borderRadius: rad(20), display: 'flex', flexDirection: 'column', gap: 14, color: t.text }}
      >
        <div style={{ fontSize: 20, fontWeight: 700 }}>Novidades da versão {version}</div>
        <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14 }}>
          {items.map((x) => <li key={x}>{x}</li>)}
        </ul>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 16 }}>
          <PadHints confirm="Fechar" />
          <button
            type="button" autoFocus data-cancelar="" onClick={onClose}
            style={{ height: 36, padding: '0 18px', borderRadius: rad(999), border: 'none', background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
          >
            Fixe
          </button>
        </div>
      </div>
    </div>
  )
}
