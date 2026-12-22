import { useEffect, useState } from 'react'
import type { AccountId, FriendProfile, FriendView } from '../../../shared/api'
import type { FriendPage } from '../../../shared/friendPage'
import { accentPalette, sectionLayout, type SectionKey } from '../../../shared/profileCustom'
import { recentMedals } from '../../../shared/profileLook'
import { ProgressBar } from '../components/ProgressBar'
import { Panel, Screen } from '../components/ui'
import {
  ActivityMap, CompletedGames, Featured, NumbersRow, PROFILE_CSS, Rarest, RecentFeed, Showcase, StoreHours, artOf
} from '../components/ProfileSections'
import { EDITOR_CSS, frameLook } from '../components/ProfileEditor'
import { IconChat } from '../components/Icons'
import { useAmbientArt, useProfileScene } from '../ambient'
import { pane } from '../glass'
import { Avatar, Tag, TitleText, medalSrc } from '../look'
import { api } from '../data'
import { fmtNum } from '../format'
import { useTheme } from '../theme'
import { Banner, GRID_CSS, PlatformChips, bannerImage } from './Profile'

/** Texto do convite, para o amigo que ainda não tem o Ourox (abre na conversa, para enviar ou mudar). */
export const INVITE_TEXT = 'Experimenta o Ourox: junta os jogos de todas as lojas e as conquistas num sítio só. https://github.com/joaovkellen/achievement-gambit/releases/latest'

const btn = (t: ReturnType<typeof useTheme>, strong = false): React.CSSProperties => ({
  height: 36, padding: '0 16px', borderRadius: 12, border: strong ? 0 : `1px solid ${t.edge}`, background: strong ? '#5865F2' : t.fill,
  color: strong ? '#FFFFFF' : t.text, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6
})

function since(ms: number, now: number): string {
  const min = Math.max(1, Math.round((now - ms) / 60_000))
  return min < 60 ? `há ${min} min` : `há ${Math.floor(min / 60)} h ${min % 60} min`
}

/**
 * Perfil de um amigo (0.16.2): o mesmo ecrã do Perfil, só para ver, com o aspeto que o amigo escolheu.
 * Sem a página (amigo com uma versão antiga) mostra o resumo; sem nada, o nome do Discord e o convite.
 */
