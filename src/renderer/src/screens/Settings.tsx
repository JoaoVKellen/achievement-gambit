import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { TOAST_POSITIONS, type Appearance, type ManualCheck, type MusicSource, type SettingsView, type NotificationSettings, type NotificationsView, type SteamStatus, type ToastPosition } from '../../../shared/api'
import { RefreshButton } from '../components/RefreshButton'
import { Dropdown, Fold, Row, Rows, Switch, SwitchRow, rowButton } from '../components/SettingRows'
import { DevicesSection } from './DeviceSettings'
import { MobileSection } from './MobileSettings'
import { Screen, Segmented, PageTitle, SectionTitle } from '../components/ui'
import { api, useData } from '../data'
import { DEFAULT_APPEARANCE, useTheme } from '../theme'
import { AppStyleSettings } from './AppStyleSettings'
import { useAppStyle, useSkin } from '../appStyle'
import { isConsole } from '../../../shared/appStyle'
import { PRIVATE_PROFILE_MESSAGE, SteamKeyGuide } from './SteamKeyGuide'
import { SteamFamilySection } from './SteamFamily'
import { AccountRow, AutoDetectRow } from './Accounts'
import { ImageKeySection, PriceKeysSection } from './PriceKeys'
import { Slider } from '../components/motion'
import { glass, rad } from '../glass'
import { DiscordConnect } from './Friends'
import { EmulationSection } from './EmulationSettings'
import type { BigPictureSettings, ControllerChoice, DiscordSettings, SwitchConfirm } from '../../../shared/api'
import { DEFAULT_PAD_COMBO, PAD_BUTTONS, PAD_BUTTON_LABELS, padComboLabel, type PadButton, type PadCombo } from '../../../shared/padCombo'
import { DEFAULT_OVERLAY_HOTKEY, hotkeyFromEvent, hotkeyLabel } from '../../../shared/hotkey'
import { DEFAULT_CHAT_HOTKEY, MIN_OPACITY, OVERLAY_WIDGETS, WIDGET_LABELS, defaultOverlayLayout, type OverlayLayout, type OverlayWidgetId } from '../../../shared/overlayLayout'
import { MAX_SOUND_BYTES, SOUND_CHOICES, SOUND_LABELS, type SoundChoice } from '../../../shared/sounds'
import { playSound } from '../sound'
import { OwnerPanel } from '../components/OwnerPanel'

export const STEAM_MESSAGES: Record<SteamStatus, string> = {
  ok: 'A Steam está ligada e as conquistas são atualizadas automaticamente.',
  offline: 'Sem ligação à internet. A app usa os dados guardados e volta a tentar mais tarde.',
  'perfil-privado': PRIVATE_PROFILE_MESSAGE,
  chave: 'A Steam recusou a chave. Confirma que a copiaste completa e que é a tua.',
  erro: 'Algo correu mal ao falar com a Steam. A app tenta outra vez no próximo ciclo.',
  'sem-chave': 'Falta a chave da Steam Web API para recolher as conquistas. O guia para a obter está mais abaixo.',
  'sem-conta': 'A Steam tem de estar instalada e com a sessão iniciada neste PC.'
}

export const STEAM_ERROR_MESSAGES: Record<string, string> = {
  'perfil-privado': 'Perfil Steam privado.',
  chave: 'A Steam recusou a chave.',
  offline: 'Sem ligação à Steam.',
  erro: 'Erro inesperado ao falar com a Steam.'
}

export type SettingsTab = 'geral' | 'aparencia' | 'lojas' | 'emulacao' | 'jogo' | 'musica' | 'telemovel' | 'precos'
export const SETTINGS_TABS: { key: SettingsTab; label: string }[] = [
  { key: 'geral', label: 'Geral' },
  { key: 'aparencia', label: 'Aparência' },
  { key: 'lojas', label: 'Lojas e contas' },
  { key: 'emulacao', label: 'Emulação' },
  { key: 'jogo', label: 'No jogo' },
  { key: 'musica', label: 'Música e Discord' },
  { key: 'telemovel', label: 'Aparelhos' },
  { key: 'precos', label: 'Preços e imagens' }
]
/** numa janela muito larga, os controlos ficavam longe demais do nome */
const PANEL_WIDTH = 1000
/** a Aparência mostra imagens e precisa de mais largura */
const LOOK_WIDTH = 1180
// o último separador aberto, para voltar a ele enquanto a app está aberta
let lastTab: SettingsTab = 'geral'

