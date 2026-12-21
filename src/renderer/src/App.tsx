import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AmbientPalette, Appearance } from '../../shared/api'
import { AmbientArtContext, ProfileSceneContext, type ProfileScene } from './ambient'
import { Sidebar, type ScreenName } from './components/Sidebar'
import { Friends } from './screens/Friends'
import { UpdateBanner, WhatsNew } from './components/UpdateBanner'
import { useData } from './data'
import { Achievements, type AchievementsTab } from './screens/Achievements'
import { Game } from './screens/Game'
import { Home } from './screens/Home'
import { DEFAULT_LIBRARY_FILTERS, Library, type LibraryFilters } from './screens/Library'
import { Profile } from './screens/Profile'
import { Settings, type SettingsTab } from './screens/Settings'
import { Discover } from './screens/Discover'
import { GLASS_CSS } from './glass'
import { DEFAULT_APPEARANCE, ThemeContext, makeTheme, withAccent } from './theme'
import { PlatformLabelContext } from './components/PlatformLabel'
import { TitleBar } from './components/TitleBar'
import { api } from './data'
import { LaunchProvider } from './launch'
import { BigPicture, ControllerPrompt } from './bigpicture/BigPicture'
import { usePads, type PadEvent } from './gamepad'
import { glyphsFor, type PadKind } from '../../shared/gamepad'

/** #RRGGBB → rgba com transparência, para o véu sobre a arte do jogo */
const veil = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

const BACK_LABELS: Record<ScreenName, string> = {
  home: 'Início', library: 'Biblioteca', game: 'Biblioteca', achievements: 'Conquistas', discover: 'Loja', friends: 'Amigos', profile: 'Perfil', settings: 'Definições'
}

