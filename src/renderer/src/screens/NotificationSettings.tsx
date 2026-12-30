import { useEffect, useRef, useState } from 'react'
import { TOAST_POSITIONS, type Appearance, type NotificationSettings, type NotificationsView, type ToastPosition } from '../../../shared/api'
import { TOAST_STYLES, styleOf, type AppStyle } from '../../../shared/appStyle'
import { MAX_SOUND_BYTES, SOUND_CHOICES, SOUND_LABELS, type SoundChoice } from '../../../shared/sounds'
import { Dropdown, Row, Rows, SwitchRow, rowButton } from '../components/SettingRows'
import { SectionTitle } from '../components/ui'
import { api } from '../data'
import { rad } from '../glass'
import type { OverlayEdit } from '../overlayEdit'
import { playSound } from '../sound'
import { useTheme } from '../theme'
import { useDiscordSettings, type DiscordToggle } from './DiscordSettings'

export const POSITION_LABELS: Record<ToastPosition, string> = {
  'superior-esquerdo': 'Em cima, à esquerda',
  'superior-centro': 'Em cima, ao centro',
  'superior-direito': 'Em cima, à direita',
  'inferior-esquerdo': 'Em baixo, à esquerda',
  'inferior-centro': 'Em baixo, ao centro',
  'inferior-direito': 'Em baixo, à direita'
}

const TOAST_HELP: Record<AppStyle['toast'], string> = {
  ilha: 'Na ilha do jogo quando está à vista; senão, num cartão no canto escolhido aqui em baixo.',
  epico: 'Atravessa o ecrã, como ao vencer um boss.',
  cartucho: 'Uma caixa de diálogo de 16 bits.',
  minimo: 'Uma lingueta na borda do ecrã, sem distrair.',
  tema: 'Desenhado como o resto do tema. Só nos temas de consola; com os outros é igual à Ilha.'
}

const DISCORD_ALERTS: DiscordToggle[] = [
  { key: 'notifyMessages', label: 'Avisar quando chega uma mensagem', help: 'Mensagens dos amigos do Discord.' },
  { key: 'reactions', label: 'Mostrar as reações dos amigos', help: 'Quando um amigo te manda um coração, uma moeda ou um susto, rebenta no teu ecrã com o nome de quem o mandou.' }
]

const settingsOf = (v: NotificationSettings): NotificationSettings => ({ enabled: v.enabled, position: v.position, sound: v.sound, volume: v.volume })

