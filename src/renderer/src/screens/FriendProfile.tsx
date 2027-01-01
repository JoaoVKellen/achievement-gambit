import { useEffect, useRef, useState } from 'react'
import type { AccountId, FriendProfile, FriendView } from '../../../shared/api'
import type { FriendPage } from '../../../shared/friendPage'
import { accentPalette, petIn, sectionLayout, type SectionKey } from '../../../shared/profileCustom'
import { sheetOf } from '../../../shared/profileSheet'
import { Panel, Screen } from '../components/ui'
import {
  ActivityMap, CompletedGames, Featured, NumbersRow, PROFILE_CSS, Rarest, RecentFeed, Showcase, StoreHours, artOf
} from '../components/ProfileSections'
import { EDITOR_CSS } from '../components/ProfileEditor'
import { GenreDna, LifeLine, Soundtrack, TopFiveList, TrophyShelf } from '../components/ProfileExtras'
import { EntranceFx, HEAD_CSS, Material, ProfileHead } from '../components/ProfileHead'
import { PlayerCard, PlayerCardBlock, type CardData } from '../components/PlayerCard'
import { BlockGrid } from '../blocos/BlockGrid'
import { ArtOwner, useBannerArt } from '../components/Cosmetics'
import { NO_SCENE } from '../../../shared/cosmetics'
import { playOpening } from '../openings'
import { IconChat } from '../components/Icons'
import { useAmbientArt, useProfileScene } from '../ambient'
import { FriendLook } from '../themeArea'
import { pane, rad } from '../glass'
import { Avatar } from '../look'
import { api } from '../data'
import { fmtNum } from '../format'
import { PAGE_PET_ROOM, PagePet } from '../pet/ProfilePet'
import { useTheme } from '../theme'
import { Banner, GRID_CSS, PlatformChips } from './Profile'

/** Texto do convite, para o amigo que ainda não tem o Ourox (abre na conversa, para enviar ou mudar). */
export const INVITE_TEXT = 'Experimenta o Ourox: junta os jogos de todas as lojas e as conquistas num sítio só. https://github.com/joaovkellen/ourox/releases/latest'

const btn = (t: ReturnType<typeof useTheme>, strong = false): React.CSSProperties => ({
  height: 36, padding: '0 16px', borderRadius: rad(12), border: strong ? 0 : `1px solid ${t.edge}`, background: strong ? '#5865F2' : t.fill,
  color: strong ? '#FFFFFF' : t.text, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6
})

function since(ms: number, now: number): string {
  const min = Math.max(1, Math.round((now - ms) / 60_000))
  return min < 60 ? `há ${min} min` : `há ${Math.floor(min / 60)} h ${min % 60} min`
}

/**
 * Perfil de um amigo (0.16.2): o mesmo ecrã do Perfil, só para ver, com o aspeto que o amigo escolheu.
 * Sem a página (amigo com uma versão antiga) mostra o resumo; sem nada, o nome do Discord e o convite.
 * Se a página não chegou por uma falha (page undefined), não se sabe o que o amigo escondeu: não mostra números.
 */
