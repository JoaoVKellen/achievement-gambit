import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { TOAST_POSITIONS, type Appearance, type ColorsChoice, type LayoutChoice, type LookChoice, type ManualCheck, type ModeChoice, type PlatformLabelChoice, type MusicSource, type SettingsView, type NotificationSettings, type NotificationsView, type SteamStatus, type ToastPosition } from '../../../shared/api'
import { RefreshButton } from '../components/RefreshButton'
import { PlatformLabel, PlatformLabelContext } from '../components/PlatformLabel'
import { Panel, Screen, Segmented, PageTitle, SectionTitle } from '../components/ui'
import { api, useData } from '../data'
import { DEFAULT_APPEARANCE, useTheme } from '../theme'
import { AppStyleSettings } from './AppStyleSettings'
import { activePalette } from '../../../shared/appStyle'
import { LIBRARY_VIEWS } from '../../../shared/libraryView'
import { readLibraryView, saveLibraryView } from '../libraryViewPref'
import { PRIVATE_PROFILE_MESSAGE, SteamKeyGuide } from './SteamKeyGuide'
import { SteamFamilySection } from './SteamFamily'
import { AccountRow, AutoDetectRow } from './Accounts'
import { ImageKeySection, PriceKeysSection } from './PriceKeys'
import { Slider } from '../components/motion'
import { glass, pane, rad } from '../glass'
import { DiscordConnect } from './Friends'
import { EmulationSection } from './EmulationSettings'
import type { BigPictureSettings, ControllerChoice, DiscordSettings, SwitchConfirm } from '../../../shared/api'
import { DARK_TONES, LIGHT_TONES, type Tone } from '../../../shared/tones'
import { DEFAULT_OVERLAY_HOTKEY, hotkeyFromEvent, hotkeyLabel } from '../../../shared/hotkey'
import { DEFAULT_CHAT_HOTKEY, MIN_OPACITY, OVERLAY_WIDGETS, WIDGET_LABELS, defaultOverlayLayout, type OverlayLayout, type OverlayWidgetId } from '../../../shared/overlayLayout'
import { MAX_SOUND_BYTES, SOUND_CHOICES, SOUND_LABELS, type SoundChoice } from '../../../shared/sounds'
import { playSound } from '../sound'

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

const MODE_OPTIONS: { value: ModeChoice; label: string }[] = [
  { value: 'escuro', label: 'Escuro' },
  { value: 'claro', label: 'Claro' }
]
const COLORS_OPTIONS: { value: ColorsChoice; label: string }[] = [
  { value: 'jogo', label: 'Do jogo' },
  { value: 'app', label: 'Da app' }
]
const LOOK_OPTIONS: { value: LookChoice; label: string }[] = [
  { value: 'vidro', label: 'Vidro' },
  { value: 'solido', label: 'Sólido' }
]
const LAYOUT_OPTIONS: { value: LayoutChoice; label: string }[] = [
  { value: 'blocos', label: 'Blocos' },
  { value: 'continuo', label: 'Contínuo' }
]
const PLATFORM_LABEL_OPTIONS: { value: PlatformLabelChoice; label: string }[] = [
  { value: 'nome', label: 'Nome' },
  { value: 'ambos', label: 'Ícone e nome' },
  { value: 'icone', label: 'Só ícone' }
]

