import { useMemo, useState } from 'react'
import { fmtAgo, fmtDay, fmtHours, fmtNum } from '../renderer/src/format'
import { rad } from '../renderer/src/glass'
import { Avatar, Tag, TitleText, bannerSrc, medalSrc } from '../renderer/src/look'
import { FrameRing } from '../renderer/src/components/ProfileEffects'
import { Particles, particlesOf } from '../renderer/src/components/Particles'
import { calm, useWindowVisible } from '../renderer/src/components/motion'
import { BANNER_GRADIENTS, frameLook } from '../renderer/src/profileFrames'
import { PLATFORM_SHORT, ThemeContext, useTheme, withAccent } from '../renderer/src/theme'
import type { Platform } from '../shared/api'
import type { MobileGame, MobileSnapshot } from '../shared/mobile/snapshot'
import { secretSet, type ParticleKey } from '../shared/cosmetics'
import { accentPalette } from '../shared/profileCustom'
import { recentMedals } from '../shared/profileLook'
import type { SessionState } from './session'
import { AchievementRows, Art, Bar, card, Icon, Section, Stat, vivid } from './ui'
import { achievementsFor, almostDone, filterGames, ORDERS, pctOf, storesOf, weekOf, type AchievementList, type Order } from './views'

interface ScreenProps { s: MobileSnapshot; onGame: (id: number) => void }

const storeName = (g: MobileGame): string => g.emulation ?? (g.stores.map((p) => PLATFORM_SHORT[p]).join(' + ') || 'Sem loja')
const ago = (ms: number): string => fmtAgo(Math.floor(ms / 1000))

export function syncText(state: SessionState): string {
  const when = state.snapshot ? ago(state.snapshot.sentAt) : ''
  return state.outdated ? 'Fecha e abre para atualizar' : state.offline ? `Sem rede · dados de ${when}` : `Atualizado ${when}`
}

function Sync({ state }: { state: SessionState }): JSX.Element {
  const ok = !state.offline && !state.outdated
  return <span role="status" className="mv-sync"><i style={{ background: ok ? '#7ED492' : '#E8C26A' }} />{syncText(state)}</span>
}

