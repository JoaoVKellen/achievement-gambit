import { rgb } from '../cenas/cor'
import { useMemo, useState, type CSSProperties } from 'react'
import type { ElsewhereView, GameCard, ProfileView } from '../../../shared/api'
import type { ConsoleKey, MenuKey } from '../../../shared/appStyle'
import { useAmbientArt } from '../ambient'
import { useMotion } from '../components/Cosmetics'
import { NoteLine } from '../components/GameNote'
import { PlayButton } from '../components/PlayButton'
import { ProgressBar } from '../components/ProgressBar'
import { Cover } from '../components/GameArt'
import { Sharper } from '../components/Sharper'
import type { ScreenName } from '../components/Sidebar'
import { TITLE_BAR_HEIGHT } from '../components/TitleBar'
import { actionLabel } from '../launch'
import { Avatar } from '../look'
import { solidFor, useTheme } from '../theme'
import { LiveCanvas } from '../cenas/LiveCanvas'
import { ring } from '../cenas/torres'
import { GameCube, gameLine, gamePct, heroArt, wideArt } from './art'
import { barHeight, hour, shortDay, useNow } from './ConsoleMenu'

/** o princípio da peça seguinte fica à vista, para se perceber que há mais por baixo */
const PEEK = 64
/** Altura do palco no Início: a janela menos a barra de título e o menu. --ag-h é a altura da janela (o Início em miniatura tem a sua). */
export const homeHeight = (menu: MenuKey): string => `max(430px, calc(var(--ag-h, 100vh) - ${TITLE_BAR_HEIGHT + barHeight(menu) + PEEK}px))`

export interface ConsoleHomeProps {
  kind: ConsoleKey
  games: GameCard[]
  elsewhere: ElsewhereView | null
  cur: number
  onCur: (i: number) => void
  onOpen: (id: number) => void
  onPlay: (g: GameCard) => void
  /** altura do palco, em CSS */
  height: string
  /** as secções da app; no Big Picture mudam-se com os separadores de cima */
  onNavigate?: (s: ScreenName) => void
  profile?: ProfileView | null
}
type Part = ConsoleHomeProps & { g: GameCard; at: number }

/** Os últimos jogos à maneira de cada tema de consola: no Início, em vez do destaque e de "Continuar a jogar", e no Big Picture. */
export function ConsoleHome(p: ConsoleHomeProps): JSX.Element | null {
  const at = Math.max(0, Math.min(p.cur, p.games.length - 1))
  const g = p.games[at]
  const moves = useMotion()
  useAmbientArt(g ? wideArt(g) : undefined)
  if (!g) return null
  const Stage = { torres: Torres, onda: Onda, encaixe: Encaixe }[p.kind]
  return <section className={`cs-home cs-${p.kind}`} aria-label="Últimos jogos" data-parado={moves ? undefined : ''} style={{ height: p.height, '--cs-h': p.height } as CSSProperties}><Stage {...p} g={g} at={at} /></section>
}

/** Carregar num jogo traz-o para a frente; no que já lá está, abre a página dele. */
const pickOrOpen = (p: Part, i: number): (() => void) => () => (i === p.at ? p.onOpen(p.games[i].id) : p.onCur(i))
const nameFor = (p: Part, i: number): string => `${i === p.at ? 'Abrir' : 'Passar para'} ${p.games[i].name}`

function Actions({ g, onOpen, onPlay }: Part): JSX.Element {
  return (
    <div className="cs-acoes">
      <PlayButton size="lg" label={actionLabel(g)} onClick={() => onPlay(g)} />
      <button type="button" className="cs-det" onClick={() => onOpen(g.id)}>Detalhes</button>
    </div>
  )
}

/** voltas dadas pelo carrossel: passar do último para o primeiro continua a andar para o mesmo lado, em vez de atravessar o palco todo */
function useCarousel(at: number, n: number): number {
  const [turn, setTurn] = useState(at)
  let by = (((at - turn) % n) + n) % n
  if (by > n / 2) by -= n
  if (by !== 0) setTurn(turn + by)
  return turn + by
}

