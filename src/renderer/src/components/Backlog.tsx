import { Fragment, useState } from 'react'
import type { BacklogItem, GameCard } from '../../../shared/api'
import { api, useData, libraryKey } from '../data'
import { fmtAgo, fmtNum } from '../format'
import { glass } from '../glass'
import { useLauncherOptional } from '../launch'
import { useTheme } from '../theme'
import { IconPlay } from './Icons'
import { ProgressBar } from './ProgressBar'
import { PlatformLabel } from './PlatformLabel'
import { Chips, Empty, Panel, StatTile } from './ui'

type Sort = 'quase' | 'rapidos' | 'esquecidos'

const steamHeader = (appId: number): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`

export function sortBacklog(items: BacklogItem[], sort: Sort): BacklogItem[] {
  const xs = [...items]
  if (sort === 'quase') xs.sort((a, b) => a.left - b.left || b.unlocked / b.total - a.unlocked / a.total)
  else if (sort === 'rapidos') xs.sort((a, b) => (a.hoursLeft ?? Infinity) - (b.hoursLeft ?? Infinity) || a.left - b.left)
  else xs.sort((a, b) => (a.lastPlayedAt ?? 0) - (b.lastPlayedAt ?? 0) || a.left - b.left)
  return xs
}

function hoursLabel(h: number | null): string {
  if (h === null) return 'sem estimativa'
  if (h < 1) return 'menos de 1 h'
  return `≈ ${fmtNum(Math.round(h))} h`
}

function Row({ it, last, game, onOpenGame }: { it: BacklogItem; last: boolean; game: GameCard | undefined; onOpenGame: (id: number) => void }): JSX.Element {
  const t = useTheme()
  const launcher = useLauncherOptional()
  const [imgFailed, setImgFailed] = useState(false)
  const art = it.steamAppId !== null ? steamHeader(it.steamAppId) : it.coverUrl
  const pct = it.total > 0 ? Math.round((it.unlocked / it.total) * 100) : 0
  return (
    <div
      data-testid="backlog-row" className="ag-row"
      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, padding: '14px 18px', borderBottom: last ? undefined : `1px solid ${t.sep}` }}
    >
      <button
        type="button" onClick={() => onOpenGame(it.gameId)} aria-label={`Abrir ${it.name}`}
        style={{ flex: '0 0 auto', width: 128, height: 60, padding: 0, border: 0, borderRadius: 12, overflow: 'hidden', background: t.fill, cursor: 'pointer' }}
      >
        {art && !imgFailed ? (
          <img src={art} alt="" width={128} height={60} onError={() => setImgFailed(true)} style={{ display: 'block', width: 128, height: 60, objectFit: 'cover' }} />
        ) : null}
      </button>
      <div style={{ flex: '1 1 240px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.name}</span>
          <span style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {it.platforms.filter((p) => p !== 'native').map((p, i) => (
              <Fragment key={p}>{i > 0 && ' · '}<PlatformLabel p={p} short size={12} /></Fragment>
            ))}
          </span>
        </div>
        <ProgressBar value={it.unlocked} max={it.total} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', fontSize: 12.5, color: t.sub }}>
          <span><b style={{ color: t.text }}>{pct}%</b> · faltam {fmtNum(it.left)}{it.leftRare > 0 ? ` (${fmtNum(it.leftRare)} ${it.leftRare === 1 ? 'rara' : 'raras'})` : ''}</span>
          <span>{hoursLabel(it.hoursLeft)} até aos 100%</span>
          <span>{it.lastPlayedAt !== null ? `jogado ${fmtAgo(it.lastPlayedAt)}` : 'ainda não jogado pela app'}</span>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
        {game && launcher && (
          <button
            type="button" onClick={() => void launcher.start(game)} className="ag-btn"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 14px', border: 0, borderRadius: 999, background: t.accentBtn, color: '#FFFFFF', font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
          >
            <IconPlay size={12} /> {game.installed ? 'Continuar' : 'Instalar'}
          </button>
        )}
        <button
          type="button" onClick={() => void api().setBacklogHidden(it.gameId, true).catch(() => undefined)}
          style={{ height: 34, padding: '0 12px', borderRadius: 999, border: `1px solid ${t.edge}`, background: 'transparent', color: t.sub, font: 'inherit', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
        >
          Tirar do backlog
        </button>
      </div>
    </div>
  )
}

/** Conquistas › Backlog: os jogos começados e por acabar, com a estimativa de horas até aos 100%. */
export function Backlog({ onOpenGame }: { onOpenGame: (id: number) => void }): JSX.Element {
  const t = useTheme()
  const [sort, setSort] = useState<Sort>('quase')
  const { data } = useData((a) => a.getBacklog(), [], 'backlog')
  const library = useData((a) => a.getLibrary({}), [], libraryKey({}))
  const games = new Map((library.data ?? []).map((g) => [g.id, g]))
  if (!data) return <Panel>{null}</Panel>
  const items = sortBacklog(data.items, sort)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
        <StatTile label="Jogos por acabar" value={fmtNum(data.totals.games)} />
        <StatTile label="Conquistas em falta" value={fmtNum(data.totals.left)} color={t.accentText} />
        <StatTile label="Horas até aos 100%" value={`≈ ${fmtNum(data.totals.hoursLeft)} h`} color={t.blue} />
        <StatTile label="XP por ganhar" value={fmtNum(data.totals.xpLeft)} color={t.goldText} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Chips
          label="Ordenar o backlog" value={sort} onChange={setSort}
          options={[{ value: 'quase', label: 'Quase lá' }, { value: 'rapidos', label: 'Mais rápidos' }, { value: 'esquecidos', label: 'Esquecidos' }]}
        />
        <span style={{ fontSize: 12, color: t.sub }}>Horas ao teu ritmo em cada jogo; as conquistas raras contam a dobrar.</span>
      </div>
      <div style={{ borderRadius: 20, overflow: 'hidden', ...glass(t) }}>
        {items.length === 0 ? (
          <Empty>Não há jogos a meio. Quando desbloqueares a primeira conquista de um jogo, ele aparece aqui até chegares aos 100%.</Empty>
        ) : (
          items.map((it, i) => <Row key={it.gameId} it={it} last={i === items.length - 1} game={games.get(it.gameId)} onOpenGame={onOpenGame} />)
        )}
      </div>
      {data.hidden.length > 0 && <HiddenNote items={data.hidden} />}
    </div>
  )
}

function HiddenNote({ items }: { items: { gameId: number; name: string }[] }): JSX.Element {
  const t = useTheme()
  const [open, setOpen] = useState(false)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5, color: t.sub }}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} style={{ alignSelf: 'flex-start', border: 0, padding: 0, background: 'none', color: t.accentText, font: 'inherit', fontWeight: 600, cursor: 'pointer' }}>
        {items.length === 1 ? '1 jogo tirado do backlog' : `${fmtNum(items.length)} jogos tirados do backlog`} {open ? '▴' : '▾'}
      </button>
      {open && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {items.map((h) => (
            <button
              key={h.gameId} type="button" onClick={() => void api().setBacklogHidden(h.gameId, false).catch(() => undefined)}
              style={{ height: 30, padding: '0 12px', borderRadius: 999, border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 12.5, cursor: 'pointer' }}
            >
              Voltar a pôr: {h.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
