import { useEffect, useState } from 'react'
import type { InStartMenu } from '../../../shared/windows'
import { api } from '../data'
import { useTheme } from '../theme'
import { Row, Rows, SwitchRow, rowButton } from './SettingRows'

/** Atalhos de um jogo no Windows: ambiente de trabalho e menu Iniciar. Abrem-no pelo Ourox. */
export function GameShortcuts({ gameId, value }: { gameId: number; value: InStartMenu }): JSX.Element {
  const t = useTheme()
  const [on, setOn] = useState(value !== 'nao')
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => setOn(value !== 'nao'), [value])
  const desktop = (): void => {
    setNote(null)
    void api().createDesktopShortcut(gameId).catch(() => false).then((ok) => setNote(ok ? 'Atalho criado no ambiente de trabalho.' : 'O Windows não deixou criar o atalho.'))
  }
  const start = (next: boolean): void => {
    setOn(next)
    void api().setInStartMenu(gameId, next).catch(() => setOn(!next))
  }
  return (
    <Rows>
      <Row title="Ambiente de trabalho" help={note ? <span role="status">{note}</span> : 'O jogo abre pelo Ourox, com as horas e as conquistas a contar.'}>
        <button type="button" className="ag-btn" onClick={desktop} style={rowButton(t)}>Criar atalho</button>
      </Row>
      {value === 'todos'
        ? <Row title="Menu Iniciar" help="Já lá está: escolheste todos os jogos instalados em Definições › Windows." />
        : <SwitchRow title="Pôr no menu Iniciar" help="Na pasta Ourox. Se desinstalares o jogo, o atalho sai." checked={on} onChange={start} />}
    </Rows>
  )
}
