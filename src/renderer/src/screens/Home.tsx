import { useState } from 'react'
import { RecentRow } from '../components/AchievementRow'
import { GameCard } from '../components/GameCard'
import { ProgressBar } from '../components/ProgressBar'
import { Empty, Panel, Screen, SearchBox, SectionTitle } from '../components/ui'
import { useData, useLaunch } from '../data'
import { badgeCaption } from '../components/BadgeTile'
import { fmtLongDate, greeting } from '../format'
import { TIER_NAMES, useTheme } from '../theme'

export function Home({ onOpenGame, onSearch, onNavigate }: {
  onOpenGame: (id: number) => void
  onSearch: (q: string) => void
  onNavigate: (s: 'library') => void
}): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getHome(), [])
  const [q, setQ] = useState('')
  const launch = useLaunch()
  const now = new Date()
  if (!data) return <Screen>{null}</Screen>
  return (
    <Screen gap={32}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: t.sub }}>{fmtLongDate(now)}</p>
          <h1 style={{ margin: '4px 0 0', fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em' }}>
            {greeting(now)}{data.profile.name ? `, ${data.profile.name}` : ''}
          </h1>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); onSearch(q) }}>
          <SearchBox value={q} onChange={setQ} />
        </form>
      </div>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <SectionTitle>Continuar a jogar</SectionTitle>
          <button type="button" onClick={() => onNavigate('library')} style={{ border: 0, background: 'none', padding: 0, font: 'inherit', fontSize: 14, fontWeight: 500, color: t.accentText, cursor: 'pointer' }}>Ver biblioteca</button>
        </div>
        {launch.message && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{launch.message}</p>}
        {data.recentGames.length === 0 ? (
          <Panel><Empty>Ainda não há jogos jogados. Abre um jogo da biblioteca para começar.</Empty></Panel>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
            {data.recentGames.map((g) => (
              <GameCard
                key={g.id} game={g} onOpen={onOpenGame}
                onPlay={(id, p) => void (g.installed ? launch.play(id, p) : p ? launch.install(id, p) : Promise.resolve())}
              />
            ))}
          </div>
        )}
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24, alignItems: 'start' }}>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SectionTitle>Conquistas recentes</SectionTitle>
          <Panel>
            {data.recentUnlocks.length === 0 ? <Empty>Ainda não desbloqueaste conquistas.</Empty>
              : data.recentUnlocks.map((a, i) => <RecentRow key={a.id} a={a} last={i === data.recentUnlocks.length - 1} />)}
          </Panel>
        </section>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SectionTitle>Distintivos em progresso</SectionTitle>
          <Panel style={{ padding: '6px 16px' }}>
            {data.badgesInProgress.length === 0 ? <Empty>Sem distintivos em progresso.</Empty>
              : data.badgesInProgress.map((b, i) => (
                <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 0', borderBottom: i === data.badgesInProgress.length - 1 ? undefined : `1px solid ${t.sep}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{b.name}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: t.sub }}>
                      {b.progress.next !== null && b.tier < 4 ? `${TIER_NAMES[b.tier === 0 ? 1 : b.tier]}${b.tier > 0 ? ` → ${TIER_NAMES[b.tier + 1]}` : ''}` : TIER_NAMES[b.tier]}
                    </span>
                  </div>
                  <ProgressBar value={b.progress.current} max={b.progress.next ?? b.progress.current} color={t.gold} />
                  <span style={{ fontSize: 12, color: t.sub }}>{badgeCaption(b)}</span>
                </div>
              ))}
          </Panel>
        </section>
      </div>
    </Screen>
  )
}
