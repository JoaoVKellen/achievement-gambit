import { memo, useState, type CSSProperties, type ReactNode } from 'react'
import { GENRE_NAMES, type GameCard, type Platform, type RecentActivity, type ShowcaseEntry } from '../../../shared/api'
import { BLOCKS, BLOCK_PERIODS, formOf, houseRooms, isDrawnFrame, sourceStore, type BlockFacts, type ProfileBlock } from '../../../shared/profileBlocks'
import { cleanRooms } from '../../../shared/pet/house'
import type { PetId } from '../../../shared/pet/settings'
import { ACCENT_SWATCHES, accentPalette } from '../../../shared/profileCustom'
import { Cover, WideThumb } from '../components/GameArt'
import { IconTrophy } from '../components/Icons'
import { NAME_STYLE, materialTheme, usePageTheme } from '../components/ProfileHead'
import { lifeText } from '../components/ProfileExtras'
import { softSrc } from '../cosmeticArt'
import { api } from '../data'
import { fmtAgo, fmtDuration, fmtNum, fmtPct } from '../format'
import { glass } from '../glass'
import { House } from '../pet/House'
import { PLATFORM_SHORT, useTheme, withAccent, type Theme } from '../theme'

const STORE_COLOR: Record<Platform, string> = {
  steam: '#66C0F4', epic: '#C9CED8', gog: '#B57BE6', xbox: '#5DC21E', ubisoft: '#6FA8FF', ea: '#FF6B6B', psn: '#4C9BFF', nintendo: '#FF5A5A', battlenet: '#3FD0FF', rockstar: '#FCAF17', native: '#9AA3B5', emulacao: '#F0B35A'
}
const IN_STORE: Partial<Record<Platform, string>> = { native: 'em jogos sem loja', emulacao: 'em emulação' }
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const dateOf = (day: string): Date => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12) }
const keyOf = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many)
/** abaixo de 10 horas a décima conta */
const hoursText = (h: number): string => (h < 10 ? h.toLocaleString('pt-PT', { maximumFractionDigits: 1 }) : fmtNum(Math.round(h)))

/** "na Steam", "em Valdoria" ou nada */
function whereOf(b: ProfileBlock, f: BlockFacts): string {
  const store = sourceStore(b.source)
  return store ? ` ${IN_STORE[store] ?? `na ${PLATFORM_SHORT[store]}`}` : f.where ? ` em ${f.where}` : ''
}
const periodOf = (b: ProfileBlock): string => BLOCK_PERIODS.find((p) => p.key === b.period)?.text ?? ''

/* ───────────── peças ───────────── */

const vars = (v: Record<`--${string}`, string | number>): CSSProperties => v as CSSProperties
const None = ({ children }: { children: ReactNode }): JSX.Element => <p className="none">{children}</p>
const Num = ({ v, children }: { v: string; children: ReactNode }): JSX.Element => <div className="num" style={vars({ '--n': Math.max(3, v.length) })}><b>{v}</b><span>{children}</span></div>
/** n: quantas letras tem a frase, para ela encher o bloco sem transbordar */
const Say = ({ text, children }: { text: string; children: ReactNode }): JSX.Element => <p className={text.length > 78 ? 'say long' : 'say'} style={vars({ '--n': Math.max(24, text.length) })}>{children}</p>
/** uma frase com um número em destaque entre * */
function Phrase({ text }: { text: string }): JSX.Element {
  const [before, strong, ...after] = text.split('*')
  return <Say text={text}>{before}<b>{strong}</b>{after.join('*')}</Say>
}
const Arc = ({ from, to, r, width, color }: { from: number; to: number; r: number; width: number; color: string }): JSX.Element => {
  const all = 2 * Math.PI * r
  return <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth={width} strokeDasharray={`${Math.max(0, to - from) * all} ${all}`} strokeDashoffset={-from * all} transform="rotate(-90 50 50)" />
}
const Tile = ({ g, children }: { g: GameCard; children?: ReactNode }): JSX.Element => <figure className="tile"><Cover g={g} style={{ position: 'absolute', inset: 0, aspectRatio: 'auto' }} />{children ?? <figcaption>{g.name}</figcaption>}</figure>