export function Home({ s, state, onGame, onAll }: ScreenProps & { state: SessionState; onAll: () => void }): JSX.Element {
  const t = useTheme()
  const week = useMemo(() => weekOf(s.days, new Date()), [s])
  const near = useMemo(() => almostDone(s.games), [s])
  const recent = useMemo(() => achievementsFor(s.achievements, s.games, 'recentes').slice(0, 5), [s])
  const names = useMemo(() => new Map(s.games.map((g) => [g.id, g.name])), [s])
  const last = s.games.reduce<MobileGame | null>((a, g) => ((g.last ?? 0) > (a?.last ?? 0) ? g : a), null)
  const most = Math.max(...week.days.map((d) => d.seconds), 1)
  return (
    <>
      <div className={`mv-hero${last ? '' : ' mv-hero-empty'}`}>
        {last && <Art game={last} kind="fundo" named={false} />}
        <span className="mv-hero-shade" />
        <div className="mv-hero-top"><img src="/icone-192.png" alt="Ourox" width={36} height={36} style={{ borderRadius: 10 }} /><Sync state={state} /></div>
        {last ? (
          <button type="button" className="mv-hero-text" onClick={() => onGame(last.id)}>
            <span style={{ color: t.accentBright, fontWeight: 600, fontSize: 14 }}>Último jogado · {storeName(last)}</span>
            <h1>{last.name}</h1>
            <span>{[fmtHours(last.hours), last.total > 0 && `${fmtNum(last.done)} de ${fmtNum(last.total)} conquistas`, last.last && fmtDay(last.last)].filter(Boolean).join(' · ')}</span>
            {last.total > 0 && <Bar value={last.done} max={last.total} color={t.accentBright} />}
          </button>
        ) : (
          <div className="mv-hero-text"><h1>Olá</h1><span>{s.games.length === 0 ? 'Ainda não há jogos no Ourox do PC.' : 'Joga qualquer coisa no PC e aparece aqui.'}</span></div>
        )}
      </div>
      <section className="mv-week" aria-label="Esta semana" style={card(t)}>
        <div>
          <span style={{ color: t.sub, fontSize: 14 }}>Esta semana</span>
          <strong>{fmtHours(week.seconds / 3600)}</strong>
          <span style={{ color: week.played > 0 ? t.green : t.sub, fontSize: 13 }}>{week.played === 0 ? 'ainda sem jogar' : `${week.played} ${week.played === 1 ? 'dia' : 'dias'} a jogar`}</span>
        </div>
        <div className="mv-week-bars" aria-hidden="true">
          {week.days.map((d, i) => (
            <span key={i}>
              <i style={{ height: d.seconds > 0 ? Math.max(6, (d.seconds / most) * 70) : 4, background: d.seconds === 0 ? t.fill : vivid(t), opacity: d.today || d.seconds === 0 ? 1 : 0.5 }} />
              <span style={{ color: d.today ? t.text : t.sub, fontWeight: d.today ? 700 : 500 }}>{d.letter}</span>
            </span>
          ))}
        </div>
      </section>
      {near.length > 0 && (
        <Section title="Quase a 100%">
          <div className="mv-strip">
            {near.map((g) => {
              const left = g.total - g.done
              return (
                <button key={g.id} type="button" className="mv-near" style={card(t)} onClick={() => onGame(g.id)}>
                  <Art game={g} kind="larga" named={false} lazy />
                  <span><b>{g.name}</b><span style={{ color: t.sub }}>{pctOf(g)}% · {left === 1 ? 'falta 1' : `faltam ${fmtNum(left)}`}</span><Bar value={g.done} max={g.total} /></span>
                </button>
              )
            })}
          </div>
        </Section>
      )}
      {recent.length > 0 && (
        <Section title="Conquistas recentes" aside={<button type="button" className="mv-link" style={{ color: 'var(--mv-link)' }} onClick={onAll}>Ver todas</button>}>
          <AchievementRows list={recent} sub={(a) => names.get(a.game) ?? null} />
        </Section>
      )}
    </>
  )
}

