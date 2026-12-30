import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { GameCard } from '../../../shared/api'
import type { ConsoleKey } from '../../../shared/appStyle'
import { GameCase } from '../caixas/GameCase'
import { Cover } from '../components/GameArt'
import { PlayButton } from '../components/PlayButton'
import { ProgressBar } from '../components/ProgressBar'
import { Segmented } from '../components/ui'
import { fmtDay, fmtHours, fmtNum } from '../format'
import { actionLabel } from '../launch'
import { gameLine, gamePct } from './art'

interface LibraryProps {
  kind: ConsoleKey
  /** todos os jogos com os filtros de agora */
  games: GameCard[]
  /** quantos desenhar nas grelhas (useGrowing) e o marcador que pede mais */
  count?: number
  end?: JSX.Element | null
  onOpen: (id: number) => void
  onPlay: (g: GameCard) => void
}
/** pick: carregar num jogo escolhe-o e, no que já está escolhido, abre a página; choose: só escolher */
type Shelf = Omit<LibraryProps, 'kind'> & { g: GameCard; shown: GameCard[]; pick: (id: number) => void; choose: (id: number) => void }

/** Os jogos da Biblioteca à maneira de cada tema de consola; a pesquisa e os filtros são os de sempre, por cima. */
export function ConsoleLibrary({ kind, games, count, end, onOpen, onPlay }: LibraryProps): JSX.Element | null {
  const [sel, setSel] = useState<number | null>(null)
  const [mode, setMode] = useState(readMode)
  const g = games.find((x) => x.id === sel) ?? games[0]
  if (!g) return null
  const p: Shelf = { games, shown: games.slice(0, count), end, onOpen, onPlay, g, choose: setSel, pick: (id) => (id === g.id ? onOpen(id) : setSel(id)) }
  const row = kind === 'onda' && mode === 'fila'
  return (
    <div className={`cs-bib cs-bib-${kind}`} data-testid="biblioteca-consola" data-kind={kind}>
      {kind === 'onda' && (
        <div className="cs-modo">
          <span>{row ? `${fmtNum(games.indexOf(g) + 1)} de ${fmtNum(games.length)}` : `${fmtNum(games.length)} ${games.length === 1 ? 'jogo' : 'jogos'}`}</span>
          <Segmented label="Mostrar os jogos em" value={mode} onChange={(m) => { setMode(m); saveMode(m) }} options={[{ value: 'fila', label: 'Fila' }, { value: 'grelha', label: 'Grelha' }]} />
        </div>
      )}
      {kind === 'torres' ? <Memory {...p} /> : row ? <Strip {...p} /> : <Squares {...p} />}
    </div>
  )
}

type Mode = 'fila' | 'grelha'
const MODE_KEY = 'ourox-onda-biblioteca'
function readMode(): Mode {
  try { return localStorage.getItem(MODE_KEY) === 'grelha' ? 'grelha' : 'fila' } catch { return 'fila' }
}
function saveMode(m: Mode): void {
  try { localStorage.setItem(MODE_KEY, m) } catch { /* sem armazenamento: a escolha não fica guardada */ }
}

const line = (g: GameCard): string => `${gameLine(g)}${g.installed ? '' : ', não instalado'}`
const label = (p: Shelf, x: GameCard): string => (x.id === p.g.id ? `Abrir ${x.name}` : x.name)

/** As setas andam pela grelha: o jogo onde se para fica escolhido, e Enter abre-o. */
const gridKeys = (p: Shelf) => (e: KeyboardEvent<HTMLDivElement>): void => {
  const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope>button')]
  const i = all.indexOf(e.target as HTMLButtonElement)
  if (i < 0) return
  const second = all.findIndex((b) => b.offsetTop > all[0].offsetTop)
  const per = second < 0 ? all.length : second
  const to = ({ ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - per, ArrowDown: i + per } as Record<string, number>)[e.key]
  if (to === undefined || !all[to]) return
  e.preventDefault()
  all[to].focus()
  p.choose(p.shown[to].id)
}