export type SettingsTab = 'geral' | 'aparencia' | 'lojas' | 'emulacao' | 'jogo' | 'musica' | 'precos'
export const SETTINGS_TABS: { key: SettingsTab; label: string }[] = [
  { key: 'geral', label: 'Geral' },
  { key: 'aparencia', label: 'Aparência' },
  { key: 'lojas', label: 'Lojas e contas' },
  { key: 'emulacao', label: 'Emulação' },
  { key: 'jogo', label: 'No jogo' },
  { key: 'musica', label: 'Música e Discord' },
  { key: 'precos', label: 'Preços e imagens' }
]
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
  // um tom é uma cor de fundo: escolher um sai do tema completo, sem mexer no resto
  const inTheme = activePalette(appearance) !== null
  const plain = appearance.custom ? { custom: { ...appearance.custom, palette: 'sempre' as const } } : {}
  const [libView, setLibView] = useState(readLibraryView)
  const [tab, setTabState] = useState<SettingsTab>(initialTab ?? lastTab)
  useEffect(() => { if (initialTab) setTabState(initialTab) }, [initialTab])
  const setTab = (k: SettingsTab): void => { lastTab = k; setTabState(k) }
  if (!data) return <Screen>{null}</Screen>
  const bad = data.steamStatus !== 'ok'
  return (
    <Screen>
      <PageTitle>Definições</PageTitle>
      <SettingsTabs value={tab} onChange={setTab} attention={bad ? ['lojas'] : []} />

      <div role="tabpanel" id="settings-panel" aria-labelledby={`settings-tab-${tab}`} style={{ display: 'flex', flexDirection: 'column', gap: t.flow ? 21 : 28 }}>
        {tab === 'geral' && (
          <>
            <BackgroundSection value={data.closeToTray} atLogin={data.openAtLogin} />
            <NotificationsSection value={data.notifications} />
            <UpdatesSection appVersion={data.appVersion} />
          </>
        )}

        {tab === 'aparencia' && (
          <>
          <AppStyleSettings appearance={appearance} change={change} />
          <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <SectionTitle>Cores e disposição</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Tema</span>
                <Segmented label="Tema" value={appearance.mode} onChange={(mode) => change({ ...appearance, mode })} options={MODE_OPTIONS} />
                <span style={{ fontSize: 12, color: t.sub }}>Também na lua/sol da barra de cima.</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Cores</span>
                <Segmented label="Cores" value={appearance.colors} onChange={(colors) => change({ ...appearance, colors })} options={COLORS_OPTIONS} />
                <span style={{ fontSize: 12, color: t.sub }}>O fundo e o acento acompanham o jogo em destaque, ou ficam fixos no tom escolhido.</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Material</span>
                <Segmented label="Material" value={appearance.look} onChange={(look) => change({ ...appearance, look })} options={LOOK_OPTIONS} />
                <span style={{ fontSize: 12, color: t.sub }}>Vidro fosco translúcido ou painéis sólidos.</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Disposição</span>
                <Segmented label="Disposição" value={appearance.layout} onChange={(layout) => change({ ...appearance, layout })} options={LAYOUT_OPTIONS} />
                <span style={{ fontSize: 12, color: t.sub }}>Painéis separados, ou tudo num só painel com linhas.</span>
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Jogos na Biblioteca</span>
                <Segmented label="Jogos na Biblioteca" value={libView} onChange={(v) => { setLibView(v); saveLibraryView(v) }} options={LIBRARY_VIEWS} />
                <span style={{ fontSize: 12, color: t.sub }}>A imagem de cada jogo na Biblioteca. Em Disco, os jogos das consolas de cartucho aparecem como cartucho.</span>
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Lojas</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                  <Segmented label="Lojas" value={appearance.platformLabels ?? 'nome'} onChange={(platformLabels) => change({ ...appearance, platformLabels })} options={PLATFORM_LABEL_OPTIONS} />
                  <PlatformLabelContext.Provider value={appearance.platformLabels ?? 'nome'}>
                    <span data-testid="platform-label-preview" aria-label="Exemplo" style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 13, color: t.sub, flexWrap: 'wrap' }}>
                      <PlatformLabel p="steam" short /><PlatformLabel p="epic" short /><PlatformLabel p="xbox" short /><PlatformLabel p="psn" short />
                    </span>
                  </PlatformLabelContext.Provider>
                </div>
                <span style={{ fontSize: 12, color: t.sub }}>Como aparecem as lojas nos filtros, nos cartões dos jogos e na página de cada jogo.</span>
              </div>
            </div>
            <div style={{ height: 4 }} />
            <ToneSwatches label="Tons do escuro" tones={DARK_TONES} value={inTheme ? '' : appearance.darkTone} onChange={(darkTone) => change({ ...appearance, darkTone, mode: 'escuro', ...plain })} />
            <ToneSwatches label="Tons do claro" tones={LIGHT_TONES} value={inTheme ? '' : appearance.lightTone} onChange={(lightTone) => change({ ...appearance, lightTone, mode: 'claro', ...plain })} />
          </section>
          </>
        )}

        {tab === 'lojas' && (
          <>
            <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <SectionTitle>Steam</SectionTitle>
              <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, ...pane(t), ...(bad ? { background: t.warnSoft } : {}) }}>
                {data.steamName && <span style={{ fontSize: 13, color: t.sub }}>Conta: {data.steamName}</span>}
                <p role={bad ? 'status' : undefined} style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: bad ? t.warn : t.text }}>
                  {STEAM_MESSAGES[data.steamStatus]}
                </p>
              </Panel>
              <div><RefreshButton /></div>
              {data.steamErrors.length > 0 && (
                <ul aria-label="Erros da última recolha" style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: t.sub, lineHeight: 1.6 }}>
                  {data.steamErrors.map((c) => <li key={c}>{STEAM_ERROR_MESSAGES[c] ?? `Erro: ${c}`}</li>)}
                </ul>
              )}
            </section>

            {data.steamFamily && <SteamFamilySection f={data.steamFamily} />}

            <section id="contas" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <SectionTitle>Contas das lojas</SectionTitle>
              <p style={{ margin: 0, fontSize: 14, color: t.sub, lineHeight: 1.5 }}>
                Liga cada loja uma vez, na página oficial dela, para veres toda a biblioteca, também os jogos não instalados. Cada loja tem o seu guia.
              </p>
              {data.accounts.map((a) => <AccountRow key={a.id} a={a} />)}
              {data.autoDetected.map((a) => <AutoDetectRow key={a.platform} a={a} />)}
            </section>

            <GameFoldersSection folders={data.gameFolders} />

            <section id="steam-key" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <SectionTitle>Chave da Steam</SectionTitle>
              <SteamKeyGuide hasKey={data.hasKey} steamName={data.steamName} />
            </section>
          </>
        )}

        {tab === 'emulacao' && <EmulationSection />}

        {tab === 'jogo' && (
          <>
            <OverlaySection hotkey={data.overlayHotkey} layout={data.overlayLayout} />
            {data.bigPicture && <BigPictureSection value={data.bigPicture} onOpen={onBigPicture} />}
          </>
        )}

        {tab === 'musica' && (
          <>
            <MusicSection value={data.music} />
            <DiscordSection />
          </>
        )}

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