function Prize({ url }: { url: string | null }): JSX.Element {
  const [failed, setFailed] = useState(false)
  return url && !failed ? <img src={url} alt="" onError={() => setFailed(true)} /> : <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center' }}><IconTrophy size={44} /></span>
}
/** uma peça da vitrine: jogo ou conquista */
const Piece = ({ e, wide }: { e: ShowcaseEntry; wide?: boolean }): JSX.Element =>
  e.kind === 'achievement' ? <figure className="tile won"><Prize url={e.achievement.iconUrl} /><span>{e.achievement.name}</span></figure>
    : wide ? <figure className="tile"><WideThumb g={e.game} style={{ position: 'absolute', inset: 0 }} /><figcaption>{e.game.name}</figcaption></figure> : <Tile g={e.game} />
const pieceKey = (e: ShowcaseEntry): string => (e.kind === 'game' ? `j${e.game.id}-${e.game.name}` : `c${e.achievement.id}-${e.achievement.name}`)

/* ───────────── formas ───────────── */

export interface BlockSize { w: number; h: number }
interface Draw { b: ProfileBlock; f: BlockFacts; px: BlockSize; t: Theme; /** o cartão de jogador, que precisa do perfil */ card?: ReactNode }
/** quantas linhas desta altura cabem */
const rows = ({ b, px }: Draw, each: number): number => Math.max(1, Math.floor((px.h - (isDrawnFrame(b.frame) ? 64 : 28) - (b.title ? 22 : 0)) / each))
const covers = ({ px }: Draw, n: number): number => Math.min(n, Math.max(1, Math.floor(px.w / (px.h * 0.62))))

function Time(d: Draw): JSX.Element {
  const { b, f, px } = d
  const hours = b.kind === 'horas'
  const nothing = <None>{hours ? 'Sem horas' : 'Sem conquistas'}{whereOf(b, f)}{b.period === 'sempre' ? ', por agora' : ` ${periodOf(b)}`}.</None>
  if (b.form === 'grafico') {
    const bars = f.bars ?? []
    const max = Math.max(...bars.map((x) => x.v), 0)
    if (max === 0) return <None>{hours ? 'O gráfico enche-se com as sessões que o Ourox medir.' : 'Sem conquistas com data neste período.'}</None>
    const tight = bars.length > 7 && px.w < 420
    const label = (day: string): string => { const x = dateOf(day); return bars.length === 7 ? WEEKDAYS[x.getDay()] : bars.length === 5 ? `${x.getDate()} ${MONTHS[x.getMonth()]}` : tight ? MONTHS[x.getMonth()][0].toUpperCase() : MONTHS[x.getMonth()] }
    const top = bars.findIndex((x) => x.v === max)
    return (
      <div className="bars" role="img" aria-label={bars.map((x) => `${label(x.day)}: ${hours ? hoursText(x.v) : fmtNum(x.v)}`).join(', ')}>
        {bars.map((x, i) => <div key={x.day} className={i === top ? 'top' : undefined}>{i === top && (hours ? hoursText(x.v) : fmtNum(x.v))}<i style={{ height: `${(x.v / max) * 72}%` }} />{label(x.day)}</div>)}
      </div>
    )
  }
  if (b.form === 'calendario') {
    if (!f.days?.some((x) => x.v > 0)) return <None>{hours ? 'O calendário enche-se com as sessões que o Ourox medir.' : 'Ainda sem conquistas com data.'}</None>
    const pad = isDrawnFrame(b.frame) ? { x: 90, y: 40 } : { x: 34, y: 0 }
    const q = Math.max(6, Math.min(24, Math.floor((px.h - pad.y - (b.title ? 76 : 56) - 18) / 7)))
    const cols = Math.max(1, Math.min(53, Math.floor((px.w - pad.x) / (q + 3))))
    const seen = new Map((f.days ?? []).map((x) => [x.day, x.v]))
    const today = f.today ? dateOf(f.today) : new Date()
    const first = (cols - 1) * 7 + ((today.getDay() + 6) % 7)
    const cells = Array.from({ length: first + 1 }, (_, i) => seen.get(keyOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() - first + i, 12))) ?? 0)
    const n = cells.filter((v) => v > 0).length
    return (
      <>
        <div className="cal" aria-hidden="true" style={vars({ '--q': `${q}px` })}>{cells.map((v, i) => <i key={i} style={vars({ '--p': `${v > 0 ? Math.min(100, 30 + v * (hours ? 20 : 30)) : 0}%` })} />)}</div>
        <p className="leg">{n} {plural(n, 'dia', 'dias')}{px.w < 300 ? '' : hours ? ' a jogar' : ' com conquistas'} em {cols} {plural(cols, 'semana', 'semanas')}</p>
      </>
    )
  }
  const v = f.value ?? 0
  if (v === 0) return nothing
  const n = hours ? hoursText(v) : fmtNum(v)
  const unit = hours ? plural(v, 'hora', 'horas') : plural(v, 'conquista', 'conquistas')
  if (b.form === 'numero') return <Num v={n}>{unit}{whereOf(b, f)}, {periodOf(b)}</Num>
  return <Phrase text={`${hours ? 'Joguei' : 'Ganhei'} *${n} ${unit}*${whereOf(b, f)} ${periodOf(b)}.${hours && v >= 48 ? ` São ${fmtNum(Math.round(v / 24))} dias inteiros.` : ''}`} />
}

