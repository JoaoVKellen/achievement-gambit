import { useEffect, useRef, useState } from 'react'
import type { OverlayView, TrackerItem, TrackerView } from '../../../shared/api'
import { WIDGET_SIZE } from '../../../shared/overlayLayout'
import { api } from '../data'
import { fmtNum, fmtPct } from '../format'
import { FOLLOW_ERRORS, StarIcon } from './FollowStar'
import { IconTrophy } from './Icons'
import { LABEL } from './OverlayWidgets'

/** Seguidor de conquistas: as que segues, as sugestões e a lista das que faltam. */

export const TRACKER_CSS = `
.tk-scroll{overflow-y:auto;min-height:0;padding-right:8px;scrollbar-width:thin;scrollbar-color:var(--track,rgba(255,255,255,0.3)) transparent}
.tk-pill{height:32px;padding:0 13px;font-size:13px;font-weight:600;white-space:nowrap;background:var(--track,rgba(255,255,255,0.12))}
.tk-pill[aria-pressed=true]{background:var(--cta,var(--btn));color:var(--on-cta,#FFFFFF)}
.tk-star{width:36px;height:36px;display:grid;place-items:center;flex:0 0 auto}
.tk-star:hover,.tk-pill:hover{filter:brightness(1.15)}
.tk-line{display:flex;gap:10px;font-size:13px;font-weight:600;line-height:24px}
.tk-line span:first-child{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tk-line span:last-child{color:var(--acc);font-variant-numeric:tabular-nums}
`
const SUB = 'var(--sub, rgba(255,255,255,0.75))'
const HEAD = { ...LABEL, margin: '12px 0 2px' }

/** "15 / 100", ou a percentagem de jogadores quando o jogo não diz o progresso. */
export const trackerValue = (a: TrackerItem): string =>
  a.progress ? `${fmtNum(a.progress.current)} / ${fmtNum(a.progress.total)}` : a.rarityPct !== null ? fmtPct(a.rarityPct) : ''

/** O que fica à vista a jogar: as seguidas ou, sem nenhuma, a primeira sugestão. */
export const pinnedItems = (t: TrackerView | undefined): TrackerItem[] =>
  !t ? [] : t.followed.length > 0 ? t.followed : t.suggestions.slice(0, 1).map((s) => s.item)

export function Progress({ a }: { a: TrackerItem }): JSX.Element | null {
  if (!a.progress) return null
  const { current, total } = a.progress
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
      <div role="progressbar" aria-label={a.name} aria-valuemin={0} aria-valuemax={total} aria-valuenow={current} style={{ flex: 1, height: 5, borderRadius: 5, background: 'var(--track, rgba(255,255,255,0.15))' }}>
        <div style={{ width: `${Math.min(100, (current / total) * 100)}%`, height: '100%', borderRadius: 5, background: 'var(--acc)' }} />
      </div>
      <span>{trackerValue(a)}</span>
    </div>
  )
}

const whyText = (why: TrackerView['suggestions'][number]['why'], a: TrackerItem): string | null =>
  why === 'perto' && a.progress ? `Mais perto: ${Math.floor((a.progress.current / a.progress.total) * 100)}% feita`
    : why === 'comum' && a.rarityPct !== null ? `Mais fácil: ${fmtPct(a.rarityPct)} dos jogadores têm` : null

function Row({ a, why = null, onFollow }: { a: TrackerItem; why?: string | null; onFollow?(a: TrackerItem): void }): JSX.Element {
  const [shown, setShown] = useState(false)
  const covered = a.hidden && !a.followed && !shown
  const name = covered ? 'Conquista escondida' : a.name
  return (
    <div data-tracker={a.id} style={{ display: 'flex', gap: 12, padding: '7px 0' }}>
      {a.iconUrl && !covered
        ? <img src={a.iconUrl} alt="" width={40} height={40} style={{ borderRadius: 12, flex: '0 0 auto' }} />
        : <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: 12, background: 'linear-gradient(135deg, var(--btn), var(--cta, var(--acc)))', color: '#FFFFFF', display: 'grid', placeItems: 'center', flex: '0 0 auto' }}><IconTrophy size={20} /></span>}
      <div style={{ flex: 1, minWidth: 0, fontSize: 12, lineHeight: 1.35 }}>
        {why && <div style={{ color: 'var(--acc)', fontWeight: 600 }}>{why}</div>}
        <div style={{ fontSize: 14, fontWeight: 700 }}>{name}</div>
        {covered
          ? <button type="button" className="ov-btn" onClick={() => setShown(true)} style={{ padding: 0, fontSize: 12, textDecoration: 'underline', borderRadius: 4 }}>Mostrar (pode ter spoilers)</button>
          : a.description && <div style={{ color: SUB }}>{a.description}</div>}
        {a.progress ? <Progress a={covered ? { ...a, name } : a} /> : !why && a.rarityPct !== null && <div style={{ color: SUB }}>{fmtPct(a.rarityPct)} dos jogadores têm</div>}
      </div>
      {onFollow && (
        <button type="button" className="ov-btn tk-star" aria-pressed={a.followed} aria-label={`${a.followed ? 'Deixar de seguir' : 'Seguir'} ${name}`} title={a.followed ? 'Deixar de seguir' : 'Seguir'} onClick={() => onFollow(a)}
          style={{ color: a.followed ? 'var(--acc)' : 'var(--ink, #FFFFFF)' }}><StarIcon on={a.followed} /></button>
      )}
    </div>
  )
}

