import { useCallback, useRef, useState } from 'react'
import type { GameCard } from '../../../shared/api'
import type { ConsoleKey } from '../../../shared/appStyle'
import { Cover } from '../components/GameArt'
import { PlayButton } from '../components/PlayButton'
import { ProgressBar } from '../components/ProgressBar'
import { fmtHours } from '../format'
import { actionLabel } from '../launch'
import { solidFor } from '../theme'
import { gameLine, gamePct } from './art'

interface LibraryProps { kind: ConsoleKey; games: GameCard[]; onOpen: (id: number) => void; onPlay: (g: GameCard) => void }
type Shelf = Omit<LibraryProps, 'kind'> & { g: GameCard; pick: (id: number) => void }

/** Os jogos da Biblioteca à maneira de cada tema de consola; a pesquisa e os filtros são os de sempre, por cima. */
export function ConsoleLibrary({ kind, games, onOpen, onPlay }: LibraryProps): JSX.Element | null {
  const [sel, setSel] = useState<number | null>(null)
  const g = games.find((x) => x.id === sel) ?? games[0]
  if (!g) return null
  const p: Shelf = { games, onOpen, onPlay, g, pick: (id) => (id === g.id ? onOpen(id) : setSel(id)) }
  return (
    <div className={`cs-bib cs-bib-${kind}`} data-testid="biblioteca-consola" data-kind={kind}>
      {kind === 'torres' ? <Shelves {...p} /> : kind === 'onda' ? <Strip {...p} /> : kind === 'canais' ? <Cards {...p} /> : <Squares {...p} />}
    </div>
  )
}

const line = (g: GameCard): string => `${gameLine(g)}${g.installed ? '' : ', não instalado'}`
const label = (p: Shelf, x: GameCard): string => (x.id === p.g.id ? `Abrir ${x.name}` : x.name)

/** O jogo escolhido, sempre à vista no fundo da janela. */
function Bar({ g, onOpen, onPlay }: Shelf): JSX.Element {
  return (
    <div className="cs-barra">
      <div><strong>{g.name}</strong><span>{line(g)}</span></div>
      <PlayButton label={actionLabel(g)} onClick={() => onPlay(g)} />
      <button type="button" className="cs-det cs-foco" onClick={() => onOpen(g.id)}>Detalhes</button>
    </div>
  )
}

const SPINE = 50
const OPEN = 172
/** Uma estante de caixas, de lombada; a escolhida sai e mostra a capa. */
function Shelves(p: Shelf): JSX.Element {
  const [width, setWidth] = useState(1000)
  const watch = useRef<ResizeObserver | null>(null)
  const box = useCallback((el: HTMLDivElement | null) => {
    watch.current?.disconnect()
    if (!el || typeof ResizeObserver === 'undefined') return
    watch.current = new ResizeObserver(() => { if (el.clientWidth > 0) setWidth(el.clientWidth) })
    watch.current.observe(el)
  }, [])
  const per = Math.max(4, Math.floor((width - 40 - OPEN) / SPINE) + 1)
  const rows: GameCard[][] = []
  for (let i = 0; i < p.games.length; i += per) rows.push(p.games.slice(i, i + per))
  return (
    <>
      <div ref={box} className="cs-estante">
        {rows.map((row) => (
          <div key={row[0].id}>
            {row.map((x) => (
              <button key={x.id} type="button" title={x.name} aria-label={label(p, x)} aria-pressed={x.id === p.g.id} data-out={x.installed ? undefined : ''} onClick={() => p.pick(x.id)}>
                {x.id === p.g.id ? <Cover g={x} sharp style={{ height: '100%', aspectRatio: 'auto' }} /> : <><i style={{ background: solidFor(x.id) }} /><span>{x.name}</span></>}
              </button>
            ))}
          </div>
        ))}
      </div>
      <Bar {...p} />
    </>
  )
}

/** quantos jogos cabem na fila de cima; os outros ficam em quadrados por baixo */
const STRIP = 40
/** A fila de quadrados, com o resumo do jogo escolhido por baixo. */
function Strip(p: Shelf): JSX.Element {
  const { g, games, onOpen, onPlay } = p
  const pct = gamePct(g)
  const rest = games.slice(STRIP)
  return (
    <>
      <div className="cs-tira">
        {games.slice(0, STRIP).map((x) => (
          <button key={x.id} type="button" className="cs-foco" title={x.name} aria-label={label(p, x)} aria-pressed={x.id === g.id} data-out={x.installed ? undefined : ''} onClick={() => p.pick(x.id)}><Cover g={x} sharp style={{ height: '100%', aspectRatio: 'auto' }} /></button>
        ))}
      </div>
      <div className="cs-resumo">
        <div>
          <h2>{g.name}</h2>
          <p>{line(g)}</p>
          <div className="cs-acoes"><PlayButton size="lg" label={actionLabel(g)} onClick={() => onPlay(g)} /><button type="button" className="cs-det cs-foco" onClick={() => onOpen(g.id)}>Detalhes</button></div>
        </div>
        <dl><dt>Tempo de jogo</dt><dd>{fmtHours(g.hoursPlayed)}</dd></dl>
        <dl><dt>Conquistas</dt><dd>{pct === null ? 'Sem conquistas' : `${g.achievementsUnlocked} de ${g.achievementsTotal}`}</dd>{pct !== null && <dd className="cs-pct"><ProgressBar value={g.achievementsUnlocked} max={g.achievementsTotal} /><span>{pct}%</span></dd>}</dl>
      </div>
      {rest.length > 0 && (
        <div className="cs-quadros" style={{ marginTop: 18 }}>
          {rest.map((x) => <button key={x.id} type="button" className="cs-foco" aria-label={`Abrir ${x.name}`} data-out={x.installed ? undefined : ''} onClick={() => onOpen(x.id)}><Cover g={x} sharp style={{ aspectRatio: '1' }} /><span>{x.name}</span></button>)}
        </div>
      )}
    </>
  )
}

/** Capas em cartões brancos. */
function Cards({ games, onOpen, onPlay }: Shelf): JSX.Element {
  return (
    <div className="cs-cartoes">
      {games.map((x) => (
        <article key={x.id}>
          <button type="button" className="cs-foco" aria-label={`Abrir ${x.name}`} data-out={x.installed ? undefined : ''} onClick={() => onOpen(x.id)}><Cover g={x} sharp style={{ aspectRatio: '1 / 1.12' }} /></button>
          <strong title={x.name}>{x.name}</strong>
          <small>{[fmtHours(x.hoursPlayed), gamePct(x) !== null ? `${gamePct(x)}%` : null].filter(Boolean).join(', ')}</small>
          <PlayButton size="sm" wide label={actionLabel(x)} onClick={() => onPlay(x)} />
        </article>
      ))}
    </div>
  )
}

/** Quadrados com um contorno que pulsa à volta do escolhido. */
function Squares(p: Shelf): JSX.Element {
  return (
    <>
      <div className="cs-quadros">
        {p.games.map((x) => <button key={x.id} type="button" className="cs-foco" aria-label={label(p, x)} aria-pressed={x.id === p.g.id} data-out={x.installed ? undefined : ''} onClick={() => p.pick(x.id)}><Cover g={x} sharp style={{ aspectRatio: '1' }} /><span>{x.name}</span></button>)}
      </div>
      <Bar {...p} />
    </>
  )
}