/** Separadores das Definições: setas esquerda/direita, Home e End mudam de separador. */
function SettingsTabs({ value, onChange, attention }: { value: SettingsTab; onChange: (k: SettingsTab) => void; attention: SettingsTab[] }): JSX.Element {
  const t = useTheme()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const move = (e: KeyboardEvent<HTMLDivElement>): void => {
    const i = SETTINGS_TABS.findIndex((x) => x.key === value)
    const n = SETTINGS_TABS.length
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (to < 0) return
    e.preventDefault()
    onChange(SETTINGS_TABS[to].key)
    refs.current[to]?.focus()
  }
  return (
    <div role="tablist" aria-label="Partes das definições" onKeyDown={move}
      style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', gap: 4, alignSelf: 'flex-start', padding: 4, borderRadius: rad(16), ...glass(t) }}>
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
  )
}

/** Pastas onde a app procura jogos sem loja, em qualquer disco. */
export function GameFoldersSection({ folders }: { folders: { auto: string[]; custom: string[] } }): JSX.Element {
  const t = useTheme()
  const [busy, setBusy] = useState(false)
  const row = (p: string, removable: boolean): JSX.Element => (
    <li key={p} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: `1px solid ${t.sep}` }}>
      <span style={{ flex: 1, fontSize: 14, fontFamily: 'ui-monospace, Consolas, monospace' }}>{p}</span>
      {removable ? (
        <button
          type="button" aria-label={`Tirar ${p}`} onClick={() => void api().removeGameFolder(p).catch(() => undefined)}
          style={{ height: 28, padding: '0 12px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 12, cursor: 'pointer' }}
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
      <p style={{ margin: 0, fontSize: 14, color: t.sub, lineHeight: 1.5 }}>
        Os jogos das lojas aparecem em qualquer disco, porque cada launcher diz onde os instalou. Para jogos sem loja, a app procura as pastas
        Games e Jogos na raiz de cada disco (C:, D:, E:…). Se guardas jogos noutra pasta, junta-a aqui: cada subpasta com um jogo passa a aparecer na biblioteca.
      </p>
      <Panel style={{ padding: '6px 16px 12px', ...pane(t) }}>
        <ul aria-label="Pastas de jogos" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {folders.auto.map((p) => row(p, false))}
          {folders.custom.map((p) => row(p, true))}
          {folders.auto.length + folders.custom.length === 0 && (
            <li style={{ padding: '10px 0', fontSize: 13, color: t.sub }}>Ainda não há pastas de jogos sem loja.</li>
          )}
        </ul>
        <button
          type="button" className="ag-btn" disabled={busy}
          onClick={() => { setBusy(true); void api().addGameFolder().catch(() => null).finally(() => setBusy(false)) }}
          style={{ marginTop: 10, height: 36, padding: '0 16px', borderRadius: rad(999), border: 'none', background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
        >
          Juntar pasta
        </button>
      </Panel>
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
      <SectionTitle>Ao fechar</SectionTitle>
      <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10, ...pane(t) }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
          <input type="checkbox" checked={on} onChange={(e) => save(e.target.checked)} />
          Fechar a janela deixa o Ourox em segundo plano
        </label>
        <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
          Vem ligado. O ícone do Ourox fica sempre junto ao relógio e a app continua a contar as sessões, as conquistas e o atalho do overlay.
          Clica no ícone para voltar a abrir; para sair de vez, clica com o botão direito e escolhe Sair.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
          <button
            type="button" className="ag-btn"
            onClick={() => void api().showLogFile().catch(() => undefined)}
            style={{ height: 34, padding: '0 14px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
          >
            Mostrar o registo da app
          </button>
          <span style={{ fontSize: 13, color: t.sub }}>Quando um jogo não abre ou não aparece, manda-nos o ficheiro registo.txt.</span>
        </div>
        {login !== null && (
          <>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 6 }}>
              <input type="checkbox" checked={login} onChange={(e) => saveLogin(e.target.checked)} />
              Iniciar o Ourox com o Windows
            </label>
            <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
              Ao ligar o PC, o Ourox abre sozinho já em segundo plano, com o ícone junto ao relógio, para contar as sessões desde o primeiro jogo.
            </p>
          </>
        )}
      </Panel>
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
      <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14, ...pane(t) }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
          <input type="checkbox" checked={n.enabled} onChange={(e) => save({ ...n, enabled: e.target.checked })} />
          Mostrar um pop-up quando desbloqueio uma conquista
        </label>
        <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
          Aparece por cima do jogo, em janela ou em ecrã inteiro sem bordas, com o XP ganho. Nos jogos da Steam aparece enquanto jogas.
          Nas outras lojas aparece quando fechas o jogo.
        </p>
        <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap', opacity: n.enabled ? 1 : 0.5 }}>
          <div
            role="radiogroup" aria-label="Posição do pop-up"
            style={{
              position: 'relative', width: 200, height: 112, borderRadius: rad(12), boxSizing: 'border-box', padding: 8,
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span style={{ fontSize: 13 }}>Posição: <strong>{POSITION_LABELS[n.position]}</strong></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button" className="ag-btn"
                onClick={() => { setSent(true); void api().testNotification().catch(() => setSent(false)) }}
                style={{ height: 36, padding: '0 16px', borderRadius: rad(999), border: 'none', background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
              >
                Enviar notificação de teste
              </button>
              {sent && <span role="status" style={{ fontSize: 13, color: t.sub }}>Enviada. Olha para o canto escolhido.</span>}
            </div>
          </div>
        </div>
        <NotificationSound n={n} customSound={value.customSound} save={save} />
      </Panel>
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
  const btn = { height: 34, padding: '0 14px', borderRadius: rad(12), font: 'inherit', fontSize: 13, fontWeight: 600, cursor: off ? 'default' : 'pointer' } as const
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, opacity: off ? 0.5 : 1 }}>
      <span style={{ fontSize: 14, fontWeight: 600 }}>Som</span>
      <fieldset disabled={off} style={{ margin: 0, padding: 0, border: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Segmented label="Som do pop-up" value={n.sound} onChange={pick} options={SOUND_CHOICES.map((id) => ({ value: id, label: SOUND_LABELS[id] }))} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
            Volume
            <input
              type="range" min={0} max={100} step={5} value={vol} aria-label="Volume do som"
              disabled={n.sound === 'nenhum'} onChange={(e) => changeVolume(Number(e.target.value))}
              style={{ width: 160, accentColor: t.accentBtn }}
            />
            <span style={{ minWidth: 36, color: t.sub }}>{vol}%</span>
          </label>
          <button
            type="button" className="ag-btn" onClick={listen} disabled={n.sound === 'nenhum' || vol === 0 || (n.sound === 'proprio' && !customSound)}
            style={{ ...btn, border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, opacity: n.sound === 'nenhum' || vol === 0 ? 0.5 : 1 }}
          >
            Ouvir
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13 }}>
          <span>
            Ficheiro meu: <strong data-testid="custom-sound">{customSound ?? 'nenhum escolhido'}</strong>
          </span>
          <button type="button" className="ag-btn" onClick={() => fileRef.current?.click()} style={{ ...btn, border: `1px solid ${t.edge}`, background: 'transparent', color: t.text }}>
            {customSound ? 'Trocar ficheiro…' : 'Escolher ficheiro…'}
          </button>
          {customSound && (
            <button
              type="button" className="ag-btn" onClick={() => void api().setNotificationSoundFile(null).catch(() => undefined)}
              style={{ ...btn, border: 0, background: 'transparent', color: t.accentText }}
            >
              Remover
            </button>
          )}
          <input
            ref={fileRef} type="file" accept=".mp3,.wav,.ogg,audio/mpeg,audio/wav,audio/ogg" aria-label="Ficheiro de som" hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              void choose(f)
            }}
          />
        </div>
      </fieldset>
      {error && <span role="alert" style={{ fontSize: 13, color: t.warn }}>{error}</span>}
      <span style={{ fontSize: 12, color: t.sub, lineHeight: 1.5 }}>
        Bolha, Blip 8 bits, Arcada e Sino são sons retro feitos para o Ourox. Em Ficheiro meu podes usar um som teu (MP3, WAV ou OGG, até 1 MB), que fica guardado só neste PC.
      </span>
    </div>
  )
}

export const RELEASES_URL = 'https://github.com/JoaoVKellen/achievement-gambit/releases/latest'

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
      <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14, ...pane(t) }}>
        <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
          Ecrã inteiro para a TV, tudo pelo comando (Xbox, PlayStation ou Switch). Com o rato e o teclado a app fica como sempre.
          No comando, View + Menu juntos abrem o Big Picture.
        </p>
        <Segmented label="Ao ligar um comando" value={v.onController} onChange={(onController) => save({ onController })} options={CONTROLLER_OPTIONS} />
        <Segmented label="Confirmar na Switch" value={v.switchConfirm} onChange={(switchConfirm) => save({ switchConfirm })} options={SWITCH_OPTIONS} />
        {onOpen && (
          <div>
            <button type="button" className="ag-btn" onClick={onOpen}
              style={{ ...glass(t, true), height: 34, padding: '0 14px', borderRadius: rad(12), font: 'inherit', fontSize: 13, fontWeight: 600, color: t.text, cursor: 'pointer' }}>
              Abrir o Big Picture
            </button>
          </div>
        )}
      </Panel>
    </section>
  )
}

