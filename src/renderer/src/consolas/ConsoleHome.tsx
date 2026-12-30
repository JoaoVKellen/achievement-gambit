import type { CSSProperties } from 'react'
import type { ElsewhereView, GameCard, ProfileView } from '../../../shared/api'
import type { ConsoleKey, MenuKey } from '../../../shared/appStyle'
import { useAmbientArt } from '../ambient'
import { useMotion } from '../components/Cosmetics'
import { PlayButton } from '../components/PlayButton'
import { ProgressBar } from '../components/ProgressBar'
import { Cover } from '../components/GameArt'
import { Sharper } from '../components/Sharper'
import type { ScreenName } from '../components/Sidebar'
import { TITLE_BAR_HEIGHT } from '../components/TitleBar'
import { actionLabel } from '../launch'
import { Avatar } from '../look'
import { solidFor } from '../theme'
import { GameObject, art, gameLine, gamePct, heroArt, wideArt } from './art'
import { barHeight, hour, screenArt, shortDay, useNow } from './ConsoleMenu'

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
  useAmbientArt(g ? wideArt(g) : null)
  if (!g) return null
  const Stage = { torres: Torres, onda: Onda, canais: Canais, encaixe: Encaixe }[p.kind]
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

/** O anel de cristal, com o jogo ao centro e os vizinhos ao lado. */
function Torres(p: Part): JSX.Element {
  const { g, at, games } = p
  const n = games.length
  const side = (by: number): number => (at + by + n) % n
  return (
    <>
      <div className="cs-anel">
        <i className="cs-anel-img" style={{ backgroundImage: `url("${art('fd-anel')}")` }} /><i className="cs-anel-pulso" /><i className="cs-anel-luz" />
        <button key={g.id} type="button" className="cs-centro" data-game-art={g.id} aria-label={`Abrir ${g.name}`} onClick={() => p.onOpen(g.id)}><GameObject g={g} /></button>
        {n > 1 && <button type="button" className="cs-vizinho e" aria-label={nameFor(p, side(-1))} onClick={() => p.onCur(side(-1))}><GameObject g={games[side(-1)]} /></button>}
        {n > 2 && <button type="button" className="cs-vizinho d" aria-label={nameFor(p, side(1))} onClick={() => p.onCur(side(1))}><GameObject g={games[side(1)]} /></button>}
      </div>
      <div className="cs-pe">
        <div><h2>{g.name}</h2><p>{gameLine(g, p.elsewhere)}</p></div>
        {n > 1 && <button type="button" className="cs-det" onClick={() => p.onCur(side(1))}>Trocar o disco</button>}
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
        <Actions {...p} />
      </div>
    </>
  )
}

/** Uma grelha de canais: os últimos jogos e as secções da app. */
function Canais({ games, elsewhere, at, onOpen, onNavigate }: Part): JSX.Element {
  const rooms: [ScreenName, string][] = onNavigate ? [['library', 'Biblioteca'], ['achievements', 'Conquistas'], ['discover', 'Loja'], ['friends', 'Amigos'], ['profile', 'Perfil'], ['settings', 'Definições']] : []
  const shown = games.slice(0, 12 - rooms.length)
  const empty = Math.max(0, 12 - rooms.length - shown.length)
  return (
    <div className="cs-canais-grelha">
      {shown.map((g, i) => (
        <button key={g.id} type="button" data-game-art={g.id} data-on={!onNavigate && i === at ? '' : undefined} aria-label={`Abrir ${g.name}`} title={gameLine(g, elsewhere)} onClick={() => onOpen(g.id)} style={{ background: solidFor(g.id) }}>
          {wideArt(g) && <Picture src={wideArt(g) as string} />}<Sharper appId={g.steamAppId} kind="wide" /><b>{g.name}</b>
        </button>
      ))}
      {rooms.map(([k, name]) => <button key={k} type="button" className="sala" onClick={() => onNavigate?.(k)}><img src={screenArt('cn', k) ?? ''} alt="" /><b>{name}</b></button>)}
      {Array.from({ length: empty }, (_, i) => <i key={i} aria-hidden="true" />)}
    </div>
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
      <div className="cs-pe"><p>{gameLine(g, p.elsewhere)}</p><Actions {...p} /></div>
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
