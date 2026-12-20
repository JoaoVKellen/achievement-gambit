import { useState } from 'react'
import type { Platform } from '../../../shared/api'
import { GameCard } from '../components/GameCard'
import { RefreshButton } from '../components/RefreshButton'
import { Empty, PageTitle, Panel, Screen, SearchBox, Segmented } from '../components/ui'
import { useData, useLaunch } from '../data'
import { PLATFORM_SHORT, useTheme } from '../theme'

const PLATFORMS: Platform[] = ['steam', 'epic', 'ea', 'ubisoft', 'gog']

export function Library({ onOpenGame, initialSearch = '' }: { onOpenGame: (id: number) => void; initialSearch?: string }): JSX.Element {
  const t = useTheme()
  const [search, setSearch] = useState(initialSearch)
  const [platform, setPlatform] = useState<Platform | 'todas'>('todas')
  const [installedOnly, setInstalledOnly] = useState(false)
  const launch = useLaunch()
  const { data } = useData(
    (a) => a.getLibrary({ search: search || undefined, platform: platform === 'todas' ? undefined : platform, installedOnly: installedOnly || undefined }),
    [search, platform, installedOnly]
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
          label="Filtrar por plataforma" value={platform} onChange={setPlatform}
          options={[{ value: 'todas', label: 'Todas' }, ...PLATFORMS.map((p) => ({ value: p, label: PLATFORM_SHORT[p] }))]}
        />
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: t.text }}>
          <input type="checkbox" checked={installedOnly} onChange={(e) => setInstalledOnly(e.target.checked)} />
          Só instalados
        </label>
      </div>
      {launch.message && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{launch.message}</p>}
      {!data ? null : data.length === 0 ? (
        <Panel><Empty>Nenhum jogo encontrado.</Empty></Panel>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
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
