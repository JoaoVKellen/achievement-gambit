import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { FriendView, OverlayView } from '../../../shared/api'
import { EMPTY_QUEUE, NEWS_FOR_MS, dropMessages, nextNews, pushNews, type IslandItem, type IslandNews, type IslandQueue } from '../../../shared/islandNews'
import { api } from '../data'
import { fmtNum, fmtPct } from '../format'
import { Avatar } from '../look'
import { playChosenSound } from '../sound'
import { tagToastTitle } from '../toastText'
import { IconFlag, IconTag, IconTrophy } from './Icons'

/** tamanho da ilha para cada novidade, em px */
export const NEWS_SIZE: Record<IslandItem['kind'], { w: number; h: number }> = {
  toast: { w: 360, h: 88 },
  message: { w: 360, h: 156 },
  progress: { w: 320, h: 72 },
  game: { w: 260, h: 44 },
  track: { w: 280, h: 40 }
}
export const REPLIES = ['Já vou', 'Dá-me 5 min']

export const NEWS_CSS = `
.is-box{overflow:hidden;box-sizing:border-box;transition:width .5s cubic-bezier(.3,1.3,.5,1),height .5s cubic-bezier(.3,1.2,.5,1),border-radius .5s ease,background-color .5s}
.is-face{animation:isFace .3s ease .1s both}
@keyframes isFace{from{opacity:0;transform:scale(.95)}to{opacity:1;transform:none}}
.is-bar{height:5px;border-radius:3px;background:var(--track,rgba(255,255,255,0.15));overflow:hidden}
.is-bar span{display:block;height:100%;border-radius:3px;background:var(--acc);transform-origin:0 50%;transition:transform 1.1s cubic-bezier(.2,.8,.2,1)}
@media (prefers-reduced-motion: reduce){.is-box,.is-bar span{transition:none}.is-face{animation:none}}
`

/** Fila das novidades. Para o relógio com o rato por cima (paused) ou com a janela escondida. */
export function useIslandNews(paused: boolean): { news: IslandNews | null; push(i: IslandItem): void; done(): void; noMessages(friendId?: string): void } {
  const [q, setQ] = useState<IslandQueue>(EMPTY_QUEUE)
  const [hidden, setHidden] = useState(() => document.visibilityState === 'hidden')
  useEffect(() => {
    const vis = (): void => {
      const h = document.visibilityState === 'hidden'
      setHidden(h)
      // o que passou do prazo enquanto a janela esteve escondida já não é novidade
      if (!h) setQ((s) => (s.current && Date.now() - s.current.at > 10 * 60_000 ? nextNews(s, Date.now()) : s))
    }
    document.addEventListener('visibilitychange', vis)
    return () => document.removeEventListener('visibilitychange', vis)
  }, [])
  const cur = q.current
  useEffect(() => {
    if (!cur || paused || hidden) return
    const h = setTimeout(() => setQ((s) => (s.current?.id === cur.id ? nextNews(s, Date.now()) : s)), NEWS_FOR_MS[cur.kind])
    return () => clearTimeout(h)
  }, [cur, paused, hidden])
  // o som escolhido nas Definições toca quando a conquista aparece, e só uma vez
  const [played, setPlayed] = useState(0)
  useEffect(() => {
    if (cur?.kind === 'toast' && !hidden && cur.id > played) { setPlayed(cur.id); playChosenSound() }
  }, [cur, hidden, played])
  return {
    news: cur,
    push: useCallback((i: IslandItem) => setQ((s) => pushNews(s, i, Date.now())), []),
    done: useCallback(() => setQ((s) => nextNews(s, Date.now())), []),
    noMessages: useCallback((friendId?: string) => setQ((s) => dropMessages(s, Date.now(), friendId)), [])
  }
}