export function Library({ s, onGame, view, onView }: ScreenProps & { view: LibraryView; onView: (v: LibraryView) => void }): JSX.Element {
  const t = useTheme()
  const stores = useMemo(() => storesOf(s.games), [s])
  const list = useMemo(() => filterGames(s.games, view), [s, view])
  const order = ORDERS.findIndex((o) => o.key === view.order)
  const chip = (label: string, store: Platform | null): JSX.Element => {
    const on = view.store === store
    return <button key={label} type="button" className="mv-chip" aria-pressed={on} style={{ background: on ? t.accentBtn : t.fill, color: on ? t.onAccent : t.text, borderColor: t.edge }} onClick={() => onView({ ...view, store })}>{label}</button>
  }
  return (
    <>
      <h1 className="mv-title">Biblioteca</h1>
      <div className="mv-tools">
        <label className="mv-search" style={{ background: t.fill, borderColor: t.edge, color: t.sub }}>
          <Icon name="search" size={20} width={2} />
          <input type="search" aria-label="Procurar jogos" placeholder={`Procurar nos ${fmtNum(s.games.length)} jogos`} value={view.query} onChange={(e) => onView({ ...view, query: e.target.value })} style={{ color: t.text }} autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
        </label>
        {stores.length > 1 && <div className="mv-strip" role="group" aria-label="Lojas">{chip('Todas', null)}{stores.map((p) => chip(PLATFORM_SHORT[p], p))}</div>}
        <div className="mv-order" style={{ color: t.sub }}>
          <span role="status">{fmtNum(list.length)} {list.length === 1 ? 'jogo' : 'jogos'}</span>
          <button type="button" className="mv-link" style={{ color: 'var(--mv-link)' }} onClick={() => onView({ ...view, order: ORDERS[(order + 1) % ORDERS.length].key })}>Ordem: {ORDERS[order].name}</button>
        </div>
      </div>
      {list.length === 0 && <p className="mv-note" style={{ color: t.sub }}>{s.games.length === 0 ? 'Ainda não há jogos no Ourox do PC.' : 'Nenhum jogo com esse nome.'}</p>}
      <div className="mv-grid">
        {list.map((g) => {
          const pct = pctOf(g)
          return (
            <button key={g.id} type="button" className="mv-game" data-testid="game" aria-label={g.name} style={card(t)} onClick={() => onGame(g.id)}>
              <span className="mv-game-art"><Art game={g} kind="larga" lazy /><span className="mv-badge">{storeName(g)}</span></span>
              <span className="mv-game-text">
                <b>{g.name}</b>
                <span style={{ color: t.sub }}><span>{fmtHours(g.hours)}</span>{g.total > 0 && <b style={{ color: g.done === g.total ? t.green : t.accentText }}>{pct}%</b>}</span>
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}
export interface LibraryView { query: string; store: Platform | null; order: Order }

const LISTS: { key: AchievementList; name: string; empty: string }[] = [
  { key: 'recentes', name: 'Recentes', empty: 'Ainda não há conquistas desbloqueadas.' },
  { key: 'raras', name: 'Raras', empty: 'Ainda não há conquistas com raridade conhecida.' },
  { key: 'falta', name: 'Em falta', empty: 'Nada em falta nos jogos que já começaste.' }
]

export function Achievements({ s }: { s: MobileSnapshot }): JSX.Element {
  const t = useTheme()
  const [kind, setKind] = useState<AchievementList>('recentes')
  const list = useMemo(() => achievementsFor(s.achievements, s.games, kind), [s, kind])
  const names = useMemo(() => new Map(s.games.map((g) => [g.id, g.name])), [s])
  const n = s.numbers
  const round = 2 * Math.PI * 38
  return (
    <>
      <h1 className="mv-title">Conquistas</h1>
      <div className="mv-ring" style={card(t)}>
        <svg role="img" aria-label={`${n.completionPct}% de conclusão média`} width={92} height={92} viewBox="0 0 92 92">
          <circle cx="46" cy="46" r="38" fill="none" stroke={t.fill} strokeWidth="10" />
          {n.completionPct > 0 && <circle cx="46" cy="46" r="38" fill="none" stroke={vivid(t)} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(round * n.completionPct) / 100} ${round}`} transform="rotate(-90 46 46)" />}
          <text x="46" y="53" textAnchor="middle" fill={t.text} fontSize="21" fontWeight="800">{n.completionPct}%</text>
        </svg>
        <div>
          <strong>{fmtNum(n.achievements)}</strong>
          <span style={{ color: t.sub }}>desbloqueadas</span>
          <span style={{ color: t.green, marginTop: 6 }}>+{fmtNum(n.achievementsThisMonth)} este mês</span>
          <span style={{ color: t.green }}>{fmtNum(n.complete)} {n.complete === 1 ? 'jogo' : 'jogos'} a 100%</span>
        </div>
      </div>
      <div className="mv-tabs" role="group" aria-label="Que conquistas mostrar" style={{ background: t.fill }}>
        {LISTS.map((l) => <button key={l.key} type="button" aria-pressed={kind === l.key} style={kind === l.key ? { background: t.accentBtn, color: t.onAccent } : { color: t.text }} onClick={() => setKind(l.key)}>{l.name}</button>)}
      </div>
      {list.length > 0
        ? <AchievementRows key={kind} list={list} sub={(a) => [names.get(a.game), kind === 'falta' && a.text].filter(Boolean).join(' · ') || null} />
        : <p className="mv-note" style={{ color: t.sub }}>{LISTS.find((l) => l.key === kind)?.empty}</p>}
      {list.length > 0 && <p className="mv-note" style={{ color: t.sub, fontSize: 13 }}>A percentagem é a dos jogadores que têm a conquista.</p>}
    </>
  )
}

export function Game({ s, id, onBack }: { s: MobileSnapshot; id: number; onBack: () => void }): JSX.Element {
  const t = useTheme()
  const g = s.games.find((x) => x.id === id)
  const list = useMemo(() => {
    const own = s.achievements.filter((a) => a.game === id)
    return [...own.filter((a) => a.at !== null).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)), ...own.filter((a) => a.at === null).sort((a, b) => (b.rarity ?? -1) - (a.rarity ?? -1))]
  }, [s, id])
  const back = <button type="button" className="mv-back" aria-label="Voltar" onClick={onBack}><Icon name="back" width={2.2} /></button>
  if (!g) return <>{back}<p className="mv-note" style={{ color: t.sub, paddingTop: 60 }}>Este jogo já não está na biblioteca.</p></>
  return (
    <>
      <div className="mv-hero mv-hero-game">
        <Art game={g} kind="fundo" named={false} />
        <span className="mv-hero-shade" />
        {back}
        <div className="mv-hero-text"><h1>{g.name}</h1><span>{storeName(g)}{g.installed ? ' · instalado no PC' : ''}</span></div>
      </div>
      <div className="mv-stats">
        <Stat value={fmtHours(g.hours)} label="jogadas" />
        {g.total > 0 && <Stat value={`${pctOf(g)}%`} label="concluído" />}
        <Stat value={g.last ? fmtDay(g.last) : 'nunca'} label="última vez" />
      </div>
      <Section title="Conquistas" aside={g.total > 0 && <span style={{ color: t.sub, fontSize: 14 }}>{fmtNum(g.done)} de {fmtNum(g.total)}</span>}>
        {g.total > 0 && <Bar value={g.done} max={g.total} />}
        {list.length > 0
          ? <AchievementRows key={id} list={list} sub={(a) => a.text} />
          : <p className="mv-note" style={{ color: t.sub }}>{s.withoutList.includes(id) || g.total > 0 ? 'A lista deste jogo só está no PC: a biblioteca é grande e aqui cabem as dos jogos mais recentes.' : 'Este jogo não tem conquistas.'}</p>}
      </Section>
    </>
  )
}

export function Profile({ s, state, onForget }: { s: MobileSnapshot; state: SessionState; onForget: () => void }): JSX.Element {
  const base = useTheme()
  const p = s.profile
  const c = p.custom
  const own = accentPalette(c.accent)
  const t = own ? withAccent(base, own) : base
  const [asking, setAsking] = useState(false)
  const shown = (k: (typeof c.hidden)[number]): boolean => !c.hidden.includes(k)
  const frame = frameLook(c.frame, t, p.level)
  const banner = p.banner.kind === 'file' ? p.banner.url : bannerSrc(p.banner.key)
  const gradient = p.banner.kind === 'preset' ? BANNER_GRADIENTS[p.banner.key] : undefined
  const medal = recentMedals(p.level).at(-1)
  const most = Math.max(...p.page.stores.map((x) => x.hours), 1)
  const n = p.page.numbers
  const visible = useWindowVisible()
  const kind = particlesOf(c, 'cabecalho')
  // as de um tema com código vêm do servidor e só se veem no PC
  const drops = visible && !calm() && kind && !secretSet(kind) ? kind as Exclude<ParticleKey, 'nenhuma'> : null
  return (
    <ThemeContext.Provider value={t}>
      <div className="mv-banner" style={{ background: gradient ?? t.surface }}>
        {banner && <img src={banner} alt="" style={{ objectPosition: `center ${c.bannerY}%` }} />}
        {c.bannerDark > 0 && <span style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${c.bannerDark / 100})` }} />}
        {drops && <Particles kind={drops} where="cabecalho" color={c.particlesTint === 'tema' ? t.accentText : null} amount={c.particlesAmount} speed={c.particlesSpeed} />}
        {medal?.medal && <img className="mv-medal" src={medalSrc(medal.medal)} alt={`Medalha de nível ${medal.level}`} width={48} height={48} />}
      </div>
      <div className="mv-head">
        <span style={{ position: 'relative', width: 102, height: 102, padding: 3, boxSizing: 'border-box', borderRadius: '50%', boxShadow: frame.glow }}>
          <FrameRing frame={c.frame} look={frame} size={102} />
          <span style={{ position: 'relative', display: 'block' }}><Avatar url={p.avatarUrl} name={p.name ?? '?'} emblem={p.emblem} size={96} /></span>
        </span>
        <div className="mv-head-row">
          <div style={{ minWidth: 0 }}><h1>{p.name ?? 'Jogador'}</h1>{p.title && <TitleText text={p.title} effect={p.titleEffect ?? 'liso'} size={16} />}</div>
          <div style={{ textAlign: 'right', flex: 'none' }}><b style={{ fontSize: 18 }}>Nível {p.level}</b><div style={{ fontSize: 13, color: t.sub }}>{fmtNum(p.xpIntoLevel)} de {fmtNum(p.xpForNext)} XP</div></div>
        </div>
        <Bar value={p.xpIntoLevel} max={p.xpForNext} height={8} />
        {p.tags.length > 0 && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{p.tags.map((k) => <Tag key={k} k={k} fx={c.tagFx[k]} />)}</div>}
        {p.page.bio && <p style={{ margin: 0, fontSize: 15 }}>{p.page.bio}</p>}
      </div>
      {shown('numeros') && <div className="mv-stats"><Stat value={fmtNum(n.games)} label="jogos" /><Stat value={fmtNum(n.hours)} label="horas" /><Stat value={fmtNum(n.achievements)} label="conquistas" /></div>}
      {shown('vitrine') && p.page.showcase.length > 0 && (
        <Section title="Vitrine">
          <div className="mv-strip">
            {p.page.showcase.map((e) => {
              const g = e.kind === 'game' ? e.game : null
              const own = g ?? s.games.find((x) => x.id === (e.kind === 'achievement' ? e.achievement.gameId : 0))
              const art = { id: own?.id ?? 0, name: own?.name ?? '', appId: g ? g.steamAppId : (own as MobileGame | undefined)?.appId ?? null, cover: g ? g.coverUrl : (own as MobileGame | undefined)?.cover ?? null }
              const text = e.kind === 'game'
                ? { name: e.game.name, line: [fmtHours(e.game.hoursPlayed), e.game.achievementsTotal > 0 && `${Math.floor((e.game.achievementsUnlocked / e.game.achievementsTotal) * 100)}%`].filter(Boolean).join(' · ') }
                : { name: e.achievement.name, line: e.achievement.gameName }
              return (
                <div key={`${e.kind}-${e.kind === 'game' ? e.game.id : e.achievement.id}`} className="mv-piece" style={{ borderColor: t.edge, borderRadius: rad(18) }}>
                  <Art game={art} kind="larga" named={false} lazy /><span className="mv-piece-text"><b>{text.name}</b><span>{text.line}</span></span>
                </div>
              )
            })}
          </div>
        </Section>
      )}
      {shown('lojas') && p.page.stores.length > 0 && (
        <Section title="Horas por loja">
          <div className="mv-stores" style={card(t)}>
            {p.page.stores.map((x) => <div key={x.platform}><span>{PLATFORM_SHORT[x.platform]}</span><Bar value={x.hours} max={most} height={8} /><span style={{ color: t.sub, textAlign: 'right' }}>{fmtNum(x.hours)} h</span></div>)}
          </div>
        </Section>
      )}
      <Section title="Ligação ao PC">
        <div className="mv-pc" style={card(t)}>
          <Icon name="pc" /><span style={{ flex: 1 }}>{syncText(state)}</span>
          {!asking && <button type="button" className="mv-small" aria-label="Desligar este telemóvel" style={{ borderColor: t.edge, background: t.fill, color: t.text }} onClick={() => setAsking(true)}>Desligar</button>}
          {asking && (
            <div style={{ flexBasis: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span style={{ fontSize: 14, color: t.sub }}>Os dados saem deste telemóvel. Para voltar a ligar, precisas de um código novo no PC.</span>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="mv-small" style={{ borderColor: t.edge, background: t.fill, color: t.text }} onClick={() => setAsking(false)}>Cancelar</button>
                <button type="button" className="mv-small" style={{ borderColor: 'transparent', background: t.accentBtn, color: t.onAccent }} onClick={onForget}>Desligar mesmo</button>
              </div>
            </div>
          )}
        </div>
      </Section>
    </ThemeContext.Provider>
  )
}