export function TrackerWidget({ view, pinned, onPin, onChanged, viewOnly = false }: {
  view: OverlayView | null; pinned: boolean; onPin(on: boolean): void; onChanged(): void; /** Steam Deck: só se vê */ viewOnly?: boolean
}): JSX.Element {
  const gameId = view?.game?.id ?? null
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<{ gameId: number; items: TrackerItem[] } | null>(null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const current = useRef(gameId)
  current.current = gameId
  // outro jogo: a lista e a procura eram do anterior. Com o desenho e não num efeito: num PC lento o efeito
  // corria já com o botão no ecrã e fechava a lista a quem a tivesse acabado de abrir
  const [shownGame, setShownGame] = useState(gameId)
  if (shownGame !== gameId) { setShownGame(gameId); setOpen(false); setQuery(''); setError(null) }
  // volta a ler quando os dados do overlay mudam (progresso novo, seguida nova)
  useEffect(() => {
    if (!open || gameId === null) return
    void api().getTrackerList(gameId).then((items) => { if (current.current === gameId) setList({ gameId, items }) }).catch(() => undefined)
  }, [open, gameId, view])
  const follow = viewOnly ? undefined : (a: TrackerItem): void => {
    setError(null)
    void api().setFollowed(a.id, !a.followed).then((r) => { if (!r.ok) setError(FOLLOW_ERRORS[r.error]); onChanged() }).catch(() => undefined)
  }
  const ach = view?.achievements ?? { total: 0, unlocked: 0 }
  const missing = ach.total - ach.unlocked
  const t = view?.tracker
  const empty = !view?.game ? 'Sem jogo para mostrar.'
    : ach.total === 0 ? 'Ainda não há lista de conquistas para este jogo.'
      : missing <= 0 ? `Já tens as ${fmtNum(ach.total)} conquistas deste jogo.` : null
  const q = query.trim().toLowerCase()
  const items = (list?.gameId === gameId ? list?.items ?? [] : [])
    // o nome de uma escondida não se descobre pela procura
    .filter((a) => !q || ((!a.hidden || a.followed) && `${a.name} ${a.description ?? ''}`.toLowerCase().includes(q)))
  return (
    <section className="ov-w" aria-label="Conquistas" style={{ padding: '16px 12px 14px 20px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', maxHeight: WIDGET_SIZE.conquista.h, minHeight: 110 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingRight: 8, minHeight: 32 }}>
        <span style={{ ...LABEL, flex: 1 }}>Conquistas{ach.total > 0 && ` · ${fmtNum(ach.unlocked)} de ${fmtNum(ach.total)}`}</span>
        {!viewOnly && <button type="button" className="ov-btn tk-pill" aria-pressed={pinned} onClick={() => onPin(!pinned)}>{pinned ? 'Fixo no jogo' : 'Fixar no jogo'}</button>}
      </div>
      {error && <div role="status" style={{ fontSize: 12, color: 'var(--acc)' }}>{error}</div>}
      {empty ? <div style={{ fontSize: 15, marginTop: 10, lineHeight: 1.45 }}>{empty}</div> : (
        <div className="tk-scroll">
          {t && t.followed.length > 0 && <><div style={HEAD}>A seguir</div>{t.followed.map((a) => <Row key={a.id} a={a} onFollow={follow} />)}</>}
          {t && t.suggestions.length > 0 && <><div style={HEAD}>{t.suggestions.length === 1 ? 'Sugestão' : 'Sugestões'}</div>{t.suggestions.map((s) => <Row key={s.item.id} a={s.item} why={whyText(s.why, s.item)} onFollow={follow} />)}</>}
          {t && t.staleAt !== null && <div style={{ fontSize: 12, color: SUB }}>Progresso lido {readAt(t.staleAt)}. A Steam não respondeu depois disso.</div>}
          {!viewOnly && (
            <button type="button" className="ov-btn tk-pill" aria-expanded={open} onClick={() => setOpen(!open)} style={{ width: '100%', height: 38, marginTop: 8 }}>
              {open ? 'Fechar a lista' : missing === 1 ? 'Ver a que falta' : `Escolher entre as ${fmtNum(missing)} que faltam`}
            </button>
          )}
          {open && (
            <>
              <input className="ov-input" aria-label="Procurar conquista" placeholder="Procurar" value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: 8 }} />
              <div role="group" aria-label="Conquistas que faltam">{items.map((a) => <Row key={a.id} a={a} onFollow={follow} />)}</div>
              {list?.gameId === gameId && items.length === 0 && <div style={{ fontSize: 13, padding: '10px 0' }}>Nenhuma conquista com esse nome.</div>}
            </>
          )}
        </div>
      )}
    </section>
  )
}

const two = (n: number): string => String(n).padStart(2, '0')
/** "às 21:10", com o dia se não for hoje */
function readAt(seconds: number): string {
  const d = new Date(seconds * 1000)
  const time = `às ${two(d.getHours())}:${two(d.getMinutes())}`
  return d.toDateString() === new Date().toDateString() ? time : `a ${d.getDate()}/${d.getMonth() + 1} ${time}`
}

/** Fixo no jogo: até 3 linhas com o nome e o progresso. */
export function TrackerLines({ items }: { items: TrackerItem[] }): JSX.Element {
  return (
    <div className="ov-w" role="group" aria-label="Conquistas a seguir" style={{ width: 290, boxSizing: 'border-box', padding: '8px 14px', borderRadius: 20 }}>
      {items.slice(0, 3).map((a) => <div key={a.id} className="tk-line"><span>{a.name}</span><span>{trackerValue(a)}</span></div>)}
      {items.length > 3 && <div style={{ fontSize: 12, color: SUB }}>e mais {items.length - 3}</div>}
    </div>
  )
}
