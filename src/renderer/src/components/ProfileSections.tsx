import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type {
  AchievementView, GameCard, ProfilePageView, RecentActivity, ShowcaseEntry, ShowcaseRef
} from '../../../shared/api'
import { MAX_SHOWCASE } from '../../../shared/api'
import { GENERAL_ONLY, api, useData } from '../data'
import { fmtAgo, fmtDay, fmtDuration, fmtHours, fmtNum, fmtPct } from '../format'
import { pane, rad } from '../glass'
import { actionLabel, useLauncherOptional } from '../launch'
import { bannerSources } from '../screens/Game'
import { PLATFORM_NAMES, solidFor, useTheme, type Theme } from '../theme'
import { IconCheck, IconTrophy } from './Icons'
import { Slider } from './motion'
import { PlayButton } from './PlayButton'
import { RarityPill } from './RarityPill'

/** Dicas ao passar o rato, pulsar do "a jogar" e cartões que sobem. Param com "reduzir movimento". */
export const PROFILE_CSS = `
.ag-tip{position:relative}
.ag-tip:hover::after,.ag-tip:focus-visible::after{content:attr(data-tip);position:absolute;bottom:calc(100% + 7px);left:50%;transform:translateX(-50%);white-space:nowrap;padding:5px 9px;border-radius:8px;background:#0B0C10;color:#E6E8EE;font-size:11px;font-weight:500;line-height:1.3;border:1px solid rgba(255,255,255,0.14);box-shadow:0 6px 16px rgba(0,0,0,0.4);z-index:60;pointer-events:none}
.ag-tip-below:hover::after,.ag-tip-below:focus-visible::after{bottom:auto;top:calc(100% + 7px)}
.ag-hm{display:block;width:13px;height:13px;border-radius:3px}
.ag-hm:hover{outline:2px solid currentColor;outline-offset:1px}
.ag-live{width:8px;height:8px;border-radius:50%;background:#7EE0A8;box-shadow:0 0 0 0 rgba(126,224,168,.6);animation:ag-live 1.6s ease-out infinite;flex:0 0 8px}
@keyframes ag-live{to{box-shadow:0 0 0 8px rgba(126,224,168,0)}}
.ag-card{transition:transform .25s ease}
.ag-card:hover{transform:translateY(-3px)}
.pf-case{border-left:6px solid rgba(0,0,0,.45);border-radius:3px 6px 6px 3px;overflow:hidden;box-shadow:4px 0 8px rgba(0,0,0,.3)}
.pf-case [data-testid=card-art-name]{font-size:11px!important;padding:6px!important}
@media (prefers-reduced-motion: reduce){.ag-live{animation:none}.ag-card{transition:none}.ag-card:hover{transform:none}}
`

