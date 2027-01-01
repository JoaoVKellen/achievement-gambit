import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { AchievementView, GameCard, GameView } from '../../../shared/api'
import { OPTIONS, tinted, type PalcoKey } from '../../../shared/appStyle'
import { Art, heroArt } from '../bigpicture/pieces'
import { AmbientLayer } from '../components/AmbientLayer'
import { Cover, logoArt } from '../components/GameArt'
import { useFade } from '../components/motion'
import { GENERAL_ONLY, gameKey, useData } from '../data'
import { capitalize, fmtAgo, fmtDay, fmtHours, fmtNum, fmtPct } from '../format'
import { rarestOf, rowPlaces, rowSize } from './palco'

/** As luzes do Cristal em cada cor, de c0 (o escuro do fundo) a c5. */
const LIGHTS: Record<string, string[]> = {
  magenta: ['#12063a', '#ea38c6', '#c02fd0', '#ff9fd0', '#a238f0', '#8a4dff'],
  lagoa: ['#04203a', '#1fc0c9', '#1b8fd0', '#a6f2dd', '#1e63d8', '#2a8cf0'],
  brasa: ['#2b0719', '#ff6a3d', '#e8345f', '#ffd08a', '#c42a6e', '#ff9040'],
  jogo: ['#14141c', '#8a8aa8', '#6c6c8a', '#d8d8ea', '#5a5a78', '#9a9ab8']
}
/** As luzes do Cristal na cor escolhida. */
export const palcoLights = (color: string): string[] => LIGHTS[color] ?? LIGHTS.magenta
/** As cores de um dos três temas, com a escolha feita na opção "Cor". */
export function palcoVars(kind: PalcoKey, color: string): CSSProperties {
  const p = tinted(kind, color)
  const lights = palcoLights(color)
  return {
    '--f': kind === 'prisma' ? '#fff' : p.duo, '--ac': p.accent?.btn, '--on': kind === 'prisma' ? lights[0] : '#101216',
    ...(kind === 'prisma' && Object.fromEntries(lights.map((c, i) => [`--c${i}`, c])))
  } as CSSProperties
}
/** a escolha n da opção "Cor" */
export const colorAt = (kind: PalcoKey, n: number): string => (OPTIONS[kind]![0].options[n] ?? OPTIONS[kind]![0].options[0]).key
export const colorIndex = (kind: PalcoKey, key: string): number => Math.max(0, OPTIONS[kind]![0].options.findIndex((o) => o.key === key))

const FADE_MS = 450
/** da imagem pequena de um jogo da Steam para a grande */
const wide = (url: string): { src: string; appId: number | null } => {
  const m = /\/(\d+)\/(?:header|library_hero)\.jpg$/.exec(url)
  return m ? { src: heroArt({ steamAppId: Number(m[1]), coverUrl: null }) as string, appId: Number(m[1]) } : { src: url, appId: null }
}
function Scene({ art }: { art: string }): JSX.Element {
  const { src, appId } = wide(art)
  const { shown, under } = useFade(src, FADE_MS)
  return (
    <div className="pc-arte">
      {under && <div key={under} style={{ position: 'absolute', inset: 0 }}><Art src={under} id={0} /></div>}
      <div key={src} style={{ position: 'absolute', inset: 0, opacity: shown ? 1 : 0, transition: `opacity ${FADE_MS}ms ease` }}><Art src={src} id={0} appId={appId} kind="hero" /></div>
    </div>
  )
}

/** O fundo: as luzes do Cristal, ou a arte do jogo a encher o ecrã. open: na página de um jogo; dim: nos ecrãs com muito texto. */
export function PalcoBackdrop({ kind, color, art, open = false, dim = false }: { kind: 'prisma' | 'cena'; color: string; art: string | null; open?: boolean; dim?: boolean }): JSX.Element {
  return (
    <div className="pc-fundo" data-kind={kind} data-jogo={open ? '' : undefined} data-escuro={dim ? '' : undefined} aria-hidden="true" data-testid="palco-fundo">
      {kind === 'prisma' && (color === 'jogo' && art ? <div><AmbientLayer art={art} blur={70} opacity={0.9} /></div> : <><i className="pc-luz" /><i className="pc-luz2" /></>)}
      {art && <Scene art={art} />}
      <i className="pc-veu" />
    </div>
  )
}

