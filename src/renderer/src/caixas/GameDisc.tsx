import { useState, type CSSProperties } from 'react'
import type { GameCard } from '../../../shared/api'
import { logoArt } from '../components/GameArt'
import { CARTRIDGES } from './tipos'
import { Scene, artUrl, shellVars } from './GameCase'

/** O rótulo impresso do disco: a arte do jogo, o logótipo em cima e o anel de metal ao meio. */
export function DiscFace({ g }: { g: GameCard }): JSX.Element {
  const [failed, setFailed] = useState<string | null>(null)
  const logo = logoArt(g)
  return (
    <span className="cx-disco">
      <span className="cx-rotulo">
        {logo && logo !== failed ? <img src={logo} alt="" loading="lazy" decoding="async" onError={() => setFailed(logo)} /> : <b>{g.name}</b>}
      </span>
      <i className="cx-reflexo" />
    </span>
  )
}

/** Vista Disco: o disco do jogo, com espessura e reflexos; nas consolas de cartucho, o cartucho. */
export function GameDisc({ g }: { g: GameCard }): JSX.Element {
  const cart = g.emulation ? CARTRIDGES[g.emulation.system] : undefined
  if (cart) {
    return (
      <Scene testId="view-cartucho" style={{ ...shellVars(g), '--cx-corpo': cart.body, '--r': cart.ratio, '--ct': `${cart.top}cqw`, '--cb': `${cart.foot}cqw` } as CSSProperties}>
        <div className="cx-cartucho" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => <i key={i} className="cx-fatia" style={{ '--i': i } as CSSProperties} />)}
          <span className="cx-casca"><i /><span>{!artUrl(g) && <b>{g.name}</b>}</span></span>
        </div>
      </Scene>
    )
  }
  return (
    <Scene testId="view-disco" style={shellVars(g)}>
      <div className="cx-pe" aria-hidden="true">
        <i className="cx-aro" />
        <DiscFace g={g} />
      </div>
    </Scene>
  )
}
