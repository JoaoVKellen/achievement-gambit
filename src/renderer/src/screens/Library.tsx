import { useState } from 'react'
import type { Platform } from '../../../shared/api'
import { GameCard } from '../components/GameCard'
import { RefreshButton } from '../components/RefreshButton'
import { Chips, Empty, PageTitle, Panel, Screen, SearchBox, Segmented } from '../components/ui'
import { useData, useLaunch } from '../data'
import { PLATFORM_SHORT, useTheme } from '../theme'

const PLATFORMS: Platform[] = ['steam', 'gog', 'epic', 'xbox', 'ubisoft', 'ea', 'battlenet', 'rockstar', 'native']
type State = 'todos' | 'instalados' | 'nao-instalados'

export function Library({ onOpenGame, initialSearch = '' }: { onOpenGame: (id: number) => void; initialSearch?: string }): JSX.Element {
  const t = useTheme()
  const [search, setSearch] = useState(initialSearch)
  const [platform, setPlatform] = useState<Platform | 'todas'>('todas')
  const [state, setState] = useState<State>('todos')
  const launch = useLaunch()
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
      {launch.message && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{launch.message}</p>}
      {!data ? null : data.length === 0 ? (
        <Panel><Empty>Nenhum jogo encontrado.</Empty></Panel>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 18 }}>
          {data.map((g) => (
            <GameCard
              key={g.id} game={g} onOpen={onOpenGame}
              onPlay={(id, p) => void (g.installed ? launch.play(id, p) : p ? launch.install(id, p) : Promise.resolve())}
            />
          ))}
        </div>
      )}
    </Screen>
  )
}
