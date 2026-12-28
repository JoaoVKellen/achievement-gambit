import type { AchievementView, FriendView, OnThisDayItem, WishlistItemView } from '../../../shared/api'
import { fmtNum } from '../format'
import { glass, rad } from '../glass'
import { useTheme } from '../theme'
import { useFriendCard } from './FriendCard'
import { ProgressBar } from './ProgressBar'
import { SectionTitle } from './ui'

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Dias até à data que a loja mostra ("15 jan 2027"); null quando só se sabe o mês, o trimestre ou o ano. */
export function daysUntil(date: string | null, now: Date = new Date()): number | null {
  const m = date?.match(/^(\d{1,2}) ([a-z]{3}) (\d{4})$/)
  const month = m ? MONTHS.indexOf(m[2]) : -1
  if (!m || month < 0) return null
  // em UTC, para a mudança da hora não roubar um dia
  return Math.round((Date.UTC(Number(m[3]), month, Number(m[1])) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000)
}

/** Os jogos por lançar da lista de desejos: primeiro os que têm dia marcado, do mais perto para o mais longe. */
export function comingSoon(items: WishlistItemView[], now: Date = new Date()): { item: WishlistItemView; text: string }[] {
  return items
    .filter((w) => w.soon && !w.owned)
    .map((item) => ({ item, days: daysUntil(item.soon?.date ?? null, now) }))
    .sort((a, b) => (a.days ?? Infinity) - (b.days ?? Infinity) || Number(!a.item.soon?.date) - Number(!b.item.soon?.date))
    .slice(0, 4)
    .map(({ item, days }) => ({
      item,
      text: days === null ? (item.soon?.date ? `Previsto: ${item.soon.date}` : 'Data por anunciar') : days <= 0 ? 'Sai hoje' : days === 1 ? 'Sai amanhã' : `Faltam ${fmtNum(days)} dias`
    }))
}

function Piece({ title, children }: { title: string; children: JSX.Element[] }): JSX.Element {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionTitle>{title}</SectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 }}>{children}</div>
    </section>
  )
}

function Tile({ image, title, line, onClick, children }: { image?: string | null; title: string; line: string; onClick?: () => void; children?: JSX.Element }): JSX.Element {
  const t = useTheme()
  const body = (
    <>
      {image && <img src={image} alt="" className="ag-art" style={{ width: 92, height: 43, flex: '0 0 auto', objectFit: 'cover', borderRadius: rad(6) }} />}
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
        <span style={{ fontSize: 13, color: t.sub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{line}</span>
        {children}
      </span>
    </>
  )
  const style = { display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, padding: 14, borderRadius: rad(16), color: t.text, font: 'inherit', textAlign: 'left', ...glass(t) } as const
  return onClick ? <button type="button" className="ag-lift ag-tile" onClick={onClick} style={{ ...style, cursor: 'pointer' }}>{body}</button> : <div className="ag-tile" style={style}>{body}</div>
}

export function ClosestPiece({ items, onOpenGame }: { items: AchievementView[]; onOpenGame: (id: number) => void }): JSX.Element | null {
  if (items.length === 0) return null
  return (
    <Piece title="Quase a cair">
      {items.map((a) => (
        <Tile key={a.id} title={a.name} line={`${a.gameName} · ${fmtNum(a.progress?.current ?? 0)} de ${fmtNum(a.progress?.total ?? 0)}`} onClick={() => onOpenGame(a.gameId)}>
          <ProgressBar value={a.progress?.current ?? 0} max={a.progress?.total ?? 1} height={6} />
        </Tile>
      ))}
    </Piece>
  )
}

export function FriendsPiece({ friends, onOpen, onProfile, now = Date.now() }: { friends: FriendView[]; onOpen: () => void; onProfile: (id: string) => void; now?: number }): JSX.Element | null {
  const hover = useFriendCard(friends, onProfile)
  const playing = friends.filter((f) => f.playing)
  if (playing.length === 0) return null
  const since = (ms: number | null): string => {
    const min = ms === null ? 0 : Math.floor((now - ms) / 60_000)
    return min < 1 ? '' : min < 60 ? `, há ${min} min` : `, há ${Math.floor(min / 60)} h`
  }
  return (
    <>
      <Piece title="Amigos a jogar">
        {playing.slice(0, 6).map((f) => (
          <div key={f.id} {...hover.bind(f)} style={{ display: 'grid', minWidth: 0 }}>
            <Tile title={f.name} line={`${f.playing!.name}${since(f.playing!.since)}`} onClick={onOpen} />
          </div>
        ))}
      </Piece>
      {hover.card}
    </>
  )
}

export function SoonPiece({ items, onOpen }: { items: WishlistItemView[]; onOpen: () => void }): JSX.Element | null {
  const soon = comingSoon(items)
  if (soon.length === 0) return null
  return <Piece title="A sair em breve">{soon.map(({ item, text }) => <Tile key={item.id} image={item.imageUrl} title={item.title} line={text} onClick={onOpen} />)}</Piece>
}

const DAY_TEXT: Record<OnThisDayItem['kind'], (o: OnThisDayItem) => string> = {
  complete: (o) => `Fizeste ${o.gameName} a 100%`,
  first: (o) => `Jogaste ${o.gameName} pela primeira vez`,
  unlock: (o) => `${o.name}, em ${o.gameName}`
}

export function DayPiece({ items, onOpenGame }: { items: OnThisDayItem[]; onOpenGame: (id: number) => void }): JSX.Element | null {
  if (items.length === 0) return null
  return (
    <Piece title="Neste dia">
      {items.map((o) => <Tile key={`${o.kind}-${o.gameId}-${o.years}`} title={o.years === 1 ? 'Há 1 ano' : `Há ${o.years} anos`} line={DAY_TEXT[o.kind](o)} onClick={() => onOpenGame(o.gameId)} />)}
    </Piece>
  )
}