function OneGame({ b, f }: Draw): JSX.Element | null {
  const g = f.game
  if (!g) return <None>Quando jogares, o teu jogo favorito aparece aqui.</None>
  const left = g.achievementsTotal - g.achievementsUnlocked
  const won = g.achievementsTotal > 0 ? `${fmtNum(g.achievementsUnlocked)} de ${fmtNum(g.achievementsTotal)} conquistas` : null
  const hours = `${hoursText(g.hoursPlayed)} ${plural(g.hoursPlayed, 'hora', 'horas')}`
  if (b.form === 'cartaz') return <div className="poster"><h3>{g.name}</h3><p>{[hours, won].filter(Boolean).join(' · ')}</p></div>
  if (b.form === 'capa') return null
  if (b.form === 'frase') return <Phrase text={`Já lá vão *${hours}* em ${g.name}${won === null ? '' : left > 0 ? ` e ainda ${plural(left, 'me falta 1 conquista', `me faltam ${fmtNum(left)} conquistas`)}` : ' e não me falta nenhuma conquista'}.`} />
  const part = g.achievementsTotal > 0 ? g.achievementsUnlocked / g.achievementsTotal : 0
  return (
    <div className="ring">
      <svg viewBox="0 0 100 100" role="img" aria-label={`${Math.floor(part * 100)}% das conquistas de ${g.name}`}>
        <Arc from={0} to={1} r={42} width={11} color="var(--vz)" /><Arc from={0} to={part} r={42} width={11} color="var(--a)" />
        <text x="50" y="58" textAnchor="middle" fontSize="23" fontWeight="800" fill="currentColor">{Math.floor(part * 100)}%</text>
      </svg>
      <ul><li><span><b>{g.name}</b>{won && <small>{won}</small>}<small>{hours}</small></span></li></ul>
    </div>
  )
}

