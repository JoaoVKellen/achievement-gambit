import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import type { GameCard } from '../../../shared/api'
import { Cover, tallArt, wideArt } from '../components/GameArt'
import { PlatformIcon } from '../components/PlatformLabel'
import { mainPlatform } from '../launch'
import { PLATFORM_SHORT, solidFor } from '../theme'
import { DiscFace } from './GameDisc'
import { shellOf } from './tipos'

/** tempo com o rato parado em cima até a caixa se abrir: passar por ela não chega */
const OPEN_AFTER = 380
const calm = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** A cena de uma peça 3D: segue o rato (--mx e --my, de -1 a 1) e avisa quando ele fica lá parado. */
export function Scene({ className, style, testId, onRest, children }: { className?: string; style?: CSSProperties; testId?: string; onRest?: (on: boolean) => void; children: ReactNode }): JSX.Element {
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.pointerType === 'touch' || calm()) return
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3))
    e.currentTarget.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3))
  }
  const enter = (e: PointerEvent): void => {
    if (!onRest || e.pointerType === 'touch' || calm()) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => onRest(true), OPEN_AFTER)
  }
  const leave = (e: PointerEvent<HTMLDivElement>): void => {
    window.clearTimeout(timer.current)
    onRest?.(false)
    e.currentTarget.style.removeProperty('--mx')
    e.currentTarget.style.removeProperty('--my')
  }
  return <div className={`cx-cena${className ? ` ${className}` : ''}`} data-testid={testId} style={style} onPointerMove={move} onPointerEnter={enter} onPointerLeave={leave}>{children}</div>
}

/** A imagem do jogo para as peças que a usam como fundo (lombada, disco). */
export const artUrl = (g: GameCard): string | null => tallArt(g) ?? wideArt(g)

/** As cores da caixa e a imagem do jogo, para o CSS. */
export function shellVars(g: GameCard): CSSProperties {
  const s = shellOf(g, mainPlatform(g))
  const src = artUrl(g)
  return { '--cx-corpo': s.body, '--cx-faixa': s.band, '--cx-arte': src ? `url("${src}")` : 'none', '--cx-cor': solidFor(g.id) } as CSSProperties
}
const storeName = (g: GameCard): string => g.emulation?.systemShort ?? PLATFORM_SHORT[mainPlatform(g) ?? 'native']

/** A lombada impressa: a loja em cima, o nome ao alto e a cor da capa. */
export function Spine({ g }: { g: GameCard }): JSX.Element {
  return (
    <span className="cx-lombada">
      <i><PlatformIcon p={mainPlatform(g) ?? 'native'} size={14} /></i>
      <b>{g.name}</b>
    </span>
  )
}

/**
 * Uma caixa de jogo a sério: plástico com dobradiça e película, faixa da loja, lombada e o disco lá dentro.
 * Com o rato parado em cima, a tampa abre-se (open: sempre aberta). As consolas de cartucho têm caixa de cartão, que não abre.
 */
export function GameCase({ g, open: always = false, turn, className, style }: {
  g: GameCard
  open?: boolean
  /** numa grelha em que só a escolhida se mexe (cartão de memória): true roda sem parar, false fica quieta; nenhuma se abre */
  turn?: boolean
  className?: string
  style?: CSSProperties
}): JSX.Element {
  const [rest, setRest] = useState(false)
  const kind = shellOf(g, mainPlatform(g)).kind
  const open = kind === 'plastico' && (always || rest)
  // o interior só existe enquanto é preciso: numa lista grande são centenas de peças a menos
  const [inside, setInside] = useState(open)
  useEffect(() => {
    if (open) { setInside(true); return }
    const t = window.setTimeout(() => setInside(false), 700)
    return () => window.clearTimeout(t)
  }, [open])
  return (
    <Scene className={className} testId="view-caixa" onRest={turn === undefined ? setRest : undefined} style={{ ...shellVars(g), ...style }}>
      <div className="cx" data-tipo={kind} data-aberta={open ? '' : undefined} data-roda={turn ? '' : undefined} aria-hidden="true">
        {turn && <><i className="cx-verso" /><i className="cx-lado" /></>}
        {inside && <><i className="cx-tras" /><span className="cx-tabuleiro"><DiscFace g={g} /></span></>}
        <i className="cx-topo" />
        <Spine g={g} />
        <span className="cx-tampa">
          <span className="cx-frente">
            <span className="cx-faixa"><PlatformIcon p={mainPlatform(g) ?? 'native'} size={12} /><b>{storeName(g)}</b></span>
            <span className="cx-capa"><Cover g={g} sharp style={{ position: 'absolute', inset: 0, aspectRatio: 'auto' }} /></span>
            <i className="cx-luz" />
          </span>
          {inside && <i className="cx-forro" />}
        </span>
      </div>
    </Scene>
  )
}