export function Settings({ appearance: shown, onAppearanceChange, onBigPicture, initialTab }: {
  appearance?: Appearance; onAppearanceChange?: (a: Appearance) => void; onBigPicture?: () => void
  /** abre neste separador (ex.: Preços e imagens vindo do separador Comprar de um jogo) */
  initialTab?: SettingsTab
}): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getSettings(), [], 'settings')
  const appearance = shown ?? data?.appearance ?? DEFAULT_APPEARANCE
  const change = onAppearanceChange ?? ((a: Appearance) => { void api().setAppearance(a) })
  const [tab, setTabState] = useState<SettingsTab>(initialTab ?? lastTab)
  useEffect(() => { if (initialTab) setTabState(initialTab) }, [initialTab])
  const setTab = (k: SettingsTab): void => { lastTab = k; setTabState(k) }
  if (!data) return <Screen>{null}</Screen>
  const bad = data.steamStatus !== 'ok' && data.steamFrom === null
  return (
    <Screen>
      <PageTitle>Definições</PageTitle>
      <SettingsTabs value={tab} onChange={setTab} attention={bad ? ['lojas'] : []} />

      <div role="tabpanel" id="settings-panel" aria-label={SETTINGS_TABS.find((x) => x.key === tab)?.label} style={{ display: 'flex', flexDirection: 'column', gap: t.flow ? 21 : 28, maxWidth: tab === 'aparencia' ? LOOK_WIDTH : PANEL_WIDTH }}>
        {tab === 'geral' && (
          <>
            <BackgroundSection value={data.closeToTray} atLogin={data.openAtLogin} />
            <NotificationsSection value={data.notifications} />
            <UpdatesSection appVersion={data.appVersion} />
          </>
        )}

        {tab === 'aparencia' && (
          <AppStyleSettings appearance={appearance} change={change} />
        )}

        {tab === 'lojas' && (
          <>
            <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <SectionTitle>Steam</SectionTitle>
              <Rows>
                <div style={bad ? { background: t.warnSoft } : undefined}>
                  <Row
                    title={data.steamName ? `Conta: ${data.steamName}` : 'Conta'}
                    help={<span role={bad ? 'status' : undefined} style={bad ? { color: t.warn } : undefined}>{data.steamFrom === null ? STEAM_MESSAGES[data.steamStatus] : `Ligada em ${data.steamFrom}. Os jogos, as horas e as conquistas vêm de lá, por isso não precisas de a ligar aqui.`}</span>}
                  >
                    <RefreshButton />
                  </Row>
                </div>
                {data.steamFamily && <SteamFamilySection f={data.steamFamily} />}
              </Rows>
              {data.steamErrors.length > 0 && (
                <ul aria-label="Erros da última recolha" style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: t.sub, lineHeight: 1.6 }}>
                  {data.steamErrors.map((c) => <li key={c}>{STEAM_ERROR_MESSAGES[c] ?? `Erro: ${c}`}</li>)}
                </ul>
              )}
            </section>

            <section id="contas" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <SectionTitle>Contas das lojas</SectionTitle>
              <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
                Liga cada loja uma vez, na página oficial dela, para veres toda a biblioteca, também os jogos não instalados.
              </p>
              <Rows>
                {data.accounts.map((a) => <AccountRow key={a.id} a={a} />)}
                {data.autoDetected.map((a) => <AutoDetectRow key={a.platform} a={a} />)}
              </Rows>
            </section>

            <GameFoldersSection folders={data.gameFolders} />

            <Fold id="steam-key" title="Chave da Steam" initialOpen={(!data.hasKey && data.steamFrom === null) || data.steamStatus === 'chave'} summary={data.hasKey ? 'Guardada neste PC' : data.steamFrom === null ? 'Em falta' : 'Não é precisa aqui'}>
              <div style={{ padding: 18 }}><SteamKeyGuide hasKey={data.hasKey} steamName={data.steamName} /></div>
            </Fold>
          </>
        )}

        {tab === 'emulacao' && <EmulationSection />}

        {tab === 'jogo' && (
          <>
            <OverlaySection hotkey={data.overlayHotkey} layout={data.overlayLayout} padCombo={data.padCombo} />
            {data.bigPicture && <BigPictureSection value={data.bigPicture} onOpen={onBigPicture} />}
          </>
        )}

        {tab === 'musica' && (
          <>
            <MusicSection value={data.music} />
            <DiscordSection />
          </>
        )}

        {tab === 'telemovel' && <><DevicesSection /><MobileSection /></>}

        {tab === 'precos' && (
          <>
            <PriceKeysSection keys={data.priceKeys} />
            <ImageKeySection saved={data.imageKey} />
          </>
        )}
      </div>
    </Screen>
  )
}

/**
 * Separadores das Definições: setas esquerda/direita, Home e End mudam de separador.
 * Se não couberem todos numa linha, passam a uma lista pendente.
 */
