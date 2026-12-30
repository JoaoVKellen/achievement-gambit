import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import type { DevicesView } from '../../../shared/api'
import { api } from '../data'
import { codeProblem, DEVICE_PROBLEMS, previewLines } from '../devices'
import type { PadEvent } from '../gamepad'
import { T } from './pieces'

interface Choice { label: string; press: () => void }

/** Ligar e desligar este aparelho dos outros, por cima das Definições do Big Picture, só com o comando. */
export function BpDevices({ view, busy, run, deck, actionRef, onClose }: {
  view: DevicesView
  busy: boolean
  run: (job: () => Promise<DevicesView>) => void
  deck: boolean
  /** o Big Picture manda para aqui os botões do comando enquanto está aberto */
  actionRef: MutableRefObject<((a: PadEvent) => void) | null>
  onClose: () => void
}): JSX.Element {
  // abriu-se para desligar ou para ligar; ao ficar ligado, fecha
  const [leaving] = useState(view.linked)
  const [code, setCode] = useState('')
  const [cur, setCur] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (view.linked !== leaving) onClose() }, [view.linked, leaving, onClose])

  const step = leaving ? 'desligar' : view.preview ? 'juntar' : 'codigo'
  const write = (): void => {
    input.current?.focus()
    if (deck) void api().openSteamKeyboard().catch(() => undefined)
  }
  // o teclado abre logo: é a única coisa a fazer aqui
  useEffect(() => { setCur(0); if (step === 'codigo') write() }, [step])
  const send = (): void => { input.current?.blur(); if (code.trim()) run(() => api().enterDeviceCode(code)) }
  const cancel = (): void => { if (step !== 'desligar') run(() => api().cancelDeviceLink()); onClose() }

  const choices: Choice[] = step === 'desligar'
    ? [
        { label: 'Cancelar', press: onClose },
        { label: 'Desligar e ficar com tudo', press: () => run(() => api().unlinkThisDevice(false)) },
        { label: 'Desligar e desfazer', press: () => run(() => api().unlinkThisDevice(true)) }
      ]
    : step === 'juntar'
      ? [{ label: busy ? 'A juntar…' : 'Juntar', press: () => run(() => api().confirmDeviceLink()) }, { label: 'Cancelar', press: cancel }]
      : [{ label: 'Escrever', press: write }, { label: busy ? 'A procurar…' : 'Continuar', press: send }, { label: 'Cancelar', press: cancel }]

  useLayoutEffect(() => {
    actionRef.current = (a) => {
      if (busy) return
      if (a === 'back') cancel()
      else if (a === 'left' || a === 'up') setCur((i) => Math.max(0, i - 1))
      else if (a === 'right' || a === 'down') setCur((i) => Math.min(choices.length - 1, i + 1))
      // com o código escrito, confirmar segue em frente sem passar pelo botão
      else if (a === 'confirm') { if (step === 'codigo' && cur === 0 && code.trim()) send(); else choices[cur]?.press() }
    }
    return () => { actionRef.current = null }
  })

  const title = step === 'desligar' ? 'Desligar este aparelho?'
    : step === 'juntar' ? (view.preview!.from.length > 0 ? `Juntar o histórico de ${view.preview!.from.join(' e ')}?` : 'Ligar este aparelho?')
      : 'Ligar a outro aparelho'
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(5,5,6,0.6)', zIndex: 6 }}>
      {/* em cima, para o teclado da Steam não o tapar */}
      <div className="bp-glass-dark" role="dialog" aria-label={title} style={{ position: 'absolute', left: '50%', top: 110, transform: 'translateX(-50%)', width: 1120, boxSizing: 'border-box', padding: '40px 48px', borderRadius: 36, display: 'flex', flexDirection: 'column', gap: 24, fontSize: T(22), lineHeight: 1.4 }}>
        <span style={{ fontSize: 36, fontWeight: 800, letterSpacing: '-0.02em' }}>{title}</span>
        {step === 'codigo' && (
          <>
            <span style={{ color: '#D5D8E0' }}>No outro aparelho, abre Definições › Aparelhos, carrega em Mostrar código e escreve-o aqui.</span>
            <input
              ref={input} type="text" value={code} aria-label="Código do outro aparelho" placeholder="XXXX-XXXX-XXXX-XXXX" spellCheck={false} autoComplete="off"
              onChange={(e) => setCode(e.target.value)} onClick={write} onKeyDown={(e) => { if (e.key === 'Enter') send() }}
              style={{ height: 84, padding: '0 28px', borderRadius: 24, border: '2px solid rgba(255,255,255,0.35)', background: 'rgba(0,0,0,0.35)', color: '#fff', fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 38, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', outline: 'none' }}
            />
          </>
        )}
        {step === 'juntar' && (
          <>
            <ul style={{ margin: 0, paddingLeft: 28, fontSize: T(24) }}>{previewLines(view.preview!).map((l) => <li key={l}>{l}</li>)}</ul>
            <span style={{ color: '#D5D8E0' }}>O que já tens aqui fica, e passa também para o outro. Antes de juntar guarda-se uma cópia, e podes desfazer mais tarde.</span>
          </>
        )}
        {step === 'desligar' && <span style={{ color: '#D5D8E0' }}>Podes ficar com o histórico que veio dos outros, ou tirá-lo. O que jogaste neste aparelho fica sempre.</span>}
        {view.problem && view.problem !== 'removido' && !busy && <span role="alert" style={{ color: '#FFB4A8' }}>{step === 'codigo' ? codeProblem(view.problem) : DEVICE_PROBLEMS[view.problem]}</span>}
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
          {choices.map((c, i) => (
            <button
              key={i} type="button" className="bp-btn bp-fx" disabled={busy} aria-current={i === cur || undefined} onClick={c.press}
              style={{ height: 72, padding: '0 34px', borderRadius: 999, fontSize: T(24), fontWeight: 700, color: i === cur ? '#0B0C10' : '#fff', background: i === cur ? '#fff' : 'rgba(255,255,255,0.16)' }}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
