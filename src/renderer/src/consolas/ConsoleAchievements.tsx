import { useMemo, useState } from 'react'
import type { AchievementView, GameCard, ProfileView } from '../../../shared/api'
import type { ConsoleKey } from '../../../shared/appStyle'
import { AchievementRow } from '../components/AchievementRow'
import { IconTrophy } from '../components/Icons'
import { useGrowing } from '../components/growing'
import { ProgressBar } from '../components/ProgressBar'
import { libraryKey, useData } from '../data'
import { fmtAgo, fmtDay, fmtNum } from '../format'
import { rarityIconColors, useTheme } from '../theme'
import { Thumb } from './ConsoleHome'
import { CUPS, GameObject, art, countCups, type Cup } from './art'

interface Shelf { g: GameCard; list: AchievementView[]; done: AchievementView[]; last: number }
type Part = { shelves: Shelf[]; list: AchievementView[]; profile: ProfileView | null; onOpenGame: (id: number) => void }

/** As conquistas por jogo, à maneira de cada tema de consola; a lista com filtros continua por baixo. */
export function ConsoleAchievements({ kind, list, profile, onOpenGame }: {
  kind: ConsoleKey
  /** as oficiais das lojas */
  list: AchievementView[]
  profile: ProfileView | null
  onOpenGame: (id: number) => void
}): JSX.Element | null {
  const games = useData((a) => a.getLibrary({}), [], libraryKey({}))
  const shelves = useMemo(() => shelvesOf(list, games.data ?? []), [list, games.data])
  if (shelves.length === 0) return null
  const Part = { torres: Card, onda: Cups, canais: Wall, encaixe: Aside }[kind]
  return <section className={`cs-conq cs-conq-${kind}`} data-testid="conquistas-consola" data-kind={kind}><Part shelves={shelves} list={list} profile={profile} onOpenGame={onOpenGame} /></section>
}

/** Um grupo por jogo da biblioteca, o que teve conquistas há menos tempo primeiro. */
export function shelvesOf(list: AchievementView[], games: GameCard[]): Shelf[] {
  const byId = new Map(games.map((g) => [g.id, g]))
  const out = new Map<number, Shelf>()
  for (const a of list) {
    const g = byId.get(a.gameId)
    if (!g) continue
    let s = out.get(g.id)
    if (!s) out.set(g.id, (s = { g, list: [], done: [], last: 0 }))
    s.list.push(a)
    if (a.unlockedAt !== null) { s.done.push(a); s.last = Math.max(s.last, a.unlockedAt) }
  }
  for (const s of out.values()) s.done.sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0))
  return [...out.values()].sort((a, b) => b.last - a.last || b.done.length - a.done.length || a.g.name.localeCompare(b.g.name, 'pt'))
}
const whole = (s: Shelf): boolean => s.list.length > 0 && s.done.length === s.list.length

/** O cartão de memória: um objeto por jogo com conquistas gravadas. */
function Card({ shelves, onOpenGame }: Part): JSX.Element {
  const saved = shelves.filter((s) => s.done.length > 0)
  const all = saved.length > 0 ? saved : shelves
  const [sel, setSel] = useState<number | null>(null)
  const cur = all.find((s) => s.g.id === sel) ?? all[0]
  return (
    <div className="cs-memoria">
      <div className="cs-objetos ag-scroll" role="group" aria-label="Jogos com conquistas gravadas">
        {all.map((s) => (
          <button key={s.g.id} type="button" title={s.g.name} aria-label={s.g.name} aria-pressed={s === cur} onClick={() => setSel(s.g.id)}><GameObject g={s.g} /><i /></button>
        ))}
      </div>
      <div className="cs-gravado">
        <h2>{cur.g.name}</h2>
        <p>{cur.done.length} de {cur.list.length} conquistas gravadas</p>
        <ProgressBar value={cur.done.length} max={cur.list.length} />
        <ul>{cur.done.slice(0, 4).map((a) => <li key={a.id}><strong>{a.name}</strong><span>{a.unlockedAt !== null ? fmtDay(a.unlockedAt) : ''}</span></li>)}</ul>
        <button type="button" className="cs-det cs-foco" onClick={() => onOpenGame(cur.g.id)}>Ver o jogo</button>
      </div>
    </div>
  )
}