function SettingsTabs({ value, onChange, attention }: { value: SettingsTab; onChange: (k: SettingsTab) => void; attention: SettingsTab[] }): JSX.Element {
  const t = useTheme()
  const { font } = useAppStyle()
  /** os temas de consola põem as partes ao lado ou em botões grandes (consolas/cssEcras.ts): cabem sempre */
  const open = isConsole(useSkin())
  const box = useRef<HTMLDivElement>(null)
  /** largura de que a linha precisa; mede-se com ela à vista */
  const need = useRef(0)
  const [compact, setCompact] = useState(false)
  // outra letra, outra largura: volta à linha para medir de novo
  useLayoutEffect(() => { need.current = 0; setCompact(false) }, [font])
  useLayoutEffect(() => {
    const el = box.current
    if (!el || open) return
    const fit = (): void => {
      const line = el.querySelector<HTMLElement>('[role=tablist]')
      if (line) need.current = line.offsetWidth
      setCompact(el.clientWidth < need.current)
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    const line = el.querySelector('[role=tablist]')
    if (line) ro.observe(line)
    return () => ro.disconnect()
  }, [compact, font, open])
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const move = (e: KeyboardEvent<HTMLDivElement>): void => {
    const i = SETTINGS_TABS.findIndex((x) => x.key === value)
    const n = SETTINGS_TABS.length
    const to = e.key === 'ArrowRight' || (open && e.key === 'ArrowDown') ? (i + 1) % n : e.key === 'ArrowLeft' || (open && e.key === 'ArrowUp') ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (to < 0) return
    e.preventDefault()
    onChange(SETTINGS_TABS[to].key)
    refs.current[to]?.focus()
  }
  if (compact && !open) {
    return (
      <div ref={box}>
        <Dropdown
          label="Partes das definições" value={value} onChange={onChange} width={280}
          options={SETTINGS_TABS.map((x) => (attention.includes(x.key)
            ? { value: x.key, label: `${x.label} (precisa de atenção)`, node: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>{x.label}<span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: rad(999), background: t.warn }} /></span> }
            : { value: x.key, label: x.label }))}
        />
      </div>
    )
  }
  return (
    <div ref={box} className="ag-partes" style={{ minWidth: 0 }}>
    <div role="tablist" aria-label="Partes das definições" onKeyDown={move}
      style={{ position: 'relative', display: 'flex', width: 'max-content', gap: 4, padding: 4, borderRadius: rad(16), ...glass(t) }}>
      <Slider style={{ borderRadius: rad(12), background: t.accentBtn }} />
      {SETTINGS_TABS.map((x, i) => {
        const on = x.key === value
        const warn = attention.includes(x.key)
        return (
          <button
            key={x.key} ref={(el) => { refs.current[i] = el }} type="button" role="tab" id={`settings-tab-${x.key}`}
            aria-selected={on} aria-controls="settings-panel" tabIndex={on ? 0 : -1} onClick={() => onChange(x.key)} className="ag-chip"
            {...(warn ? { 'aria-description': 'Precisa de atenção' } : {})}
            style={{
              position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 8, height: 36, padding: '0 16px', border: 0, borderRadius: rad(12),
              background: 'transparent', color: on ? t.onAccent : t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer'
            }}
          >
            {x.label}
            {warn && <span aria-hidden="true" data-testid={`settings-tab-warn-${x.key}`} style={{ width: 7, height: 7, borderRadius: rad(999), background: on ? t.onAccent : t.warn }} />}
          </button>
        )
      })}
    </div>
    </div>
  )
}

/** Pastas onde a app procura jogos sem loja, em qualquer disco. */
export function GameFoldersSection({ folders }: { folders: { auto: string[]; custom: string[] } }): JSX.Element {
  const t = useTheme()
  const [busy, setBusy] = useState(false)
  const row = (p: string, removable: boolean): JSX.Element => (
    <li key={p} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, boxSizing: 'border-box', padding: '8px 18px' }}>
      <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontSize: 13, fontFamily: 'ui-monospace, Consolas, monospace' }}>{p}</span>
      {removable ? (
        <button
          type="button" aria-label={`Tirar ${p}`} onClick={() => void api().removeGameFolder(p).catch(() => undefined)}
          style={{ ...rowButton(t), height: 32 }}
        >
          Tirar
        </button>
      ) : (
        <span style={{ fontSize: 12, color: t.sub }}>Encontrada sozinha</span>
      )}
    </li>
  )
  return (
    <section id="pastas" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Pastas de jogos</SectionTitle>
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        Os jogos das lojas aparecem sozinhos, em qualquer disco. Para jogos sem loja, a app procura as pastas Games e Jogos na raiz de cada disco.
        Se os guardas noutra, junta-a aqui: cada subpasta com um jogo passa a aparecer na Biblioteca.
      </p>
      <Rows>
        <ul aria-label="Pastas de jogos" className="ag-rows" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {folders.auto.map((p) => row(p, false))}
          {folders.custom.map((p) => row(p, true))}
          {folders.auto.length + folders.custom.length === 0 && (
            <li style={{ padding: '14px 18px', fontSize: 13, color: t.sub }}>Ainda não há pastas de jogos sem loja.</li>
          )}
        </ul>
        <div style={{ padding: '12px 18px' }}>
          <button
            type="button" className="ag-btn" disabled={busy}
            onClick={() => { setBusy(true); void api().addGameFolder().catch(() => null).finally(() => setBusy(false)) }}
            style={rowButton(t, 'principal')}
          >
            Juntar pasta
          </button>
        </div>
      </Rows>
    </section>
  )
}