function Rare({ b, f }: Draw): JSX.Element {
  const a = f.achievement
  if (!a || a.rarityPct === null) return <None>{b.period === 'sempre' && b.source === 'tudo' ? 'Quando ganhares conquistas com raridade conhecida, a mais rara fica aqui.' : `Nenhuma${whereOf(b, f)} ${periodOf(b)}.`}</None>
  const pct = fmtPct(a.rarityPct)
  if (b.form === 'numero') return <Num v={pct}>{a.name}, em {a.gameName}</Num>
  if (b.form === 'frase') return <Phrase text={`Só *${pct}* dos jogadores têm ${a.name}, em ${a.gameName}. Eu tenho.`} />
  return <><div className="prize"><Prize url={a.iconUrl} /><div><b>{a.name}</b><small>{a.gameName}</small></div></div><p className="pct">{pct}<small>dos jogadores têm esta</small></p></>
}

function Shown(d: Draw): JSX.Element {
  const all = d.f.showcase ?? []
  if (all.length === 0) return <None>A vitrine ainda está vazia.</None>
  if (d.b.form === 'mosaico') { const l = all.slice(0, 5); return <div className="mosaic" data-n={l.length}>{l.map((e, i) => <Piece key={pieceKey(e)} e={e} wide={i === 0} />)}</div> }
  if (d.b.form === 'leque') { const l = all.slice(0, 5); return <div className="fan">{l.map((e, i) => <div key={pieceKey(e)} style={vars({ '--k': i - (l.length - 1) / 2 })}>{e.kind === 'game' ? <Cover g={e.game} style={{ height: '100%', borderRadius: 'inherit' }} /> : <div style={{ height: '100%', display: 'grid', background: '#23262F', color: '#fff', borderRadius: 'inherit' }}><Piece e={e} /></div>}</div>)}</div> }
  const l = all.slice(0, Math.max(2, covers(d, all.length)))
  return <div className="row" style={vars({ '--n': l.length })}>{l.map((e) => <Piece key={pieceKey(e)} e={e} />)}</div>
}

function Stores(d: Draw): JSX.Element {
  const l = d.f.stores ?? []
  const total = l.reduce((n, s) => n + s.hours, 0)
  if (total === 0) return <None>Sem horas {periodOf(d.b)}.</None>
  const color = (p: Platform): string => (d.t.dark ? STORE_COLOR[p] : `color-mix(in srgb, ${STORE_COLOR[p]} 62%, #1E2128)`)
  if (d.b.form === 'barras') return <ul>{l.slice(0, rows(d, 38)).map((s) => <li key={s.platform}><span>{PLATFORM_SHORT[s.platform]}<div className="bar"><i style={{ width: `${(s.hours / l[0].hours) * 100}%`, background: color(s.platform) }} /></div></span><b>{hoursText(s.hours)} h</b></li>)}</ul>
  let at = 0
  return (
    <div className="ring">
      <svg viewBox="0 0 100 100" role="img" aria-label={l.map((s) => `${PLATFORM_SHORT[s.platform]}: ${hoursText(s.hours)} horas`).join(', ')}>
        {l.map((s) => { const from = at; at += s.hours / total; return <Arc key={s.platform} from={from} to={l.length > 1 ? at - 0.008 : at} r={40} width={15} color={color(s.platform)} /> })}
        <text x="50" y="56" textAnchor="middle" fontSize="17" fontWeight="800" fill="currentColor">{hoursText(total)} h</text>
      </svg>
      <ul>{l.slice(0, 6).map((s) => <li key={s.platform}><i style={{ background: color(s.platform) }} /><span>{PLATFORM_SHORT[s.platform]}</span><b>{Math.round((s.hours / total) * 100)}%</b></li>)}</ul>
    </div>
  )
}

