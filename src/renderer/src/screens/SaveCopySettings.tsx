import { useState } from 'react'
import { api, useData } from '../data'
import { Dropdown, Row, Rows, SwitchRow, rowButton } from '../components/SettingRows'
import { SectionTitle } from '../components/ui'
import { fmtBytes } from '../format'
import { useTheme } from '../theme'

/** Definições › Geral › Saves: ligar ou desligar tudo, onde ficam as cópias e quanto podem ocupar. */
export function SaveCopiesSection(): JSX.Element | null {
  const t = useTheme()
  const { data, reload } = useData((a) => a.getSaveSettings(), [], 'save-settings', [])
  const [moving, setMoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!data) return null
  const save = (p: { on?: boolean; maxGb?: number }): void => {
    setError(null)
    void api().setSaveSettings(p).catch(() => setError('Não foi possível guardar.')).finally(reload)
  }
  const move = (): void => {
    setMoving(true)
    setError(null)
    void api().moveSaveCopies().catch(() => setError('Não foi possível mudar a pasta. As cópias ficaram onde estavam.')).finally(() => { setMoving(false); reload() })
  }
  return (
    <section id="saves" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Saves</SectionTitle>
      <Rows>
        <SwitchRow
          title="Guardar cópias dos saves" checked={data.on} onChange={(on) => save({ on })}
          help="Ao fechares um jogo, guarda uma cópia do save, que podes repor na página do jogo. Desligado, o Ourox não lê nem copia saves; as cópias já feitas ficam guardadas."
        />
        {data.on && (
          <Row
            title="Pasta das cópias"
            help={<span style={{ overflowWrap: 'anywhere', ...(data.missing ? { color: t.warn } : {}) }}>{data.missing ? `Não está ligada: ${data.folder}` : data.folder}</span>}
          >
            <button type="button" className="ag-btn" disabled={moving || data.missing} onClick={move} style={rowButton(t)}>{moving ? 'A mudar…' : 'Mudar'}</button>
          </Row>
        )}
        {data.on && (
          <Row title="Espaço para as cópias" help={`Ocupado: ${fmtBytes(data.used)}. Quando enche, saem as mais antigas, mas nunca a última de cada jogo.`}>
            <Dropdown label="Espaço para as cópias" width={120} value={String(data.maxGb)} onChange={(v) => save({ maxGb: Number(v) })} options={data.choices.map((n) => ({ value: String(n), label: `${n} GB` }))} />
          </Row>
        )}
      </Rows>
      {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{error}</p>}
    </section>
  )
}