const steamHeader = (appId: number): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`

/** Arte pequena de um jogo: header da Steam, capa, ou nada. */
export function artOf(g: Pick<GameCard, 'steamAppId' | 'coverUrl'>): string | null {
  return g.steamAppId !== null ? steamHeader(g.steamAppId) : g.coverUrl
}

const pctOf = (g: GameCard): number | null =>
  g.achievementsTotal > 0 ? Math.round((g.achievementsUnlocked / g.achievementsTotal) * 100) : null

function useNowSeconds(every = 30_000): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), every)
    return () => clearInterval(id)
  }, [every])
  return now
}

export function SectionHead({ id, title, children }: { id: string; title: string; children?: ReactNode }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
      <h2 id={id} style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h2>
      {children && <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, color: t.sub }}>{children}</div>}
    </div>
  )
}

export const box = (t: Theme, extra?: CSSProperties): CSSProperties => ({
  borderRadius: rad(20), padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0, ...pane(t), ...extra
})

/** Botões de duas ou três opções em cápsula (Mapa/Tabela, estado). */
export function Pills<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void
}): JSX.Element {
  const t = useTheme()
  return (
    <div role="group" aria-label={label} style={{ position: 'relative', display: 'flex', gap: 2, padding: 3, borderRadius: rad(999), background: t.dark ? 'rgba(0,0,0,0.25)' : 'rgba(20,26,40,0.07)' }}>
      <Slider style={{ borderRadius: rad(999), background: t.accentBtn }} />
      {options.map((o) => {
        const on = o.value === value
        return (
          <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(o.value)}
            style={{ position: 'relative', height: 24, padding: '0 10px', borderRadius: rad(999), border: 0, font: 'inherit', fontSize: 11, fontWeight: 600, cursor: 'pointer', background: 'transparent', color: on ? t.onAccent : t.sub }}>
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/* ───────────────────────── números ───────────────────────── */

export function NumbersRow({ n }: { n: ProfilePageView['numbers'] }): JSX.Element {
  const t = useTheme()
  const tiles: { label: string; value: string; sub: string }[] = [
    { label: 'Jogos', value: fmtNum(n.games), sub: n.stores === 1 ? 'numa loja' : `em ${n.stores} lojas` },
    { label: 'Horas jogadas', value: fmtNum(n.hours), sub: `+${fmtHours(n.hoursThisMonth)} este mês` },
    { label: 'Conquistas', value: fmtNum(n.achievements), sub: `+${fmtNum(n.achievementsThisMonth)} este mês` },
    { label: 'Conclusão média', value: `${n.completionPct}%`, sub: n.complete === 1 ? '1 jogo a 100%' : `${fmtNum(n.complete)} jogos a 100%` }
  ]
  return (
    <section aria-label="Números" className="pf-tiles" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: t.flow ? 0 : 14 }}>
      {tiles.map((x) => (
        <div key={x.label} style={{ borderRadius: rad(16), padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 2, ...pane(t) }}>
          <span style={{ fontSize: 12, color: t.sub }}>{x.label}</span>
          <span style={{ fontSize: 24, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{x.value}</span>
          <span style={{ fontSize: 11, color: t.sub }}>{x.sub}</span>
        </div>
      ))}
    </section>
  )
}

/* ───────────────────── jogo em destaque ───────────────────── */

function GameArt({ game, hero = false, style }: { game: GameCard; hero?: boolean; style?: CSSProperties }): JSX.Element {
  const sources = hero ? bannerSources(game) : [artOf(game)].filter((x): x is string => !!x)
  const [stage, setStage] = useState(0)
  useEffect(() => setStage(0), [game.id, game.steamAppId])
  const src = sources[stage]
  return (
    <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: solidFor(game.id), ...style }}>
      {src && <img key={src} src={src} alt="" onError={() => setStage((s) => s + 1)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
    </span>
  )
}

export function Featured({ page, editing, onOpenGame }: {
  page: ProfilePageView; editing: boolean; onOpenGame?: (id: number) => void
}): JSX.Element {
  const t = useTheme()
  const now = useNowSeconds()
  const launch = useLauncherOptional()
  const live = page.playing
  const g = live?.game ?? page.favorite
  if (!g) {
    return (
      <section aria-label="Jogo favorito" style={box(t, { justifyContent: 'center', minHeight: 200 })}>
        <span style={{ fontSize: 14, color: t.sub }}>Quando jogares, o teu jogo favorito aparece aqui.</span>
      </section>
    )
  }
  const pct = pctOf(g)
  const line = [fmtHours(Math.round(g.hoursPlayed)), g.achievementsTotal > 0 ? `${fmtNum(g.achievementsUnlocked)} de ${fmtNum(g.achievementsTotal)} conquistas` : null]
    .filter(Boolean).join(' · ')
  const tag = live ? `A JOGAR AGORA${g.platforms[0] ? ` · ${PLATFORM_NAMES[g.platforms[0]].toUpperCase()}` : ''}` : 'JOGO FAVORITO'
  const action = actionLabel(g)
  return (
    <section aria-label={live ? 'A jogar agora' : 'Jogo favorito'} style={{ position: 'relative', minHeight: 270, borderRadius: rad(20), overflow: 'hidden', border: '1px solid rgba(255,255,255,0.12)', boxShadow: '0 18px 40px rgba(0,0,0,0.30)', color: '#FFFFFF' }}>
      <GameArt game={g} hero />
      <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(14,15,20,0.94) 0%, rgba(14,15,20,0.72) 45%, rgba(14,15,20,0.05) 85%)' }} />
      <div style={{ position: 'relative', padding: '22px 24px', maxWidth: 380, minHeight: 270, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: t.accentBright }}>
          {live && <span className="ag-live" aria-hidden="true" />}{tag}
        </span>
        <h2 style={{ margin: 0, fontSize: 34, lineHeight: 1.05, fontWeight: 800, letterSpacing: '-0.02em' }}>{g.name}</h2>
        <span style={{ fontSize: 13, color: '#C9CED8' }}>{line}</span>
        {pct !== null && (
          <div role="progressbar" aria-label="Conquistas desbloqueadas" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
            style={{ width: 260, maxWidth: '100%', height: 5, borderRadius: rad(6), background: 'rgba(255,255,255,0.15)' }}>
            <div className="ag-grow" style={{ width: `${pct}%`, height: 5, borderRadius: rad(6), background: t.accentBright }} />
          </div>
        )}
        {live && <span style={{ fontSize: 13 }}>Sessão atual: <b>{fmtDuration(now - live.startedAt)}</b></span>}
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {!live && launch && (
            <PlayButton size="sm" label={action} onClick={() => { void launch.start(g) }} />
          )}
          {onOpenGame && (
            <button type="button" onClick={() => onOpenGame(g.id)}
              style={{ height: 34, padding: '0 14px', borderRadius: rad(999), border: '1px solid rgba(255,255,255,0.16)', background: 'rgba(255,255,255,0.12)', color: '#FFFFFF', font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              Ver conquistas
            </button>
          )}
        </div>
      </div>
      {editing && <FavoritePicker current={page.favoriteChosen ? page.favorite?.id ?? null : null} />}
    </section>
  )
}

function FavoritePicker({ current }: { current: number | null }): JSX.Element {
  const { data } = useData((a) => a.getLibrary({}), [], undefined, GENERAL_ONLY)
  const [error, setError] = useState(false)
  const games = useMemo(() => [...(data ?? [])].sort((a, b) => b.hoursPlayed - a.hoursPlayed || a.name.localeCompare(b.name)), [data])
  const choose = (v: string): void => {
    setError(false)
    api().setFavoriteGame(v === '' ? null : Number(v)).catch(() => setError(true))
  }
  return (
    <div style={{ position: 'absolute', right: 14, bottom: 14, width: 240, padding: 12, borderRadius: rad(12), background: 'rgba(8,9,12,0.78)', border: '1px solid rgba(255,255,255,0.14)', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label htmlFor="jogo-favorito" style={{ fontSize: 11, fontWeight: 700, color: '#C9CED8' }}>Jogo favorito</label>
      <select id="jogo-favorito" value={current === null ? '' : String(current)} onChange={(e) => choose(e.target.value)}
        style={{ height: 34, borderRadius: rad(8), border: '1px solid rgba(255,255,255,0.18)', background: '#15171D', color: '#E6E8EE', font: 'inherit', fontSize: 13, padding: '0 8px' }}>
        <option value="">Automático (o mais jogado)</option>
        {games.map((g) => <option key={g.id} value={String(g.id)}>{g.name}</option>)}
      </select>
      <span style={{ fontSize: 10, color: '#A3A8B5', lineHeight: 1.4 }}>
        {error ? 'Não foi possível guardar o favorito.' : 'Com um jogo aberto, o cartão mostra esse jogo. Sem jogo, mostra o favorito.'}
      </span>
    </div>
  )
}

/* ───────────────────── conquista mais rara ───────────────────── */

function AchievementIcon({ a, size }: { a: AchievementView; size: number }): JSX.Element {
  const t = useTheme()
  const [failed, setFailed] = useState(false)
  return (
    <span aria-hidden="true" style={{ width: size, height: size, flex: `0 0 ${size}px`, borderRadius: Math.round(size * 0.24), padding: 2, boxSizing: 'border-box', background: `linear-gradient(140deg, ${t.gold}, ${t.accentText})`, display: 'block' }}>
      <span style={{ width: '100%', height: '100%', borderRadius: Math.round(size * 0.2), background: t.dark ? '#1B1D24' : '#F2F3F6', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', color: t.goldText }}>
        {a.iconUrl && !failed
          ? <img src={a.iconUrl} alt="" onError={() => setFailed(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <IconTrophy size={Math.round(size * 0.46)} />}
      </span>
    </span>
  )
}

export function Rarest({ a }: { a: AchievementView | null }): JSX.Element {
  const t = useTheme()
  return (
    <section aria-labelledby="rara-h" style={box(t, { gap: 10 })}>
      <h2 id="rara-h" style={{ margin: 0, fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: t.sub }}>CONQUISTA MAIS RARA</h2>
      {!a ? (
        <span style={{ fontSize: 13, color: t.sub, lineHeight: 1.5 }}>Quando desbloqueares conquistas com raridade conhecida, a mais rara fica aqui.</span>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <AchievementIcon a={a} size={60} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 16, fontWeight: 800 }}>{a.name}</span>
              <span style={{ fontSize: 12, color: t.sub }}>{a.gameName}{a.platform ? ` · ${PLATFORM_NAMES[a.platform]}` : ''}</span>
            </div>
          </div>
          {a.description && <span style={{ fontSize: 12, color: t.sub, lineHeight: 1.4 }}>{a.description}</span>}
          <div style={{ flex: 1 }} />
          {a.rarityPct !== null && (
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{fmtPct(a.rarityPct)}</span>
              <span style={{ fontSize: 12, color: t.sub }}>dos jogadores têm esta</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <RarityPill pct={a.rarityPct} tier={a.rarityTier} />
            {a.unlockedAt !== null && <span style={{ fontSize: 11, color: t.sub }}>{fmtDay(a.unlockedAt)}</span>}
          </div>
        </>
      )}
    </section>
  )
}

/* ───────────────────────── vitrine ───────────────────────── */

const refOf = (e: ShowcaseEntry): ShowcaseRef => e.kind === 'game' ? { kind: 'game', id: e.game.id } : { kind: 'achievement', id: e.achievement.id }
const nameOf = (e: ShowcaseEntry): string => e.kind === 'game' ? e.game.name : e.achievement.name

function ShowcaseTile({ e, editing, onOpenGame, onSwap, onRemove }: {
  e: ShowcaseEntry; editing: boolean; onOpenGame?: (id: number) => void; onSwap: () => void; onRemove: () => void
}): JSX.Element {
  const t = useTheme()
  const label = nameOf(e)
  const body = e.kind === 'game' ? (
    <>
      <GameArt game={e.game} />
      <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(10,11,14,0.9), rgba(10,11,14,0) 60%)' }} />
      <span style={{ position: 'absolute', left: 10, right: 10, bottom: 9, display: 'flex', flexDirection: 'column', textAlign: 'left', color: '#FFFFFF' }}>
        <span style={{ fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.game.name}</span>
        <span style={{ fontSize: 11, color: '#C9CED8' }}>{[fmtHours(Math.round(e.game.hoursPlayed)), pctOf(e.game) !== null ? `${pctOf(e.game)}%` : null].filter(Boolean).join(' · ')}</span>
      </span>
    </>
  ) : (
    <span style={{ position: 'absolute', inset: 0, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 6, textAlign: 'left', color: t.text }}>
      <AchievementIcon a={e.achievement} size={42} />
      <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>{e.achievement.name}</span>
      <span style={{ fontSize: 11, color: t.sub }}>{e.achievement.gameName}{e.achievement.rarityPct !== null ? ` · ${fmtPct(e.achievement.rarityPct)}` : ''}</span>
    </span>
  )
  const frame: CSSProperties = {
    position: 'relative', display: 'block', width: '100%', height: 150, padding: 0, borderRadius: rad(12), overflow: 'hidden', font: 'inherit',
    border: e.kind === 'game' ? '1px solid rgba(255,255,255,0.10)' : `1px solid ${t.sep}`,
    background: e.kind === 'game' ? 'transparent' : (t.dark ? 'rgba(255,255,255,0.05)' : 'rgba(20,26,40,0.04)')
  }
  if (editing) {
    return (
      <div className="ag-card" style={{ position: 'relative' }}>
        <button type="button" aria-label={`Trocar ${label}`} onClick={onSwap} style={{ ...frame, cursor: 'pointer' }}>
          {body}
          <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'rgba(10,11,14,0.30)' }} />
          <span aria-hidden="true" style={{ position: 'absolute', left: 6, top: 6, height: 24, padding: '0 10px', borderRadius: rad(999), display: 'flex', alignItems: 'center', background: 'rgba(10,11,14,0.75)', border: '1px solid rgba(255,255,255,0.25)', fontSize: 11, fontWeight: 700, color: '#FFFFFF' }}>Trocar</span>
        </button>
        <button type="button" aria-label={`Tirar ${label} da vitrine`} onClick={onRemove}
          style={{ position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(10,11,14,0.75)', color: '#FFFFFF', font: 'inherit', fontSize: 13, lineHeight: '20px', cursor: 'pointer' }}>
          ×
        </button>
      </div>
    )
  }
  if (e.kind === 'game' && onOpenGame) {
    return <button type="button" className="ag-card" aria-label={`Abrir ${label}`} onClick={() => onOpenGame(e.game.id)} style={{ ...frame, cursor: 'pointer' }}>{body}</button>
  }
  return <div className="ag-card" role="group" aria-label={label} style={frame}>{body}</div>
}

export function Showcase({ page, editing, onOpenGame }: {
  page: ProfilePageView; editing: boolean; onOpenGame?: (id: number) => void
}): JSX.Element {
  const t = useTheme()
  // índice que está a ser trocado; length = acrescentar no fim
  const [picking, setPicking] = useState<number | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => { if (!editing) setPicking(null) }, [editing])
  const refs = page.showcase.map(refOf)
  const save = (next: ShowcaseRef[] | null): void => {
    setError(false)
    setPicking(null)
    api().setShowcase(next).catch(() => setError(true))
  }
  const pick = (r: ShowcaseRef): void => {
    if (picking === null) return
    const next = [...refs]
    next.splice(picking, picking < next.length ? 1 : 0, r)
    // a mesma peça não aparece duas vezes
    save(next.filter((x, i) => i === picking || x.kind !== r.kind || x.id !== r.id))
  }
  const hint = editing
    ? 'Clica numa peça para a trocar por outro jogo ou conquista'
    : page.showcaseChosen ? `Escolhida por ti · ${page.showcase.length} de ${MAX_SHOWCASE}` : 'Escolhida automaticamente'
  return (
    <section aria-labelledby="vitrine-h" style={box(t)}>
      <SectionHead id="vitrine-h" title="Vitrine">
        <span>{hint}</span>
        {editing && page.showcaseChosen && (
          <button type="button" onClick={() => save(null)}
            style={{ height: 26, padding: '0 10px', borderRadius: rad(8), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 12, cursor: 'pointer' }}>
            Voltar à automática
          </button>
        )}
      </SectionHead>
      {error && <span role="alert" style={{ fontSize: 12, color: t.warn }}>Não foi possível guardar a vitrine.</span>}
      {page.showcase.length === 0 && !editing ? (
        <span style={{ fontSize: 13, color: t.sub }}>Ainda não há nada para mostrar. Em "Editar perfil" escolhes até {MAX_SHOWCASE} jogos ou conquistas.</span>
      ) : (
        // auto-fit: as peças esticam e ocupam a linha toda, sem buracos à direita
        <div data-testid="vitrine" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
          {page.showcase.map((e, i) => (
            <ShowcaseTile key={`${e.kind}-${refOf(e).id}`} e={e} editing={editing} onOpenGame={onOpenGame}
              onSwap={() => setPicking(i)} onRemove={() => save(refs.filter((_, j) => j !== i))} />
          ))}
          {editing && page.showcase.length < MAX_SHOWCASE && (
            <button type="button" onClick={() => setPicking(page.showcase.length)}
              style={{ height: 150, borderRadius: rad(12), border: `1px dashed ${t.sep}`, background: 'transparent', color: t.sub, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              + Acrescentar
            </button>
          )}
        </div>
      )}
      {editing && picking !== null && <ShowcasePicker onPick={pick} onClose={() => setPicking(null)} />}
    </section>
  )
}

function ShowcasePicker({ onPick, onClose }: { onPick: (r: ShowcaseRef) => void; onClose: () => void }): JSX.Element {
  const t = useTheme()
  const [tab, setTab] = useState<'jogos' | 'conquistas'>('jogos')
  const [q, setQ] = useState('')
  const games = useData((a) => a.getLibrary({}), [], undefined, GENERAL_ONLY)
  const achs = useData((a) => a.getAllAchievements({ unlockedOnly: true }), [], undefined, GENERAL_ONLY)
  const needle = q.trim().toLocaleLowerCase('pt-PT')
  const match = (s: string): boolean => needle === '' || s.toLocaleLowerCase('pt-PT').includes(needle)
  const gameList = [...(games.data ?? [])].filter((g) => match(g.name))
    .sort((a, b) => b.hoursPlayed - a.hoursPlayed || a.name.localeCompare(b.name)).slice(0, 40)
  const achList = [...(achs.data ?? [])].filter((a) => a.unlockedAt !== null && (match(a.name) || match(a.gameName)))
    .sort((a, b) => (a.rarityPct ?? 101) - (b.rarityPct ?? 101)).slice(0, 40)
  const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '6px 8px', borderRadius: rad(12), border: 0, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, textAlign: 'left', cursor: 'pointer' }
  return (
    <div role="dialog" aria-label="Escolher para a vitrine" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 12, borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.dark ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.5)' }}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Pills label="Tipo" value={tab} onChange={setTab} options={[{ value: 'jogos', label: 'Jogos' }, { value: 'conquistas', label: 'Conquistas' }]} />
        <input type="search" aria-label="Procurar" placeholder="Procurar" value={q} onChange={(e) => setQ(e.target.value)} autoFocus
          style={{ flex: '1 1 160px', height: 30, boxSizing: 'border-box', padding: '0 10px', borderRadius: rad(8), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 }} />
        <button type="button" onClick={onClose} style={{ height: 30, padding: '0 12px', borderRadius: rad(8), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 12, cursor: 'pointer' }}>Cancelar</button>
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 260, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 2 }} className="ag-scroll">
        {tab === 'jogos' && gameList.map((g) => (
          <li key={g.id}>
            <button type="button" onClick={() => onPick({ kind: 'game', id: g.id })} style={row}>
              <span aria-hidden="true" style={{ position: 'relative', width: 54, height: 26, flex: '0 0 54px', borderRadius: rad(6), overflow: 'hidden' }}><GameArt game={g} /></span>
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.name}</span>
              <span style={{ fontSize: 11, color: t.sub }}>{fmtHours(Math.round(g.hoursPlayed))}</span>
            </button>
          </li>
        ))}
        {tab === 'conquistas' && achList.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => onPick({ kind: 'achievement', id: a.id })} style={row}>
              <AchievementIcon a={a} size={28} />
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</span>
                <span style={{ fontSize: 11, color: t.sub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.gameName}</span>
              </span>
              {a.rarityPct !== null && <span style={{ fontSize: 11, color: t.sub }}>{fmtPct(a.rarityPct)}</span>}
            </button>
          </li>
        ))}
        {((tab === 'jogos' && games.data && gameList.length === 0) || (tab === 'conquistas' && achs.data && achList.length === 0)) && (
          <li style={{ padding: 8, fontSize: 13, color: t.sub }}>Nada encontrado.</li>
        )}
      </ul>
    </div>
  )
}

/* ─────────────────────── mapa de atividade ─────────────────────── */

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const WEEKS = 53
const CELL = 13
const GAP = 3

const keyOf = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function parseDay(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Nível da célula: 0 sem jogo; 1 a 4 por tempo jogado (um dia só com desbloqueios conta como 1). */
export function activityLevel(seconds: number, unlocks: number): 0 | 1 | 2 | 3 | 4 {
  if (seconds <= 0) return unlocks > 0 ? 1 : 0
  if (seconds < 1800) return 1
  if (seconds < 5400) return 2
  if (seconds < 10800) return 3
  return 4
}

interface Cell { key: string; date: Date; seconds: number; unlocks: number; future: boolean }

/** 53 semanas de segunda a domingo; a última coluna tem o dia de hoje. */
export function buildActivityGrid(activity: ProfilePageView['activity']): { cells: Cell[]; months: { col: number; name: string }[] } {
  const map = new Map(activity.days.map((d) => [d.day, d]))
  const today = parseDay(activity.today)
  const dow = (today.getDay() + 6) % 7 // segunda = 0
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - dow - (WEEKS - 1) * 7)
  const cells: Cell[] = []
  const months: { col: number; name: string }[] = []
  for (let i = 0; i < WEEKS * 7; i++) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const key = keyOf(date)
    const d = map.get(key)
    cells.push({ key, date, seconds: d?.seconds ?? 0, unlocks: d?.unlocks ?? 0, future: date > today })
    if (i % 7 === 0) {
      const col = i / 7
      const prev = months[months.length - 1]
      if (!prev || MONTHS[date.getMonth()] !== prev.name) {
        if (!prev || col - prev.col >= 3) months.push({ col, name: MONTHS[date.getMonth()] })
      }
    }
  }
  return { cells, months }
}

/** Dias seguidos com jogo (o máximo no período). */
function bestStreak(cells: Cell[]): number {
  let best = 0
  let run = 0
  for (const c of cells) {
    if (c.seconds > 0 || c.unlocks > 0) { run++; best = Math.max(best, run) } else run = 0
  }
  return best
}

export function ActivityMap({ activity }: { activity: ProfilePageView['activity'] }): JSX.Element {
  const t = useTheme()
  const [view, setView] = useState<'mapa' | 'tabela'>('mapa')
  const { cells, months } = useMemo(() => buildActivityGrid(activity), [activity])
  const played = cells.filter((c) => !c.future && (c.seconds > 0 || c.unlocks > 0))
  const best = bestStreak(cells.filter((c) => !c.future))
  const totalHours = Math.round(played.reduce((n, c) => n + c.seconds, 0) / 3600)
  const level = (l: number): string => l === 0
    ? (t.dark ? 'rgba(255,255,255,0.06)' : 'rgba(20,26,40,0.07)')
    : `color-mix(in srgb, ${t.accentText} ${[0, 30, 55, 80, 100][l]}%, transparent)`
  const tip = (c: Cell): string => {
    const day = `${c.date.getDate()} ${MONTHS[c.date.getMonth()]} ${c.date.getFullYear()}`
    if (c.seconds === 0 && c.unlocks === 0) return `${day}: sem jogo`
    const parts = [c.seconds > 0 ? fmtDuration(c.seconds) : null, c.unlocks > 0 ? `${c.unlocks} ${c.unlocks === 1 ? 'conquista' : 'conquistas'}` : null]
    return `${day}: ${parts.filter(Boolean).join(' · ')}`
  }
  // tabela: últimos 12 meses, do mais antigo ao atual
  const rows = useMemo(() => {
    const today = parseDay(activity.today)
    const out: { name: string; hours: number; days: number }[] = []
    for (let k = 11; k >= 0; k--) {
      const m = new Date(today.getFullYear(), today.getMonth() - k, 1)
      const prefix = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`
      const days = activity.days.filter((d) => d.day.startsWith(prefix))
      out.push({
        name: `${MONTHS[m.getMonth()]}${m.getMonth() === 0 || k === 11 ? ` ${String(m.getFullYear()).slice(2)}` : ''}`,
        hours: Math.round(days.reduce((n, d) => n + d.seconds, 0) / 360) / 10,
        days: days.filter((d) => d.seconds > 0 || d.unlocks > 0).length
      })
    }
    return out
  }, [activity])
  const summary = `${played.length} ${played.length === 1 ? 'dia' : 'dias'} com jogo · maior sequência: ${best} ${best === 1 ? 'dia' : 'dias'}`
  const th: CSSProperties = { textAlign: 'right', padding: '6px 4px', color: t.sub, fontWeight: 600 }
  return (
    <section aria-labelledby="mapa-h" style={box(t)}>
      <SectionHead id="mapa-h" title="Mapa de atividade">
        <span>{summary}</span>
        <Pills label="Vista" value={view} onChange={setView} options={[{ value: 'mapa', label: 'Mapa' }, { value: 'tabela', label: 'Tabela' }]} />
      </SectionHead>
      {view === 'mapa' ? (
        <>
          <div className="ag-scroll" style={{ overflowX: 'auto', paddingTop: 4 }}>
            <div style={{ position: 'relative', paddingLeft: 30, width: 30 + WEEKS * (CELL + GAP), color: t.text }}>
              <div aria-hidden="true" style={{ position: 'relative', height: 14, fontSize: 10, color: t.sub }}>
                {months.map((m) => <span key={`${m.col}-${m.name}`} style={{ position: 'absolute', left: m.col * (CELL + GAP), top: 0 }}>{m.name}</span>)}
              </div>
              <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 14, display: 'grid', gridTemplateRows: `repeat(7, ${CELL}px)`, rowGap: GAP, fontSize: 10, color: t.sub, lineHeight: `${CELL}px` }}>
                <span>seg</span><span /><span>qua</span><span /><span>sex</span><span /><span>dom</span>
              </div>
              <div role="img" aria-label={`Mapa de atividade do último ano: ${totalHours} horas, ${summary}. A vista Tabela tem os totais por mês.`}
                style={{ display: 'grid', gridAutoFlow: 'column', gridTemplateRows: `repeat(7, ${CELL}px)`, gridAutoColumns: `${CELL}px`, gap: GAP }}>
                {cells.map((c) => c.future
                  ? <span key={c.key} className="ag-hm" style={{ visibility: 'hidden' }} />
                  : <span key={c.key} data-testid="hm-cell" className="ag-hm ag-tip" data-tip={tip(c)} data-level={activityLevel(c.seconds, c.unlocks)} style={{ background: level(activityLevel(c.seconds, c.unlocks)) }} />)}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4, fontSize: 11, color: t.sub }}>
            Menos{[0, 1, 2, 3, 4].map((l) => <span key={l} aria-hidden="true" className="ag-hm" style={{ background: level(l) }} />)}Mais
          </div>
        </>
      ) : (
        <div className="ag-scroll" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
            <thead>
              <tr><th scope="col" style={{ ...th, textAlign: 'left' }}>Mês</th>{rows.map((r) => <th key={r.name} scope="col" style={th}>{r.name}</th>)}</tr>
            </thead>
            <tbody>
              <tr style={{ borderTop: `1px solid ${t.sep}` }}>
                <th scope="row" style={{ textAlign: 'left', padding: '6px 4px', fontWeight: 600 }}>Horas</th>
                {rows.map((r) => <td key={r.name} style={{ textAlign: 'right', padding: '6px 4px' }}>{String(r.hours).replace('.', ',')}</td>)}
              </tr>
              <tr style={{ borderTop: `1px solid ${t.sep}` }}>
                <th scope="row" style={{ textAlign: 'left', padding: '6px 4px', fontWeight: 600 }}>Dias com jogo</th>
                {rows.map((r) => <td key={r.name} style={{ textAlign: 'right', padding: '6px 4px' }}>{r.days}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/* ───────────────────────── horas por plataforma ───────────────────────── */

export function StoreHours({ stores }: { stores: ProfilePageView['stores'] }): JSX.Element {
  const t = useTheme()
  const list = [...stores].sort((a, b) => b.hours - a.hours)
  const max = Math.max(1, ...list.map((s) => s.hours))
  return (
    <section aria-labelledby="lojas-h" style={box(t)}>
      <SectionHead id="lojas-h" title="Horas por plataforma"><span>Todas as contas</span></SectionHead>
      {list.length === 0 && <span style={{ fontSize: 13, color: t.sub }}>Ainda sem horas registadas.</span>}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {list.map((s) => {
          const name = PLATFORM_NAMES[s.platform]
          const hours = `${fmtNum(Math.round(s.hours))} h`
          const tip = `${name}: ${hours} · ${fmtNum(s.achievements)} ${s.achievements === 1 ? 'conquista' : 'conquistas'}`
          return (
            <li key={s.platform} className="ag-tip" data-tip={tip} aria-label={tip}
              style={{ display: 'grid', gridTemplateColumns: '92px minmax(0, 1fr) 64px', alignItems: 'center', gap: 10, padding: '3px 0' }}>
              <span aria-hidden="true" style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
              <span aria-hidden="true" style={{ height: 10, borderRadius: '0 4px 4px 0', background: t.dark ? 'rgba(255,255,255,0.06)' : 'rgba(20,26,40,0.07)' }}>
                <span style={{ display: 'block', width: `${Math.max(2, (s.hours / max) * 100)}%`, height: 10, borderRadius: '0 4px 4px 0', background: t.accentText }} />
              </span>
              <span aria-hidden="true" style={{ fontSize: 13, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{hours}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ───────────────────────── atividade recente ───────────────────────── */

function recentText(r: RecentActivity): { text: string; game: string } {
  switch (r.kind) {
    case 'unlock': return { text: `Desbloqueaste «${r.achievement.name}» em`, game: r.achievement.gameName }
    case 'session': return { text: `Sessão de ${fmtDuration(r.seconds)} em`, game: r.gameName }
    case 'complete': return { text: 'Completaste a 100%', game: r.gameName }
    case 'start': return { text: 'Começaste a jogar', game: r.gameName }
  }
}

export function RecentFeed({ items, onSeeAll }: { items: RecentActivity[]; onSeeAll?: () => void }): JSX.Element {
  const t = useTheme()
  const dot: Record<RecentActivity['kind'], string> = { unlock: t.goldText, session: t.accentText, complete: t.green, start: t.purple }
  return (
    <section aria-labelledby="recente-h" style={box(t)}>
      <SectionHead id="recente-h" title="Atividade recente">
        {onSeeAll && (
          <button type="button" onClick={onSeeAll} style={{ border: 0, padding: 0, background: 'none', color: t.accentText, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Ver conquistas</button>
        )}
      </SectionHead>
      {items.length === 0 && <span style={{ fontSize: 13, color: t.sub }}>Ainda não há atividade. Joga um pouco e volta cá.</span>}
      <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column' }}>
        {items.map((r, i) => {
          const { text, game } = recentText(r)
          return (
            <li key={`${r.kind}-${r.at}-${i}`} style={{ display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr) auto', gap: 10, alignItems: 'start', padding: '6px 0' }}>
              <span aria-hidden="true" style={{ marginTop: 5, width: 9, height: 9, borderRadius: '50%', background: dot[r.kind], boxShadow: '0 0 0 3px rgba(255,255,255,0.05)' }} />
              <span style={{ fontSize: 13, lineHeight: 1.4 }}>{text} <span style={{ color: t.sub }}>{game}</span></span>
              <span style={{ fontSize: 11, color: t.sub, whiteSpace: 'nowrap', paddingTop: 2 }}>{fmtAgo(r.at)}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/* ───────────────────────── jogos a 100% ───────────────────────── */

const TILE_MIN = 140
const TILE_GAP = 12

/**
 * Colunas que cabem na grelha (para encher linhas inteiras); sem ResizeObserver, 6. Ref de função:
 * a grelha só aparece quando há jogos, e pode aparecer depois da primeira vez que o perfil se desenha.
 */
function useColumns(): [(el: HTMLDivElement | null) => void, number] {
  const [cols, setCols] = useState(6)
  const ro = useRef<ResizeObserver | null>(null)
  const ref = useCallback((el: HTMLDivElement | null) => {
    ro.current?.disconnect()
    ro.current = null
    if (!el || typeof ResizeObserver === 'undefined') return
    const measure = (): void => {
      const w = el.clientWidth
      if (w > 0) setCols(Math.max(1, Math.floor((w + TILE_GAP) / (TILE_MIN + TILE_GAP))))
    }
    measure()
    ro.current = new ResizeObserver(measure)
    ro.current.observe(el)
  }, [])
  useEffect(() => () => ro.current?.disconnect(), [])
  return [ref, cols]
}

/**
 * Quantos de cada se mostram: até duas linhas de jogos a 100%; os mais perto dos 100% acabam a
 * última linha (ou fazem uma linha inteira, se os 100% a encheram).
 */
export function completedLayout(cols: number, completed: number, near: number): { completed: number; near: number } {
  const c = Math.min(completed, cols * 2)
  const rest = c % cols
  return { completed: c, near: Math.min(near, rest === 0 ? cols : cols - rest) }
}

export function CompletedGames({ items, near = [], onOpenGame }: {
  items: ProfilePageView['completed']; near?: ProfilePageView['nearComplete']; onOpenGame?: (id: number) => void
}): JSX.Element {
  const t = useTheme()
  const [ref, cols] = useColumns()
  const n = completedLayout(cols, items.length, near.length)
  const st: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, padding: 0, border: 0, background: 'none', color: t.text, font: 'inherit', textAlign: 'left' }
  const tile = (game: GameCard, key: string, art: ReactNode, under: ReactNode, label: string): JSX.Element => {
    const inner = (
      <>
        <span style={{ position: 'relative', display: 'block', height: 84, borderRadius: rad(12), overflow: 'hidden', border: '1px solid rgba(255,255,255,0.10)' }}>
          <GameArt game={game} />
          {art}
        </span>
        <span style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{game.name}</span>
        {under}
      </>
    )
    return onOpenGame
      ? <button key={key} type="button" className="ag-card" aria-label={`Abrir ${label}`} onClick={() => onOpenGame(game.id)} style={{ ...st, cursor: 'pointer' }}>{inner}</button>
      : <div key={key} className="ag-card" role="group" aria-label={label} style={st}>{inner}</div>
  }
  const head = [
    items.length > 0 ? (items.length === 1 ? '1 jogo' : `${fmtNum(items.length)} jogos`) : null,
    n.near > 0 ? 'a seguir, os mais perto' : null
  ].filter(Boolean).join(' · ')
  return (
    <section aria-labelledby="cem-h" style={box(t)}>
      <SectionHead id="cem-h" title="Jogos a 100%">
        {head && <span>{head}</span>}
      </SectionHead>
      {items.length === 0 && (
        <span style={{ fontSize: 13, color: t.sub }}>Quando desbloqueares todas as conquistas de um jogo, ele aparece aqui.</span>
      )}
      {(n.completed > 0 || n.near > 0) && (
        <div ref={ref} data-testid="cem-grid" style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: TILE_GAP }}>
          {items.slice(0, n.completed).map(({ game, at }) => tile(
            game, `c-${game.id}`,
            <span aria-hidden="true" style={{ position: 'absolute', right: 6, top: 6, width: 20, height: 20, borderRadius: '50%', background: t.gold, color: '#1A1406', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconCheck size={12} /></span>,
            <span style={{ fontSize: 11, color: t.sub }}>100%{at !== null ? ` · ${fmtDay(at)}` : ''}</span>,
            game.name
          ))}
          {near.slice(0, n.near).map(({ game, left }) => {
            const pct = Math.floor((game.achievementsUnlocked / game.achievementsTotal) * 100)
            return tile(
              game, `n-${game.id}`,
              <span aria-hidden="true" style={{ position: 'absolute', right: 6, top: 6, height: 20, padding: '0 7px', borderRadius: rad(999), background: 'rgba(10,11,14,0.78)', border: '1px solid rgba(255,255,255,0.22)', color: '#FFFFFF', fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center' }}>{pct}%</span>,
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span aria-hidden="true" style={{ height: 3, borderRadius: rad(4), background: t.dark ? 'rgba(255,255,255,0.12)' : 'rgba(20,26,40,0.12)', overflow: 'hidden' }}>
                  <span style={{ display: 'block', width: `${pct}%`, height: '100%', background: t.accentText }} />
                </span>
                <span style={{ fontSize: 11, color: t.sub }}>{left === 1 ? 'Falta 1 conquista' : `Faltam ${fmtNum(left)} conquistas`}</span>
              </span>,
              `${game.name}, ${pct}% feito`
            )
          })}
        </div>
      )}
    </section>
  )
}
