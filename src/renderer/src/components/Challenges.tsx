import { useEffect, useState } from 'react'
import type { ChallengeView, ChallengesView } from '../../../shared/api'
import { api } from '../data'
import { fmtNum } from '../format'
import { glass, rad } from '../glass'
import { useTheme, type Theme } from '../theme'
import { IconCheck, IconSwap } from './Icons'
import { SectionTitle } from './ui'

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MONTHS_LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "Terminam domingo, 27 dez · faltam 6 dias" */
export function endsLabel(endsAt: number, nowMs: number = Date.now()): string {
  const d = new Date(endsAt * 1000)
  const days = Math.max(0, Math.ceil((endsAt * 1000 - nowMs) / 86_400_000))
  const left = days <= 1 ? 'último dia' : `faltam ${days} dias`
  return `Terminam ${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} · ${left}`
}

function Ring({ p, done, size = 56, stroke = 6 }: { p: number; done: boolean; size?: number; stroke?: number }): JSX.Element {
  const t = useTheme()
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = done ? 1 : Math.max(0, Math.min(1, p))
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: `0 0 ${size}px` }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ display: 'block' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.fill} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={done ? t.green : t.ring} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c * v} ${c}`} strokeOpacity={v > 0 ? 1 : 0} transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size > 70 ? 20 : 13, fontWeight: 700, color: done ? t.green : t.text }}>
        {done ? <IconCheck size={size > 70 ? 28 : 20} /> : `${Math.round(v * 100)}%`}
      </div>
    </div>
  )
}

function progressText(c: ChallengeView): string {
  const u = c.unit ? ` ${c.unit}` : ''
  return `${fmtNum(c.progress)}${u} de ${fmtNum(c.target)}${u}`
}

function WeekCard({ c, onSwap, busy, onOpenBacklog }: { c: ChallengeView; onSwap: () => void; busy: boolean; onOpenBacklog?: () => void }): JSX.Element {
  const t = useTheme()
  const done = c.completedAt !== null
  return (
    <div
      data-testid="challenge" className="ag-tile"
      style={{ flex: '1 1 260px', minWidth: 0, borderRadius: rad(20), padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12, ...glass(t) }}
    >
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <Ring p={c.target > 0 ? c.progress / c.target : 0} done={done} />
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>{c.title}</span>
          <span style={{ fontSize: 13, color: t.sub, lineHeight: 1.4 }}>
            {c.description}
            {c.kind === 'acabar-backlog' && onOpenBacklog && !done && (
              <>
                {' '}
                <button type="button" onClick={onOpenBacklog} style={{ border: 0, padding: 0, background: 'none', color: t.accentText, font: 'inherit', fontWeight: 600, cursor: 'pointer' }}>
                  Ver o backlog ›
                </button>
              </>
            )}
          </span>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, whiteSpace: 'nowrap' }}>
        <span style={{ fontSize: 13, color: t.sub, flex: 1 }}>{done ? 'Cumprido' : progressText(c)}</span>
        <span style={{ padding: '3px 9px', borderRadius: rad(999), background: done ? t.greenSoft : t.accentSoft, color: done ? t.green : t.accentText, fontSize: 12, fontWeight: 700 }}>
          +{fmtNum(c.xp)} XP
        </span>
        {c.canSwap && (
          <button
            type="button" onClick={onSwap} disabled={busy} aria-label={`Trocar o desafio ${c.title}`} className="ag-chip"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 28, padding: '0 10px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: busy ? 'default' : 'pointer' }}
          >
            <IconSwap /> Trocar
          </button>
        )}
      </div>
    </div>
  )
}

function MonthCard({ c, endsAt, t }: { c: ChallengeView; endsAt: number; t: Theme }): JSX.Element {
  const done = c.completedAt !== null
  const month = MONTHS_LONG[new Date(endsAt * 1000).getMonth()]
  return (
    <div data-testid="challenge-month" className="ag-pane fino" style={{ borderRadius: rad(20), overflow: 'hidden', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 20, padding: '20px 24px', ...glass(t) }}>
      <Ring p={c.target > 0 ? c.progress / c.target : 0} done={done} size={88} stroke={8} />
      <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', color: t.sub, textTransform: 'uppercase' }}>Desafio de {month}</span>
        <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.01em' }}>{c.title}</span>
        <span style={{ fontSize: 13, color: t.sub }}>
          {c.description} · <b style={{ color: t.text }}>{done ? 'Cumprido' : progressText(c)}</b>
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 }}>
          {c.rewardTitle && (
            <>
              <span style={{ fontSize: 12, color: t.sub }}>Recompensa:</span>
              <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: rad(999), background: t.goldSoft, color: t.goldText }}>
                Título «{c.rewardTitle}»
              </span>
            </>
          )}
          <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: rad(999), background: done ? t.greenSoft : t.accentSoft, color: done ? t.green : t.accentText }}>
            +{fmtNum(c.xp)} XP
          </span>
        </div>
      </div>
    </div>
  )
}

/** Início › Desafios: 3 da semana e 1 do mês. */
export function Challenges({ data, onOpenBacklog }: { data: ChallengesView | null; onOpenBacklog?: () => void }): JSX.Element | null {
  const t = useTheme()
  const [view, setView] = useState<ChallengesView | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // depois de trocar mostra logo a resposta; quando os dados do ecrã chegam de novo, ficam esses
  useEffect(() => setView(null), [data])
  const v = view ?? data
  if (!v || (v.week.length === 0 && !v.month)) return null
  const swap = (id: number): void => {
    setBusy(true)
    setError(null)
    api()
      .swapChallenge(id)
      .then((nv) => setView(nv))
      .catch(() => setError('Não foi possível trocar este desafio.'))
      .finally(() => setBusy(false))
  }
  return (
    <section aria-label="Desafios" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {v.week.length > 0 && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '4px 12px' }}>
            <SectionTitle>Desafios da semana</SectionTitle>
            <span style={{ fontSize: 12, color: t.sub }}>
              {endsLabel(v.weekEndsAt)} · {v.swapUsed ? 'já trocaste um esta semana' : 'podes trocar um'}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            {v.week.map((c) => (
              <WeekCard key={c.id} c={c} busy={busy} onSwap={() => swap(c.id)} onOpenBacklog={onOpenBacklog} />
            ))}
          </div>
          {error && <span role="alert" style={{ fontSize: 13, color: t.warn }}>{error}</span>}
        </>
      )}
      {v.month && <MonthCard c={v.month} endsAt={v.monthEndsAt} t={t} />}
    </section>
  )
}