const calm = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** O XP a somar até ao valor final. */
function CountUp({ to }: { to: number }): JSX.Element {
  const [n, setN] = useState(() => (calm() ? to : 0))
  useEffect(() => {
    if (calm()) { setN(to); return }
    const t0 = Date.now()
    const h = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / 900)
      setN(Math.round(to * (1 - (1 - k) ** 3)))
      if (k >= 1) clearInterval(h)
    }, 40)
    return () => clearInterval(h)
  }, [to])
  return <span aria-label={`+${fmtNum(to)} XP`} style={{ color: 'var(--acc)', fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>+{fmtNum(n)} XP</span>
}

const ELLIPSIS = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const
const SUB = { fontSize: 13, color: 'var(--sub, rgba(255,255,255,0.75))', ...ELLIPSIS } as const

function ToastFace({ news, view }: { news: IslandNews & { kind: 'toast' }; view: OverlayView | null }): JSX.Element | null {
  const { toast } = news
  const [broken, setBroken] = useState(false)
  const ach = view?.achievements
  const pct = ach && ach.total > 0 ? ach.unlocked / ach.total : null
  const [grow, setGrow] = useState(false)
  useEffect(() => { const h = setTimeout(() => setGrow(true), 350); return () => clearTimeout(h) }, [])
  if (toast.kind === 'price') return null
  const title = toast.kind === 'tag' ? (toast.what ? toast.names.join(', ') : tagToastTitle(toast.names)) : toast.kind === 'unlock' ? toast.name : toast.kind === 'challenge' ? toast.title : `E mais ${fmtNum(toast.count)} ${toast.count === 1 ? 'conquista' : 'conquistas'}`
  const line = toast.kind === 'tag' && toast.what === 'roupa' ? 'Roupa nova para os pets' : toast.kind === 'tag' && toast.what === 'pet' ? (toast.names.length === 1 ? 'Pet novo' : 'Pets novos') : toast.kind === 'tag' ? `Etiqueta${toast.names.length === 1 ? ' nova' : 's novas'} no teu perfil` : toast.kind === 'unlock'
    ? (toast.rarityPct !== null ? `${fmtPct(toast.rarityPct)} dos jogadores têm` : 'Conquista desbloqueada')
    : toast.kind === 'challenge' ? (toast.rewardTitle ? `Desafio cumprido · título «${toast.rewardTitle}»` : 'Desafio cumprido') : 'Conquistas desbloqueadas'
  const icon = toast.kind === 'unlock' ? toast.iconUrl : null
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, height: '100%', padding: '0 18px 0 16px' }}>
      {icon && !broken
        ? <img src={icon} alt="" width={48} height={48} onError={() => setBroken(true)} style={{ borderRadius: 14, flex: '0 0 auto', objectFit: 'cover' }} />
        : <span aria-hidden="true" style={{ width: 48, height: 48, borderRadius: 14, flex: '0 0 auto', display: 'grid', placeItems: 'center', background: 'var(--cta, var(--btn))', color: 'var(--on-cta, #FFFFFF)' }}>{toast.kind === 'challenge' ? <IconFlag size={24} /> : toast.kind === 'tag' ? <IconTag size={24} /> : <IconTrophy size={24} />}</span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700, ...ELLIPSIS }}>{title}</div>
        <div style={SUB}>{line}</div>
        {pct !== null && toast.kind !== 'challenge' && toast.kind !== 'tag' && (
          <div className="is-bar" style={{ marginTop: 7 }}><span style={{ transform: `scaleX(${grow ? pct : Math.max(0, pct - 1 / ach!.total)})` }} /></div>
        )}
      </div>
      {toast.kind !== 'tag' && <CountUp to={toast.xp} />}
    </div>
  )
}

