import type { NewsItem } from '../../../shared/api'
import { RecentRow } from '../components/AchievementRow'
import { GameCard } from '../components/GameCard'
import { Hero, NewsCard, heroSlides } from '../components/Hero'
import { Challenges } from '../components/Challenges'
import { Empty, Panel, Screen, SectionTitle } from '../components/ui'
import { api, useData } from '../data'
import { useLauncher } from '../launch'
import { useTheme } from '../theme'

export function Home({ onOpenGame, onNavigate, onOpenBacklog }: {
  onOpenGame: (id: number) => void
  onNavigate: (s: 'library') => void
  /** Conquistas › Backlog (desafio "Acaba um jogo do backlog") */
  onOpenBacklog?: () => void
}): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getHome(), [], 'home')
  const news = useData((a) => a.getNews(), [], 'news')
  const challenges = useData((a) => a.getChallenges(), [], 'challenges')
  const launch = useLauncher()
  if (!data) return <Screen>{null}</Screen>
  const items = news.data ?? []
  const openNews = (n: NewsItem): void => { void api().openNews(n.steamAppId, n.id).catch(() => undefined) }
  const slides = heroSlides(data.recentGames, items)
  return (
    <Screen gap={28} top={24}>
      {slides.length > 0 ? (
        <Hero slides={slides} onPlay={(g) => void launch.start(g)} onOpenGame={onOpenGame} onOpenNews={openNews} />
      ) : (
        <Panel style={{ padding: '28px 28px' }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>Bem-vindo{data.profile.name ? `, ${data.profile.name}` : ''}</h1>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: t.sub }}>Quando jogares, os teus últimos jogos e as novidades deles aparecem aqui em destaque.</p>
        </Panel>
      )}

      <Challenges data={challenges.data} onOpenBacklog={onOpenBacklog} />

      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <SectionTitle>Continuar a jogar</SectionTitle>
          <button type="button" onClick={() => onNavigate('library')} style={{ border: 0, background: 'none', padding: 0, font: 'inherit', fontSize: 14, fontWeight: 500, color: t.accentText, cursor: 'pointer' }}>Ver biblioteca</button>
        </div>
        {data.recentGames.length === 0 ? (
          <Panel><Empty>Ainda não há jogos jogados. Abre um jogo da biblioteca para começar.</Empty></Panel>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
            {data.recentGames.map((g) => (
              <GameCard key={g.id} game={g} onOpen={onOpenGame} onPlay={(game) => void launch.start(game)} />
            ))}
          </div>
        )}
      </section>

      {items.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
            <SectionTitle>Novidades da Steam</SectionTitle>
            <span style={{ fontSize: 12, color: t.sub }}>Anúncios dos jogos que jogaste há menos tempo</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
            {items.slice(0, 6).map((n) => <NewsCard key={n.id} news={n} onOpen={openNews} />)}
          </div>
        </section>
      )}

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Conquistas recentes</SectionTitle>
        <Panel>
          {data.recentUnlocks.length === 0 ? <Empty>Ainda não desbloqueaste conquistas.</Empty>
            : data.recentUnlocks.map((a, i) => <RecentRow key={a.id} a={a} last={i === data.recentUnlocks.length - 1} />)}
        </Panel>
      </section>
    </Screen>
  )
}