function Actions({ g, onOpen, onPlay, big }: Shelf & { big?: boolean }): JSX.Element {
  return (
    <>
      <PlayButton size={big ? 'lg' : undefined} label={actionLabel(g)} onClick={() => onPlay(g)} />
      <button type="button" className="cs-det cs-foco" onClick={() => onOpen(g.id)}>Detalhes</button>
    </>
  )
}

/** O cartão de memória: as caixas numa grelha, a escolhida a rodar à frente de uma luz, e o nome dela em cima. */
function Memory(p: Shelf): JSX.Element {
  const { g, games, shown } = p
  const hours = games.reduce((n, x) => n + x.hoursPlayed, 0)
  return (
    <div className="cs-cartao">
      <header>
        <div><i aria-hidden="true" /><strong>Cartão de memória</strong><span>{fmtNum(games.length)} {games.length === 1 ? 'jogo gravado' : 'jogos gravados'}, {fmtHours(hours)}</span></div>
        <div key={g.id}><h2>{g.name}</h2><span>{line(g)}</span></div>
      </header>
      <div className="cs-pecas" onKeyDown={gridKeys(p)}>
        {shown.map((x) => (
          <button key={x.id} type="button" aria-label={label(p, x)} aria-pressed={x.id === g.id} data-out={x.installed ? undefined : ''} onClick={() => p.pick(x.id)}>
            <GameCase g={x} turn={x.id === g.id} /><span>{x.name}</span>
          </button>
        ))}
      </div>
      {p.end}
      <footer><Actions {...p} /></footer>
    </div>
  )
}

/** medidas da fila, em px: quadrado, quadrado escolhido, intervalo e o que se vê do jogo anterior */
const S = 148
const B = 284
const STEP = S + 12
const PEEK = 96
/** quadrados desenhados para trás e para a frente do escolhido */
const BEHIND = 10
const AHEAD = 24
/** quanto a roda do rato tem de andar para passar um jogo (um entalhe anda 100) */
const NOTCH = 80