/** Definições › Notificações: tudo o que avisa, das conquistas às mensagens dos amigos. */
export function NotificationsSection({ value, appearance, change, overlay }: {
  value: NotificationsView; appearance: Appearance; change: (a: Appearance) => void; overlay: OverlayEdit
}): JSX.Element {
  const t = useTheme()
  const [n, setN] = useState<NotificationSettings>(settingsOf(value))
  const [sent, setSent] = useState(false)
  const discord = useDiscordSettings()
  const style = styleOf(appearance)
  useEffect(() => setN(settingsOf(value)), [value.enabled, value.position, value.sound, value.volume])
  useEffect(() => {
    if (!sent) return
    const id = setTimeout(() => setSent(false), 6000)
    return () => clearTimeout(id)
  }, [sent])
  const save = (next: NotificationSettings): void => {
    setN(next)
    void api().setNotifications(next).catch(() => setN(settingsOf(value)))
  }
  return (
    <>
    <section id="notificacoes" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Conquistas</SectionTitle>
      <Rows>
        <SwitchRow
          title="Mostrar um pop-up quando desbloqueio uma conquista" checked={n.enabled} onChange={(enabled) => save({ ...n, enabled })}
          help="Por cima do jogo, em janela ou em ecrã inteiro sem bordas. Na Steam aparece enquanto jogas; nas outras lojas, quando fechas o jogo."
        />
        <Row title="Aviso de conquista" help={TOAST_HELP[style.toast]} dim={!n.enabled}>
          <Dropdown label="Aviso de conquista" value={style.toast} onChange={(toast) => change({ ...appearance, custom: { ...style, toast } })} options={TOAST_STYLES.map((o) => ({ value: o.key, label: o.name }))} disabled={!n.enabled} />
        </Row>
        <Row
          dim={!n.enabled} name="Posição do aviso" title={<>Posição: <strong>{POSITION_LABELS[n.position]}</strong></>}
          help={
            <span style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
              <button type="button" className="ag-btn" onClick={() => { setSent(true); void api().testNotification().catch(() => setSent(false)) }} style={rowButton(t)}>
                Enviar notificação de teste
              </button>
              {sent && <span role="status">Enviada. Olha para o canto escolhido.</span>}
            </span>
          }
        >
          <div
            role="radiogroup" aria-label="Posição do pop-up"
            style={{
              position: 'relative', width: 180, height: 100, borderRadius: rad(12), boxSizing: 'border-box', padding: 8,
              border: `2px solid ${t.edge}`, background: t.fill, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: '1fr 1fr', gap: 8
            }}
          >
            {TOAST_POSITIONS.map((p) => {
              const on = n.position === p
              const [v, h] = p.split('-')
              return (
                <button
                  key={p} type="button" role="radio" aria-checked={on} aria-label={POSITION_LABELS[p]} disabled={!n.enabled}
                  onClick={() => save({ ...n, position: p })}
                  style={{
                    display: 'flex', alignItems: v === 'superior' ? 'flex-start' : 'flex-end',
                    justifyContent: h === 'esquerdo' ? 'flex-start' : h === 'direito' ? 'flex-end' : 'center',
                    padding: 0, border: 0, background: 'transparent', cursor: n.enabled ? 'pointer' : 'default'
                  }}
                >
                  <span style={{ width: 34, height: 12, borderRadius: rad(4), background: on ? t.accentBtn : t.sep, border: `1px solid ${on ? t.accentBtn : t.edge}` }} />
                </button>
              )
            })}
          </div>
        </Row>
        <NotificationSound n={n} customSound={value.customSound} save={save} />
      </Rows>
    </section>

    <section id="avisos-amigos" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Durante o jogo e amigos</SectionTitle>
      <Rows>
        <SwitchRow
          title="Ilha no jogo" checked={overlay.layout.island} onChange={(island) => overlay.save({ island })}
          help="Uma pílula que cresce para mostrar conquistas, mensagens do Discord e a música que começa. Desligada, as conquistas aparecem no pop-up do canto."
        />
        <SwitchRow title="Mostrar mensagens novas por cima do jogo" help="As mensagens do Discord ficam à vista durante uns segundos." checked={overlay.layout.chatToasts} onChange={(chatToasts) => overlay.save({ chatToasts })} />
        {discord && DISCORD_ALERTS.map((x) => <SwitchRow key={x.key} title={x.label} help={x.help} checked={discord.settings[x.key]} onChange={(v) => discord.save({ [x.key]: v })} />)}
      </Rows>
    </section>
    </>
  )
}

const SOUND_ERRORS = {
  formato: 'Esse ficheiro não é MP3, WAV nem OGG.',
  grande: 'O ficheiro tem mais de 1 MB. Escolhe um som mais curto.',
  vazio: 'O ficheiro está vazio.'
} as const

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => {
      const s = String(r.result ?? '')
      resolve(s.slice(s.indexOf(',') + 1))
    }
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}