function Done(d: Draw): JSX.Element {
  const { b, f } = d
  const n = f.value ?? 0
  if (n === 0) return <None>Nenhum jogo a 100%{whereOf(b, f)}{b.period === 'sempre' ? ', por agora' : ` ${periodOf(b)}`}.</None>
  if (b.form === 'numero') return <Num v={fmtNum(n)}>{plural(n, 'jogo', 'jogos')} a 100%{whereOf(b, f)}, {periodOf(b)}</Num>
  const games = f.games ?? []
  if (b.form === 'estante') return <div className="shelf">{games.slice(0, 7).map((g) => <Cover key={`${g.id}-${g.name}`} g={g} />)}</div>
  const l = games.slice(0, covers(d, games.length))
  return <div className="row" style={vars({ '--n': l.length })}>{l.map((g) => <Tile key={`${g.id}-${g.name}`} g={g} />)}</div>
}

function recentLine(r: RecentActivity): { id: number; name: string; what: string } {
  switch (r.kind) {
    case 'unlock': return { id: r.achievement.gameId, name: r.achievement.gameName, what: `Conquista «${r.achievement.name}»` }
    case 'session': return { id: r.gameId, name: r.gameName, what: `Sessão de ${fmtDuration(r.seconds)}` }
    case 'complete': return { id: r.gameId, name: r.gameName, what: 'Chegou aos 100%' }
    case 'start': return { id: r.gameId, name: r.gameName, what: 'Primeira sessão' }
  }
}
function Recent(d: Draw): JSX.Element {
  const l = d.f.recent ?? []
  if (l.length === 0) return <None>Ainda sem atividade{whereOf(d.b, d.f)}.</None>
  return (
    <ul>
      {l.slice(0, rows(d, 46)).map((r, i) => {
        const { id, name, what } = recentLine(r)
        const g = d.f.games?.find((x) => x.id === id)
        return <li key={i}>{g && <WideThumb g={g} style={{ width: 54, height: 30, borderRadius: 6, flex: 'none' }} />}<span>{name}<small>{what}, {fmtAgo(r.at)}</small></span></li>
      })}
    </ul>
  )
}

function Dna(d: Draw): JSX.Element {
  const l = d.f.genres ?? []
  if (l.length === 0) return <None>{d.b.period === 'sempre' ? 'Os géneros aparecem quando houver horas em jogos que também existem na Steam.' : `Sem géneros ${periodOf(d.b)}.`}</None>
  const max = l[0].pct
  // com um ou dois géneros não há teia que se desenhe
  if (d.b.form === 'barras' || l.length < 3) return <ul>{l.slice(0, rows(d, 38)).map((g) => <li key={g.key}><span>{GENRE_NAMES[g.key]}<div className="bar"><i style={{ width: `${(g.pct / max) * 100}%` }} /></div></span><b>{g.pct}%</b></li>)}</ul>
  const at = (i: number, r: number): [number, number] => { const a = (2 * Math.PI * i) / l.length - Math.PI / 2; return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r] }
  const shape = (r: (i: number) => number): string => l.map((_, i) => at(i, r(i)).map((v) => v.toFixed(1)).join()).join(' ')
  return (
    <div className="ring">
      <svg className="web" viewBox="-22 0 144 100" role="img" aria-label={l.map((g) => `${GENRE_NAMES[g.key]}: ${g.pct}%`).join(', ')}>
        {[36, 24, 12].map((r) => <polygon key={r} points={shape(() => r)} fill="none" stroke="var(--vz)" strokeWidth="1" />)}
        <polygon points={shape((i) => 8 + (28 * l[i].pct) / max)} fill="var(--a)" fillOpacity=".45" stroke="var(--a)" strokeWidth="2" strokeLinejoin="round" />
        {l.map((g, i) => { const [x, y] = at(i, 43); return <text key={g.key} x={x} y={y + 2.5} fontSize="7.4" fontFamily="Inter, system-ui" fontWeight="600" textAnchor={x > 56 ? 'start' : x < 44 ? 'end' : 'middle'} fill="currentColor">{GENRE_NAMES[g.key]}</text> })}
      </svg>
    </div>
  )
}