function ProgressFace({ news }: { news: IslandNews & { kind: 'progress' } }): JSX.Element {
  const part = Math.min(1, news.current / news.total)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: '100%', padding: '0 18px 0 14px' }}>
      {news.iconUrl
        ? <img src={news.iconUrl} alt="" width={40} height={40} style={{ borderRadius: 12, flex: '0 0 auto' }} />
        : <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: 12, flex: '0 0 auto', display: 'grid', placeItems: 'center', background: 'var(--cta, var(--btn))', color: 'var(--on-cta, #FFFFFF)' }}><IconTrophy size={20} /></span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 700, ...ELLIPSIS }}>{news.name}</div>
        <div className="is-bar" style={{ marginTop: 6 }}><span style={{ transform: `scaleX(${part})` }} /></div>
      </div>
      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--acc)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(news.current)} de {fmtNum(news.total)}</span>
    </div>
  )
}

function MessageFace({ news, friend, hint, onDone }: { news: IslandNews & { kind: 'message' }; friend: FriendView | null; hint: string; onDone(): void }): JSX.Element {
  const [state, setState] = useState<'livre' | 'a-enviar' | 'enviada' | 'falhou'>('livre')
  useEffect(() => {
    if (state !== 'enviada') return
    const h = setTimeout(onDone, 1200)
    return () => clearTimeout(h)
  }, [state, onDone])
  const reply = (text: string): void => {
    setState('a-enviar')
    void api().sendDiscordMessage(news.friendId, text).then((r) => setState(r.ok ? 'enviada' : 'falhou')).catch(() => setState('falhou'))
  }
  const name = friend?.name ?? 'Discord'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', padding: '14px 16px', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', gap: 12 }}>
        <Avatar url={friend?.avatarUrl ?? null} name={name} emblem={null} size={36} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700, ...ELLIPSIS }}>{name}</div>
          <div style={{ fontSize: 14, lineHeight: 1.35, overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{news.text}</div>
        </div>
      </div>
      <div>
        <div style={{ display: 'flex', gap: 8 }}>
          {state === 'enviada' ? <span style={{ fontSize: 14, fontWeight: 600, lineHeight: '32px' }}>Enviada</span> : REPLIES.map((r, i) => (
            <button key={r} type="button" className="ov-btn" disabled={state === 'a-enviar'} onClick={() => reply(r)}
              style={{ flex: 1, height: 32, fontSize: 13, fontWeight: 600, background: i ? 'var(--track, rgba(255,255,255,0.13))' : 'var(--cta, var(--btn))', color: i ? 'inherit' : 'var(--on-cta, #FFFFFF)' }}>{r}</button>
          ))}
        </div>
        <div style={{ ...SUB, fontSize: 12, marginTop: 5 }}>{state === 'falhou' ? 'A mensagem não foi enviada.' : `${hint} para responder`}</div>
      </div>
    </div>
  )
}

/** O conteúdo da ilha para a novidade à vista. A música nova é desenhada por quem tem a música. */
export function IslandNewsFace({ news, view, friend, hint, track, onDone }: {
  news: IslandNews; view: OverlayView | null; friend: FriendView | null; hint: string; track?: ReactNode; onDone(): void
}): JSX.Element {
  const label = { toast: 'Conquista', message: 'Mensagem nova', progress: 'Progresso da conquista', game: 'Jogo aberto', track: 'Música nova' }[news.kind]
  return (
    <div key={news.id} className="is-face" role="status" aria-label={label} style={{ height: '100%' }}>
      {news.kind === 'toast' && <ToastFace news={news} view={view} />}
      {news.kind === 'message' && <MessageFace news={news} friend={friend} hint={hint} onDone={onDone} />}
      {news.kind === 'progress' && <ProgressFace news={news} />}
      {news.kind === 'game' && <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '0 16px', fontSize: 14 }}><span style={{ color: 'var(--sub, rgba(255,255,255,0.75))' }}>A jogar</span><b style={{ fontWeight: 700, ...ELLIPSIS }}>{news.name}</b></div>}
      {news.kind === 'track' && track}
    </div>
  )
}

/** De que lado cresce a ilha: para dentro do ecrã, ou para os dois lados se estiver ao meio. */
export const islandSide = (x: number): 'flex-start' | 'center' | 'flex-end' => (x < 15 ? 'flex-start' : x > 68 ? 'flex-end' : 'center')
