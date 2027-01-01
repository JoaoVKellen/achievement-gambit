import { NoteLine } from '../components/GameNote'
import { useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode, type RefObject } from 'react'
import type { ElsewhereView, GameCard } from '../../../shared/api'
import type { PalcoKey } from '../../../shared/appStyle'
import type { PadGlyphs } from '../../../shared/gamepad'
import { PadGlyph, useBattery } from '../bigpicture/pieces'
import { Cover } from '../components/GameArt'
import { ITEMS } from '../components/Sidebar'
import { hour, useNow } from '../consolas/ConsoleMenu'
import { GENERAL_ONLY, gameKey, useData } from '../data'
import { fmtAgo, fmtHours, fmtLongDate, fmtPct } from '../format'
import { actionLabel } from '../launch'
import { KEYS, PALCO_H, staysPut } from './palco'
import { coverLabel } from './PalcoLibrary'
import { Logo, Numbers, Row, useGameView, type BigIconKey, type RowItem } from './parts'

/** O Big Picture nos temas Cristal, Cinema e Convés: a barra de cima, o Início, a Biblioteca e a página do jogo. O resto é o do Ourox. */

/** O palco de 800 de altura ampliado até encher o do Big Picture (1920 de largura). Há vários uns por cima dos outros: só o que têm dentro recebe o rato (css.ts). */
export function PalcoStage({ kind, h, z, children }: { kind: PalcoKey; h: number; z?: number; children: ReactNode }): JSX.Element {
  const k = h / PALCO_H
  return <div className={`pc pc-bp pc-${kind}`} style={{ width: 1920 / k, zoom: k, zIndex: z }}>{children}</div>
}
/** largura do palco, nas medidas dele */
export const stageWidth = (h: number): number => (1920 * PALCO_H) / h

type ItemProps = { onMouseEnter: () => void; onClick: (e: ReactMouseEvent) => void; ref?: (el: HTMLElement | null) => void }

/** os separadores do Big Picture, com os ícones do menu da app */
const TAB_ITEMS = (['home', 'library', 'achievements', 'profile', 'settings'] as const).map((k) => ITEMS.find((i) => i.key === k) as (typeof ITEMS)[number])

export function PalcoTop({ kind, tab, title, tabsFocused, onPick, onBack, deck, name, level, avatar, music, dark, onExit }: {
  kind: PalcoKey; tab: number; /** fora dos separadores (página do jogo, editor) */ title: string | null; tabsFocused: boolean; onPick: (t: number) => void; onBack: () => void; deck: boolean
  name: string; level: number; avatar: string | null; music: string | null; /** por cima da arte de um jogo, que pode ser clara */ dark: boolean; onExit: () => void
}): JSX.Element {
  const now = useNow()
  const battery = useBattery(deck)
  const photo = avatar ? <img className="pc-av" src={avatar} alt="" /> : <span className="pc-av" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
  const right = (
    <>
      {music && <span className="m">♪ {music}</span>}
      {!deck && <button type="button" className="pc-sair" aria-label="Sair do Big Picture" title="Sair do Big Picture (Esc)" onClick={onExit}>Sair</button>}
      {battery && <span aria-label={`Bateria: ${battery.pct}%${battery.charging ? ', a carregar' : ''}`}>{battery.pct}%</span>}
    </>
  )
  if (kind === 'prisma') {
    const here = title ?? (tab > 0 ? TAB_ITEMS[tab].label : null)
    return (
      <div className="pc-barra" data-escura={dark ? '' : undefined}>
        <b>{hour(now)}</b>
        {here === null ? <span>{fmtLongDate(now)}</span> : <button type="button" onClick={onBack} aria-label={title === null ? 'Voltar ao Início' : 'Voltar'}>‹ <strong>{here}</strong></button>}
        <span className="pc-fim">{right}<span>{name}, nível {level}</span>{photo}</span>
      </div>
    )
  }
  return (
    <div className="pc-topo">
      <div>{photo}<span>{name}, nível {level}</span></div>
      {title === null && (
        <nav aria-label="Separadores">
          {TAB_ITEMS.map((i, t) => (
            <button key={i.key} type="button" aria-label={i.label} aria-current={t === tab ? 'page' : undefined} data-foco={tabsFocused && t === tab ? '' : undefined} onClick={() => onPick(t)}>{kind === 'cinema' && t === tab ? i.label : i.icon}</button>
          ))}
        </nav>
      )}
      <div>{right}<span>{hour(now)}</span></div>
    </div>
  )
}

