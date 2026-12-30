import type { GameCard } from '../../../shared/api'
import { optsOf, type PalcoKey } from '../../../shared/appStyle'
import { useAppStyle } from '../appStyle'
import { Cover } from '../components/GameArt'
import { palcoVars } from './parts'

export const coverLabel = (g: GameCard): string => (g.installed ? g.name : `${g.name}, por instalar`)

/** Os jogos da Biblioteca em capas; a pesquisa e os filtros são os de sempre, por cima. */
export function PalcoLibrary({ kind, games, count, end, onOpen }: { kind: PalcoKey; games: GameCard[]; count: number; end: JSX.Element | null; onOpen: (id: number) => void }): JSX.Element {
  const style = useAppStyle()
  return (
    <div className={`pc pc-${kind} pc-janela`} style={{ overflow: 'visible', ...palcoVars(kind, optsOf(style)[0]) }}>
      <div className="pc-colecao" role="group" aria-label="Jogos">
        {games.slice(0, count).map((g) => (
          <button key={g.id} type="button" className="pc-capa" data-game-art={g.id} data-fora={g.installed ? undefined : ''} aria-label={coverLabel(g)} title={g.name} onClick={() => onOpen(g.id)}>
            <Cover g={g} sharp />{!g.installed && <em>Por instalar</em>}<span className="n">{g.name}</span>
          </button>
        ))}
      </div>
      {end}
    </div>
  )
}