/** O anel de luzes, com o jogo ao centro e os vizinhos ao lado; ao trocar de disco, deslizam todos uma casa. */
function Torres(p: Part): JSX.Element {
  const duo = useTheme().duo
  const [back, front] = useMemo(() => [ring(false, rgb(duo)), ring(true, rgb(duo))], [duo])
  const { g, at, games } = p
  const n = games.length
  const turn = useCarousel(at, n)
  const [from, setFrom] = useState({ turn, dir: 1 })
  if (from.turn !== turn) setFrom({ turn, dir: turn > from.turn ? 1 : -1 })
  // duas casas para cada lado: as de fora não se veem e servem para entrar e sair a deslizar
  const places = n === 1 ? [0] : [-2, -1, 0, 1, 2]
  return (
    <>
      <div className="cs-anel">
        <LiveCanvas draw={back} />
        {places.map((by) => {
          const i = (((turn + by) % n) + n) % n
          // com dois jogos, o outro só aparece de um lado
          const out = Math.abs(by) > 1 || (n === 2 && by < 0)
          return (
            <button
              key={turn + by} type="button" className={by === 0 ? 'cs-centro' : out ? 'cs-fora' : 'cs-vizinho'} style={{ '--casa': by } as CSSProperties} data-game-art={by === 0 ? g.id : undefined}
              aria-hidden={out || undefined} tabIndex={out ? -1 : undefined} aria-label={out ? undefined : nameFor(p, i)} onClick={pickOrOpen(p, i)}
            ><GameCube g={games[i]} spin={by === 0} /></button>
          )
        })}
        <LiveCanvas draw={front} />
      </div>
      <div className="cs-pe">
        <div key={g.id} className="cs-desliza" style={{ '--dir': from.dir } as CSSProperties}><h2>{g.name}</h2><p>{gameLine(g, p.elsewhere)}</p><NoteLine gameId={g.id} lines={1} style={{ marginTop: 6 }} /></div>
        {n > 1 && <button type="button" className="cs-det" onClick={() => p.onCur((at + 1) % n)}>Trocar o disco</button>}
        <Actions {...p} />
      </div>
    </>
  )
}

/** A lista na vertical por baixo dos ícones, e o jogo em grande ao lado. */
function Onda(p: Part): JSX.Element {
  const { g, games } = p
  const pct = gamePct(g)
  const big = heroArt(g)
  return (
    <>
      <div className="cs-lista">
        {games.map((x, i) => (
          <button key={x.id} type="button" aria-current={i === p.at || undefined} aria-label={nameFor(p, i)} onClick={pickOrOpen(p, i)}>
            <Thumb g={x} /><span><strong>{x.name}</strong><small>{gameLine(x, p.elsewhere)}</small></span>
          </button>
        ))}
      </div>
      <div className="cs-grande">
        <div className="cs-grande-img" key={g.id} data-game-art={g.id} style={{ background: solidFor(g.id) }}>{big && <Picture src={big} />}<Sharper appId={g.steamAppId} kind="hero" /></div>
        <h2>{g.name}</h2>
        {pct !== null && <div className="cs-pct"><ProgressBar value={g.achievementsUnlocked} max={g.achievementsTotal} /><span>{pct}%</span></div>}
        <NoteLine gameId={g.id} lines={1} style={{ maxWidth: 620 }} />
        <Actions {...p} />
      </div>
    </>
  )
}

/** Quadrados grandes em fila, com o nome por cima do escolhido. */
function Encaixe(p: Part): JSX.Element {
  const { g, at, games, onNavigate, profile } = p
  const now = useNow()
  return (
    <>
      {onNavigate && (
        <header>
          <button type="button" onClick={() => onNavigate('profile')} aria-label="Abrir perfil"><Avatar url={profile?.customAvatarUrl ?? profile?.avatarUrl ?? null} name={profile?.name ?? 'Jogador'} emblem={null} size={52} /><span>{profile?.name ?? 'Jogador'}, nível {profile?.level ?? 1}</span></button>
          <time>{shortDay(now)}, {hour(now)}</time>
        </header>
      )}
      <h2>{g.name}</h2>
      <div className="cs-fila ag-scroll">
        {games.map((x, i) => (
          <button key={x.id} type="button" data-game-art={x.id} aria-current={i === at || undefined} aria-label={nameFor(p, i)} onClick={pickOrOpen(p, i)} ref={i === at ? keepInSight : undefined}><Cover g={x} sharp style={{ height: '100%', aspectRatio: 'auto' }} /></button>
        ))}
        {onNavigate && <button type="button" className="todos" onClick={() => onNavigate('library')}><i aria-hidden="true" />Todos os jogos</button>}
      </div>
      <div className="cs-pe"><div><p>{gameLine(g, p.elsewhere)}</p><NoteLine gameId={g.id} lines={1} style={{ marginTop: 6 }} /></div><Actions {...p} /></div>
    </>
  )
}
/** a fila anda sozinha até ao quadrado escolhido, sem mexer na página */
const keepInSight = (el: HTMLElement | null): void => {
  const row = el?.parentElement
  if (!el || !row) return
  if (el.offsetLeft < row.scrollLeft || el.offsetLeft + el.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = el.offsetLeft - 40
}

/** Imagem que desaparece se não carregar (fica a cor do jogo). */
export function Picture({ src }: { src: string }): JSX.Element {
  return <img key={src} src={src} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
}
export function Thumb({ g }: { g: GameCard }): JSX.Element {
  const src = wideArt(g)
  return <i className="cs-mini" style={{ background: solidFor(g.id) }}>{src && <Picture src={src} />}</i>
}
