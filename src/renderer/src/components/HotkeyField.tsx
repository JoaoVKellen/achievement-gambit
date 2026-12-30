import { useEffect, useState, type KeyboardEvent } from 'react'
import { hotkeyFromEvent, hotkeyLabel } from '../../../shared/hotkey'
import { rad } from '../glass'
import { useTheme } from '../theme'
import { Row, rowButton } from './SettingRows'

/** Carregar nas teclas para escolher um atalho global (overlay, chat). */
export function HotkeyField({ label, help, value, fallback, buttonLabel, testId, onSave }: {
  label: string; help?: string; value: string; fallback: string; buttonLabel?: string; testId?: string
  onSave(accel: string): Promise<{ ok: boolean; hotkey: string }>
}): JSX.Element {
  const t = useTheme()
  const [current, setCurrent] = useState(value)
  const [listening, setListening] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'erro' | 'dica'; text: string } | null>(null)
  useEffect(() => setCurrent(value), [value])

  const save = (accel: string): void => {
    setListening(false)
    void onSave(accel).then((r) => {
      setCurrent(r.hotkey)
      setMsg(r.ok ? { kind: 'ok', text: `Guardado: ${hotkeyLabel(r.hotkey)}.` } : { kind: 'erro', text: `${hotkeyLabel(accel)} já está a ser usado por outra app ou por outro atalho do Ourox. Fica ${hotkeyLabel(r.hotkey)}.` })
    }).catch(() => setMsg({ kind: 'erro', text: 'Não foi possível guardar este atalho.' }))
  }
  const onKeyDown = (e: KeyboardEvent): void => {
    if (!listening) return
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Escape') { setListening(false); setMsg(null); return }
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return
    const accel = hotkeyFromEvent(e)
    if (accel) save(accel)
    else setMsg({ kind: 'dica', text: 'Usa Ctrl, Alt ou Ctrl+Shift com uma letra, um número, Enter ou uma tecla F (ou uma tecla F sozinha).' })
  }
  const keyCap = { display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: rad(8), background: t.fill, border: `1px solid ${t.edge}`, fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap' } as const
  return (
    <Row
      title={label} help={help}
      below={msg && <span role={msg.kind === 'erro' ? 'alert' : 'status'} style={{ fontSize: 13, color: msg.kind === 'erro' ? t.warn : msg.kind === 'ok' ? t.green : t.sub }}>{msg.text}</span>}
    >
      {current !== fallback && (
        <button type="button" className="ag-btn" onClick={() => save(fallback)} style={rowButton(t, 'texto')}>Repor {hotkeyLabel(fallback)}</button>
      )}
      <span data-testid={testId} style={keyCap}>{hotkeyLabel(current)}</span>
      <button
        type="button" className="ag-btn" aria-pressed={listening} aria-label={buttonLabel}
        onClick={() => { setListening((l) => !l); setMsg(null) }} onKeyDown={onKeyDown}
        // ao sair do botão (clique noutro sítio, Tab) deixa de esperar pelas teclas
        onBlur={() => setListening(false)}
        style={{ ...rowButton(t), color: listening ? t.accentText : t.text }}
      >
        {listening ? 'Carrega nas teclas… (Esc cancela)' : 'Mudar atalho'}
      </button>
    </Row>
  )
}