function Life(d: Draw): JSX.Element {
  const l = d.f.marks ?? []
  if (l.length === 0) return <None>Começa com a primeira conquista.</None>
  const when = (at: number): string => { const x = new Date(at * 1000); return `${MONTHS[x.getMonth()]} ${x.getFullYear()}` }
  if (d.b.form === 'lista') return <ul>{l.slice(-rows(d, 46)).map((m) => <li key={`${m.kind}${m.n}`}><span>{lifeText(m)}<small>{when(m.at)}</small></span></li>)}</ul>
  const shown = l.slice(-Math.max(2, Math.min(6, Math.floor(d.px.w / 170))))
  return <div className="life"><ol style={vars({ '--n': shown.length })}>{shown.map((m) => <li key={`${m.kind}${m.n}`}><small>{when(m.at)}</small><b>{lifeText(m)}</b></li>)}</ol></div>
}

function Song({ b, f }: Draw): JSX.Element {
  const s = f.song
  if (!s) return <None>Ainda sem música escolhida.</None>
  if (b.form === 'faixa') return <div className="num song"><b>{s.title}</b><span>{s.artist}</span></div>
  return (
    <div className="disc">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs><clipPath id={`bk-disco-${b.id}`}><circle cx="50" cy="50" r="18" /></clipPath></defs>
        <circle cx="50" cy="50" r="49" fill="#0B0B0D" />
        {[43, 37, 31, 25].map((r) => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.13)" />)}
        <circle cx="50" cy="50" r="18" fill="var(--a)" />
        {s.cover && <image href={s.cover} x="32" y="32" width="36" height="36" clipPath={`url(#bk-disco-${b.id})`} />}
        <path d="M50 50 88 22A48 48 0 0 1 97 42z" fill="rgba(255,255,255,.15)" /><circle cx="50" cy="50" r="3" fill="#0B0B0D" />
      </svg>
      <div><b>{s.title}</b><small>{s.artist}</small></div>
    </div>
  )
}

const plainName = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
function Five(d: Draw): JSX.Element {
  const items = (d.f.top?.items ?? []).filter(Boolean)
  if (items.length === 0) return <None>Ainda sem nomes na lista.</None>
  if (d.b.form === 'lista') return <ul>{items.slice(0, rows(d, 30)).map((n, i) => <li key={i}><b style={{ color: 'var(--a)', width: 18 }}>{i + 1}</b><span>{n}</span></li>)}</ul>
  return (
    <div className="podium">
      {[1, 0, 2].filter((i) => items[i]).map((i) => {
        const g = d.f.games?.find((x) => plainName(x.name) === plainName(items[i]))
        return <div key={i} style={vars({ '--up': `${[0, 8, 14][i]}%`, '--y': `${[38, 30, 24][i]}px` })}>{g ? <Tile g={g}><figcaption>{g.name}</figcaption></Tile> : <div className="tile word">{items[i]}</div>}<b>{i + 1}</b></div>
      })}
    </div>
  )
}

function Body(d: Draw): JSX.Element | null {
  const { b, f } = d
  if (f.gone) return <None>Este jogo já não está na biblioteca.</None>
  switch (b.kind) {
    case 'horas': case 'conquistas': return Time(d)
    case 'jogos': return <Num v={fmtNum(f.value ?? 0)}>{plural(f.value ?? 0, 'jogo', 'jogos')} na biblioteca</Num>
    case 'media': return <Num v={`${f.value ?? 0}%`}>de conclusão média</Num>
    case 'jogo': return OneGame(d)
    case 'rara': return Rare(d)
    case 'vitrine': return Shown(d)
    case 'lojas': return Stores(d)
    case 'completos': return Done(d)
    case 'atividade': return Recent(d)
    case 'dias': {
      const s = f.streak ?? { now: 0, best: 0 }
      if (s.best === 0) return <None>Conta a partir do primeiro dia com 30 minutos de jogo.</None>
      if (b.form === 'numero') return <Num v={fmtNum(s.now)}>{plural(s.now, 'dia seguido', 'dias seguidos')}, recorde {fmtNum(s.best)}</Num>
      return <Phrase text={s.now > 0 ? `Jogo há *${fmtNum(s.now)} ${plural(s.now, 'dia', 'dias seguidos')}*. O meu recorde é ${fmtNum(s.best)}.` : `O meu recorde são *${fmtNum(s.best)} ${plural(s.best, 'dia', 'dias seguidos')}* a jogar.`} />
    }
    case 'adn': return Dna(d)
    case 'linha': return Life(d)
    case 'som': return Song(d)
    case 'cinco': return Five(d)
    case 'cartao': return <div className="player">{d.card}</div>
    // enche o bloco: desenha-se em View
    case 'casa': return null
  }
}

function titleOf(b: ProfileBlock, f: BlockFacts): string {
  if (b.kind === 'jogo') return f.game?.name ?? BLOCKS.jogo.name
  if (b.kind === 'cinco' && f.top?.title) return f.top.title
  const name = BLOCKS[b.kind].name
  // nas outras formas a fonte e o período já se leem no próprio texto
  if (b.form === 'calendario') return name + whereOf(b, f)
  if (b.form === 'grafico') return `${name}${whereOf(b, f)}, ${b.period === 'sempre' ? 'últimos 12 meses' : periodOf(b).replace('nos ', '')}`
  return ['lojas', 'adn'].includes(b.kind) && b.period !== 'sempre' ? `${name}, ${periodOf(b).replace('nos ', '')}` : `${name}${['completos', 'atividade', 'rara'].includes(b.kind) && b.form !== 'numero' ? whereOf(b, f) : ''}`
}

/* ───────────── estilo ───────────── */

/** As cores de um bloco: o material por cima das do perfil e, se tiver, a cor dele. */
export function blockTheme(panel: Theme, b: Pick<ProfileBlock, 'material' | 'color'>, page = panel): Theme {
  // sem fundo, o que está por trás é a página e não um painel
  const t = b.material === 'nu' ? page : panel
  const palette = b.color ? accentPalette(b.color) : null
  const base = palette ? withAccent(t, palette) : t
  if (b.material === 'arte') return { ...materialTheme(base, 'obsidiana'), glass: '#14141A', edge: 'rgba(255,255,255,.2)', sub: '#DED9CF' }
  // o papel e o mármore têm um castanho próprio: nos blocos vale a cor do perfil, ou a do bloco, na versão que se lê em claro
  const m = b.material === 'nu' ? base : materialTheme(base, b.material)
  return m.dark ? m : { ...m, accentText: palette?.accentLight ?? m.accentBtn }
}
export function blockVars(t: Theme, b: Pick<ProfileBlock, 'material' | 'color' | 'font'>, page = t): CSSProperties {
  const m = blockTheme(t, b, page)
  const font = NAME_STYLE[b.font]
  // sem desfoque: o fundo do perfil já vem desfocado e cada bloco seria mais uma camada para a placa gráfica
  const box = b.material === 'atual' ? glass(m, false, false) : { background: m.glass, boxShadow: m.hi }
  return vars({
    '--f': String(box.background), '--e': m.edge, '--hi': String(box.boxShadow), '--tx': m.text, '--sub': m.sub, '--vz': m.dark ? 'rgba(255,255,255,.14)' : 'rgba(30,30,40,.13)',
    '--a': m.accentText, '--ia': m.dark ? '#16120A' : '#FFFFFF', '--ff': font.fontFamily ?? 'inherit', '--fw': font.fontWeight
  })
}
export const colorName = (c: string): string => (c === '' ? 'A do perfil' : ACCENT_SWATCHES.find((s) => s.key === c)?.name ?? c)

export function BlockFrame({ kind }: { kind: string }): JSX.Element | null {
  if (kind === 'nenhuma') return null
  const art = isDrawnFrame(kind) ? softSrc(kind) : undefined
  return art ? <div className="bk-art" aria-hidden="true"><span style={vars({ '--m': `url(${JSON.stringify(art)})` })}><i /><i /><i /><i /></span></div> : <div className={`bk-fr ${kind}`} aria-hidden="true" />
}

/* ───────────── bloco ───────────── */

export interface BlockViewProps {
  b: ProfileBlock
  /** undefined: ainda a calcular */
  facts: BlockFacts | undefined
  px: BlockSize
  card?: ReactNode
  cardKey?: string
  /** na montagem, um toque escolhe o bloco em vez de o abrir */
  still?: boolean
  onOpenGame?: (id: number) => void
  /** o pet que anda por esta página, e que vive na casa */
  pet?: PetId | null
}
function View({ b, facts, px, card, still, onOpenGame, pet }: BlockViewProps): JSX.Element {
  const t = blockTheme(useTheme(), b, usePageTheme())
  const [note, setNote] = useState<string | null>(null)
  const f = facts ?? {}
  const art = formOf(b).art
  const back = art ? f.game : b.material === 'arte' ? f.art : undefined
  const song = b.kind === 'som' ? f.song : undefined
  const play = (): void => {
    if (!song) return
    setNote(null)
    api().playProfileSong(song)
      .then((r) => setNote(r === 'playing' ? 'A tocar no teu Spotify.' : 'Aberta no Spotify, no navegador.'))
      .catch(() => setNote('Não foi possível abrir a música.'))
  }
  if (b.kind === 'casa') {
    return (
      <>
        <div className="bk-box"><House w={px.w - 2} h={px.h - 2} most={houseRooms(b)} rooms={cleanRooms(b.rooms)} pet={pet ?? null} named={b.title} still={!!still} /></div>
        <BlockFrame kind={b.frame} />
      </>
    )
  }
  const open = b.kind === 'jogo' && f.game && onOpenGame ? f.game : null
  return (
    <>
      <div className={`bk-box${b.material === 'nu' && !back ? ' bare' : ''}${isDrawnFrame(b.frame) ? ' wide' : ''}${back ? ' over' : ''}`}>
        {back && (art === 'alta' ? <div role="img" aria-label={back.name}><Cover g={back} sharp style={{ position: 'absolute', inset: 0, aspectRatio: 'auto' }} /></div> : <><WideThumb g={back} style={{ position: 'absolute', inset: 0 }} /><div className="bk-veil" /></>)}
        <div className="bk-in">
          {b.title && b.form !== 'cartaz' && <h2 className="bk-tit">{titleOf(b, f)}</h2>}
          <div className="bk-body">{facts && <Body b={b} f={f} px={px} t={t} card={card} />}</div>
        </div>
      </div>
      <BlockFrame kind={b.frame} />
      {!still && open && <button type="button" className="bk-hit" aria-label={`Abrir ${open.name}`} onClick={() => onOpenGame?.(open.id)} />}
      {!still && song && <button type="button" className="bk-hit" aria-label={`Ouvir ${song.title}`} title="Ouvir" onClick={play} />}
      {!still && note && <span role="status" className="bk-note">{note}</span>}
    </>
  )
}
const look = ({ x: _x, y: _y, ...b }: ProfileBlock): string => JSON.stringify(b)
/** Mudar um bloco de sítio não volta a desenhar nenhum. */
export const BlockView = memo(View, (a, b) =>
  a.px.w === b.px.w && a.px.h === b.px.h && a.still === b.still && a.cardKey === b.cardKey && a.onOpenGame === b.onOpenGame && a.pet === b.pet &&
  (a.b === b.b || look(a.b) === look(b.b)) && (a.facts === b.facts || JSON.stringify(a.facts) === JSON.stringify(b.facts)))
