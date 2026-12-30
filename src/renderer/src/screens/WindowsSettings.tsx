import { useEffect, useState } from 'react'
import type { Appearance } from '../../../shared/api'
import { styleOf } from '../../../shared/appStyle'
import { hotkeyLabel } from '../../../shared/hotkey'
import { DEFAULT_QUICK_HOTKEY, type StartMenuChoice, type WindowsSettings } from '../../../shared/windows'
import { HotkeyField } from '../components/HotkeyField'
import { Dropdown, Row, Rows, SwitchRow } from '../components/SettingRows'
import { SectionTitle } from '../components/ui'
import { api } from '../data'
import { useTheme } from '../theme'

const START_OPTIONS: { value: StartMenuChoice; label: string }[] = [
  { value: 'nenhum', label: 'Nenhum' }, { value: 'escolhidos', label: 'Os que eu escolher' }, { value: 'todos', label: 'Todos os instalados' }
]
const START_HELP: Record<StartMenuChoice, string> = {
  nenhum: 'Encontras o jogo na pesquisa do Windows e ele abre pelo Ourox, com as horas e as conquistas a contar.',
  escolhidos: 'Escolhe-os na página de cada jogo, em Atalhos. Quando desinstalas um, o atalho dele sai.',
  todos: 'Ficam na pasta Ourox. Quando instalas ou desinstalas um jogo, o atalho dele entra ou sai.'
}

/** O que o Ourox faz fora da sua janela. Desligar uma opção desfaz logo o que ela pôs no Windows. */
export function WindowsSection({ value, appearance, canStart, quickTaken = false }: { value: WindowsSettings; quickTaken?: boolean; appearance: Appearance; canStart: boolean }): JSX.Element {
  const t = useTheme()
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  const save = (p: Partial<WindowsSettings>): void => {
    setV((cur) => ({ ...cur, ...p }))
    void api().setWindows(p).catch(() => setV(value))
  }
  const paused = (v.theme || v.accent) && styleOf(appearance).palette !== 'sempre'
  return (
    <>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Barra de tarefas e menu Iniciar</SectionTitle>
        <Rows>
          <SwitchRow title="Jogos recentes no ícone do Ourox" help="Botão direito no ícone, na barra de tarefas ou junto ao relógio: os últimos seis jogos, prontos a jogar." checked={v.recent} onChange={(recent) => save({ recent })} />
          <SwitchRow title="Progresso e novidades na barra de tarefas" help="O ícone enche enquanto um jogo instala e ganha um ponto dourado quando há conquistas novas." checked={v.progress} onChange={(progress) => save({ progress })} />
          <Row title="Jogos no menu Iniciar" help={START_HELP[v.startMenu]}>
            <Dropdown label="Jogos no menu Iniciar" value={v.startMenu} onChange={(startMenu) => save({ startMenu })} options={START_OPTIONS} width={220} />
          </Row>
        </Rows>
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Procura e links</SectionTitle>
        <Rows>
          <SwitchRow title="Procura rápida" help="Umas teclas abrem uma caixa por cima de tudo. Escreves duas letras, Enter, e o jogo abre. Com um jogo aberto, as teclas ficam para ele." checked={v.quick} onChange={(quick) => save({ quick })} />
          {v.quick && (
            <HotkeyField
              label="Teclas da procura rápida" value={v.quickHotkey} fallback={DEFAULT_QUICK_HOTKEY} buttonLabel="Mudar teclas da procura rápida" testId="quick-hotkey"
              help={quickTaken ? `Outra app já usa ${hotkeyLabel(v.quickHotkey)}. Escolhe outras teclas para a procura rápida funcionar.` : undefined}
              onSave={(a) => api().setQuickHotkey(a)}
            />
          )}
          <SwitchRow title="Abrir links do Ourox" help="Um amigo manda-te um jogo ou um perfil e o link abre-o aqui. Um link nunca instala nem começa um jogo." checked={v.links} onChange={(links) => save({ links })} />
        </Rows>
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Aspeto</SectionTitle>
        {paused && <p role="status" style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: t.sub }}>Tens um tema completo escolhido, com cores próprias. Enquanto o usares, isto fica em pausa.</p>}
        <Rows>
          <SwitchRow title="Claro ou escuro como o Windows" help="Muda quando o Windows muda, com os tons que escolheste em Aparência." checked={v.theme} onChange={(theme) => save({ theme })} />
          <SwitchRow title="Cor de destaque do Windows" help="Os botões ficam com a tua cor do Windows, acertada para se ler bem." checked={v.accent} onChange={(accent) => save({ accent })} />
        </Rows>
      </section>
      {canStart && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SectionTitle>Ao ligar o PC</SectionTitle>
          <Rows>
            <SwitchRow title="Abrir em Big Picture ao ligar o PC" help="Depois de entrares no Windows, o Ourox abre em ecrã inteiro. Liga também Iniciar o Ourox com o Windows." checked={v.bigPicture} onChange={(bigPicture) => save({ bigPicture })} />
          </Rows>
        </section>
      )}
    </>
  )
}
