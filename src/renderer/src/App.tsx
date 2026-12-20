import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { useCallback, useEffect, useState } from 'react'
import type { ThemeChoice } from '../../shared/api'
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
import { ThemeContext, resolveTheme, useSystemDark } from './theme'

export function App(): JSX.Element {
  const [screen, setScreen] = useState<ScreenName>('home')
  const [gameId, setGameId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [override, setOverride] = useState<ThemeChoice | null>(null)
  const systemDark = useSystemDark()

  const settings = useData((a) => a.getSettings(), [])
  const profile = useData((a) => a.getProfile(), [])
  const choice: ThemeChoice = override ?? settings.data?.theme ?? 'sistema'
  const theme = resolveTheme(choice, systemDark)
  useEffect(() => { if (settings.data) setOverride(null) }, [settings.data])

  const openGame = useCallback((id: number) => { setGameId(id); setScreen('game') }, [])
  const go = useCallback((s: ScreenName) => { if (s === 'library') setSearch(''); setScreen(s) }, [])

  useEffect(() => {
    document.body.style.margin = '0'
    document.body.style.background = theme.dark ? '#07080D' : '#E7EBF4'
    document.documentElement.style.colorScheme = theme.dark ? 'dark' : 'light'
  }, [theme])

  return (
    <ThemeContext.Provider value={theme}>
      <div
        data-testid="app-root" data-theme={theme.dark ? 'dark' : 'light'}
        style={{ display: 'flex', flexWrap: 'wrap', minHeight: '100vh', background: theme.wall, backgroundAttachment: 'fixed', fontFamily: 'Inter, system-ui, sans-serif', color: theme.text }}
      >
        <style>{GLASS_CSS}</style>
        <div style={{ flex: '0 0 256px', display: 'flex' }}>
          <Sidebar profile={profile.data} active={screen} onNavigate={go} />
        </div>
        {screen === 'home' && <Home onOpenGame={openGame} onSearch={(q) => { setSearch(q); setScreen('library') }} onNavigate={go} />}
        {screen === 'library' && <Library key={search} initialSearch={search} onOpenGame={openGame} />}
        {screen === 'game' && gameId !== null && <Game id={gameId} onBack={() => setScreen('library')} />}
        {screen === 'achievements' && <Achievements />}
        {screen === 'badges' && <Badges />}
        {screen === 'timeline' && <Timeline />}
        {screen === 'profile' && <Profile />}
        {screen === 'settings' && <Settings onThemeChange={setOverride} />}
        <UpdateBanner />
        <WhatsNew />
      </div>
    </ThemeContext.Provider>
  )
}