/** Carregar nas teclas para escolher um atalho global (overlay, chat). */
function HotkeyField({ label, value, fallback, buttonLabel, testId, onSave }: {
  label: string; value: string; fallback: string; buttonLabel?: string; testId?: string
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
  const keyCap = { display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: rad(8), background: t.fill, border: `1px solid ${t.edge}`, fontWeight: 700, fontSize: 14 } as const
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
        <span data-testid={testId} style={keyCap}>{hotkeyLabel(current)}</span>
        <button
          type="button" className="ag-btn" aria-pressed={listening} aria-label={buttonLabel}
          onClick={() => { setListening((l) => !l); setMsg(null) }} onKeyDown={onKeyDown}
          // ao sair do botão (clique noutro sítio, Tab) deixa de esperar pelas teclas
          onBlur={() => setListening(false)}
          style={{ ...glass(t, true), height: 34, padding: '0 14px', borderRadius: rad(12), font: 'inherit', fontSize: 13, fontWeight: 600, color: listening ? t.accentText : t.text, cursor: 'pointer' }}
        >
          {listening ? 'Carrega nas teclas… (Esc cancela)' : 'Mudar atalho'}
        </button>
        {current !== fallback && (
          <button type="button" className="ag-btn" onClick={() => save(fallback)}
            style={{ height: 34, padding: '0 12px', borderRadius: rad(12), border: 0, background: 'transparent', font: 'inherit', fontSize: 13, color: t.accentText, cursor: 'pointer' }}>
            Repor {hotkeyLabel(fallback)}
          </button>
        )}
      </div>
      {msg && <span role={msg.kind === 'erro' ? 'alert' : 'status'} style={{ fontSize: 13, color: msg.kind === 'erro' ? t.warn : msg.kind === 'ok' ? t.green : t.sub }}>{msg.text}</span>}
    </div>
  )
}

