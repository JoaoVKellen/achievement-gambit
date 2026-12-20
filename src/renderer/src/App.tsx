import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Appearance } from '../../shared/api'
import { Sidebar, type ScreenName } from './components/Sidebar'
import { UpdateBanner, WhatsNew } from './components/UpdateBanner'
import { useData } from './data'
import { Achievements } from './screens/Achievements'
import { Game } from './screens/Game'
import { Home } from './screens/Home'
import { Library } from './screens/Library'
import { Profile } from './screens/Profile'
import { Settings } from './screens/Settings'
import { Timeline } from './screens/Timeline'
import { GLASS_CSS } from './glass'
import { DEFAULT_APPEARANCE, ThemeContext, makeTheme } from './theme'
import { TitleBar } from './components/TitleBar'
import { api } from './data'
import { LaunchProvider } from './launch'

export function App(): JSX.Element {
  const [screen, setScreen] = useState<ScreenName>('home')
  const scroller = useRef<HTMLDivElement>(null)
  const [gameId, setGameId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [override, setOverride] = useState<Appearance | null>(null)

  const settings = useData((a) => a.getSettings(), [])
  const profile = useData((a) => a.getProfile(), [])
  const appearance: Appearance = override ?? settings.data?.appearance ?? DEFAULT_APPEARANCE
  const theme = makeTheme(appearance)
  useEffect(() => { if (settings.data) setOverride(null) }, [settings.data])
  const changeAppearance = useCallback((a: Appearance) => {
    setOverride(a)
    void api().setAppearance(a).catch(() => setOverride(null))
  }, [])

  const openGame = useCallback((id: number) => { setGameId(id); setScreen('game') }, [])
  const go = useCallback((s: ScreenName) => { if (s === 'library') setSearch(''); setScreen(s) }, [])
  // do separador Comprar para Definições › Preços
  const openPriceSettings = useCallback(() => {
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

  // cada ecrã novo abre no topo
  useEffect(() => { scroller.current?.scrollTo?.({ top: 0 }) }, [screen])

  useEffect(() => {
    document.body.style.margin = '0'
    document.body.style.background = theme.bg
    document.documentElement.style.colorScheme = theme.dark ? 'dark' : 'light'
  }, [theme])

  return (
    <ThemeContext.Provider value={theme}>
      <div
        data-testid="app-root" data-theme={theme.dark ? 'dark' : 'light'} data-look={appearance.look} data-layout={appearance.layout}
        style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: theme.wall, fontFamily: 'Inter, system-ui, sans-serif', color: theme.text }}
      >
        <style>{GLASS_CSS}</style>
        <LaunchProvider>
        <TitleBar
          onToggleMode={() => changeAppearance({ ...appearance, mode: appearance.mode === 'claro' ? 'escuro' : 'claro' })}
        />
        {/* só o conteúdo desliza: a barra de deslocamento começa por baixo da barra de título e dos botões da janela */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
          <div className="ag-scroll" style={{ flex: '0 0 248px', display: 'flex', overflowY: 'auto' }}>
            <Sidebar profile={profile.data} active={screen} onNavigate={go} />
          </div>
          <div ref={scroller} data-testid="content" className="ag-scroll" style={{ flex: 1, minWidth: 0, overflowY: 'auto', display: 'flex', alignItems: 'flex-start' }}>
          {screen === 'home' && <Home onOpenGame={openGame} onNavigate={go} />}
          {screen === 'library' && <Library key={search} initialSearch={search} onOpenGame={openGame} />}
          {screen === 'game' && gameId !== null && <Game id={gameId} onBack={() => setScreen('library')} onOpenSettings={openPriceSettings} />}
          {screen === 'achievements' && <Achievements />}
          {screen === 'timeline' && <Timeline />}
          {screen === 'profile' && <Profile />}
          {screen === 'settings' && <Settings appearance={appearance} onAppearanceChange={changeAppearance} />}
          </div>
        </div>
        <UpdateBanner />
        <WhatsNew />
        </LaunchProvider>
      </div>
    </ThemeContext.Provider>
  )
}