/** O que há na fila do Início: jogos, separadores (no Cristal) e "Ver todos". */
export type HomeItem = RowItem & { tab?: number }
const CARDS: { icon: BigIconKey; tab: number }[] = [{ icon: 'library', tab: 1 }, { icon: 'achievements', tab: 2 }, { icon: 'profile', tab: 3 }, { icon: 'settings', tab: 4 }]
export function homeItems(kind: PalcoKey, games: GameCard[]): HomeItem[] {
  const asItem = (g: GameCard): HomeItem => ({ key: String(g.id), name: g.name, game: g })
  if (kind !== 'prisma') return games.length === 0 ? [] : [...games.map(asItem), { key: 'todos', name: 'Ver todos', tab: 1 }]
  const [last, ...rest] = games
  return [
    ...(last ? [{ ...asItem(last), label: `Continuar ${last.name}`, tag: 'Continuar' }] : []),
    ...CARDS.map(({ icon, tab }) => ({ key: icon, name: TAB_ITEMS[tab].label, icon, tab })),
    ...rest.slice(0, 5).map(asItem)
  ]
}

export function PalcoBpHome({ kind, h, items, at, on, item, elsewhere, empty }: {
  kind: PalcoKey; h: number; items: HomeItem[]; at: number; on: boolean; item: (i: number) => ItemProps; elsewhere: ElsewhereView | null; empty: string
}): JSX.Element {
  // em cima de "Ver todos" ou de um separador fica o último jogo por onde se passou
  const last = useRef<GameCard | null>(null)
  /** onde estava o rato quando escolheu o último: a fila anda por baixo dele, e isso não é passar por cima de outro */
  const mouse = useRef('')
  const g = items[at]?.game ?? last.current ?? items.find((x) => x.game)?.game ?? null
  last.current = g
  const view = useGameView(kind === 'conves' ? g?.id ?? null : null)
  const away = g && elsewhere?.game.id === g.id ? `Último jogo em ${elsewhere.device}` : null
  return (
    <PalcoStage kind={kind} h={h}>
      <div className="pc-home" role="group" aria-label="Início">
        {items.length === 0 && <p className="pc-vazio" style={{ margin: 'auto' }}>{empty}</p>}
        {kind === 'cinema' && g && (
          <div className="pc-info">
            <h1>{g.name}</h1>
            <span>{[away, g.hoursPlayed > 0 ? fmtHours(g.hoursPlayed) : 'Por jogar', g.achievementsTotal > 0 ? `${g.achievementsUnlocked} de ${g.achievementsTotal} conquistas` : null, g.lastPlayedAt === null ? null : fmtAgo(g.lastPlayedAt)].filter(Boolean).join(' · ')}</span>
          </div>
        )}
        {items.length > 0 && <NoteLine gameId={g?.id ?? null} size="calc(18px*var(--bp-t,1))" lines={1} />}
        {items.length > 0 && (
          <Row kind={kind} app={false} items={items} at={at} width={stageWidth(h)} item={(i) => {
            const { ref: _ref, onMouseEnter, ...p } = item(i)
            // no Cinema a fila corre sempre: escolhe-se com um clique e abre-se com outro
            if (kind === 'cinema') return { ...p, focus: on && i === at }
            return { ...p, focus: on && i === at, onMouseEnter: (e) => {
              const where = `${e.screenX},${e.screenY}`
              if (where === mouse.current) return
              mouse.current = where
              // um cartão cortado pela borda escolhe-se com um clique, e só então é que a fila anda
              if (!staysPut(kind, items.length, at, i, stageWidth(h))) return
              onMouseEnter()
            } }
          }} />
        )}
        {kind === 'conves' && g && <Numbers g={g} official={view?.official ?? null} />}
      </div>
    </PalcoStage>
  )
}

