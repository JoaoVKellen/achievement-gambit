import { rad } from '../glass'
import { useEffect, useState } from 'react'
import type { OuroxApi, Platform } from '../../../shared/api'
import { isConsole, isPalco } from '../../../shared/appStyle'
import { useSkin } from '../appStyle'
import { GameCard } from '../components/GameCard'
import { useGrowing } from '../components/growing'
import { RefreshButton } from '../components/RefreshButton'
import { usePlatformNode } from '../components/PlatformLabel'
import { Chips, Empty, PageTitle, Panel, Screen, SearchBox, Segmented } from '../components/ui'
import { GENERAL_ONLY, api, libraryKey, nativeExeMessage, useData } from '../data'
import { ConsoleLibrary } from '../consolas/ConsoleLibrary'
import { PalcoLibrary } from '../palcos/PalcoLibrary'
import { UrsoLibrary } from '../urso/UrsoScreens'
import { useLauncher } from '../launch'
import { readLibraryView } from '../libraryViewPref'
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
export const libraryQuery = ({ search, platform, state }: LibraryFilters): Parameters<OuroxApi['getLibrary']>[0] => ({
  search: search || undefined, platform: platform === 'todas' ? undefined : platform,
  installedOnly: state === 'instalados' || undefined, notInstalledOnly: state === 'nao-instalados' || undefined
})

export function Library({
  onOpenGame, initial = DEFAULT_LIBRARY_FILTERS, onFiltersChange
}: { onOpenGame: (id: number) => void; initial?: LibraryFilters; onFiltersChange?: (f: LibraryFilters) => void }): JSX.Element {
  const t = useTheme()
  const platformNode = usePlatformNode()
  const skin = useSkin()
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
  const { data } = useData((a) => a.getLibrary(query), [search, platform, state], libraryKey(query), GENERAL_ONLY)
  // só as plataformas com jogos na biblioteca (a escolhida fica sempre, para se poder voltar a Todas)
  const all = useData((a) => a.getLibrary({}), [], libraryKey({}), GENERAL_ONLY)
  const [view] = useState(readLibraryView)
  const { count, end } = useGrowing(data?.length ?? 0, 60, `${platform} ${state} ${search}`, 'biblioteca')
  const shown = all.data ? PLATFORMS.filter((p) => p === platform || all.data?.some((g) => g.platforms.includes(p))) : PLATFORMS
  return (
    <Screen>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
        <PageTitle>Biblioteca</PageTitle>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <button
            type="button" className="ag-solto" onClick={() => void addGame()} disabled={adding} title="Junta um jogo sem loja escolhendo o executável"
            style={{ height: 36, padding: '0 16px', borderRadius: rad(999), border: 0, background: t.fill, color: t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: adding ? 'default' : 'pointer' }}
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
          options={[{ value: 'todos', label: 'Todos' }, { value: 'instalados', label: 'Instalados' }, { value: 'nao-instalados', label: isPalco(skin) ? 'Por instalar' : 'Não instalados' }]}
        />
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
      ) : isConsole(skin) ? (
        <ConsoleLibrary kind={skin} games={data} count={count} end={end} onOpen={onOpenGame} onPlay={(game) => void launch.start(game)} />
      ) : skin === 'urso' ? (
        <UrsoLibrary games={data} count={count} end={end} onOpen={onOpenGame} />
      ) : isPalco(skin) ? (
        <PalcoLibrary kind={skin} games={data} count={count} end={end} onOpen={onOpenGame} />
      ) : (<>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${view === 'banner' || view === 'logo' ? 240 : 190}px, 1fr))`, gap: 18 }}>
          {data.slice(0, count).map((g) => (
            <GameCard
              key={g.id} game={g} onOpen={onOpenGame} view={view} focusPlatform={platform === 'todas' ? undefined : platform}
              onPlay={(game) => void launch.start(game)}
            />
          ))}
        </div>
        {end}
      </>)}
    </Screen>
  )
}
