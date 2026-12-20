import { Empty, PageTitle, Panel, Screen } from '../components/ui'
import { useData } from '../data'
import { capitalize, fmtDay, fmtNum } from '../format'
import { originLabel, useTheme } from '../theme'

export function Timeline(): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getTimeline(200), [])
  return (
    <Screen>
      <PageTitle>Percurso</PageTitle>
      <Panel style={{ padding: '8px 16px' }}>
        {!data ? null : data.length === 0 ? <Empty>O teu percurso começa com a primeira conquista.</Empty>
          : data.map((it, i) => (
            <div key={`${it.at}-${it.achievement.id}`} style={{ display: 'flex', gap: 14, padding: '12px 0', borderBottom: i === data.length - 1 ? undefined : `1px solid ${t.sep}` }}>
              <span style={{ width: 64, flexShrink: 0, fontSize: 12, fontWeight: 600, color: t.sub }}>{capitalize(fmtDay(it.at))}</span>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>{it.achievement.name}</span>
                <span style={{ fontSize: 12, color: t.sub }}>{it.achievement.gameName} · {originLabel(it.achievement.origin, it.achievement.platform)}</span>
              </div>
              <span style={{ fontSize: 13, fontWeight: 600, color: t.accentText }}>+{fmtNum(it.achievement.xp)} XP</span>
            </div>
          ))}
      </Panel>
    </Screen>
  )
}
