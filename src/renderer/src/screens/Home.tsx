import { useState, type ReactNode } from 'react'
import type { GameCard as GameCardData, NewsItem } from '../../../shared/api'
import { RecentRow } from '../components/AchievementRow'
import { GameCard } from '../components/GameCard'
import { useFullRows } from '../components/fullRows'
import { Hero, NewsCard, heroSlides } from '../components/Hero'
import { Challenges } from '../components/Challenges'
import { Empty, Panel, Screen, SectionTitle } from '../components/ui'
import { ClosestPiece, DayPiece, FriendsPiece, SoonPiece } from '../components/HomePieces'
import { isConsole, isPalco, type HomePiece } from '../../../shared/appStyle'
import { useAppStyle, useSkin } from '../appStyle'
import { ConsoleHome, homeHeight } from '../consolas/ConsoleHome'
import { PalcoHome } from '../palcos/PalcoHome'
import { UrsoHome } from '../urso/UrsoHome'
import type { ScreenName } from '../components/Sidebar'
import { GENERAL_ONLY, api, useData } from '../data'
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
  const { data } = useData((a) => a.getHome(), [], 'home', GENERAL_ONLY)
  const news = useData((a) => a.getNews(), [], 'news', GENERAL_ONLY)
  const challenges = useData((a) => a.getChallenges(), [], 'challenges', GENERAL_ONLY)
  const { home, menu } = useAppStyle()
  const skin = useSkin()
  const [cur, setCur] = useState(0)
  const needsProfile = skin === 'encaixe' || skin === 'prisma' || skin === 'urso'
  const profile = useData((a) => (needsProfile ? a.getProfile() : Promise.resolve(null)), [needsProfile], undefined, GENERAL_ONLY)
  // só se lê o que as peças à vista pedem
  const discord = useData((a) => (home.includes('amigos') ? a.getDiscord() : Promise.resolve(null)), [home.includes('amigos')], undefined, ['discord'])
  const discover = useData((a) => (home.includes('breve') ? a.getDiscover() : Promise.resolve(null)), [home.includes('breve')], undefined, ['loja'])
  const launch = useLauncher()
  if (!data) return <Screen>{null}</Screen>
  const items = news.data ?? []
  const openNews = (n: NewsItem): void => { void api().openNews(n.steamAppId, n.id).catch(() => undefined) }
  const stage = isConsole(skin) ? withElsewhere(data.recentGames, data.elsewhere, 6) : isPalco(skin) ? withElsewhere(data.recentGames, data.elsewhere, 9) : skin === 'urso' ? withElsewhere(data.recentGames, data.elsewhere, 5) : []
  const slides = heroSlides(data.recentGames, items, data.elsewhere)
  // o jogo com que o destaque abre já se vê em grande: aqui ficam os outros
  const front = slides[0]?.kind === 'game' ? slides[0].game.id : null
  const others = data.recentGames.filter((g) => g.id !== front).slice(0, 8)
  const pieces: Record<HomePiece, ReactNode> = {
    desafios: <Challenges data={challenges.data} onOpenBacklog={onOpenBacklog} />,
    continuar: (others.length > 0 || data.recentGames.length === 0) && (
      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <SectionTitle>Continuar a jogar</SectionTitle>
          <button type="button" onClick={() => onNavigate('library')} style={{ border: 0, background: 'none', padding: 0, font: 'inherit', fontSize: 14, fontWeight: 500, color: t.accentText, cursor: 'pointer' }}>Ver biblioteca</button>
        </div>
        {data.recentGames.length === 0
          ? <Panel><Empty>Ainda não há jogos jogados. Abre um jogo da biblioteca para começar.</Empty></Panel>
          : <RecentGames games={others} onOpen={onOpenGame} onPlay={(game) => void launch.start(game)} />}
      </section>
    ),
    novidades: items.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
            <SectionTitle>Novidades da Steam</SectionTitle>
            <span style={{ fontSize: 12, color: t.sub }}>Anúncios dos jogos que jogaste há menos tempo</span>
          </div>
          <NewsCards items={items.slice(0, 6)} onOpen={openNews} />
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
      ) : isPalco(skin) && stage.length > 0 ? (
        <PalcoHome kind={skin} games={stage} cur={cur} onCur={setCur} onOpen={onOpenGame} onPlay={(g) => void launch.start(g)} height={homeHeight(menu)} profile={profile.data} />
      ) : skin === 'urso' && stage.length > 0 ? (
        <UrsoHome games={stage} cur={cur} onCur={setCur} onOpen={onOpenGame} onPlay={(g) => void launch.start(g)} profile={profile.data} />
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

/** Os últimos jogos, em filas cheias. */
function RecentGames({ games, onOpen, onPlay }: { games: GameCardData[]; onOpen: (id: number) => void; onPlay: (g: GameCardData) => void }): JSX.Element {
  const { grid, shown } = useFullRows<HTMLDivElement>(games.length)
  return (
    <div ref={grid} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
      {games.slice(0, shown).map((g) => <GameCard key={g.id} game={g} onOpen={onOpen} onPlay={onPlay} />)}
    </div>
  )
}

function NewsCards({ items, onOpen }: { items: NewsItem[]; onOpen: (n: NewsItem) => void }): JSX.Element {
  const { grid, shown } = useFullRows<HTMLDivElement>(items.length)
  return (
    <div ref={grid} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
      {items.slice(0, shown).map((n) => <NewsCard key={n.id} news={n} onOpen={onOpen} />)}
    </div>
  )
}
