import { useState } from 'react'
import { api, useData } from '../data'
import { glass } from '../glass'
import { useTheme } from '../theme'

/** Aviso fixo quando há uma versão nova descarregada, com o botão para reiniciar e atualizar. */
export function UpdateBanner(): JSX.Element | null {
  const t = useTheme()
  const ready = useData((a) => a.getUpdateReady(), [])
  const [later, setLater] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!ready.data || later) return null
  return (
    <div
      role="status"
      className="ag-pop"
      style={{
        ...glass(t, true),
        position: 'fixed', right: 24, bottom: 24, zIndex: 50, width: 340, padding: 16, borderRadius: 18,
        display: 'flex', flexDirection: 'column', gap: 10, color: t.text
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 15 }}>Versão {ready.data} pronta</div>
      <div style={{ fontSize: 13, color: t.sub }}>
        Já está descarregada. Reinicia para atualizar agora, ou fecha a app quando quiseres e ela atualiza-se sozinha.
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button
          type="button" onClick={() => setLater(true)}
          style={{ height: 34, padding: '0 14px', borderRadius: 999, border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}
        >
          Mais tarde
        </button>
        <button
          type="button" disabled={busy} onClick={() => { setBusy(true); void api().installUpdate() }}
          style={{ height: 34, padding: '0 14px', borderRadius: 999, border: 'none', background: t.accentBtn, color: '#fff', font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
        >
          {busy ? 'A reiniciar…' : 'Reiniciar e atualizar'}
        </button>
      </div>
    </div>
  )
}