/** Som do pop-up: os sons da app, um ficheiro do utilizador ou nenhum; volume e botão "Ouvir". */
function NotificationSound({ n, customSound, save }: { n: NotificationSettings; customSound: string | null; save(next: NotificationSettings): void }): JSX.Element {
  const t = useTheme()
  const fileRef = useRef<HTMLInputElement>(null)
  const [vol, setVol] = useState(n.volume)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // o volume grava-se com as definições de agora (não as de quando se começou a arrastar)
  const latest = useRef({ n, save })
  latest.current = { n, save }
  const pendingVol = useRef<number | null>(null)
  const flushVolume = (): void => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const v = pendingVol.current
    pendingVol.current = null
    if (v !== null) latest.current.save({ ...latest.current.n, volume: v })
  }
  useEffect(() => setVol(n.volume), [n.volume])
  // sair das Definições logo a seguir a mexer no volume não o perde
  useEffect(() => () => flushVolume(), []) // eslint-disable-line react-hooks/exhaustive-deps
  const off = !n.enabled
  const pick = (sound: SoundChoice): void => {
    setError(null)
    if (sound === 'proprio' && !customSound) {
      fileRef.current?.click()
      return
    }
    save({ ...n, sound })
  }
  const changeVolume = (v: number): void => {
    setVol(v)
    pendingVol.current = v
    if (timer.current) clearTimeout(timer.current)
    // grava quando o utilizador para de arrastar
    timer.current = setTimeout(flushVolume, 300)
  }
  const listen = (): void => {
    void api()
      .getNotificationSound(n.sound)
      .then((s) => playSound(s ? { ...s, volume: vol / 100 } : null))
      .catch(() => undefined)
  }
  const choose = async (file: File | undefined): Promise<void> => {
    if (!file) return
    setError(null)
    if (file.size > MAX_SOUND_BYTES) {
      setError(SOUND_ERRORS.grande)
      return
    }
    try {
      const r = await api().setNotificationSoundFile({ name: file.name, base64: await readAsBase64(file) })
      if (!r.ok) setError(SOUND_ERRORS[r.error])
    } catch {
      setError('Não foi possível guardar o ficheiro.')
    }
  }
  const mute = n.sound === 'nenhum' || vol === 0 || (n.sound === 'proprio' && !customSound)
  return (
    <div>
    <fieldset disabled={off} className="ag-rows" style={{ margin: 0, padding: 0, border: 0, minWidth: 0, ...(off ? { opacity: 0.5 } : {}) }}>
      <Row
        title="Som" help="Sons retro feitos para o Ourox, ou um ficheiro teu (MP3, WAV ou OGG, até 1 MB)."
        below={error && <span role="alert" style={{ fontSize: 13, color: t.warn }}>{error}</span>}
      >
        <button type="button" className="ag-btn" onClick={listen} disabled={mute} style={{ ...rowButton(t), opacity: mute ? 0.5 : 1 }}>Ouvir</button>
        <Dropdown label="Som do pop-up" value={n.sound} onChange={pick} disabled={off} options={SOUND_CHOICES.map((id) => ({ value: id, label: SOUND_LABELS[id] }))} />
        <input
          ref={fileRef} type="file" accept=".mp3,.wav,.ogg,audio/mpeg,audio/wav,audio/ogg" aria-label="Ficheiro de som" hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            void choose(f)
          }}
        />
      </Row>
      {customSound && (
        <Row title="Ficheiro meu" help={<span data-testid="custom-sound">{customSound}</span>}>
          <button type="button" className="ag-btn" onClick={() => void api().setNotificationSoundFile(null).catch(() => undefined)} style={rowButton(t, 'texto')}>Remover</button>
          <button type="button" className="ag-btn" onClick={() => fileRef.current?.click()} style={rowButton(t)}>Trocar ficheiro…</button>
        </Row>
      )}
      <Row title="Volume">
        <input
          type="range" min={0} max={100} step={5} value={vol} aria-label="Volume do som"
          disabled={n.sound === 'nenhum'} onChange={(e) => changeVolume(Number(e.target.value))}
          style={{ width: 200, accentColor: t.accentBtn }}
        />
        <span style={{ minWidth: 36, textAlign: 'right', fontSize: 13, color: t.sub }}>{vol}%</span>
      </Row>
    </fieldset>
    </div>
  )
}
