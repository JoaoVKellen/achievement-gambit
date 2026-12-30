import { useEffect, useState } from 'react'
import type { DiscordSettings, DiscordView } from '../../../shared/api'
import { DEFAULT_CHAT_HOTKEY } from '../../../shared/overlayLayout'
import { HotkeyField } from '../components/HotkeyField'
import { OwnerPanel } from '../components/OwnerPanel'
import { Rows, SwitchRow } from '../components/SettingRows'
import { SectionTitle } from '../components/ui'
import { api, useData } from '../data'
import type { OverlayEdit } from '../overlayEdit'
import { DiscordConnect } from './Friends'

export interface DiscordToggle { key: keyof DiscordSettings; label: string; help: string }

/** o que os amigos veem; os avisos que chegam deles estão em Notificações */
const SHARING: DiscordToggle[] = [
  { key: 'presence', label: 'Mostrar o meu jogo no Discord', help: 'Os teus amigos veem no Discord o jogo que tens aberto e as conquistas.' },
  { key: 'shareProfile', label: 'Partilhar o meu perfil Ourox com amigos', help: 'Nível, título, vitrine, números e jogo atual. Só os teus amigos do Discord o veem. Desligado, o perfil sai do servidor.' }
]

/** As opções do Discord, divididas por Música e Discord (a conta) e Notificações (os avisos). */
export function useDiscordSettings(): { view: DiscordView; settings: DiscordSettings; save: (next: Partial<DiscordSettings>) => void } | null {
  const { data } = useData((a) => a.getDiscord(), [], undefined, ['discord'])
  const [s, setS] = useState<DiscordSettings | null>(null)
  useEffect(() => {
    if (data) setS(data.settings)
  }, [data])
  if (!data || !s) return null
  const save = (next: Partial<DiscordSettings>): void => {
    const prev = s
    setS({ ...s, ...next })
    void api().setDiscordSettings(next).then(setS).catch(() => setS(prev))
  }
  return { view: data, settings: s, save }
}

/** Definições › Música e Discord: a conta, o que os amigos veem e o atalho do chat; para o dono, também os códigos. */
export function DiscordSection({ overlay }: { overlay?: OverlayEdit }): JSX.Element | null {
  const d = useDiscordSettings()
  if (!d) return null
  return (
    <>
      <section id="discord" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Discord</SectionTitle>
        <Rows>
          <div style={{ padding: '14px 18px' }}><DiscordConnect view={d.view} /></div>
          {SHARING.map((x) => <SwitchRow key={x.key} title={x.label} help={x.help} checked={d.settings[x.key]} onChange={(v) => d.save({ [x.key]: v })} />)}
          {overlay && (
            <HotkeyField label="Escrever no chat durante o jogo" help="Abre só a caixa do chat por cima do jogo. Enter envia e Esc volta ao jogo." value={overlay.layout.chatHotkey} fallback={DEFAULT_CHAT_HOTKEY} buttonLabel="Mudar atalho do chat" testId="chat-hotkey"
              onSave={async (a) => {
                const r = await api().setChatHotkey(a)
                overlay.show({ chatHotkey: r.hotkey })
                return r
              }} />
          )}
        </Rows>
      </section>
      <OwnerPanel connected={d.view.status === 'ligado'} />
    </>
  )
}