/**
 * Overlay (proposta v13): o atalho do quick overlay, o que aparece nele, o que fica fixo por cima do
 * jogo, a opacidade dos fixos e o chat do Discord.
 */
export function OverlaySection({ hotkey, layout }: { hotkey: string; layout?: OverlayLayout }): JSX.Element {
  const t = useTheme()
  const [l, setL] = useState<OverlayLayout>(layout ?? defaultOverlayLayout())
  useEffect(() => { if (layout) setL(layout) }, [layout])
  const save = (next: OverlayLayout): void => {
    setL(next)
    void api().setOverlayLayout(next).then(setL).catch(() => setL(l))
  }
  const setWidget = (id: OverlayWidgetId, p: Partial<OverlayLayout['widgets'][OverlayWidgetId]>): void =>
    save({ ...l, widgets: { ...l.widgets, [id]: { ...l.widgets[id], ...p } } })
  const sub = { margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 } as const
  const check = { display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, cursor: 'pointer' } as const
  const cell = { padding: '8px 10px', fontSize: 14, textAlign: 'left' } as const
  return (
    <section id="overlay" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Overlay</SectionTitle>
      <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16, ...pane(t) }}>
        <p style={sub}>
          Escolhe o que aparece no quick overlay e o que fica sempre por cima do jogo. Os widgets fixos não apanham os cliques, por isso não atrapalham o jogo.
          Funciona em jogos em janela ou em ecrã inteiro sem bordas.
        </p>
        <HotkeyField label="Abrir o overlay" value={hotkey} fallback={DEFAULT_OVERLAY_HOTKEY} testId="overlay-hotkey" onSave={(a) => api().setOverlayHotkey(a)} />

        <table style={{ borderCollapse: 'collapse', width: '100%', maxWidth: 560 }}>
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
                  <input type="checkbox" aria-label={`${WIDGET_LABELS[id]} no overlay`} checked={l.widgets[id].overlay} onChange={(e) => setWidget(id, { overlay: e.target.checked })} />
                </td>
                <td style={cell}>
                  <input type="checkbox" aria-label={`${WIDGET_LABELS[id]} fixo no jogo`} checked={l.widgets[id].pinned} onChange={(e) => setWidget(id, { pinned: e.target.checked })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" className="ag-btn" onClick={() => void api().arrangeOverlay()}
            style={{ ...glass(t, true), height: 34, padding: '0 14px', borderRadius: rad(12), font: 'inherit', fontSize: 13, fontWeight: 600, color: t.text, cursor: 'pointer' }}>
            Arrumar widgets
          </button>
          <span style={{ fontSize: 13, color: t.sub }}>Abre o overlay para arrastares cada widget para onde quiseres.</span>
        </div>
        <label style={check}>
          <input type="checkbox" checked={l.island} onChange={(e) => save({ ...l, island: e.target.checked })} />
          Ilha no jogo
        </label>
        <p style={sub}>
          Uma pílula com a nota musical fica por cima do jogo, no sítio do widget da música. Cresce para mostrar conquistas, mensagens do Discord e a música que começa.
          Desligada, as conquistas aparecem no pop-up do canto.
        </p>
        <label style={check}>
          <input type="checkbox" checked={l.followLight} onChange={(e) => save({ ...l, followLight: e.target.checked })} />
          Seguir a luz do jogo
        </label>
        <p style={sub}>
          O vidro fica claro ou escuro conforme o que está no ecrã. A app reduz o ecrã a 32 por 18 pontos, só na memória: nada é guardado nem enviado.
          Desligado, usa as cores da capa do jogo.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Widgets fixos no jogo</span>
          <label style={{ ...check, cursor: 'default' }}>
            <span style={{ minWidth: 80 }}>Opacidade</span>
            <input type="range" min={MIN_OPACITY} max={100} step={5} value={l.opacity} aria-label="Opacidade dos widgets fixos"
              onChange={(e) => setL({ ...l, opacity: Number(e.target.value) })}
              onPointerUp={() => save(l)} onKeyUp={() => save(l)} onBlur={() => save(l)} />
            <span style={{ fontSize: 13, color: t.sub, minWidth: 40 }}>{l.opacity}%</span>
          </label>
          <label style={check}>
            <input type="checkbox" checked={l.onlyNews} onChange={(e) => save({ ...l, onlyNews: e.target.checked })} />
            Só aparecem quando há novidades (mensagem nova ou música nova)
          </label>
          <label style={check}>
            <input type="checkbox" checked={l.collapse} onChange={(e) => save({ ...l, collapse: e.target.checked })} />
            Encolher os fixos e abrir ao passar o rato
          </label>
          <p style={sub}>
            Encolhidos ficam só com o essencial. Passa o rato por cima para abrir e usar os botões; o traço no canto minimiza para uma lingueta na borda do ecrã.
            Nos jogos que escondem o rato (como os de tiros), usa o atalho do overlay.
          </p>
          {l.minimized.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13 }}>Minimizados: {l.minimized.map((id) => WIDGET_LABELS[id]).join(', ')}</span>
              <button type="button" className="ag-btn" onClick={() => save({ ...l, minimized: [] })}
                style={{ ...glass(t, true), height: 30, padding: '0 12px', borderRadius: rad(12), font: 'inherit', fontSize: 13, fontWeight: 600, color: t.text, cursor: 'pointer' }}>
                Mostrar todos
              </button>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Chat do Discord</span>
          <label style={check}>
            <input type="checkbox" checked={l.chatToasts} onChange={(e) => save({ ...l, chatToasts: e.target.checked })} />
            Mostrar mensagens novas por cima do jogo durante uns segundos
          </label>
          <HotkeyField label="Escrever no chat" value={l.chatHotkey} fallback={DEFAULT_CHAT_HOTKEY} buttonLabel="Mudar atalho do chat" testId="chat-hotkey"
            onSave={async (a) => {
              const r = await api().setChatHotkey(a)
              setL((cur) => ({ ...cur, chatHotkey: r.hotkey }))
              return r
            }} />
          <p style={sub}>Abre só a caixa do chat por cima do jogo. Enter envia e Esc volta ao jogo. O Ourox só envia o que escreveres.</p>
        </div>
      </Panel>
    </section>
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
      <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12, ...pane(t) }}>
        <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
          A ilha da barra de cima e o quick overlay mostram a música que está a tocar e deixam pausar e mudar de faixa.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Fonte</span>
          <div><Segmented label="Fonte da música" value={source} onChange={pick} options={SOURCE_OPTIONS} /></div>
        </div>
        {source === 'windows' && (
          <span style={{ fontSize: 12, color: t.sub }}>Lê o que estiver a tocar no Windows: Spotify, YouTube no navegador, Apple Music e outras. Não precisa de conta.</span>
        )}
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
      </Panel>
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
      <p style={{ margin: 0, fontSize: 14, color: t.sub }}>
        Ourox {appVersion ? `versão ${appVersion}` : '(versão de desenvolvimento)'}
      </p>
      <div>
        <button
          type="button" disabled={busy} onClick={() => void run()} className="ag-chip"
          style={{ height: 40, padding: '0 18px', borderRadius: rad(999), ...glass(t), color: t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.6 : 1 }}
        >
          {busy ? 'A procurar…' : 'Procurar atualizações'}
        </button>
      </div>
      {message && <p role="status" style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: t.text }}>{message}</p>}
    </section>
  )
}

