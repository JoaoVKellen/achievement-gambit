import { useEffect, useState } from 'react'
import type { Platform } from '../../../shared/api'
import { GameCard } from '../components/GameCard'
import { RefreshButton } from '../components/RefreshButton'
import { Chips, Empty, PageTitle, Panel, Screen, SearchBox, Segmented } from '../components/ui'
import { useData } from '../data'
import { useLauncher } from '../launch'
import { PLATFORM_SHORT, useTheme } from '../theme'

const PLATFORMS: Platform[] = ['steam', 'gog', 'epic', 'xbox', 'ubisoft', 'ea', 'battlenet', 'rockstar', 'psn', 'nintendo', 'native']
type State = 'todos' | 'instalados' | 'nao-instalados'

/** Filtros e pesquisa da Biblioteca: ficam guardados ao abrir um jogo e voltar. */
export interface LibraryFilters {
  search: string
  platform: Platform | 'todas'
  state: State
}
export const DEFAULT_LIBRARY_FILTERS: LibraryFilters = { search: '', platform: 'todas', state: 'todos' }

export function Library({
  onOpenGame, initial = DEFAULT_LIBRARY_FILTERS, onFiltersChange
}: { onOpenGame: (id: number) => void; initial?: LibraryFilters; onFiltersChange?: (f: LibraryFilters) => void }): JSX.Element {
  const t = useTheme()
  const [search, setSearch] = useState(initial.search)
  const [platform, setPlatform] = useState<Platform | 'todas'>(initial.platform)
  const [state, setState] = useState<State>(initial.state)
  useEffect(() => onFiltersChange?.({ search, platform, state }), [search, platform, state, onFiltersChange])
  const launch = useLauncher()
  const { data } = useData(
    (a) => a.getLibrary({ search: search || undefined, platform: platform === 'todas' ? undefined : platform, installedOnly: state === 'instalados' || undefined, notInstalledOnly: state === 'nao-instalados' || undefined }),
    [search, platform, state]
  )
  return (
    <Screen>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
        <PageTitle>Biblioteca</PageTitle>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <RefreshButton />
          <SearchBox value={search} onChange={setSearch} />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <Segmented
          label="Filtrar por estado" value={state} onChange={setState}
          options={[{ value: 'todos', label: 'Todos' }, { value: 'instalados', label: 'Instalados' }, { value: 'nao-instalados', label: 'Não instalados' }]}
        />
        <Chips
          label="Filtrar por loja" value={platform} onChange={setPlatform}
          options={[{ value: 'todas', label: 'Todas' }, ...PLATFORMS.map((p) => ({ value: p, label: PLATFORM_SHORT[p] }))]}
        />
      </div>
      {!data ? null : data.length === 0 ? (
        <Panel><Empty>Nenhum jogo encontrado.</Empty></Panel>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 18 }}>
          {data.map((g) => (
            <GameCard
              key={g.id} game={g} onOpen={onOpenGame} focusPlatform={platform === 'todas' ? undefined : platform}
              onPlay={(game) => void launch.start(game)}
            />
          ))}
        </div>
      )}
    </Screen>
  )
}