/** O jogo com as conquistas, um instante depois de se parar nele: a correr a fila não se pede cada um. */
export function useGameView(id: number | null, waitMs = 160): GameView | null {
  const [at, setAt] = useState(id)
  useEffect(() => {
    if (at === id) return
    const h = window.setTimeout(() => setAt(id), waitMs)
    return () => window.clearTimeout(h)
  }, [id, at, waitMs])
  const { data } = useData<GameView | null>((a) => (at === null ? Promise.resolve(null) : a.getGame(at)), [at], at === null ? undefined : gameKey(at), GENERAL_ONLY)
  return data && data.id === id ? data : null
}

/** Os quatro números de um jogo: tempo, conquistas, a mais rara que se tem e a última vez. */
export function Numbers({ g, official }: { g: GameCard; official: AchievementView[] | null }): JSX.Element {
  const rare = official && rarestOf(official)
  const pct = g.achievementsTotal > 0 ? Math.round((g.achievementsUnlocked / g.achievementsTotal) * 100) : null
  const none = g.achievementsUnlocked === 0
  return (
    <div className="pc-nums">
      <div><span>Tempo jogado</span><b>{g.hoursPlayed > 0 ? fmtHours(g.hoursPlayed) : 'Por jogar'}</b><span>{g.hoursPlayed > 0 ? 'No total' : 'Ainda não o abriste'}</span></div>
      <div>
        <span>Conquistas</span><b>{pct === null ? 'Sem conquistas' : `${fmtNum(g.achievementsUnlocked)} de ${fmtNum(g.achievementsTotal)}`}</b>
        <span>{pct === null ? 'Este jogo não as tem' : pct === 100 ? 'Tudo feito' : `${pct}% completo`}</span>
        {pct !== null && <div className="pc-pct"><i style={{ width: `${pct}%` }} /></div>}
      </div>
      <div><span>A mais rara que tens</span><b>{rare ? `${fmtPct(rare.rarityPct as number)} dos jogadores` : none ? 'Nenhuma' : '…'}</b><span>{rare ? rare.name : none ? (pct === null ? 'Este jogo não as tem' : 'Falta a primeira') : official ? 'A loja não diz a raridade' : ''}</span></div>
      <div><span>Última vez</span><b>{g.lastPlayedAt === null ? 'Nunca' : capitalize(fmtDay(g.lastPlayedAt))}</b><span>{g.lastPlayedAt === null ? '' : `${capitalize(fmtAgo(g.lastPlayedAt))} · `}{g.installed ? 'Instalado' : 'Por instalar'}</span></div>
    </div>
  )
}

/** O logótipo do jogo, ou o nome quando não o há. */
export function Logo({ g }: { g: GameCard }): JSX.Element {
  const src = logoArt(g)
  const [bad, setBad] = useState<string | null>(null)
  return src && bad !== src ? <img key={src} className="pc-logo" src={src} alt={g.name} onError={() => setBad(src)} /> : <h1>{g.name}</h1>
}

export type BigIconKey = 'library' | 'achievements' | 'profile' | 'settings'
export interface RowItem {
  key: string
  /** o que se lê no cartão */
  name: string
  /** nome para quem ouve o ecrã, se for outro */
  label?: string
  game?: GameCard
  icon?: BigIconKey
  /** etiqueta por cima da capa */
  tag?: string
}
/** A fila do Início, com o escolhido maior (ou contornado, no Cristal). */
export function Row({ kind, app, items, at, width, item, onKeyDown }: {
  kind: PalcoKey; app: boolean; items: RowItem[]; at: number; width: number
  item: (i: number) => { focus?: boolean; onClick: (e: React.MouseEvent) => void; onMouseEnter?: (e: React.MouseEvent) => void }
  onKeyDown?: (e: React.KeyboardEvent) => void
}): JSX.Element {
  const { h } = rowSize(kind, app)
  const places = rowPlaces(kind, app, items.length, at, width)
  return (
    <div className="pc-fila" style={{ height: h }} onKeyDown={onKeyDown}>
      {items.map((x, i) => {
        const p = places[i]
        const { focus, ...on } = item(i)
        const look: CSSProperties = { width: p.w, height: kind === 'prisma' ? h : p.w, transform: `translate(${p.x}px,${p.y}px)` }
        const common = { type: 'button' as const, style: look, 'aria-label': x.label ?? x.name, 'aria-current': i === at || undefined, 'data-foco': focus ? '' : undefined, ...on }
        if (kind !== 'prisma') {
          return x.game
            ? <button key={x.key} {...common} className="pc-sq" data-game-art={i === at ? x.game.id : undefined}><Cover g={x.game} sharp style={{ aspectRatio: 'auto' }} />{kind === 'conves' && <span className="n">{x.name}</span>}</button>
            : <button key={x.key} {...common} className="pc-sq mais">{x.name}</button>
        }
        return (
          <button key={x.key} {...common} className="pc-cartao" data-game-art={i === at ? x.game?.id : undefined}>
            <span className="c" style={{ '--a': x.icon ? CARD[x.icon][0] : '#444', '--b': x.icon ? CARD[x.icon][1] : '#222' } as CSSProperties}>
              {x.game ? <Cover g={x.game} sharp style={{ aspectRatio: 'auto' }} /> : x.icon && <BigIcon name={x.icon} />}
              {x.tag && <span className="k">{x.tag}</span>}
            </span>
            <span className="t">{x.name}</span>
          </button>
        )
      })}
    </div>
  )
}

