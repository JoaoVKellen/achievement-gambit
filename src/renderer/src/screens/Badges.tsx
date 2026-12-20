import { BadgeTile } from '../components/BadgeTile'
import { Empty, PageTitle, Panel, Screen } from '../components/ui'
import { useData } from '../data'

export function Badges(): JSX.Element {
  const { data } = useData((a) => a.getProfile(), [])
  return (
    <Screen>
      <PageTitle>Distintivos</PageTitle>
      {!data ? null : data.badges.length === 0 ? (
        <Panel><Empty>Ainda não há distintivos.</Empty></Panel>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
          {data.badges.map((b) => <BadgeTile key={b.id} b={b} />)}
        </div>
      )}
    </Screen>
  )
}
