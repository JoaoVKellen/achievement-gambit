import { useEffect, useState, type CSSProperties } from 'react'
import type { GameCard, ProfileView } from '../../../shared/api'
import { optsOf, type PalcoKey } from '../../../shared/appStyle'
import { useAmbientArt } from '../ambient'
import { useAppStyle } from '../appStyle'
import { wideArt } from '../components/GameArt'
import { NoteLine } from '../components/GameNote'
import { hour, useNow } from '../consolas/ConsoleMenu'
import { GENERAL_ONLY, useData } from '../data'
import { fmtAgo, fmtHours, fmtLongDate } from '../format'
import { actionLabel } from '../launch'
import { Logo, Numbers, Row, palcoVars, useGameView, useSize } from './parts'

/** altura para que o palco da janela foi desenhado, e quanto se deixa encolher ou crescer */
const DESIGN_H: Record<PalcoKey, number> = { prisma: 764, cinema: 660, conves: 660 }
const SMALLEST = 0.78

/** O texto da loja, só quando se fica um bocado no mesmo jogo: vem da internet. */
export function useAbout(id: number): string | null {
  const [at, setAt] = useState<number | null>(null)
  useEffect(() => {
    const h = window.setTimeout(() => setAt(id), 700)
    return () => window.clearTimeout(h)
  }, [id])
  const { data } = useData((a) => (at === null ? Promise.resolve(null) : a.getGameDetails(at).then((d) => ({ d }))), [at], at === null ? undefined : `details:${at}`, GENERAL_ONLY)
  return at === id ? data?.d?.shortDescription ?? null : null
}

/** O Início da janela normal nos temas Cristal, Cinema e Convés, em vez do destaque e de "Continuar a jogar". */
export function PalcoHome({ kind, games, cur, onCur, onOpen, onPlay, height, profile }: {
  kind: PalcoKey; games: GameCard[]; cur: number; onCur: (i: number) => void; onOpen: (id: number) => void; onPlay: (g: GameCard) => void; height: string; profile: ProfileView | null
}): JSX.Element | null {
  const style = useAppStyle()
  const [ref, size] = useSize({ w: 1200, h: DESIGN_H[kind] })
  const at = Math.max(0, Math.min(cur, games.length - 1))
  const g = games[at]
  useAmbientArt(g ? wideArt(g) : undefined)
  const view = useGameView(g?.id ?? null)
  const about = useAbout(g?.id ?? 0)
  const now = useNow()
  if (!g) return null
  const k = Math.min(1.35, Math.max(SMALLEST, size.h / DESIGN_H[kind]))
  const step = (e: React.KeyboardEvent): void => {
    const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : -1
    if (!games[to]) return
    e.preventDefault()
    onCur(to)
    ;(e.currentTarget.children[to] as HTMLElement | undefined)?.focus({ preventScroll: true })
  }
  const line = [g.hoursPlayed > 0 ? fmtHours(g.hoursPlayed) : 'Por jogar', g.achievementsTotal > 0 ? `${g.achievementsUnlocked} de ${g.achievementsTotal} conquistas` : null, g.lastPlayedAt === null ? null : fmtAgo(g.lastPlayedAt)].filter(Boolean).join(' · ')
  const avatar = profile?.customAvatarUrl ?? profile?.avatarUrl ?? null
  return (
    <section ref={ref} className={`pc pc-janela pc-${kind}`} aria-label="Últimos jogos" style={{ height: `max(${Math.ceil(DESIGN_H[kind] * SMALLEST)}px, ${height})`, ...palcoVars(kind, optsOf(style)[0]) } as CSSProperties}>
      <div className="pc-home" style={{ inset: 'auto', left: 0, top: 0, width: size.w / k, height: size.h / k, boxSizing: 'border-box', zoom: k }}>
        {kind === 'prisma'
          ? <><div className="pc-barra" data-escura={optsOf(style)[0] === 'jogo' ? '' : undefined}><b>{hour(now)}</b><span>{fmtLongDate(now)}</span><span className="pc-fim"><span>{profile?.name ?? 'Jogador'}, nível {profile?.level ?? 1}</span>{avatar && <img className="pc-av" src={avatar} alt="" />}</span></div><div className="pc-cab"><h2>Continuar a jogar</h2><NoteLine gameId={g.id} size={15} lines={1} /></div></>
          : (
            <div className="pc-texto">
              {kind === 'cinema' ? <Logo g={g} /> : <h1>{g.name}</h1>}
              {about && <p>{about}</p>}
              <NoteLine gameId={g.id} size={16} />
              <div className="pc-linha">
                <button type="button" className="pc-go" onClick={() => onPlay(g)}>{actionLabel(g)}</button>
                <button type="button" className="pc-sec" onClick={() => onOpen(g.id)}>Página do jogo</button>
              </div>
              {kind === 'cinema' && <p>{line}</p>}
            </div>
          )}
        <Row
          kind={kind} app items={games.map((x, i) => ({ key: String(x.id), name: x.name, game: x, label: `${i === at ? 'Abrir' : 'Passar para'} ${x.name}` }))} at={at} width={size.w / k} onKeyDown={step}
          item={(i) => ({ onClick: () => (i === at ? onOpen(games[i].id) : onCur(i)) })}
        />
        {kind !== 'cinema' && <Numbers g={g} official={view?.official ?? null} />}
      </div>
    </section>
  )
}
