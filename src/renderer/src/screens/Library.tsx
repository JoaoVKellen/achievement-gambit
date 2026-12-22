import { LIBRARY_VIEWS, isLibraryView, type LibraryViewKind } from '../../../shared/libraryView'
import { useEffect, useState } from 'react'
import type { GambitApi, Platform } from '../../../shared/api'
import { GameCard } from '../components/GameCard'
import { RefreshButton } from '../components/RefreshButton'
import { usePlatformNode } from '../components/PlatformLabel'
import { Chips, Empty, PageTitle, Panel, Screen, SearchBox, Segmented } from '../components/ui'
import { api, libraryKey, nativeExeMessage, useData } from '../data'
import { useLauncher } from '../launch'
import { PLATFORM_SHORT, useTheme } from '../theme'

const PLATFORMS: Platform[] = ['steam', 'gog', 'epic', 'xbox', 'ubisoft', 'ea', 'battlenet', 'rockstar', 'psn', 'nintendo', 'native', 'emulacao']
type State = 'todos' | 'instalados' | 'nao-instalados'

/** Filtros e pesquisa da Biblioteca: ficam guardados ao abrir um jogo e voltar. */
export interface LibraryFilters {
  search: string
  platform: Platform | 'todas'
  state: State
}
export const DEFAULT_LIBRARY_FILTERS: LibraryFilters = { search: '', platform: 'todas', state: 'todos' }

/** O pedido ao núcleo para estes filtros. */
export const libraryQuery = ({ search, platform, state }: LibraryFilters): Parameters<GambitApi['getLibrary']>[0] => ({
  search: search || undefined, platform: platform === 'todas' ? undefined : platform,
  installedOnly: state === 'instalados' || undefined, notInstalledOnly: state === 'nao-instalados' || undefined
})

/** vista escolhida, guardada neste PC */
const VIEW_KEY = 'gambit-biblioteca-vista'

export function Library({
  onOpenGame, initial = DEFAULT_LIBRARY_FILTERS, onFiltersChange
}: { onOpenGame: (id: number) => void; initial?: LibraryFilters; onFiltersChange?: (f: LibraryFilters) => void }): JSX.Element {
  const t = useTheme()
  const platformNode = usePlatformNode()
  const [search, setSearch] = useState(initial.search)
  const [platform, setPlatform] = useState<Platform | 'todas'>(initial.platform)
  const [state, setState] = useState<State>(initial.state)
  useEffect(() => onFiltersChange?.({ search, platform, state }), [search, platform, state, onFiltersChange])
  const launch = useLauncher()
  const [addMsg, setAddMsg] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  async function addGame(): Promise<void> {
    setAddMsg(null)
    setAdding(true)
    try {
      const r = await api().addNativeGame()
      if (r.ok) onOpenGame(r.gameId)
      else setAddMsg(nativeExeMessage(r))
    } catch {
      setAddMsg('Não foi possível adicionar o jogo.')
    } finally {
      setAdding(false)
    }
  }
  const query = libraryQuery({ search, platform, state })
  const { data } = useData((a) => a.getLibrary(query), [search, platform, state], libraryKey(query))
  // só as plataformas com jogos na biblioteca (a escolhida fica sempre, para se poder voltar a Todas)
  const all = useData((a) => a.getLibrary({}), [], libraryKey({}))
  const [view, setViewState] = useState<LibraryViewKind>(() => {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(VIEW_KEY) : null
    return isLibraryView(v) ? v : 'banner'
  })
  const setView = (v: LibraryViewKind): void => {
    setViewState(v)
    try { localStorage.setItem(VIEW_KEY, v) } catch { /* sem armazenamento: fica só nesta sessão */ }
  }
  const shown = all.data ? PLATFORMS.filter((p) => p === platform || all.data?.some((g) => g.platforms.includes(p))) : PLATFORMS
  return (
    <Screen>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
        <PageTitle>Biblioteca</PageTitle>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <button
            type="button" onClick={() => void addGame()} disabled={adding} title="Junta um jogo sem loja escolhendo o executável"
            style={{ height: 36, padding: '0 16px', borderRadius: 999, border: 0, background: t.fill, color: t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: adding ? 'default' : 'pointer' }}
          >
            {adding ? 'A escolher…' : 'Adicionar jogo'}
          </button>
          <RefreshButton />
          <SearchBox value={search} onChange={setSearch} />
        </div>
      </div>
      {addMsg && <p role="status" style={{ margin: 0, fontSize: 13, color: t.warn }}>{addMsg}</p>}
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <Segmented
          label="Filtrar por estado" value={state} onChange={setState}
          options={[{ value: 'todos', label: 'Todos' }, { value: 'instalados', label: 'Instalados' }, { value: 'nao-instalados', label: 'Não instalados' }]}
        />
        <Segmented label="Vista" value={view} onChange={setView} options={LIBRARY_VIEWS} />
        <Chips
          label="Filtrar por loja" value={platform} onChange={setPlatform}
          options={[{ value: 'todas', label: 'Todas' }, ...shown.map((p) => ({ value: p, label: PLATFORM_SHORT[p], node: platformNode(p) }))]}
        />
      </div>
      {!data ? null : data.length === 0 ? (
        <Panel>
          <Empty>
            {search || platform !== 'todas' || state !== 'todos'
              ? 'Nenhum jogo com estes filtros.'
              : 'Ainda não há jogos. Os instalados aparecem sozinhos; liga as tuas lojas em Definições › Lojas e contas para veres também os que não estão instalados, ou junta um com "Adicionar jogo".'}
          </Empty>
        </Panel>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${view === 'banner' || view === 'logo' ? 240 : 190}px, 1fr))`, gap: 18 }}>
          {data.map((g) => (
            <GameCard
              key={g.id} game={g} onOpen={onOpenGame} view={view} focusPlatform={platform === 'todas' ? undefined : platform}
              onPlay={(game) => void launch.start(game)}
            />
          ))}
        </div>
      )}
    </Screen>
  )
}