export function FriendProfileScreen({ friend, onBack, onChat }: { friend: FriendView; onBack: () => void; onChat: (invite?: string) => void }): JSX.Element {
  const t = useTheme()
  const [state, setState] = useState<{ profile: FriendProfile | null; page: FriendPage | null } | undefined>(undefined)
  useEffect(() => {
    let live = true
    setState(undefined)
    Promise.all([api().getFriendProfile(friend.id).catch(() => null), api().getFriendPage(friend.id).catch(() => null)])
      .then(([profile, page]) => { if (live) setState({ profile, page }) })
    return () => { live = false }
  }, [friend.id])

  const back = (
    <button type="button" onClick={onBack} style={{ ...btn(t), alignSelf: 'flex-start' }}>← Amigos</button>
  )
  if (state === undefined) return <Screen>{back}<p style={{ margin: 0, fontSize: 13, color: t.sub }}>A carregar o perfil…</p></Screen>
  if (state.page && state.profile) return <FullProfile friend={friend} profile={state.profile} fp={state.page} back={back} onChat={() => onChat()} />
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
        {state.profile ? (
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

function FullProfile({ friend, profile, fp, back, onChat }: { friend: FriendView; profile: FriendProfile; fp: FriendPage; back: JSX.Element; onChat: () => void }): JSX.Element {
  const t = useTheme()
  const pd = fp.page
  const c = fp.custom
  // com a secção do jogo favorito escondida, a arte vem do perfil curto, que o traz na mesma
  const gameArt = pd.favorite ? artOf(pd.favorite) : profile.favorite ? artOf({ steamAppId: profile.favorite.steamAppId, coverUrl: null }) : null
  useAmbientArt(gameArt)
  const bg = c.background
  useProfileScene({
    art: bg === 'jogo' ? gameArt ?? undefined : bg === 'liso' ? null : bg === 'banner' ? bannerImage(fp.banner) : fp.backgroundUrl ?? undefined,
    blur: c.blur,
    accent: c.accent !== 'jogo' ? accentPalette(c.accent) : undefined,
    rail: false
  })
  const level = profile.level
  const name = fp.name ?? friend.name
  const medals = recentMedals(level)
  const frame = frameLook(c.frame, t, level)
  const gap = t.flow ? 0 : 18
  const now = Date.now()
  // o jogo aberto vem do perfil curto (atualizado mais vezes) e só enquanto o amigo está online
  const playing = friend.playing
  const statusText = playing ? `A jogar ${playing.name} · ${since(playing.since, now)}` : pd.status === 'ocupado' ? 'Ocupado' : friend.status === 'offline' ? 'Offline' : 'Disponível'
  const dot = pd.status === 'ocupado' ? t.warn : friend.status === 'offline' ? t.sub : t.green
  const linked = (id: 'steam' | AccountId): boolean => fp.linked.includes(id)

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
    }
  }

  return (
    <Screen gap={gap} top={24}>
      <style>{PROFILE_CSS + GRID_CSS + EDITOR_CSS}</style>
      {back}
      <section aria-label={`Perfil de ${name}`} style={{ borderRadius: 20, overflow: 'hidden', ...pane(t) }}>
        <div style={{ position: 'relative' }}>
          <Banner banner={fp.banner} y={c.bannerY} dark={c.bannerDark} editing={false} onFrame={() => undefined} />
          {medals.length > 0 && (
            <div role="group" aria-label="Medalhas de nível" style={{ position: 'absolute', right: 16, top: 14, display: 'flex', gap: 6, padding: '6px 10px', borderRadius: 999, background: 'rgba(8,9,12,0.45)', border: '1px solid rgba(255,255,255,0.12)', WebkitBackdropFilter: 'blur(12px)', backdropFilter: 'blur(12px)' }}>
              {medals.map((m) => (
                <img key={m.level} src={medalSrc(m.medal as string)} alt={`Medalha de nível ${m.level}, ${m.material}`} title={`${m.title} · nível ${m.level}`} width={30} height={30} style={{ display: 'block', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.35))' }} />
              ))}
            </div>
          )}
        </div>
        <div style={{ position: 'relative', padding: '0 22px 16px', display: 'flex', gap: 18, flexWrap: 'wrap' }}>
          <div data-testid="avatar-frame" data-frame={c.frame} style={{ position: 'relative', marginTop: -44, width: 102, height: 102, flex: '0 0 102px', borderRadius: '50%', padding: 3, boxSizing: 'border-box', boxShadow: frame.glow }}>
            <div aria-hidden="true" className={frame.spin ? 'pf-spin' : undefined} style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: frame.background }} />
            <div style={{ position: 'relative' }}>
              <Avatar url={fp.avatarUrl ?? profile.discordAvatarUrl ?? friend.avatarUrl} name={name} emblem={fp.emblem} size={96} />
            </div>
          </div>
          <div style={{ flex: '1 1 320px', minWidth: 0, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', columnGap: 12, rowGap: 4, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.15 }}>{name}</h1>
              {profile.title && <TitleText text={profile.title} effect={fp.titleEffect ?? profile.titleEffect ?? ''} size={15} align="baseline" />}
              <span style={{ fontSize: 13, color: t.sub }}>Nível {level}</span>
            </div>
            {fp.tags.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{fp.tags.map((k) => <Tag key={k} k={k} />)}</div>}
            {pd.bio && <p style={{ margin: 0, fontSize: 14, color: t.text, opacity: 0.85, lineHeight: 1.45 }}>{pd.bio}</p>}
            <div>
              <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 28, padding: '0 12px', borderRadius: 999, background: t.fill, fontSize: 12, fontWeight: 600 }}>
                {playing ? <span className="ag-live" aria-hidden="true" /> : <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: dot }} />}
                {statusText}
              </span>
            </div>
          </div>
          <div style={{ paddingTop: 14, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 12, marginLeft: 'auto' }}>
            <button type="button" onClick={onChat} style={btn(t)} aria-label={`Conversar com ${friend.name}`}><IconChat size={14} />Conversar</button>
            <PlatformChips linked={linked} />
          </div>
        </div>
        <div style={{ padding: '0 22px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <ProgressBar value={fp.xpIntoLevel} max={fp.xpForNext} height={6} />
          <span style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(fp.xpIntoLevel)} / {fmtNum(fp.xpForNext)} XP para o nível {level + 1}</span>
        </div>
      </section>

      <div className="pf-wrap">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap }}>
          {sectionLayout(c.order, c.hidden).map(({ key, span }) => (
            <div key={key} className="pf-cell" data-section={key} style={{ gridColumn: `span ${span}` }}>{section(key)}</div>
          ))}
        </div>
      </div>
    </Screen>
  )
}
