import { useCallback, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { AppStyleContext, rootStyle } from '../renderer/src/appStyle'
import { EFFECTS_CSS } from '../renderer/src/components/ProfileEffects'
import { GLASS_CSS } from '../renderer/src/glass'
import { DEFAULT_APPEARANCE, makeTheme, ThemeContext } from '../renderer/src/theme'
import { styleOf } from '../shared/appStyle'
import { linkColor, pageColor, wallFor } from './fundo'
import { codeFromLink } from '../shared/mobile/crypto'
import { Connect, Install } from './Pair'
import { Achievements, Game, Home, Library, Profile, type LibraryView } from './screens'
import type { Session } from './session'
import { Icon, type IconName } from './ui'

type Tab = 'inicio' | 'biblioteca' | 'conquistas' | 'perfil'
const TABS: { key: Tab; name: string; icon: IconName }[] = [
  { key: 'inicio', name: 'Início', icon: 'home' },
  { key: 'biblioteca', name: 'Biblioteca', icon: 'grid' },
  { key: 'conquistas', name: 'Conquistas', icon: 'cup' },
  { key: 'perfil', name: 'Perfil', icon: 'user' }
]
/** Onde se está; vai no histórico, para o gesto de voltar do telemóvel funcionar. */
interface Place { tab: Tab; game: number | null; y?: number }
const HOME: Place = { tab: 'inicio', game: null }
const REFRESH_MS = 5 * 60_000

export function App({ session, installed }: { session: Session; installed: boolean }): JSX.Element {
  const state = useSyncExternalStore(session.subscribe, session.state)
  const [skipped, setSkipped] = useState(false)
  // o código do endereço lê-se uma vez e sai logo de lá, para não ficar no histórico
  const [first] = useState(() => codeFromLink(location.href))
  useEffect(() => { if (location.hash) history.replaceState(null, '', location.pathname) }, [])

  useEffect(() => {
    const look = (): void => { if (document.visibilityState === 'visible') void session.refresh() }
    document.addEventListener('visibilitychange', look)
    window.addEventListener('online', look)
    const id = window.setInterval(look, REFRESH_MS)
    return () => { document.removeEventListener('visibilitychange', look); window.removeEventListener('online', look); window.clearInterval(id) }
  }, [session])

  const look = state.snapshot?.look
  const appearance = look?.appearance ?? DEFAULT_APPEARANCE
  const theme = useMemo(() => makeTheme(appearance, look?.palette ?? null), [appearance, look])
  const style = styleOf(appearance)
  const page = pageColor(style, theme)
  useLayoutEffect(() => {
    document.documentElement.style.background = page
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', page)
  }, [page])

  return (
    <AppStyleContext.Provider value={style}>
      <ThemeContext.Provider value={theme}>
        <style>{GLASS_CSS + EFFECTS_CSS}</style>
        <div className="mv-wall" aria-hidden="true" style={wallFor(style, theme)} />
        <div className="ag-root mv-root" data-font={style.font} data-theme={theme.dark ? 'dark' : 'light'} style={{ ...rootStyle(style), color: theme.text, ['--mv-bg' as string]: page, ['--mv-link' as string]: linkColor(style, theme) }}>
          {state.phase === 'a-abrir' ? null
            : state.phase === 'por-ligar' ? (installed || skipped || state.removed ? <Connect session={session} removed={state.removed} first={first} /> : <Install onSkip={() => setSkipped(true)} />)
              : <Linked session={session} />}
        </div>
      </ThemeContext.Provider>
    </AppStyleContext.Provider>
  )
}

function Linked({ session }: { session: Session }): JSX.Element {
  const state = useSyncExternalStore(session.subscribe, session.state)
  const [place, setPlace] = useState<Place>(HOME)
  const [library, setLibrary] = useState<LibraryView>({ query: '', store: null, order: 'recente' })
  useEffect(() => {
    history.scrollRestoration = 'manual'
    history.replaceState(HOME, '')
    const back = (e: PopStateEvent): void => setPlace((e.state as Place | null) ?? HOME)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  // ecrã novo começa em cima; ao voltar, fica onde estava
  useLayoutEffect(() => { window.scrollTo(0, place.y ?? 0) }, [place])
  const go = useCallback((to: Place): void => {
    history.replaceState({ ...(history.state as Place | null ?? HOME), y: window.scrollY }, '')
    history.pushState(to, '')
    setPlace(to)
  }, [])

  const s = state.snapshot
  if (!s) {
    return (
      <main className="mv-pair" style={{ justifyContent: 'center' }}>
        <h1 className="mv-title">Telemóvel ligado</h1>
        <p role="status">{state.outdated ? 'O Ourox do PC é mais recente. Fecha esta app e abre-a outra vez para a atualizar.' : state.offline ? 'Ainda não foi possível receber a biblioteca. Vê se há internet.' : 'A receber a tua biblioteca…'}</p>
        {state.offline && <Retry onClick={() => void session.refresh()} />}
      </main>
    )
  }
  const open = (id: number): void => go({ tab: place.tab, game: id })
  return (
    <>
      <main className="mv-page">
        {place.game !== null ? <Game key={place.game} s={s} id={place.game} onBack={() => history.back()} />
          : place.tab === 'inicio' ? <Home s={s} state={state} onGame={open} onAll={() => go({ tab: 'conquistas', game: null })} />
            : place.tab === 'biblioteca' ? <Library s={s} onGame={open} view={library} onView={setLibrary} />
              : place.tab === 'conquistas' ? <Achievements s={s} />
                : <Profile s={s} state={state} onForget={() => void session.forget()} />}
      </main>
      <Nav tab={place.tab} onTab={(tab) => { if (tab !== place.tab || place.game !== null) go({ tab, game: null }); else window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
    </>
  )
}

function Retry({ onClick }: { onClick: () => void }): JSX.Element {
  return <ThemeContext.Consumer>{(t) => <button type="button" className="mv-button" style={{ background: t.accentBtn, color: t.onAccent }} onClick={onClick}>Tentar outra vez</button>}</ThemeContext.Consumer>
}

function Nav({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }): JSX.Element {
  return (
    <ThemeContext.Consumer>
      {(t) => (
        <nav className="mv-nav" aria-label="Separadores" style={{ background: t.surface, borderColor: t.edge }}>
          {TABS.map((x) => {
            const on = x.key === tab
            return <button key={x.key} type="button" aria-current={on ? 'page' : undefined} style={{ color: on ? t.accentText : t.sub, background: on ? t.fill : 'transparent' }} onClick={() => onTab(x.key)}><Icon name={x.icon} />{x.name}</button>
          })}
        </nav>
      )}
    </ThemeContext.Consumer>
  )
}