export const POSITION_LABELS: Record<ToastPosition, string> = {
  'superior-esquerdo': 'Em cima, à esquerda',
  'superior-centro': 'Em cima, ao centro',
  'superior-direito': 'Em cima, à direita',
  'inferior-esquerdo': 'Em baixo, à esquerda',
  'inferior-centro': 'Em baixo, ao centro',
  'inferior-direito': 'Em baixo, à direita'
}

/** Fechar a janela deixa a app em segundo plano, com o ícone junto ao relógio (0.16.2). */
export function BackgroundSection({ value, atLogin = null }: { value: boolean; atLogin?: boolean | null }): JSX.Element {
  const t = useTheme()
  const [on, setOn] = useState(value)
  const [login, setLogin] = useState(atLogin)
  useEffect(() => setOn(value), [value])
  useEffect(() => setLogin(atLogin), [atLogin])
  const save = (next: boolean): void => {
    setOn(next)
    void api().setCloseToTray(next).catch(() => setOn(value))
  }
  const saveLogin = (next: boolean): void => {
    setLogin(next)
    void api().setOpenAtLogin(next).catch(() => setLogin(atLogin))
  }
  return (
    <section id="segundo-plano" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Arranque e segundo plano</SectionTitle>
      <Rows>
        <SwitchRow
          title="Fechar a janela deixa o Ourox em segundo plano" checked={on} onChange={save}
          help="Continua a contar sessões e conquistas, com o ícone junto ao relógio. Para sair de vez, clica nele com o botão direito e escolhe Sair."
        />
        {login !== null && (
          <SwitchRow title="Iniciar o Ourox com o Windows" help="Abre sozinho em segundo plano ao ligar o PC, para contar as sessões desde o primeiro jogo." checked={login} onChange={saveLogin} />
        )}
        <Row title="Registo da app" help="Quando um jogo não abre ou não aparece, manda-nos o ficheiro registo.txt.">
          <button type="button" className="ag-btn" onClick={() => void api().showLogFile().catch(() => undefined)} style={rowButton(t)}>Mostrar o registo da app</button>
        </Row>
      </Rows>
    </section>
  )
}

const settingsOf = (v: NotificationSettings): NotificationSettings => ({ enabled: v.enabled, position: v.position, sound: v.sound, volume: v.volume })