export const LIB_FILTERS = ['Todos', 'Instalados', 'Por instalar'] as const
/** quantas capas por linha */
export const libCols = (kind: PalcoKey): number => (kind === 'prisma' ? 6 : 7)
/** capas desenhadas para lá da escolhida */
const AHEAD = 42

export function PalcoBpLibrary({ kind, h, games, total, at, on, item, filter, onFilter, query, onQuery, searchRef, keyboard, onKey, onSearch, pad, g }: {
  kind: PalcoKey; h: number; games: GameCard[]; total: number | null; at: number; on: boolean; item: (i: number) => ItemProps
  filter: number; onFilter: (f: number) => void; query: string; onQuery: (q: string) => void; searchRef: RefObject<HTMLInputElement>
  /** a tecla escolhida; null com o teclado fechado */
  keyboard: number | null; onKey: (i: number) => void; onSearch: () => void; pad: boolean; g: PadGlyphs
}): JSX.Element {
  const [seen, setSeen] = useState(0)
  const key = `${filter}|${query}`
  const [was, setWas] = useState(key)
  if (was !== key) { setWas(key); setSeen(0) }
  const count = Math.max(at + AHEAD, seen + AHEAD * 2)
  const cur = games[at]
  const text = query.trim()
  return (
    <PalcoStage kind={kind} h={h}>
      <div className="pc-bib">
        <div className="pc-ferr">
          <h2>Biblioteca</h2>
          {LIB_FILTERS.map((n, i) => <button key={n} type="button" className="pc-chip" aria-pressed={filter === i} onClick={() => onFilter(i)}>{n}</button>)}
          <label className="pc-proc" data-aberto={keyboard !== null ? '' : undefined}>
            {pad ? <PadGlyph g={g} which="search" size={24} /> : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M16 16l5 5" /></svg>}
            <input ref={searchRef} type="text" value={query} placeholder="Procurar um jogo" aria-label="Procurar na biblioteca" spellCheck={false} onClick={onSearch} onChange={(e) => onQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
          </label>
        </div>
        <div className="pc-grelha" role="group" aria-label="Jogos" onScroll={(e) => {
          const el = e.currentTarget
          if (el.scrollHeight - el.scrollTop - el.clientHeight < 700 && count < games.length) setSeen(count)
        }}>
          {games.slice(0, count).map((x, i) => (
            <button key={x.id} type="button" className="pc-capa" data-foco={on && at === i ? '' : undefined} data-fora={x.installed ? undefined : ''} aria-label={coverLabel(x)} {...item(i)}>
              <Cover g={x} />{!x.installed && <em>Por instalar</em>}
            </button>
          ))}
          {games.length === 0 && <p className="pc-vazio">{total === null ? 'A carregar…' : text ? `Nenhum jogo com “${text}”.` : 'Nenhum jogo aqui.'}</p>}
        </div>
        <div className="pc-nome">
          {on && cur ? <><b>{cur.name}</b><span>{fmtHours(cur.hoursPlayed)}{cur.achievementsTotal > 0 ? ` · ${cur.achievementsUnlocked} de ${cur.achievementsTotal} conquistas` : ''}</span></> : <span>{games.length === 1 ? '1 jogo' : `${games.length} jogos`}</span>}
        </div>
        {keyboard !== null && (
          <div className="pc-teclas" role="group" aria-label="Teclado">
            {KEYS.map((k, i) => <button key={k.id} type="button" className={k.wide ? 'l' : undefined} data-foco={i === keyboard ? '' : undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => onKey(i)}>{k.label}</button>)}
          </div>
        )}
      </div>
    </PalcoStage>
  )
}

export function PalcoBpGame({ kind, h, card, id, btn, onBtn, onPress, pointer, list }: {
  kind: PalcoKey; h: number; card: GameCard | null; id: number; btn: number; onBtn: (b: number) => void; onPress: (b: number) => void; pointer: boolean; list: RefObject<HTMLDivElement>
}): JSX.Element {
  const { data, error } = useData((a) => a.getGame(id), [id], gameKey(id), GENERAL_ONLY)
  const about = useData((a) => a.getGameDetails(id).then((d) => ({ d })), [id], `details:${id}`, GENERAL_ONLY).data?.d?.shortDescription
  useLayoutEffect(() => { if (list.current) list.current.scrollTop = 0 }, [id, list])
  const view = data?.id === id ? data : null
  const g = view ?? card
  if (!g) return <PalcoStage kind={kind} h={h}><p className="pc-vazio" style={{ margin: '300px 68px' }}>{error ? 'Não foi possível abrir este jogo.' : 'A carregar…'}</p></PalcoStage>
  const all = view ? (view.official.length > 0 ? view.official : view.app) : []
  // as ganhas primeiro, da mais recente para a mais antiga; depois as que faltam, da mais fácil para a mais difícil
  const sorted = [...all].sort((a, b) => (b.unlockedAt ?? -1) - (a.unlockedAt ?? -1) || (b.rarityPct ?? 0) - (a.rarityPct ?? 0))
  return (
    <PalcoStage kind={kind} h={h}>
      <section className="pc-jogo" aria-label={g.name}>
        {sorted.length > 0 && (
          <div className="pc-conq">
            <h3>Conquistas<span style={{ flex: 'none' }}>{all.filter((a) => a.unlockedAt !== null).length}/{all.length}</span></h3>
            <div ref={list}>
              {sorted.map((a) => (
                <div key={a.id} data-falta={a.unlockedAt === null ? '' : undefined}>
                  {a.iconUrl ? <img src={a.iconUrl} alt="" loading="lazy" /> : <i />}
                  <span><strong>{a.name}</strong><small>{a.unlockedAt === null ? (a.progress ? `${a.progress.current} de ${a.progress.total}` : 'Por desbloquear') : `Desbloqueada ${fmtAgo(a.unlockedAt)}`}</small></span>
                  {a.rarityPct !== null && <b>{fmtPct(a.rarityPct)}</b>}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="pc-dentro">
          <Logo g={g} />
          {about && <p>{about}</p>}
          <NoteLine gameId={g.id} size="calc(18px*var(--bp-t,1))" />
          <div className="pc-linha">
            {[actionLabel(g), 'Voltar'].map((label, i) => (
              <button key={i} type="button" className={i === 0 ? 'pc-go' : 'pc-sec'} data-foco={btn === i ? '' : undefined} onMouseEnter={() => { if (pointer) onBtn(i) }} onClick={() => onPress(i)}>{label}</button>
            ))}
          </div>
          <Numbers g={g} official={view?.official ?? null} />
        </div>
      </section>
    </PalcoStage>
  )
}

/** A legenda dos botões, só com um comando ligado. */
export function PalcoLegend({ kind, h, g, where }: { kind: PalcoKey; h: number; g: PadGlyphs; where: 'inicio' | 'biblioteca' | 'teclado' | 'jogo' | 'outro' }): JSX.Element {
  const Hint = ({ which, label }: { which: 'confirm' | 'back' | 'search' | 'menu'; label: string }): JSX.Element => <span><PadGlyph g={g} which={which} size={24} />{label}</span>
  return (
    <PalcoStage kind={kind} h={h} z={4}>
      <div className="pc-leg" data-testid="bp-legend">
        <Hint which="confirm" label={where === 'teclado' ? 'Escrever' : where === 'inicio' || where === 'biblioteca' ? 'Abrir' : 'Escolher'} />
        {where === 'biblioteca' && <span><kbd>{g.lb}</kbd><kbd>{g.rb}</kbd>Filtrar</span>}
        {(where === 'inicio' || where === 'biblioteca') && <Hint which="search" label="Procurar" />}
        {where !== 'inicio' && <Hint which="back" label={where === 'teclado' ? 'Fechar' : 'Voltar'} />}
        <Hint which="menu" label="Menu" />
      </div>
    </PalcoStage>
  )
}