/** Escolha do tom: cada amostra mostra o fundo, a barra lateral e um cartão desse tom. */
function ToneSwatches({ label, tones, value, onChange }: { label: string; tones: readonly Tone[]; value: string; onChange: (key: string) => void }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span style={{ fontSize: 13, fontWeight: 600 }}>{label}</span>
      <div role="radiogroup" aria-label={label} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))', gap: 12 }}>
        {tones.map((x) => {
          const on = x.key === value
          return (
            <button
              key={x.key} type="button" role="radio" aria-checked={on} aria-label={`${label}: ${x.name}`} onClick={() => onChange(x.key)}
              style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 0, border: 0, background: 'transparent', color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
            >
              <span aria-hidden style={{ display: 'flex', height: 56, borderRadius: rad(12), overflow: 'hidden', background: x.bg, outline: on ? `2px solid ${t.ring}` : `1px solid ${t.sep}`, outlineOffset: on ? 2 : 0 }}>
                <span style={{ width: '28%', background: x.side }} />
                <span style={{ flex: 1, display: 'flex', alignItems: 'center', padding: '0 10px' }}>
                  <span style={{ flex: 1, height: 24, borderRadius: rad(6), background: x.surface, boxShadow: `inset 0 0 0 1px ${x.field}` }} />
                </span>
              </span>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{x.name}</span>
              <span style={{ fontSize: 12, color: t.sub }}>{x.bg}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

const DISCORD_TOGGLES: { key: keyof DiscordSettings; label: string; help: string }[] = [
  { key: 'presence', label: 'Mostrar o meu jogo no Discord', help: 'Os teus amigos veem no Discord o jogo que tens aberto e as conquistas.' },
  { key: 'shareProfile', label: 'Partilhar o meu perfil Ourox com amigos', help: 'Nível, título, vitrine, números e jogo atual. Só os teus amigos do Discord o veem. Desligado, o perfil sai do servidor.' },
  { key: 'notifyMessages', label: 'Avisar quando chega uma mensagem', help: 'Mensagens dos amigos do Discord.' }
]

/** Definições › Discord: conta e os três interruptores. */
export function DiscordSection(): JSX.Element | null {
  const t = useTheme()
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
    <section id="discord" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Discord</SectionTitle>
      <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14, ...pane(t) }}>
        <DiscordConnect view={data} />
        {DISCORD_TOGGLES.map((x) => (
          <div key={x.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
              <input type="checkbox" checked={s[x.key]} onChange={(e) => save({ [x.key]: e.target.checked })} />
              {x.label}
            </label>
            <p style={{ margin: '0 0 0 26px', fontSize: 13, color: t.sub, lineHeight: 1.5 }}>{x.help}</p>
          </div>
        ))}
      </Panel>
    </section>
  )
}