export function FriendProfileScreen({ friend, onBack, onChat }: { friend: FriendView; onBack: () => void; onChat: (invite?: string) => void }): JSX.Element {
  const t = useTheme()
  const [state, setState] = useState<{ profile: FriendProfile | null; page: FriendPage | null | undefined } | undefined>(undefined)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    setState(undefined)
    Promise.all([api().getFriendProfile(friend.id).catch(() => null), api().getFriendPage(friend.id).catch(() => undefined)])
      .then(([profile, page]) => { if (live) setState({ profile, page }) })
    return () => { live = false }
  }, [friend.id, attempt])
  // com o perfil aberto: o que o amigo muda troca-se no sítio, sem voltar a "A carregar"
  const shown = useRef(state)
  shown.current = state
  useEffect(() => {
    let live = true
    let busy = false
    const update = async (again = false): Promise<void> => {
      if (busy || !shown.current) return
      busy = true
      try {
        const profile = await api().getFriendProfile(friend.id)
        const old = shown.current
        if (!live || !old || (!again && JSON.stringify(profile) === JSON.stringify(old.profile))) return
        const page = again || profile?.pageAt !== old.profile?.pageAt || !old.page ? await api().getFriendPage(friend.id) : old.page
        if (live) setState({ profile, page })
      } catch {
        // sem ligação: fica o que já se via
      } finally {
        busy = false
      }
    }
    const off = api().onDataChanged(() => void update())
    // uma imagem grande ainda não tinha chegado
    const late = setInterval(() => { if (shown.current?.page?.images) void update(true) }, 15_000)
    return () => {
      live = false
      off()
      clearInterval(late)
    }
  }, [friend.id])

  const back = (
    <button type="button" onClick={onBack} style={{ ...btn(t), alignSelf: 'flex-start' }}>← Amigos</button>
  )
  if (state === undefined) return <Screen>{back}<p style={{ margin: 0, fontSize: 13, color: t.sub }}>A carregar o perfil…</p></Screen>
  if (state.page && state.profile) {
    // os conjuntos com código deste perfil pedem-se em nome do amigo
    return (
      <FriendLook code={state.page.theme} label={`Perfil de ${state.page.name ?? friend.name}`}>
        <ArtOwner.Provider value={friend.id}><FullProfile friend={friend} profile={state.profile} fp={state.page} onBack={onBack} onChat={() => onChat()} /></ArtOwner.Provider>
      </FriendLook>
    )
  }
  return (
    <Screen>
      {back}
      <Panel style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Avatar url={state.profile?.discordAvatarUrl ?? friend.avatarUrl} name={friend.name} emblem={null} size={56} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{friend.name}</h1>
            {state.profile && <div style={{ fontSize: 13, color: t.sub }}>Nível {state.profile.level}{state.profile.title ? ` · ${state.profile.title}` : ''}</div>}
          </div>
          <button type="button" onClick={() => onChat()} style={btn(t)}><IconChat size={14} />Conversar</button>
        </div>
        {state.page === undefined ? (
          <>
            <p role="status" style={{ margin: 0, fontSize: 14, color: t.sub }}>Não foi possível carregar o perfil de {friend.name}. Vê a ligação à internet e tenta outra vez.</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} style={{ ...btn(t), alignSelf: 'flex-start' }}>Tentar outra vez</button>
          </>
        ) : state.profile ? (
          <>
            <ShortStats p={state.profile} />
            <p style={{ margin: 0, fontSize: 13, color: t.sub }}>{friend.name} tem uma versão antiga do Ourox: o perfil inteiro aparece quando atualizar.</p>
          </>
        ) : (
          <>
            <p style={{ margin: 0, fontSize: 14, color: t.sub }}>{friend.name} ainda não tem o Ourox, ou não partilha o perfil (Definições › Discord).</p>
            <button type="button" onClick={() => onChat(INVITE_TEXT)} style={{ ...btn(t, true), alignSelf: 'flex-start' }}>Convidar para o Ourox</button>
          </>
        )}
      </Panel>
    </Screen>
  )
}

function ShortStats({ p }: { p: FriendProfile }): JSX.Element {
  const t = useTheme()
  const stat = (label: string, value: string): JSX.Element => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 90 }}>
      <span style={{ fontSize: 20, fontWeight: 700, color: t.text }}>{value}</span>
      <span style={{ fontSize: 12, color: t.sub }}>{label}</span>
    </div>
  )
  return (
    <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
      {stat('jogos', fmtNum(p.stats.games))}
      {stat('horas', fmtNum(Math.round(p.stats.hours)))}
      {stat('conquistas', fmtNum(p.stats.achievements))}
      {stat('lendárias', fmtNum(p.stats.legendary))}
    </div>
  )
}

