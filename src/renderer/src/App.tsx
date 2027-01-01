import type { StoreGameOpen } from './screens/StoreGame'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Appearance } from '../../shared/api'
import type { ProfileScene } from './ambient'
import { LookLayers, LookProvider, rootProps, useLook } from './themeArea'
import { SKIN_CSS } from './skins'
import { CONSOLE_CSS } from './consolas/css'
import { PALCO_CSS } from './palcos/css'
import { CASE_CSS } from './caixas/css'
import { forgetGrown } from './components/growing'
import { SKIN_MENU_WIDTH, SkinMenu, TASKBAR, Taskbar, isLowMenu, isRightMenu, isTopMenu, placedMenu } from './components/SkinMenu'
import { pedirArte, useArte } from './urso/arte'
import { URSO_CSS } from './urso/css'
import { UrsoVivo } from './urso/UrsoScreens'
import { applyTheme, flipLight, readBoot, styleOf, type SkinMenu as SkinMenuKey } from '../../shared/appStyle'
import { DOCK_SPACE, Dock, Sidebar, type ScreenName } from './components/Sidebar'
import { Friends } from './screens/Friends'
import { UpdateBanner, WhatsNew } from './components/UpdateBanner'
import { GENERAL_ONLY, gameKey, libraryKey, prefetch, useData } from './data'
import { changeScreen, visibleArt } from './transition'
import { Achievements, type AchievementsTab } from './screens/Achievements'
import { Game } from './screens/Game'
import { Home } from './screens/Home'
import { DEFAULT_LIBRARY_FILTERS, Library, libraryQuery, type LibraryFilters } from './screens/Library'
import { Profile } from './screens/Profile'
import { Settings } from './screens/Settings'
import { prepareSetting, revealSetting, settingEntry, type SettingsTab } from './settingsIndex'
import { Discover } from './screens/Discover'
import { GLASS_CSS } from './glass'
import { DEFAULT_APPEARANCE } from './theme'
import { PlatformLabelContext } from './components/PlatformLabel'
import { TitleBar } from './components/TitleBar'
import { ReactionBurst } from './components/ReactionBurst'
import { SessionRecap } from './components/SessionRecap'
import { api } from './data'
import { LaunchProvider } from './launch'
import { stagePad } from './components/LaunchStage'
import { Boot, bootPad } from './arranque/Boot'
import { BP_IN_MS, BP_OUT_MS, BigPicture, ControllerPrompt } from './bigpicture/BigPicture'
import { heroOrigin, type OriginRect } from './origin'
import { canMove } from './components/motion'
import { usePads, type PadEvent } from './gamepad'
import { loginShown } from './bigpicture/BpStores'
import { PAD_WINDOW_CSS, PadContext, padWindow } from './bigpicture/padWindow'
import { glyphsFor, type PadKind } from '../../shared/gamepad'

const BACK_LABELS: Record<ScreenName, string> = {
  home: 'Início', library: 'Biblioteca', game: 'Biblioteca', achievements: 'Conquistas', discover: 'Loja', friends: 'Amigos', profile: 'Perfil', settings: 'Definições'
}