/** A fila que desliza: o escolhido fica no lugar e os outros passam por ele, com a roda, as setas, a arrastar ou a carregar. */
function Strip(p: Shelf): JSX.Element {
  const { g, games, choose } = p
  const at = games.indexOf(g)
  const pct = gamePct(g)
  const box = useRef<HTMLDivElement>(null)
  const [pull, setPull] = useState<number | null>(null)
  const grab = useRef<{ x: number; moved: boolean } | null>(null)
  const refocus = useRef(false)
  const go = (i: number): void => { const x = games[Math.max(0, Math.min(games.length - 1, i))]; if (x && x.id !== g.id) choose(x.id) }

  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    box.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
  }, [at])

  const live = useRef({ at, go, last: games.length - 1 })
  live.current = { at, go, last: games.length - 1 }
  useEffect(() => {
    const el = box.current
    if (!el) return
    let run = 0
    // não pode ser onWheel: o React regista-o como passivo e a página andava ao mesmo tempo
    const wheel = (e: WheelEvent): void => {
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      const { at: now, go: to, last } = live.current
      if (e.ctrlKey || d === 0 || (d < 0 ? now === 0 : now === last)) { run = 0; return }
      e.preventDefault()
      run = Math.sign(run) === Math.sign(d) ? run + d : d
      if (Math.abs(run) < NOTCH) return
      run = 0
      to(now + Math.sign(d))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])

  const page = (): number => Math.max(1, Math.floor(((box.current?.clientWidth ?? 0) - B - PEEK) / STEP) - 1)
  const keys = (e: KeyboardEvent): void => {
    const to = ({ ArrowLeft: at - 1, ArrowRight: at + 1, PageUp: at - page(), PageDown: at + page(), Home: 0, End: games.length - 1 } as Record<string, number>)[e.key]
    if (to === undefined) return
    e.preventDefault()
    refocus.current = true
    go(to)
  }
  const down = (e: PointerEvent): void => { if (e.button === 0) grab.current = { x: e.clientX, moved: false } }
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const s = grab.current
    if (!s) return
    if (e.buttons === 0) { grab.current = null; setPull(null); return }
    const dx = e.clientX - s.x
    if (!s.moved && Math.abs(dx) < 6) return
    if (!s.moved) { s.moved = true; e.currentTarget.setPointerCapture?.(e.pointerId) }
    setPull(dx)
  }
  const up = (e: PointerEvent): void => {
    const s = grab.current
    if (!s?.moved) { grab.current = null; return }
    const dx = e.clientX - s.x
    setPull(null)
    go(at - (Math.round(dx / STEP) || (Math.abs(dx) > 30 ? Math.sign(dx) : 0)))
    // o clique que vem a seguir a arrastar não escolhe nem abre nada
    window.setTimeout(() => { grab.current = null }, 0)
  }

  const from = Math.max(0, at - BEHIND)
  const lead = at === 0 ? 0 : PEEK
  return (
    <>
      <div
        ref={box} className="cs-tira" role="group" aria-label="Jogos" data-puxa={pull === null ? undefined : ''} style={{ '--esq': at === 0 ? '18px' : '118px', '--lead': `${lead}px` } as CSSProperties}
        onKeyDown={keys} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { grab.current = null; setPull(null) }}
        onDragStart={(e) => e.preventDefault()} onClickCapture={(e) => { if (grab.current?.moved) { e.preventDefault(); e.stopPropagation() } }}
      >
        <div className="cs-carril" style={{ transform: `translateX(${lead - at * STEP + (pull ?? 0)}px)` }}>
          {games.slice(from, at + AHEAD).map((x, n) => {
            const i = from + n
            return (
              <button
                key={x.id} type="button" className="cs-foco" tabIndex={i === at ? 0 : -1} title={x.name} aria-label={label(p, x)} aria-pressed={i === at} data-out={x.installed ? undefined : ''}
                style={{ transform: `translateX(${i * STEP + (i > at ? B - S : 0)}px)` }} onClick={() => p.pick(x.id)}
              ><Cover g={x} sharp style={{ height: '100%', aspectRatio: 'auto' }} /></button>
            )
          })}
        </div>
        {at > 0 && <button type="button" className="cs-passa e" tabIndex={-1} aria-label="Jogos anteriores" onClick={() => go(at - page())}><Chevron /></button>}
        {at < games.length - 1 && <button type="button" className="cs-passa d" tabIndex={-1} aria-label="Jogos seguintes" onClick={() => go(at + page())}><Chevron /></button>}
      </div>
      <div className="cs-legenda" style={{ '--lead': `${lead}px` } as CSSProperties}><div key={g.id}><h2>{g.name}</h2><p>{line(g)}</p></div><div className="cs-acoes"><Actions {...p} big /></div></div>
      <div className="cs-resumo">
        <dl><dt>Tempo de jogo</dt><dd>{fmtHours(g.hoursPlayed)}</dd></dl>
        <dl><dt>Conquistas</dt><dd>{pct === null ? 'Sem conquistas' : `${g.achievementsUnlocked} de ${g.achievementsTotal}`}</dd>{pct !== null && <dd className="cs-pct"><ProgressBar value={g.achievementsUnlocked} max={g.achievementsTotal} /><span>{pct}%</span></dd>}</dl>
        <dl><dt>Última vez</dt><dd>{g.lastPlayedAt === null ? 'Ainda não jogaste' : fmtDay(g.lastPlayedAt)}</dd></dl>
      </div>
    </>
  )
}
const Chevron = (): JSX.Element => <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>

/** Quadrados com um contorno à volta do escolhido, que fica sempre à vista no fundo da janela. */
function Squares(p: Shelf): JSX.Element {
  const { g } = p
  return (
    <>
      <div className="cs-quadros" onKeyDown={gridKeys(p)}>
        {p.shown.map((x) => <button key={x.id} type="button" className="cs-foco" aria-label={label(p, x)} aria-pressed={x.id === g.id} data-out={x.installed ? undefined : ''} onClick={() => p.pick(x.id)}><Cover g={x} sharp style={{ aspectRatio: '1' }} /><span>{x.name}</span></button>)}
      </div>
      {p.end}
      <div className="cs-barra"><div><strong>{g.name}</strong><span>{line(g)}</span></div><Actions {...p} /></div>
    </>
  )
}