/** Pop-up de conquista desbloqueada: ligar/desligar, canto do ecrã, som e notificação de teste. */
export function NotificationsSection({ value }: { value: NotificationsView }): JSX.Element {
  const t = useTheme()
  const [n, setN] = useState<NotificationSettings>(settingsOf(value))
  const [sent, setSent] = useState(false)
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
    <section id="notificacoes" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Notificações</SectionTitle>
      <Rows>
        <SwitchRow
          title="Mostrar um pop-up quando desbloqueio uma conquista" checked={n.enabled} onChange={(enabled) => save({ ...n, enabled })}
          help="Por cima do jogo, em janela ou em ecrã inteiro sem bordas. Na Steam aparece enquanto jogas; nas outras lojas, quando fechas o jogo."
        />
        <Row
          dim={!n.enabled} title={<>Posição: <strong>{POSITION_LABELS[n.position]}</strong></>}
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

export const RELEASES_URL = 'https://github.com/JoaoVKellen/ourox/releases/latest'

type CheckUi = ManualCheck | { status: 'checking' } | null

/** Versão instalada e botão "Procurar atualizações", que descarrega e instala logo a versão nova. */
const CONTROLLER_OPTIONS: { value: ControllerChoice; label: string }[] = [
  { value: 'perguntar', label: 'Perguntar' },
  { value: 'sempre', label: 'Mudar logo' },
  { value: 'nunca', label: 'Não fazer nada' }
]
const SWITCH_OPTIONS: { value: SwitchConfirm; label: string }[] = [
  { value: 'direita', label: 'A à direita (Nintendo)' },
  { value: 'baixo', label: 'Botão de baixo (Xbox)' }
]

/** Big Picture (0.12.0): o que fazer ao ligar um comando, o botão de confirmar na Switch e abrir já. */
export function BigPictureSection({ value, onOpen }: { value: BigPictureSettings; onOpen?: () => void }): JSX.Element {
  const t = useTheme()
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  const save = (p: Partial<BigPictureSettings>): void => {
    setV((cur) => ({ ...cur, ...p }))
    void api().setBigPictureSettings(p).then(setV).catch(() => setV(value))
  }
  return (
    <section id="big-picture" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Big Picture</SectionTitle>
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        Ecrã inteiro para a TV, tudo pelo comando (Xbox, PlayStation ou Switch). No comando, View + Menu juntos abrem o Big Picture.
      </p>
      <Rows>
        <Row title="Ao ligar um comando" help="Se a app muda sozinha para o Big Picture.">
          <Dropdown label="Ao ligar um comando" value={v.onController} onChange={(onController) => save({ onController })} options={CONTROLLER_OPTIONS} width={220} />
        </Row>
        <Row title="Confirmar na Switch" help="O botão que confirma nos comandos da Nintendo.">
          <Dropdown label="Confirmar na Switch" value={v.switchConfirm} onChange={(switchConfirm) => save({ switchConfirm })} options={SWITCH_OPTIONS} width={220} />
        </Row>
        {onOpen && (
          <Row title="Experimentar agora"><button type="button" className="ag-btn" onClick={onOpen} style={rowButton(t)}>Abrir o Big Picture</button></Row>
        )}
      </Rows>
    </section>
  )
}

/** Carregar nas teclas para escolher um atalho global (overlay, chat). */
function HotkeyField({ label, help, value, fallback, buttonLabel, testId, onSave }: {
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

/** Steam Deck: os dois botões do comando que abrem o overlay por cima do jogo. */
function PadComboField({ value }: { value: PadCombo }): JSX.Element {
  const t = useTheme()
  const [combo, setCombo] = useState(value)
  const [failed, setFailed] = useState(false)
  useEffect(() => setCombo(value), [value])
  const save = (next: PadCombo): void => {
    const before = combo
    setCombo(next)
    setFailed(false)
    void api().setPadCombo(next).then(setCombo).catch(() => { setCombo(before); setFailed(true) })
  }
  const options = (other: PadButton): { value: PadButton; label: string }[] =>
    PAD_BUTTONS.filter((b) => b !== other).map((b) => ({ value: b, label: PAD_BUTTON_LABELS[b] }))
  return (
    <Row
      title="Abrir no Modo de Jogo" help="Carrega nos dois botões ao mesmo tempo, com o jogo à frente. O jogo também os recebe: escolhe dois que ele não use juntos."
      below={failed && <span role="alert" style={{ fontSize: 13, color: t.warn }}>Não foi possível guardar estes botões.</span>}
    >
      {padComboLabel(combo) !== padComboLabel(DEFAULT_PAD_COMBO) && (
        <button type="button" className="ag-btn" onClick={() => save(DEFAULT_PAD_COMBO)} style={rowButton(t, 'texto')}>Repor {padComboLabel(DEFAULT_PAD_COMBO)}</button>
      )}
      <Dropdown label="Primeiro botão" value={combo[0]} options={options(combo[1])} onChange={(b) => save([b, combo[1]])} width={150} />
      <Dropdown label="Segundo botão" value={combo[1]} options={options(combo[0])} onChange={(b) => save([combo[0], b])} width={150} />
    </Row>
  )
}

/**
 * Overlay (proposta v13): o atalho do quick overlay, o que aparece nele, o que fica fixo por cima do
 * jogo, a opacidade dos fixos e o chat do Discord.
 */
export function OverlaySection({ hotkey, layout, padCombo }: { hotkey: string; layout?: OverlayLayout; padCombo?: PadCombo }): JSX.Element {
  const t = useTheme()
  const [l, setL] = useState<OverlayLayout>(layout ?? defaultOverlayLayout())
  useEffect(() => { if (layout) setL(layout) }, [layout])
  const save = (next: OverlayLayout): void => {
    setL(next)
    void api().setOverlayLayout(next).then(setL).catch(() => setL(l))
  }
  const setWidget = (id: OverlayWidgetId, p: Partial<OverlayLayout['widgets'][OverlayWidgetId]>): void =>
    save({ ...l, widgets: { ...l.widgets, [id]: { ...l.widgets[id], ...p } } })
  const cell = { padding: '10px 18px', fontSize: 14, textAlign: 'left' } as const
  const count = (k: 'overlay' | 'pinned'): number => OVERLAY_WIDGETS.filter((id) => l.widgets[id][k]).length
  return (
    <>
      <section id="overlay" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Overlay</SectionTitle>
        <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
          O que aparece por cima do jogo. Funciona em jogos em janela ou em ecrã inteiro sem bordas.
        </p>
        <Rows>
          {padCombo && <PadComboField value={padCombo} />}
          <HotkeyField label={padCombo ? 'Abrir no Ambiente de Trabalho' : 'Abrir o overlay'} value={hotkey} fallback={DEFAULT_OVERLAY_HOTKEY} testId="overlay-hotkey" onSave={(a) => api().setOverlayHotkey(a)} />
          <SwitchRow
            title="Ilha no jogo" checked={l.island} onChange={(island) => save({ ...l, island })}
            help="Uma pílula que cresce para mostrar conquistas, mensagens do Discord e a música que começa. Desligada, as conquistas aparecem no pop-up do canto."
          />
          <SwitchRow
            title="Seguir a luz do jogo" checked={l.followLight} onChange={(followLight) => save({ ...l, followLight })}
            help="O vidro fica claro ou escuro conforme o que está no ecrã. A app lê só 32 por 18 pontos, na memória: nada é guardado nem enviado."
          />
        </Rows>
        <Fold id="overlay-widgets" title="Widgets" summary={`${count('overlay')} no overlay, ${count('pinned')} fixos no jogo`}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr style={{ color: t.sub, fontSize: 12 }}>
              <th scope="col" style={{ ...cell, fontSize: 12, fontWeight: 600 }}>Widget</th>
              <th scope="col" style={{ ...cell, fontSize: 12, fontWeight: 600 }}>No overlay</th>
              <th scope="col" style={{ ...cell, fontSize: 12, fontWeight: 600 }}>Fixo no jogo</th>
            </tr>
          </thead>
          <tbody>
            {OVERLAY_WIDGETS.map((id) => (
              <tr key={id} style={{ borderTop: `1px solid ${t.sep}` }}>
                <th scope="row" style={{ ...cell, fontWeight: 600 }}>{WIDGET_LABELS[id]}</th>
                <td style={cell}>
                  <Switch label={`${WIDGET_LABELS[id]} no overlay`} checked={l.widgets[id].overlay} onChange={(overlay) => setWidget(id, { overlay })} />
                </td>
                <td style={cell}>
                  <Switch label={`${WIDGET_LABELS[id]} fixo no jogo`} checked={l.widgets[id].pinned} onChange={(pinned) => setWidget(id, { pinned })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
          <Row title="Arrumar widgets" help="Abre o overlay para arrastares cada um para onde quiseres.">
            <button type="button" className="ag-btn" onClick={() => void api().arrangeOverlay()} style={rowButton(t)}>Arrumar widgets</button>
          </Row>
          <Row title="Opacidade dos fixos">
            <input type="range" min={MIN_OPACITY} max={100} step={5} value={l.opacity} aria-label="Opacidade dos widgets fixos"
              onChange={(e) => setL({ ...l, opacity: Number(e.target.value) })}
              onPointerUp={() => save(l)} onKeyUp={() => save(l)} onBlur={() => save(l)} style={{ width: 200, accentColor: t.accentBtn }} />
            <span style={{ minWidth: 36, textAlign: 'right', fontSize: 13, color: t.sub }}>{l.opacity}%</span>
          </Row>
          <SwitchRow title="Só aparecem quando há novidades" help="Os fixos ficam escondidos até chegar uma mensagem ou começar outra música." checked={l.onlyNews} onChange={(onlyNews) => save({ ...l, onlyNews })} />
          <SwitchRow
            title="Encolher os fixos e abrir ao passar o rato" checked={l.collapse} onChange={(collapse) => save({ ...l, collapse })}
            help="O traço no canto minimiza para uma lingueta na borda do ecrã. Nos jogos que escondem o rato (como os de tiros), usa o atalho do overlay."
          />
          {l.minimized.length > 0 && (
            <Row title={`Minimizados: ${l.minimized.map((id) => WIDGET_LABELS[id]).join(', ')}`}>
              <button type="button" className="ag-btn" onClick={() => save({ ...l, minimized: [] })} style={rowButton(t)}>Mostrar todos</button>
            </Row>
          )}
        </Fold>
      </section>

      <section id="overlay-chat" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Chat do Discord no jogo</SectionTitle>
        <Rows>
          <SwitchRow title="Mostrar mensagens novas por cima do jogo" help="Ficam à vista durante uns segundos." checked={l.chatToasts} onChange={(chatToasts) => save({ ...l, chatToasts })} />
          <HotkeyField label="Escrever no chat" help="Abre só a caixa do chat. Enter envia e Esc volta ao jogo." value={l.chatHotkey} fallback={DEFAULT_CHAT_HOTKEY} buttonLabel="Mudar atalho do chat" testId="chat-hotkey"
            onSave={async (a) => {
              const r = await api().setChatHotkey(a)
              setL((cur) => ({ ...cur, chatHotkey: r.hotkey }))
              return r
            }} />
        </Rows>
      </section>
    </>
  )
}

const SOURCE_OPTIONS: { value: MusicSource; label: string }[] = [
  { value: 'windows', label: 'Windows' },
  { value: 'spotify', label: 'Spotify' }
]
const SPOTIFY_DASHBOARD = 'https://developer.spotify.com/dashboard'

export function MusicSection({ value }: { value: SettingsView['music'] }): JSX.Element {
  const t = useTheme()
  const [source, setSource] = useState<MusicSource>(value.source)
  const [connected, setConnected] = useState(value.spotifyConnected)
  const [needsReconnect, setNeedsReconnect] = useState(value.spotifyNeedsReconnect)
  const [clientId, setClientId] = useState(value.spotifyClientId ?? '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => { setSource(value.source); setConnected(value.spotifyConnected); setNeedsReconnect(value.spotifyNeedsReconnect) }, [value.source, value.spotifyConnected, value.spotifyNeedsReconnect])

  const pick = (s: MusicSource): void => {
    setSource(s)
    setMsg(null)
    if (s === 'windows' || connected) void api().setMusicSource(s)
  }
  const connect = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    setMsg({ ok: true, text: 'Abrimos o Spotify no navegador. Aceita lá e volta aqui.' })
    try {
      const r = await api().connectSpotify(clientId.trim())
      if (r.ok) { setConnected(true); setNeedsReconnect(false); setSource('spotify'); setMsg({ ok: true, text: 'Spotify ligado. A ilha passa a mostrar a tua conta e as tuas playlists.' }) }
      else setMsg({ ok: false, text: r.error ?? 'Não foi possível ligar ao Spotify.' })
    } catch {
      setMsg({ ok: false, text: 'Não foi possível ligar ao Spotify.' })
    }
    setBusy(false)
  }
  const disconnect = (): void => {
    void api().disconnectSpotify()
    setConnected(false)
    setSource('windows')
    setMsg({ ok: true, text: 'Spotify desligado. A ilha volta à música do Windows.' })
  }
  const btn = { height: 34, padding: '0 14px', borderRadius: rad(12), font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' } as const
  const code = { padding: '1px 6px', borderRadius: rad(6), background: t.fill, fontSize: 12, userSelect: 'all' } as const
  return (
    <section id="musica" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Música</SectionTitle>
      <Rows>
        <Row
          title="Fonte" help={source === 'windows' ? 'O que estiver a tocar no Windows: Spotify, YouTube no navegador, Apple Music e outras. Não precisa de conta.' : 'A tua conta Spotify, com as playlists e a pesquisa na ilha da música.'}
        >
          <Segmented label="Fonte da música" value={source} onChange={pick} options={SOURCE_OPTIONS} />
        </Row>
        {(source === 'spotify' || msg) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 18 }}>
        {source === 'spotify' && (connected ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span data-testid="spotify-status" style={{ fontSize: 14, color: t.green, fontWeight: 600 }}>Conta Spotify ligada</span>
            <button type="button" className="ag-btn" onClick={disconnect} style={{ ...btn, border: 0, background: 'transparent', color: t.accentText }}>Desligar</button>
            {needsReconnect && (
              <div style={{ flexBasis: '100%', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, color: t.sub, lineHeight: 1.5, flex: '1 1 320px' }}>
                  Para escolheres playlists na ilha da música, o Spotify tem de te pedir uma permissão nova: ler as tuas playlists, incluindo as privadas e as partilhadas.
                </span>
                <button type="button" className="ag-btn" disabled={busy || !clientId.trim()} onClick={() => void connect()}
                  style={{ ...btn, border: 0, background: t.accentBtn, color: t.onAccent, opacity: busy || !clientId.trim() ? 0.6 : 1 }}>
                  {busy ? 'À espera do Spotify…' : 'Ligar outra vez'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, lineHeight: 1.7, color: t.text }}>
              <li>Cria uma app em <a href={SPOTIFY_DASHBOARD} target="_blank" rel="noreferrer" style={{ color: t.accentText }}>developer.spotify.com/dashboard</a> (o nome não importa).</li>
              <li>Em Redirect URIs, junta <code style={code}>{value.redirectUri}</code> e marca Web API.</li>
              <li>Copia o Client ID da app e cola-o aqui.</li>
            </ol>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                aria-label="Client ID do Spotify" value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="Client ID (32 letras e números)" spellCheck={false}
                style={{ flex: '1 1 260px', height: 34, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 }}
              />
              <button type="button" className="ag-btn" disabled={busy || clientId.trim() === ''} onClick={() => void connect()}
                style={{ ...btn, border: 0, background: t.accentBtn, color: t.onAccent, opacity: busy || clientId.trim() === '' ? 0.6 : 1 }}>
                {busy ? 'À espera do Spotify…' : 'Ligar ao Spotify'}
              </button>
            </div>
            <span style={{ fontSize: 12, color: t.sub, lineHeight: 1.5 }}>
              O Spotify só deixa ligar contas Premium, e a tua conta tem de estar na lista de utilizadores da app (User Management). O acesso fica guardado e cifrado só neste PC.
            </span>
          </div>
        ))}
        {msg && <span role={msg.ok ? 'status' : 'alert'} style={{ fontSize: 13, color: msg.ok ? t.sub : t.warn }}>{msg.text}</span>}
        </div>
        )}
      </Rows>
    </section>
  )
}

export function UpdatesSection({ appVersion }: { appVersion?: string | null }): JSX.Element {
  const t = useTheme()
  const [check, setCheck] = useState<CheckUi>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  const busy = check?.status === 'checking'

  async function run(): Promise<void> {
    if (busy) return
    setCheck({ status: 'checking' })
    let r: ManualCheck
    try {
      r = await api().checkForUpdates()
    } catch {
      r = { status: 'error' }
    }
    if (alive.current) setCheck(r)
  }

  let message: ReactNode = null
  if (check) {
    switch (check.status) {
      case 'checking':
        message = 'A procurar…'
        break
      case 'latest':
        message = 'Já tens a versão mais recente.'
        break
      case 'downloading':
        message = `Encontrei a versão ${check.version}. Está a descarregar, e a app fecha e volta a abrir sozinha para a instalar quando acabar.`
        break
      case 'installing':
        message = `A instalar a versão ${check.version}. A app fecha e volta a abrir sozinha.`
        break
      case 'unavailable':
        message = check.reason === 'portable'
          ? <>A versão Portátil não se atualiza sozinha. Descarrega a nova em <a href={RELEASES_URL} target="_blank" rel="noreferrer" style={{ color: t.accentText }}>github.com › Releases</a>, ou instala o Setup para passares a receber as atualizações automaticamente.</>
          : 'As atualizações só funcionam na app instalada.'
        break
      case 'error':
        message = check.reason === 'a-publicar'
          ? 'Há uma versão nova a ser publicada neste momento. Tenta outra vez daqui a uns minutos.'
          : 'Não foi possível verificar. Confirma a ligação à internet e tenta outra vez.'
        break
    }
  }

  return (
    <section id="atualizacoes" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Atualizações</SectionTitle>
      <Rows>
        <Row
          title={`Ourox ${appVersion ? `versão ${appVersion}` : '(versão de desenvolvimento)'}`}
          below={message && <p role="status" style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: t.text }}>{message}</p>}
        >
          <button type="button" disabled={busy} onClick={() => void run()} className="ag-btn" style={{ ...rowButton(t), cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.6 : 1 }}>
            {busy ? 'A procurar…' : 'Procurar atualizações'}
          </button>
        </Row>
      </Rows>
    </section>
  )
}

const DISCORD_TOGGLES: { key: keyof DiscordSettings; label: string; help: string }[] = [
  { key: 'presence', label: 'Mostrar o meu jogo no Discord', help: 'Os teus amigos veem no Discord o jogo que tens aberto e as conquistas.' },
  { key: 'shareProfile', label: 'Partilhar o meu perfil Ourox com amigos', help: 'Nível, título, vitrine, números e jogo atual. Só os teus amigos do Discord o veem. Desligado, o perfil sai do servidor.' },
  { key: 'notifyMessages', label: 'Avisar quando chega uma mensagem', help: 'Mensagens dos amigos do Discord.' },
  { key: 'reactions', label: 'Mostrar as reações dos amigos', help: 'Quando um amigo te manda um coração, uma moeda ou um susto, rebenta no teu ecrã com o nome de quem o mandou.' }
]

/** Definições › Discord: conta e os interruptores; para o dono, também os códigos. */
export function DiscordSection(): JSX.Element | null {
  const { data } = useData((a) => a.getDiscord(), [])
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
  return (
    <>
    <section id="discord" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Discord</SectionTitle>
      <Rows>
        <div style={{ padding: '14px 18px' }}><DiscordConnect view={data} /></div>
        {DISCORD_TOGGLES.map((x) => <SwitchRow key={x.key} title={x.label} help={x.help} checked={s[x.key]} onChange={(v) => save({ [x.key]: v })} />)}
      </Rows>
    </section>
    <OwnerPanel connected={data.status === 'ligado'} />
    </>
  )
}
