import { useEffect, useRef, useState } from 'react'
import { api } from '../data'
import { useTheme } from '../theme'

/** Pede um novo ciclo de recolha; fica desativado enquanto espera. */
export function RefreshButton(): JSX.Element {
  const t = useTheme()
  const [busy, setBusy] = useState(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  async function run(): Promise<void> {
    if (busy) return
    setBusy(true)
    try {
      await api().refresh()
    } catch {
      // o próximo ciclo tenta outra vez
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  return (
    <button
      type="button" disabled={busy} onClick={() => void run()}
      style={{ height: 36, padding: '0 16px', border: 0, borderRadius: 10, background: t.fill, color: t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.6 : 1 }}
    >
      {busy ? 'A atualizar…' : 'Atualizar'}
    </button>
  )
}
