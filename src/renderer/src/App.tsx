import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useCallback, useEffect, useState } from 'react'
import type { Appearance } from '../../shared/api'
import { Sidebar, type ScreenName } from './components/Sidebar'
import { UpdateBanner, WhatsNew } from './components/UpdateBanner'
import { useData } from './data'
import { Achievements } from './screens/Achievements'
import { Badges } from './screens/Badges'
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

export function App(): JSX.Element {
  const [screen, setScreen] = useState<ScreenName>('home')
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

  useEffect(() => {
    document.body.style.margin = '0'
    document.body.style.background = theme.bg
    document.documentElement.style.colorScheme = theme.dark ? 'dark' : 'light'
  }, [theme])

  return (
    <ThemeContext.Provider value={theme}>
      <div
        data-testid="app-root" data-theme={theme.dark ? 'dark' : 'light'} data-look={appearance.look} data-layout={appearance.layout}
        style={{ minHeight: '100vh', background: theme.wall, backgroundAttachment: 'fixed', fontFamily: 'Inter, system-ui, sans-serif', color: theme.text }}
      >
        <style>{GLASS_CSS}</style>
        <TitleBar
          onSearch={(q) => { setSearch(q); setScreen('library') }}
          onToggleMode={() => changeAppearance({ ...appearance, mode: appearance.mode === 'claro' ? 'escuro' : 'claro' })}
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', minHeight: 'calc(100vh - 36px)' }}>
          <div style={{ flex: '0 0 248px', display: 'flex' }}>
            <Sidebar profile={profile.data} active={screen} onNavigate={go} />
          </div>
          {screen === 'home' && <Home onOpenGame={openGame} onSearch={(q) => { setSearch(q); setScreen('library') }} onNavigate={go} />}
          {screen === 'library' && <Library key={search} initialSearch={search} onOpenGame={openGame} />}
          {screen === 'game' && gameId !== null && <Game id={gameId} onBack={() => setScreen('library')} />}
          {screen === 'achievements' && <Achievements />}
          {screen === 'badges' && <Badges />}
          {screen === 'timeline' && <Timeline />}
          {screen === 'profile' && <Profile />}
          {screen === 'settings' && <Settings appearance={appearance} onAppearanceChange={changeAppearance} />}
        </div>
        <UpdateBanner />
        <WhatsNew />
      </div>
    </ThemeContext.Provider>
  )
}
