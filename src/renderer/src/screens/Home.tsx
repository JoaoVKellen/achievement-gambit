import { useState, type ReactNode } from 'react'
import type { NewsItem } from '../../../shared/api'
import { RecentRow } from '../components/AchievementRow'
import { GameCard } from '../components/GameCard'
import { Hero, NewsCard, heroSlides } from '../components/Hero'
import { Challenges } from '../components/Challenges'
import { Empty, Panel, Screen, SectionTitle } from '../components/ui'
import { ClosestPiece, DayPiece, FriendsPiece, SoonPiece } from '../components/HomePieces'
import { isConsole, type HomePiece } from '../../../shared/appStyle'
import { useAppStyle, useSkin } from '../appStyle'
import { ConsoleHome, homeHeight } from '../consolas/ConsoleHome'
import type { ScreenName } from '../components/Sidebar'
import { api, useData } from '../data'
import { withElsewhere } from '../elsewhere'
import { useLauncher } from '../launch'
import { useTheme } from '../theme'

export function Home({ onOpenGame, onNavigate, onOpenFriend, onOpenBacklog }: {
  onOpenGame: (id: number) => void
  onNavigate: (s: ScreenName) => void
  /** Amigos, já no perfil deste amigo */
  onOpenFriend?: (id: string) => void
  /** Conquistas › Backlog (desafio "Acaba um jogo do backlog") */
  onOpenBacklog?: () => void
}): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getHome(), [], 'home')
  const news = useData((a) => a.getNews(), [], 'news')
  const challenges = useData((a) => a.getChallenges(), [], 'challenges')
  const { home, menu } = useAppStyle()
  const skin = useSkin()
  const [cur, setCur] = useState(0)
  const profile = useData((a) => (skin === 'encaixe' ? a.getProfile() : Promise.resolve(null)), [skin === 'encaixe'])
  // só se lê o que as peças à vista pedem
  const discord = useData((a) => (home.includes('amigos') ? a.getDiscord() : Promise.resolve(null)), [home.includes('amigos')])
  const discover = useData((a) => (home.includes('breve') ? a.getDiscover() : Promise.resolve(null)), [home.includes('breve')])
  const launch = useLauncher()
  if (!data) return <Screen>{null}</Screen>
  const items = news.data ?? []
  const openNews = (n: NewsItem): void => { void api().openNews(n.steamAppId, n.id).catch(() => undefined) }
  const stage = isConsole(skin) ? withElsewhere(data.recentGames, data.elsewhere, 6) : []
  const slides = heroSlides(data.recentGames, items, data.elsewhere)
  const pieces: Record<HomePiece, ReactNode> = {
    desafios: <Challenges data={challenges.data} onOpenBacklog={onOpenBacklog} />,
    continuar: (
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
    ),
    novidades: items.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
            <SectionTitle>Novidades da Steam</SectionTitle>
            <span style={{ fontSize: 12, color: t.sub }}>Anúncios dos jogos que jogaste há menos tempo</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
            {items.slice(0, 6).map((n) => <NewsCard key={n.id} news={n} onOpen={openNews} />)}
          </div>
        </section>
      ),
    recentes: (
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Conquistas recentes</SectionTitle>
        <Panel>
          {data.recentUnlocks.length === 0 ? <Empty>Ainda não desbloqueaste conquistas.</Empty>
            : data.recentUnlocks.map((a, i) => <RecentRow key={a.id} a={a} last={i === data.recentUnlocks.length - 1} />)}
        </Panel>
      </section>
    ),
    quase: <ClosestPiece items={data.closest} onOpenGame={onOpenGame} />,
    amigos: <FriendsPiece friends={discord.data?.friends ?? []} onOpen={() => onNavigate('friends')} onProfile={(id) => (onOpenFriend ? onOpenFriend(id) : onNavigate('friends'))} />,
    breve: <SoonPiece items={discover.data?.wishlist ?? []} onOpen={() => onNavigate('discover')} />,
    dia: <DayPiece items={data.onThisDay} onOpenGame={onOpenGame} />
  }
  return (
    <Screen gap={28} top={24} home>
      {isConsole(skin) && stage.length > 0 ? (
        <ConsoleHome
          kind={skin} games={stage} elsewhere={data.elsewhere} cur={cur} onCur={setCur} height={homeHeight(menu)} profile={profile.data}
          onOpen={onOpenGame} onPlay={(g) => void launch.start(g)} onNavigate={onNavigate}
        />
      ) : slides.length > 0 ? (
        <Hero slides={slides} onPlay={(g) => void launch.start(g)} onOpenGame={onOpenGame} onOpenNews={openNews} />
      ) : (
        <Panel style={{ padding: '28px 28px' }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>Bem-vindo{data.profile.name ? `, ${data.profile.name}` : ''}</h1>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: t.sub }}>Quando jogares, os teus últimos jogos e as novidades deles aparecem aqui em destaque.</p>
        </Panel>
      )}

      {/* os temas de consola já mostram os últimos jogos em cima */}
      {home.filter((k) => k !== 'continuar' || stage.length === 0).map((k) => <div key={k} className="ag-piece" data-piece={k}>{pieces[k]}</div>)}
    </Screen>
  )
}