// ---- os ícones grandes do Cristal, desenhados aqui ----

const CARD: Record<BigIconKey, [string, string]> = { library: ['#c9ccd8e6', '#7f96dfe0'], achievements: ['#f3b184', '#b423c0'], profile: ['#d6b3f2e6', '#7a5cf5e0'], settings: ['#b9c0e6e6', '#4d45b8e0'] }
const star = (n: number, R: number, r: number, turn = 0): string => Array.from({ length: n * 2 }, (_, i) => {
  const a = (Math.PI * i) / n + turn
  const q = i % 2 ? r : R
  return `${(70 + Math.sin(a) * q).toFixed(1)},${(70 - Math.cos(a) * q).toFixed(1)}`
}).join(' ')
const Grad = ({ id, a, b }: { id: string; a: string; b: string }): JSX.Element => <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
const DRAWINGS: Record<BigIconKey, ReactNode> = {
  library: <>
    <defs><Grad id="pc-b1" a="#8ff5d8" b="#0c8f96" /><Grad id="pc-b2" a="#fff" b="#8fd3d2" /></defs>
    <rect x="8" y="22" width="46" height="98" rx="12" fill="url(#pc-b1)" transform="rotate(-8 31 71)" /><rect x="86" y="22" width="46" height="98" rx="12" fill="url(#pc-b1)" transform="rotate(8 109 71)" />
    <rect x="38" y="10" width="64" height="116" rx="15" fill="url(#pc-b1)" /><rect x="47" y="19" width="46" height="98" rx="9" fill="url(#pc-b2)" /><path d="M58 58l26 12-26 14z" fill="#0c8f96" />
  </>,
  achievements: <>
    <defs><Grad id="pc-c1" a="#ffe07a" b="#f07a3c" /><Grad id="pc-c2" a="#ffb04c" b="#e0269a" /></defs>
    <polygon points={star(9, 70, 38)} fill="url(#pc-c1)" stroke="#fff9" strokeWidth="2" strokeLinejoin="round" /><polygon points={star(6, 46, 30, 0.3)} fill="url(#pc-c2)" stroke="#ffd9" strokeWidth="2" strokeLinejoin="round" />
    <path d="M54 50h32v14a16 16 0 01-32 0zM70 80v9M59 92h22" fill="#fff" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
  </>,
  profile: <>
    <defs><Grad id="pc-a1" a="#c9d6ff" b="#5a4df0" /><Grad id="pc-a2" a="#fff" b="#b9c2ff" /></defs>
    <circle cx="70" cy="70" r="66" fill="url(#pc-a1)" /><circle cx="70" cy="54" r="25" fill="url(#pc-a2)" /><path d="M24 117c4-24 22-34 46-34s42 10 46 34a66 66 0 01-92 0z" fill="url(#pc-a2)" />
  </>,
  settings: <>
    <defs><Grad id="pc-d1" a="#e6ecff" b="#6b74c9" /><Grad id="pc-d2" a="#fff" b="#aeb8ee" /></defs>
    <polygon points={star(10, 68, 52)} fill="url(#pc-d1)" stroke="url(#pc-d1)" strokeWidth="10" strokeLinejoin="round" /><circle cx="70" cy="70" r="38" fill="url(#pc-d2)" /><circle cx="70" cy="70" r="17" fill="#5b63b8" />
  </>
}
const BigIcon = ({ name }: { name: BigIconKey }): JSX.Element => <svg viewBox="0 0 140 140" aria-hidden="true">{DRAWINGS[name]}</svg>

/** O tamanho de um elemento, em px; sem medidas (testes) fica o de partida. */
export function useSize(start: { w: number; h: number }): [RefObject<HTMLElement>, { w: number; h: number }] {
  const ref = useRef<HTMLElement>(null)
  const [size, setSize] = useState(start)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const io = new ResizeObserver(() => { if (el.clientWidth && el.clientHeight) setSize({ w: el.clientWidth, h: el.clientHeight }) })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, size]
}
