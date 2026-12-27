import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { rarityTier } from '../main/xp/rules'
import { fmtDay, fmtPct } from '../renderer/src/format'
import { rad } from '../renderer/src/glass'
import { RARITY, solidFor, useTheme, type Theme } from '../renderer/src/theme'
import type { MobileAchievement, MobileGame } from '../shared/mobile/snapshot'

const PATHS = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  cup: <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  back: <path d="m15 18-6-6 6-6" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  share: <><path d="M12 15V3M8 7l4-4 4 4" /><path d="M7 10H5v11h14V10h-2" /></>,
  plus: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></>,
  phone: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>,
  pc: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>
}
export type IconName = keyof typeof PATHS

export function Icon({ name, size = 22, width = 1.8 }: { name: IconName; size?: number; width?: number }): JSX.Element {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
      {PATHS[name]}
    </svg>
  )
}

/** Cartão no material escolhido no PC, sem desfoque: num telemóvel pesa e nota-se pouco. */
export const card = (t: Theme): CSSProperties => ({ background: t.glass, border: `${t.line}px solid ${t.edge}`, borderRadius: rad(20), color: t.text })

/** Cor das barras e do anel: o acento vivo só se lê bem sobre escuro. */
export const vivid = (t: Theme): string => (t.dark ? t.accentBright : t.accentText)

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }): JSX.Element {
  return (
    <section aria-label={title} className="mv-section">
      <div className="mv-section-head"><h2>{title}</h2>{aside}</div>
      {children}
    </section>
  )
}

export function Bar({ value, max, height = 6, color }: { value: number; max: number; height?: number; color?: string }): JSX.Element {
  const t = useTheme()
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <span aria-hidden="true" style={{ display: 'block', height, borderRadius: height, background: t.fill, overflow: 'hidden' }}>
      <span style={{ display: 'block', width: `${pct}%`, height: '100%', borderRadius: height, background: color ?? vivid(t) }} />
    </span>
  )
}

const STEAM = 'https://cdn.cloudflare.steamstatic.com/steam/apps'
/** Endereços a tentar, do melhor para o de recurso. */
export function artOf(g: Pick<MobileGame, 'appId' | 'cover' | 'tall'>, kind: 'larga' | 'fundo'): string[] {
  const steam = g.appId === null ? [] : [...(kind === 'fundo' ? [`${STEAM}/${g.appId}/library_hero.jpg`] : []), `${STEAM}/${g.appId}/header.jpg`]
  return [...steam, ...(g.cover ? [g.cover] : []), ...(g.tall ? [g.tall] : [])]
}

/** Imagem do jogo; sem nenhuma que abra, o nome sobre a cor do jogo (ou só a cor). */
export function Art({ game, kind, named = true, lazy = false }: { game: Pick<MobileGame, 'id' | 'name' | 'appId' | 'cover' | 'tall'>; kind: 'larga' | 'fundo'; named?: boolean; lazy?: boolean }): JSX.Element {
  const urls = artOf(game, kind)
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [game.id])
  const src = urls[i]
  return (
    <span className="mv-art" style={{ background: solidFor(game.id) }}>
      {src ? <img src={src} alt="" loading={lazy ? 'lazy' : undefined} decoding="async" onError={() => setI((n) => n + 1)} /> : named && <span className="mv-art-name">{game.name}</span>}
    </span>
  )
}

/** Uma conquista: ícone (ou cadeado), nome, linha de baixo, raridade e data. */
export function AchievementRow({ a, sub }: { a: MobileAchievement; sub: string | null }): JSX.Element {
  const t = useTheme()
  const [broken, setBroken] = useState(false)
  const color = RARITY[rarityTier(a.rarity)].fg(t)
  return (
    <li className="mv-ach" data-testid="achievement" style={{ borderColor: t.sep }}>
      <span className="mv-ach-icon" style={{ color, borderColor: color, background: t.side, opacity: a.at === null ? 0.75 : 1 }}>
        {a.at !== null && a.icon && !broken ? <img src={a.icon} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} /> : <Icon name={a.at === null ? 'lock' : 'cup'} size={21} />}
      </span>
      <span className="mv-ach-text"><b>{a.name}</b>{sub && <span style={{ color: t.sub }}>{sub}</span>}</span>
      <span className="mv-ach-side">
        {a.rarity !== null && <b style={{ color }}>{fmtPct(a.rarity)}</b>}
        <span style={{ color: t.sub }}>{a.at === null ? 'em falta' : a.at > 0 ? fmtDay(a.at) : 'desbloqueada'}</span>
      </span>
    </li>
  )
}

const STEP = 60
/** Lista que cresce a pedido: milhares de linhas de uma vez prendiam o telemóvel. */
export function AchievementRows({ list, sub }: { list: MobileAchievement[]; sub: (a: MobileAchievement) => string | null }): JSX.Element {
  const t = useTheme()
  const [shown, setShown] = useState(STEP)
  return (
    <>
      <ul className="mv-list" style={card(t)}>{list.slice(0, shown).map((a) => <AchievementRow key={a.id} a={a} sub={sub(a)} />)}</ul>
      {list.length > shown && <button type="button" className="mv-more" style={{ ...card(t), color: t.accentText }} onClick={() => setShown((n) => n + STEP)}>Mostrar mais</button>}
    </>
  )
}

export function Stat({ value, label }: { value: string; label: string }): JSX.Element {
  const t = useTheme()
  return <div className="mv-stat" style={card(t)}><b>{value}</b><span style={{ color: t.sub }}>{label}</span></div>
}