function CupImage({ cup, size }: { cup: Cup; size: number }): JSX.Element {
  return <img src={art(`tc-${cup}`) ?? ''} alt="" width={size} height={size} style={{ objectFit: 'contain' }} />
}
/** O nível, as taças e uma linha por jogo. */
function Cups({ shelves, list, profile, onOpenGame }: Part): JSX.Element {
  const [all, setAll] = useState(false)
  const cups = useMemo(() => countCups(list.filter((a) => a.unlockedAt !== null), shelves.filter(whole).length), [list, shelves])
  const shown = all ? shelves : shelves.slice(0, 8)
  return (
    <>
      <div className="cs-nivel">
        <CupImage cup="ouro" size={92} />
        <div><span>Nível</span><strong>{profile?.level ?? 1}</strong></div>
        <div className="cs-xp"><ProgressBar value={profile?.xpIntoLevel ?? 0} max={profile?.xpForNext ?? 100} height={8} /><span>Faltam {fmtNum(Math.max(0, (profile?.xpForNext ?? 100) - (profile?.xpIntoLevel ?? 0)))} XP para o nível {(profile?.level ?? 1) + 1}</span></div>
        <ul aria-label="Taças">{CUPS.map((c) => <li key={c.key} title={c.name}><CupImage cup={c.key} size={44} /><strong>{fmtNum(cups[c.key])}</strong><span>{c.name}</span></li>)}</ul>
      </div>
      <div className="cs-porjogo">
        {shown.map((s) => {
          const n = countCups(s.done, whole(s) ? 1 : 0)
          return (
            <button key={s.g.id} type="button" className="cs-foco" onClick={() => onOpenGame(s.g.id)}>
              <Thumb g={s.g} />
              <div><strong>{s.g.name}</strong><span className="cs-pct"><ProgressBar value={s.done.length} max={s.list.length} /><span>{Math.round((s.done.length / s.list.length) * 100)}%</span></span></div>
              <ul>{CUPS.map((c) => <li key={c.key} title={c.name} data-zero={n[c.key] === 0 ? '' : undefined}><CupImage cup={c.key} size={26} />{n[c.key]}</li>)}</ul>
            </button>
          )
        })}
      </div>
      {shelves.length > 8 && <button type="button" className="cs-det cs-foco" onClick={() => setAll(!all)}>{all ? 'Ver menos' : `Ver os ${shelves.length} jogos`}</button>}
    </>
  )
}

/** Um mural com um postal por conquista recente. */
function Wall({ shelves, list, onOpenGame }: Part): JSX.Element {
  const t = useTheme()
  const byId = useMemo(() => new Map(shelves.map((s) => [s.g.id, s.g])), [shelves])
  const recent = useMemo(() => list.filter((a) => a.unlockedAt !== null && byId.has(a.gameId)).sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0)).slice(0, 8), [list, byId])
  if (recent.length === 0) return <p style={{ margin: 0 }}>O mural ainda está vazio. A primeira conquista chega como um postal.</p>
  return (
    <div className="cs-mural">
      {recent.map((a) => {
        const g = byId.get(a.gameId) as GameCard
        const c = rarityIconColors(a.rarityTier, t)
        return (
          <button key={a.id} type="button" className="cs-foco" onClick={() => onOpenGame(g.id)}>
            <Thumb g={g} />
            {a.iconUrl ? <img src={a.iconUrl} alt="" /> : <i style={{ background: `linear-gradient(${c.bg},${c.bg}),#fff`, color: c.fg }}><IconTrophy size={22} /></i>}
            <span><strong>{a.name}</strong><small>{g.name}, {fmtAgo(a.unlockedAt as number)}</small></span>
          </button>
        )
      })}
    </div>
  )
}

/** Os jogos ao lado, as conquistas do escolhido à direita. */
function Aside({ shelves, onOpenGame }: Part): JSX.Element {
  const [sel, setSel] = useState<number | null>(null)
  const cur = shelves.find((s) => s.g.id === sel) ?? shelves[0]
  const rows = [...cur.done, ...cur.list.filter((a) => a.unlockedAt === null)]
  const { count, end } = useGrowing(rows.length, 100, String(cur.g.id))
  return (
    <div className="cs-lado">
      <div className="ag-scroll" role="group" aria-label="Jogos com conquistas">
        {shelves.map((s) => (
          <button key={s.g.id} type="button" className="cs-foco" aria-pressed={s === cur} onClick={() => setSel(s.g.id)}><Thumb g={s.g} /><span><strong>{s.g.name}</strong><small>{s.done.length} de {s.list.length}</small></span></button>
        ))}
      </div>
      <div>
        <header><div><h2>{cur.g.name}</h2><span className="cs-pct"><ProgressBar value={cur.done.length} max={cur.list.length} /><span>{Math.round((cur.done.length / cur.list.length) * 100)}%</span></span></div><button type="button" className="cs-det cs-foco" onClick={() => onOpenGame(cur.g.id)}>Ver o jogo</button></header>
        <div className="cs-linhas ag-scroll">{rows.slice(0, count).map((a, i) => <AchievementRow key={a.id} a={a} last={i === rows.length - 1} />)}{end}</div>
      </div>
    </div>
  )
}