/** Steam Deck, Modo de Jogo (?deck=1 no endereço da janela) */
/** o Windows abriu a app ao ligar o PC, com a opção de ir logo para o Big Picture (Definições › Windows) */
const startsBig = (): boolean => new URLSearchParams(window.location.search).get('grande') === '1'
const GAME_MODE = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('deck') === '1'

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
  /** o arranque do tema, por cima de tudo enquanto a app lê os dados */
  const [boot, setBoot] = useState(() => readBoot(window.location.search))
  /** enquanto o arranque tapa tudo, o fundo não se desenha; quando ele começa a sair, continua a cena dele */
  const [covered, setCovered] = useState(boot !== null)

  const settings = useData((a) => a.getSettings(), [], 'settings', GENERAL_ONLY)
  const profile = useData((a) => a.getProfile(), [], 'profile', GENERAL_ONLY)
  const chosen: Appearance = override ?? settings.data?.appearance ?? DEFAULT_APPEARANCE
  const river = styleOf(chosen).palette === 'urso'
  const arte = useArte(river)
  // um tema de uma conta só, aberto noutra (ou antes de a arte descer): fica o Ourox
  const appearance = useMemo(() => (river && arte === null ? applyTheme(chosen, 'sempre') : chosen), [chosen, river, arte])
  // o Discord ligou-se agora: já pode haver arte para ir buscar
  useEffect(() => (river && arte === null ? api().onDataChanged((about) => { if (!about || about.includes('discord')) pedirArte() }) : undefined), [river, arte])

  // o meu perfil pode ter fundo, cor e barra lateral próprios (só enquanto está aberto); o de um amigo tem a sua própria área (FriendLook)
  const [sceneRaw, setScene] = useState<ProfileScene | null>(null)
  const scene = screen === 'profile' ? sceneRaw : null
  // cores do jogo: arte do jogo em destaque (o Início e a página do jogo dizem qual) e o acento tirado dela
  const look = useLook(appearance, scene)
  const { style, theme } = look
  /** menu de um dos temas que mudam a disposição; null nos três de sempre */
  const skinMenu: SkinMenuKey | null = style.menu === 'lado' || style.menu === 'icones' || style.menu === 'baixo' ? null : style.menu
  const rail = !!scene?.rail || style.menu === 'icones'
  useEffect(() => { if (settings.data) setOverride(null) }, [settings.data])
  // Big Picture (0.12.0): ecrã inteiro para a TV, pelo comando; com o rato a app fica como sempre
  const bp = settings.data?.bigPicture ?? { onController: 'perguntar' as const, switchConfirm: 'direita' as const, theme: 'ourox' as const, tint: null, sounds: true, bigText: false, color: 0 }
  const [bigPicture, setBigPicture] = useState(false)
  /** a entrar ou a sair: os dois modos estão desenhados, para um crescer ou desaparecer por cima do outro */
  const [bpMoving, setBpMoving] = useState(false)
  const bpTimer = useRef(0)
  const bpFrom = useRef<OriginRect | null>(null)
  const moveBp = useCallback((on: boolean, ms: number) => {
    window.clearTimeout(bpTimer.current)
    if (canMove()) {
      setBpMoving(true)
      bpTimer.current = window.setTimeout(() => setBpMoving(false), ms)
    }
    setBigPicture(on)
  }, [])
  useEffect(() => () => window.clearTimeout(bpTimer.current), [])
  const [prompt, setPrompt] = useState<PadKind | null>(null)
  const [promptAlways, setPromptAlways] = useState(false)
  const asked = useRef(false)
  const bpAction = useRef<((a: PadEvent) => void) | null>(null)
  const enterBigPicture = useCallback(() => {
    setPrompt(null)
    bpFrom.current = heroOrigin()
    moveBp(true, BP_IN_MS + 80)
    void api().setBigPicture(true).catch(() => undefined)
  }, [moveBp])
  const exitBigPicture = useCallback(() => {
    moveBp(false, BP_OUT_MS)
    void api().setBigPicture(false).catch(() => undefined)
  }, [moveBp])
  const bpRef = useRef({ bigPicture, prompt, onController: bp.onController })
  bpRef.current = { bigPicture, prompt, onController: bp.onController }
  const answerPrompt = useCallback((yes: boolean, always: boolean) => {
    if (yes && always) void api().setBigPictureSettings({ onController: 'sempre' }).catch(() => undefined)
    if (yes) enterBigPicture()
    else setPrompt(null)
  }, [enterBigPicture])
  const promptAlwaysRef = useRef(promptAlways)
  promptAlwaysRef.current = promptAlways
  // Steam Deck, Modo de Jogo, ou ao ligar o PC: a app abre logo no Big Picture
  useEffect(() => { if (GAME_MODE || startsBig()) { asked.current = true; enterBigPicture() } }, [enterBigPicture])
  const pads = usePads({
    // com o jogo (ou outra janela) à frente, os botões são dele
    paused: () => !document.hasFocus() && !loginShown.current,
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
      if (bootPad.current) { bootPad.current(); return }
      if (stagePad.current) { stagePad.current(a); return }
      const st = bpRef.current
      if (st.bigPicture) { if (!padWindow(a)) bpAction.current?.(a); return }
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

  const libFiltersRef = useRef(libFilters)
  libFiltersRef.current = libFilters
  /** Lê o que o ecrã precisa antes de o mostrar, para não abrir vazio. */
  const prepare = useCallback((s: ScreenName, game?: number): Promise<unknown> => {
    switch (s) {
      case 'home': return prefetch('home', (a) => a.getHome())
      case 'library': {
        const q = libraryQuery(libFiltersRef.current)
        return prefetch(libraryKey(q), (a) => a.getLibrary(q))
      }
      case 'game': return game === undefined ? Promise.resolve() : prefetch(gameKey(game), (a) => a.getGame(game))
      case 'achievements': return achTabNow.current === 'backlog' ? prefetch('backlog', (a) => a.getBacklog()) : prefetch('achievements', (a) => a.getAllAchievements({}))
      case 'discover': return prefetch('discover', (a) => a.getDiscover())
      case 'friends': return prefetch('discord', (a) => a.getDiscord())
      case 'profile': return Promise.all([prefetch('profile', (a) => a.getProfile()), prefetch('profilePage', (a) => a.getProfilePage())])
      // as Definições guardam em campos próprios o valor com que abrem: têm de abrir com o de agora
      case 'settings': return prefetch('settings', (a) => a.getSettings(), true)
    }
  }, [])
  const navSeq = useRef(0)
  /** Muda de ecrã com os dados já lidos e o antigo a fundir no novo; game: o jogo que se abre ou fecha. */
  const show = useCallback((s: ScreenName, update: () => void, game: number | null = null) => {
    const n = ++navSeq.current
    void prepare(s, s === 'game' && game !== null ? game : undefined).then(() => {
      // entretanto carregou-se noutro sítio: vale o último
      if (n === navSeq.current) changeScreen(update, scroller.current, game)
    })
  }, [prepare])

  const openGame = useCallback((id: number) => {
    show('game', () => {
      const from = screenRef.current
      if (from !== 'game') {
        const el = scroller.current
        setGameFrom(from)
        scrollMemo.current[from] = el?.scrollTop ?? 0
        // altura real dos cartões (sem a moldura): ao voltar, os que ainda não foram desenhados contam com ela e a lista fica no mesmo sítio
        const h = visibleArt(el, id)?.closest<HTMLElement>('.ag-card')?.clientHeight
        if (h) el?.style.setProperty('--ag-card-h', `${h}px`)
        // ao voltar, as Conquistas abrem no separador em que estavam (Backlog, por exemplo)
        if (from === 'achievements') setAchTab(achTabNow.current)
      }
      setGameId(id)
      setScreen('game')
    }, id)
  }, [show])
  const backFromGame = useCallback(() => {
    show(gameFrom, () => {
      restoreTo.current = scrollMemo.current[gameFrom] ?? 0
      setScreen(gameFrom)
    }, gameId)
  }, [gameFrom, gameId, show])
  // Esc, Alt+seta esquerda e o botão lateral do rato, na página do jogo, voltam atrás, a não ser que haja um painel aberto (é ele que fecha) ou se esteja a escrever
  useEffect(() => {
    if (screen !== 'game' || bigPicture || prompt) return
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.key === 'Escape' || (e.key === 'ArrowLeft' && e.altKey)) || e.repeat || e.defaultPrevented || document.fullscreenElement) return
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return
      if (document.querySelector('[role="dialog"], [role="menu"]')) return
      backFromGame()
    }
    const onMouse = (e: MouseEvent): void => {
      if (e.button !== 3 || document.fullscreenElement || document.querySelector('[role="dialog"], [role="menu"]')) return
      e.preventDefault()
      backFromGame()
    }
    // na captura: corre antes de o painel aberto ouvir o Esc e desaparecer
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('mouseup', onMouse)
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('mouseup', onMouse) }
  }, [screen, bigPicture, prompt, backFromGame])
  const [settingsTab, setSettingsTab] = useState<SettingsTab | undefined>(undefined)
  const [settingsVisit, setSettingsVisit] = useState(0)
  // carregar outra vez na Loja com a Loja aberta volta ao princípio dela (fecha a página de um jogo)
  const [lojaKey, setLojaKey] = useState(0)
  const go = useCallback((s: ScreenName) => {
    forgetGrown()
    if (s === 'achievements') achTabNow.current = 'todas'
    show(s, () => {
      if (s === 'achievements') setAchTab('todas')
      if (s === 'discover' && screenRef.current === 'discover') setLojaKey((k) => k + 1)
      setSettingsTab(undefined)
      setFriendId(null)
      setStoreGame(null)
      setScreen(s)
    })
  }, [show])
  // do cartão de um amigo, no Início, para o perfil dele
  const [friendId, setFriendId] = useState<string | null>(null)
  // outro link com os Amigos já abertos começa de novo
  const [friendKey, setFriendKey] = useState(0)
  const openFriend = useCallback((id: string) => {
    show('friends', () => { setFriendId(id); setScreen('friends') })
  }, [show])
  /** o jogo de um link que não está na Biblioteca */
  const [storeGame, setStoreGame] = useState<StoreGameOpen | null>(null)
  const openStoreGame = useCallback(async (appId: number) => {
    const unnamed = `Jogo ${appId}`
    // a página da Loja procura os preços pelo nome: primeiro sabe-se qual é
    const title = await api().getStoreGame({ appId, title: unnamed }).then((g) => g?.name ?? unnamed, () => unnamed)
    show('discover', () => { setStoreGame({ appId, title }); setLojaKey((k) => k + 1); setScreen('discover') })
  }, [show])
  // botão "Abrir no Ourox" do overlay e links mandados por amigos
  useEffect(() => api().onOverlayEvent((e) => {
    if (e.kind === 'open-pet') {
      if (bpRef.current.bigPicture) exitBigPicture()
      const entry = settingEntry('Escolher o pet')
      show('settings', () => { setSettingsTab(entry.tab); setSettingsVisit((n) => n + 1); setScreen('settings') })
      revealSetting(entry)
      return
    }
    if (e.kind !== 'open-game' && e.kind !== 'open-store' && e.kind !== 'open-friend') return
    if (bpRef.current.bigPicture) exitBigPicture()
    if (e.kind === 'open-game') openGame(e.gameId)
    else if (e.kind === 'open-store') void openStoreGame(e.appId)
    else void api().getDiscord().then((d) => d.me?.id === e.id, () => false).then((mine) => { if (mine) go('profile'); else { setFriendKey((k) => k + 1); openFriend(e.id) } })
  }), [openGame, openStoreGame, openFriend, go, exitBigPicture, show])
  const openBacklog = useCallback(() => {
    achTabNow.current = 'backlog'
    show('achievements', () => { setAchTab('backlog'); setScreen('achievements') })
  }, [show])
  // do separador Comprar para a chave do GG.deals
  const openPriceSettings = useCallback(() => {
    const key = settingEntry('Chave do GG.deals')
    prepareSetting(key)
    show('settings', () => {
      setSettingsTab(key.tab)
      setSettingsVisit((n) => n + 1)
      setScreen('settings')
    })
    revealSetting(key)
  }, [show])

  // cada ecrã novo abre no topo; ao voltar de um jogo, no sítio onde estava (quando a lista já carregou);
  // antes de desenhar, para a passagem entre ecrãs já apanhar a lista no sítio certo
  useLayoutEffect(() => {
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

  const root = rootProps(look, screen, BACK_LABELS[screen])
  return (
    <LookProvider look={look} setScene={setScene}>
      <PlatformLabelContext.Provider value={appearance.platformLabels ?? 'nome'}>
      <div {...root} data-testid="app-root" data-bp={bigPicture ? '' : undefined} style={{ ...root.style, height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <style>{GLASS_CSS}</style>
        <style>{SKIN_CSS}{CONSOLE_CSS}{CASE_CSS}{PAD_WINDOW_CSS}{PALCO_CSS}{URSO_CSS}</style>
        {!covered && <LookLayers look={look} screen={screen} />}
        <PadContext.Provider value={bigPicture && pads.connected ? glyphsFor(pads.kind ?? 'xbox', bp.switchConfirm, GAME_MODE) : null}>
        <LaunchProvider>
        {(bigPicture || bpMoving) && (
          <BigPicture from={bpFrom.current} leaving={!bigPicture} actionRef={bpAction} padKind={pads.kind} padConnected={pads.connected} switchConfirm={bp.switchConfirm} solid={appearance.look === 'solido'} deck={GAME_MODE} onExit={GAME_MODE ? () => window.close() : exitBigPicture} onOpenSettings={() => { exitBigPicture(); go('settings') }} onOpenProfile={() => { exitBigPicture(); go('profile') }} />
        )}
        {(!bigPicture || bpMoving) && (<>
        <TitleBar
          onToggleMode={() => changeAppearance(styleOf(appearance).palette === 'urso' ? flipLight(appearance) : { ...appearance, mode: appearance.mode === 'claro' ? 'escuro' : 'claro' })}
          onBigPicture={enterBigPicture} padConnected={pads.connected} onOpenGame={openGame}
        />
        {/* só o conteúdo desliza: a barra de deslocamento começa por baixo da barra de título e dos botões da janela */}
        {skinMenu && isTopMenu(placedMenu(style)) && <SkinMenu kind={skinMenu} active={screen} onNavigate={go} />}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: isRightMenu(style.menu) ? 'row-reverse' : 'row' }}>
          {style.menu !== 'baixo' && !isTopMenu(placedMenu(style)) && !isLowMenu(style.menu) && (
            <div className="ag-scroll" data-testid="sidebar-scroll" style={{ flex: `0 0 ${rail ? 76 : SKIN_MENU_WIDTH[style.menu] ?? 248}px`, display: 'flex', overflowY: 'auto', overflowX: 'hidden', transition: 'flex-basis .2s ease' }}>
              {skinMenu && !rail ? <SkinMenu kind={skinMenu} active={screen} onNavigate={go} /> : <Sidebar profile={profile.data} active={screen} onNavigate={go} compact={rail} />}
            </div>
          )}
          <div ref={scroller} data-testid="content" className="ag-scroll" style={{ flex: 1, minWidth: 0, overflowY: 'auto', display: 'flex', alignItems: 'flex-start', ...(style.menu === 'baixo' ? { boxSizing: 'border-box', padding: `0 0 ${DOCK_SPACE}px 12px` } : style.menu === 'ambiente' ? { boxSizing: 'border-box', paddingBottom: TASKBAR } : {}) }}>
          {screen === 'home' && <Home onOpenGame={openGame} onNavigate={go} onOpenFriend={openFriend} onOpenBacklog={openBacklog} />}
          {screen === 'library' && <Library initial={libFilters} onFiltersChange={setLibFilters} onOpenGame={openGame} />}
          {screen === 'game' && gameId !== null && <Game id={gameId} onBack={backFromGame} backLabel={BACK_LABELS[gameFrom]} onOpenSettings={openPriceSettings} />}
          {screen === 'achievements' && <Achievements key={achTab} initialTab={achTab} onOpenGame={openGame} onTabChange={(t) => { achTabNow.current = t }} />}
          {screen === 'discover' && <Discover key={lojaKey} start={storeGame} onOpenGame={openGame} onOpenSettings={openPriceSettings} />}
          {screen === 'friends' && <Friends key={friendKey} openId={friendId} />}
          {screen === 'profile' && <Profile onOpenGame={openGame} onNavigate={go} />}
          {screen === 'settings' && <Settings appearance={appearance} onAppearanceChange={changeAppearance} onBigPicture={enterBigPicture} initialTab={settingsTab} visit={settingsVisit} />}
          </div>
        </div>
        <UrsoVivo screen={screen} />
        {skinMenu && isLowMenu(skinMenu) && <SkinMenu kind={skinMenu} active={screen} onNavigate={go} />}
        {style.menu === 'baixo' && <Dock profile={profile.data} active={screen} onNavigate={go} />}
        {style.menu === 'ambiente' && <Taskbar profile={profile.data} active={screen} onNavigate={go} />}
        </>)}
        {prompt && !bigPicture && (
          <ControllerPrompt
            g={glyphsFor(prompt, bp.switchConfirm, GAME_MODE)} always={promptAlways} onAlways={setPromptAlways}
            onYes={() => answerPrompt(true, promptAlways)} onNo={() => answerPrompt(false, false)}
          />
        )}
        <SessionRecap profile={profile.data} auto={bigPicture} onOpenGame={(id) => { if (bigPicture) exitBigPicture(); openGame(id) }} />
        <ReactionBurst />
        {/* no Big Picture é uma linha no Início (BpVersion) */}
        {!bigPicture && <UpdateBanner />}
        <WhatsNew />
        </LaunchProvider>
        </PadContext.Provider>
        {boot && <Boot look={boot} name={profile.data?.name ?? null} onLeave={() => setCovered(false)} onDone={() => setBoot(null)} />}
      </div>
      </PlatformLabelContext.Provider>
    </LookProvider>
  )
}