export function App(): JSX.Element {
  const [screen, setScreen] = useState<ScreenName>('home')
  const scroller = useRef<HTMLDivElement>(null)
  const [gameId, setGameId] = useState<number | null>(null)
  const [achTab, setAchTab] = useState<AchievementsTab>('todas')
  /** separador das Conquistas à vista agora (muda sem voltar a montar o ecrã) */
  const achTabNow = useRef<AchievementsTab>('todas')
  const [libFilters, setLibFilters] = useState<LibraryFilters>(DEFAULT_LIBRARY_FILTERS)
  // de onde se abriu a página do jogo, para "voltar" ir para lá, no mesmo sítio da lista
  const [gameFrom, setGameFrom] = useState<ScreenName>('library')
  const screenRef = useRef<ScreenName>('home')
  screenRef.current = screen
  const scrollMemo = useRef<Partial<Record<ScreenName, number>>>({})
  const restoreTo = useRef<number | null>(null)
  const [override, setOverride] = useState<Appearance | null>(null)

  const settings = useData((a) => a.getSettings(), [])
  const profile = useData((a) => a.getProfile(), [])
  const appearance: Appearance = override ?? settings.data?.appearance ?? DEFAULT_APPEARANCE

  // cores do jogo: arte do jogo em destaque (o Início e a página do jogo dizem qual) e o acento tirado dela
  const [art, setArt] = useState<string | null>(null)
  const [palette, setPalette] = useState<AmbientPalette | null>(null)
  const ambientOn = appearance.colors !== 'app'
  useEffect(() => {
    if (!ambientOn || !art) return
    let live = true
    // fica com o acento anterior até chegar o novo, para não piscar
    void api().getArtPalette(art).then((p) => { if (live) setPalette(p) }).catch(() => undefined)
    return () => { live = false }
  }, [art, ambientOn])
  // o perfil pode ter fundo, cor e barra lateral próprios (só enquanto está aberto)
  const [sceneRaw, setScene] = useState<ProfileScene | null>(null)
  const scene = screen === 'profile' ? sceneRaw : null
  const baseTheme = makeTheme(appearance, ambientOn ? palette : null)
  const theme = scene?.accent ? withAccent(baseTheme, scene.accent) : baseTheme
  const shownArt = scene && scene.art !== undefined ? scene.art : ambientOn ? art : null
  const artBlur = scene?.blur ?? 64
  useEffect(() => { if (settings.data) setOverride(null) }, [settings.data])
  // Big Picture (0.12.0): ecrã inteiro para a TV, pelo comando; com o rato a app fica como sempre
  const bp = settings.data?.bigPicture ?? { onController: 'perguntar' as const, switchConfirm: 'direita' as const }
  const [bigPicture, setBigPicture] = useState(false)
  const [prompt, setPrompt] = useState<PadKind | null>(null)
  const [promptAlways, setPromptAlways] = useState(false)
  const asked = useRef(false)
  const bpAction = useRef<((a: PadEvent) => void) | null>(null)
  const enterBigPicture = useCallback(() => {
    setPrompt(null)
    setBigPicture(true)
    void api().setBigPicture(true).catch(() => undefined)
  }, [])
  const exitBigPicture = useCallback(() => {
    setBigPicture(false)
    void api().setBigPicture(false).catch(() => undefined)
  }, [])
  const bpRef = useRef({ bigPicture, prompt, onController: bp.onController })
  bpRef.current = { bigPicture, prompt, onController: bp.onController }
  const answerPrompt = useCallback((yes: boolean, always: boolean) => {
    if (yes && always) void api().setBigPictureSettings({ onController: 'sempre' }).catch(() => undefined)
    if (yes) enterBigPicture()
    else setPrompt(null)
  }, [enterBigPicture])
  const promptAlwaysRef = useRef(promptAlways)
  promptAlwaysRef.current = promptAlways
  const pads = usePads({
    switchConfirm: bp.switchConfirm,
    onConnect: (kind) => {
      const st = bpRef.current
      if (st.bigPicture || asked.current) return
      asked.current = true
      if (st.onController === 'sempre') enterBigPicture()
      else if (st.onController === 'perguntar') { setPromptAlways(false); setPrompt(kind) }
    },
    // "Agora não" vale até o comando ser desligado
    onDisconnect: () => { asked.current = false; setPrompt(null) },
    onAction: (a) => {
      const st = bpRef.current
      if (st.bigPicture) { bpAction.current?.(a); return }
      if (st.prompt) {
        if (a === 'confirm') answerPrompt(true, promptAlwaysRef.current)
        else if (a === 'back') answerPrompt(false, false)
        return
      }
      if (a === 'view+menu') enterBigPicture()
    }
  })

  const changeAppearance = useCallback((a: Appearance) => {
    setOverride(a)
    void api().setAppearance(a).catch(() => setOverride(null))
  }, [])

  const openGame = useCallback((id: number) => {
    const from = screenRef.current
    if (from !== 'game') {
      setGameFrom(from)
      scrollMemo.current[from] = scroller.current?.scrollTop ?? 0
      // ao voltar, as Conquistas abrem no separador em que estavam (Backlog, por exemplo)
      if (from === 'achievements') setAchTab(achTabNow.current)
    }
    setGameId(id)
    setScreen('game')
  }, [])
  const backFromGame = useCallback(() => {
    restoreTo.current = scrollMemo.current[gameFrom] ?? 0
    setScreen(gameFrom)
  }, [gameFrom])
  const [settingsTab, setSettingsTab] = useState<SettingsTab | undefined>(undefined)
  // carregar outra vez na Loja com a Loja aberta volta ao princípio dela (fecha a página de um jogo)
  const [lojaKey, setLojaKey] = useState(0)
  const go = useCallback((s: ScreenName) => {
    if (s === 'achievements') { setAchTab('todas'); achTabNow.current = 'todas' }
    if (s === 'discover' && screenRef.current === 'discover') setLojaKey((k) => k + 1)
    setSettingsTab(undefined)
    setScreen(s)
  }, [])
  const openBacklog = useCallback(() => { setAchTab('backlog'); achTabNow.current = 'backlog'; setScreen('achievements') }, [])
  // do separador Comprar para Definições › Preços
  const openPriceSettings = useCallback(() => {
    setSettingsTab('precos')
    setScreen('settings')
    // as Definições carregam os dados primeiro: espera pela secção até 1 segundo
    let tries = 0
    const find = (): void => {
      const el = document.getElementById('precos')
      if (el) el.scrollIntoView?.({ block: 'start' })
      else if (++tries < 20) window.setTimeout(find, 50)
    }
    window.setTimeout(find, 50)
  }, [])

  // cada ecrã novo abre no topo; ao voltar de um jogo, no sítio onde estava (quando a lista já carregou)
  useEffect(() => {
    const el = scroller.current
    const target = restoreTo.current
    restoreTo.current = null
    if (!target || !el) {
      el?.scrollTo?.({ top: 0 })
      return
    }
    let tries = 0
    let timer = 0
    const tryRestore = (): void => {
      if (el.scrollHeight - el.clientHeight >= target || ++tries >= 30) el.scrollTo?.({ top: target })
      else timer = window.setTimeout(tryRestore, 50)
    }
    tryRestore()
    return () => window.clearTimeout(timer)
  }, [screen])

  useEffect(() => {
    document.body.style.margin = '0'
    document.body.style.background = theme.bg
    document.documentElement.style.colorScheme = theme.dark ? 'dark' : 'light'
  }, [theme])

  return (
    <ThemeContext.Provider value={theme}>
      <PlatformLabelContext.Provider value={appearance.platformLabels ?? 'nome'}>
      <div
        data-testid="app-root" data-theme={theme.dark ? 'dark' : 'light'} data-look={appearance.look} data-layout={appearance.layout}
        style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative', isolation: 'isolate', background: theme.wall, fontFamily: 'Inter, system-ui, sans-serif', color: theme.text }}
      >
        <style>{GLASS_CSS}</style>
        {shownArt && (
          <>
            {/* a arte do jogo, muito desfocada, por trás de toda a janela; um véu do tom escolhido por cima */}
            <div
              key={shownArt} aria-hidden="true" data-testid="ambient-art" className="ag-ambient"
              style={{ position: 'absolute', inset: -80, zIndex: -1, pointerEvents: 'none', backgroundImage: `url(${JSON.stringify(shownArt)})`, backgroundSize: 'cover', backgroundPosition: 'center', filter: `blur(${artBlur}px) saturate(140%)`, opacity: theme.dark ? 0.8 : 0.5 }}
            />
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: -1, pointerEvents: 'none', background: `linear-gradient(180deg, ${veil(theme.bg, 0.34)} 0%, ${veil(theme.bg, 0.7)} 100%)` }} />
          </>
        )}
        <AmbientArtContext.Provider value={setArt}>
        <ProfileSceneContext.Provider value={setScene}>
        <LaunchProvider>
        {bigPicture ? (
          <BigPicture actionRef={bpAction} padKind={pads.kind} padConnected={pads.connected} switchConfirm={bp.switchConfirm} solid={appearance.look === 'solido'} onExit={exitBigPicture} />
        ) : (<>
        <TitleBar
          onToggleMode={() => changeAppearance({ ...appearance, mode: appearance.mode === 'claro' ? 'escuro' : 'claro' })}
          onBigPicture={enterBigPicture} padConnected={pads.connected}
        />
        {/* só o conteúdo desliza: a barra de deslocamento começa por baixo da barra de título e dos botões da janela */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
          <div className="ag-scroll" data-testid="sidebar-scroll" style={{ flex: `0 0 ${scene?.rail ? 76 : 248}px`, display: 'flex', overflowY: 'auto', overflowX: 'hidden', transition: 'flex-basis .2s ease' }}>
            <Sidebar profile={profile.data} active={screen} onNavigate={go} compact={!!scene?.rail} />
          </div>
          <div ref={scroller} data-testid="content" className="ag-scroll" style={{ flex: 1, minWidth: 0, overflowY: 'auto', display: 'flex', alignItems: 'flex-start' }}>
          {screen === 'home' && <Home onOpenGame={openGame} onNavigate={go} onOpenBacklog={openBacklog} />}
          {screen === 'library' && <Library initial={libFilters} onFiltersChange={setLibFilters} onOpenGame={openGame} />}
          {screen === 'game' && gameId !== null && <Game id={gameId} onBack={backFromGame} backLabel={BACK_LABELS[gameFrom]} onOpenSettings={openPriceSettings} />}
          {screen === 'achievements' && <Achievements key={achTab} initialTab={achTab} onOpenGame={openGame} onTabChange={(t) => { achTabNow.current = t }} />}
          {screen === 'discover' && <Discover key={lojaKey} onOpenGame={openGame} onOpenSettings={openPriceSettings} />}
          {screen === 'friends' && <Friends />}
          {screen === 'profile' && <Profile onOpenGame={openGame} onNavigate={go} />}
          {screen === 'settings' && <Settings appearance={appearance} onAppearanceChange={changeAppearance} onBigPicture={enterBigPicture} initialTab={settingsTab} />}
          </div>
        </div>
        </>)}
        {prompt && !bigPicture && (
          <ControllerPrompt
            g={glyphsFor(prompt, bp.switchConfirm)} always={promptAlways} onAlways={setPromptAlways}
            onYes={() => answerPrompt(true, promptAlways)} onNo={() => answerPrompt(false, false)}
          />
        )}
        <UpdateBanner />
        <WhatsNew />
        </LaunchProvider>
        </ProfileSceneContext.Provider>
        </AmbientArtContext.Provider>
      </div>
      </PlatformLabelContext.Provider>
    </ThemeContext.Provider>
  )
}