function FullProfile({ friend, profile, fp, onBack, onChat }: { friend: FriendView; profile: FriendProfile; fp: FriendPage; onBack: () => void; onChat: () => void }): JSX.Element {
  const t = useTheme()
  const pd = fp.page
  const c = fp.custom
  // com a secção do jogo favorito escondida, a arte vem do perfil curto, que o traz na mesma
  const gameArt = pd.favorite ? artOf(pd.favorite) : profile.favorite ? artOf({ steamAppId: profile.favorite.steamAppId, coverUrl: null }) : null
  useAmbientArt(gameArt ?? undefined)
  const bg = c.background
  const bannerArt = useBannerArt(fp.banner, c)
  useProfileScene({
    art: bg === 'jogo' ? gameArt ?? undefined : bg === 'liso' ? null : bg === 'banner' ? bannerArt : fp.backgroundUrl ?? undefined,
    own: bg === 'liso' || (bg === 'banner' ? !!bannerArt : bg === 'imagem' && !!fp.backgroundUrl),
    blur: c.blur,
    accent: c.accent !== 'jogo' ? accentPalette(c.accent) : undefined,
    rail: false
  })
  const pet = petIn(c, 'pagina')
  const level = profile.level
  const name = fp.name ?? friend.name
  const avatarUrl = fp.avatarUrl ?? profile.discordAvatarUrl ?? friend.avatarUrl
  const gap = t.flow && c.material === 'atual' ? 0 : 18
  const now = Date.now()
  // o jogo aberto vem do perfil curto (atualizado mais vezes) e só enquanto o amigo está online
  const playing = friend.playing
  const statusText = playing ? `A jogar ${playing.name} · ${since(playing.since, now)}` : pd.status === 'ocupado' ? 'Ocupado' : friend.status === 'offline' ? 'Offline' : 'Disponível'
  const linked = (id: 'steam' | AccountId): boolean => fp.linked.includes(id)

  const playerCard: CardData = {
    name, title: profile.title, level, achievements: pd.numbers.achievements, complete: pd.numbers.complete, avatarUrl, banner: fp.banner,
    scene: c.scene === NO_SCENE ? null : bannerArt, custom: { nameFont: c.nameFont, bannerY: c.bannerY }
  }
  const section = (k: SectionKey): JSX.Element | null => {
    switch (k) {
      case 'numeros': return <NumbersRow n={pd.numbers} />
      case 'destaque': return <Featured page={pd} editing={false} />
      case 'rara': return <Rarest a={pd.rarest} />
      case 'vitrine': return <Showcase page={pd} editing={false} />
      case 'mapa': return <ActivityMap activity={pd.activity} />
      case 'lojas': return <StoreHours stores={pd.stores} />
      case 'atividade': return <RecentFeed items={pd.recent} />
      case 'completos': return <CompletedGames items={pd.completed} near={pd.nearComplete} />
      case 'estante': return <TrophyShelf level={level} items={pd.completed} shelf={c.shelf} />
      case 'cartao': return <PlayerCard {...playerCard} />
      case 'linha': return <LifeLine items={pd.timeline} />
      case 'som': return <Soundtrack song={c.song} />
      case 'adn': return <GenreDna genres={pd.genres} />
      case 'cinco': return <TopFiveList value={c.topFive} />
    }
  }

  return (
    <Screen gap={gap} top={24}>
      <style>{PROFILE_CSS + GRID_CSS + EDITOR_CSS + HEAD_CSS}</style>
      {/* as aberturas desenhadas também fecham o perfil; as outras saem logo */}
      <button type="button" onClick={() => playOpening({ kind: c.entrance, banner: bannerArt, reverse: true, onDone: onBack })} style={{ ...btn(t), alignSelf: 'flex-start' }}>← Amigos</button>
      <EntranceFx key={friend.id} kind={c.entrance} banner={bannerArt} />
      <Material kind={c.material} corner={c.corner}>
      <ProfileHead
        label={`Perfil de ${name}`} custom={c} name={name} title={profile.title} titleEffect={fp.titleEffect ?? profile.titleEffect ?? ''} level={level}
        xpIntoLevel={fp.xpIntoLevel} xpForNext={fp.xpForNext} avatarUrl={avatarUrl} emblem={fp.emblem} tags={fp.tags}
        banner={<Banner banner={fp.banner} custom={c} />} sheet={sheetOf(pd, profile.stats.legendary, c.hidden)}
        actions={<ChatAndPlatforms name={friend.name} linked={linked} onChat={onChat} />}
      >
        <BioLine bio={pd.bio} status={statusText} dot={playing ? null : pd.status === 'ocupado' ? 'warn' : friend.status === 'offline' ? 'sub' : 'green'} />
      </ProfileHead>

      <div className="pf-wrap" style={pet ? { position: 'relative', paddingBottom: PAGE_PET_ROOM } : undefined}>
        {pet && <PagePet pet={pet} wear={c.petWear} />}
        {c.layout === 'blocos' && fp.blocks ? <BlockGrid blocks={c.blocks ?? []} facts={fp.blocks} pet={pet} card={<PlayerCardBlock {...playerCard} />} cardKey={JSON.stringify(playerCard)} /> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap }}>
          {sectionLayout(c.order, c.hidden).map(({ key, span, rows }) => (
            <div key={key} className="pf-cell" data-section={key} style={{ gridColumn: `span ${span}`, gridRow: rows && `span ${rows}` }}>{section(key)}</div>
          ))}
        </div>}
      </div>
      </Material>
    </Screen>
  )
}

function ChatAndPlatforms({ name, linked, onChat }: { name: string; linked: (id: 'steam' | AccountId) => boolean; onChat: () => void }): JSX.Element {
  const t = useTheme()
  return (
    <>
      <button type="button" onClick={onChat} style={btn(t)} aria-label={`Conversar com ${name}`}><IconChat size={14} />Conversar</button>
      <PlatformChips linked={linked} />
    </>
  )
}

/** Bio e estado do amigo; dot null = a jogar agora. */
function BioLine({ bio, status, dot }: { bio: string; status: string; dot: 'warn' | 'sub' | 'green' | null }): JSX.Element {
  const t = useTheme()
  return (
    <>
      {bio && <p style={{ margin: 0, fontSize: 14, color: t.text, opacity: 0.85, lineHeight: 1.45 }}>{bio}</p>}
      <div>
        <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 28, padding: '0 12px', borderRadius: rad(999), background: t.fill, fontSize: 12, fontWeight: 600 }}>
          {dot === null ? <span className="ag-live" aria-hidden="true" /> : <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: t[dot] }} />}
          {status}
        </span>
      </div>
    </>
  )
}
