import type { BadgeView } from '../../../shared/api'
import { fmtNum } from '../format'
import { TIER_NAMES, tierColors, useTheme } from '../theme'
import { IconLock, IconMedal } from './Icons'

export function badgeCaption(b: BadgeView): string {
  const { current, next } = b.progress
  if (b.tier === 0) return next !== null ? `Por desbloquear · ${fmtNum(current)}/${fmtNum(next)}` : 'Por desbloquear'
  if (next === null) return `${TIER_NAMES[b.tier]} · grau máximo`
  return `${TIER_NAMES[b.tier]} · ${fmtNum(current)}/${fmtNum(next)} para ${TIER_NAMES[b.tier + 1]}`
}

export function BadgeTile({ b }: { b: BadgeView }): JSX.Element {
  const t = useTheme()
  const c = tierColors(b.tier, t)
  return (
    <div style={{ borderRadius: 14, background: t.surface, border: `1px ${b.tier === 0 ? 'dashed' : 'solid'} ${t.sep}`, padding: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
      <div aria-hidden="true" style={{ width: 40, height: 40, flexShrink: 0, borderRadius: '50%', background: c.bg, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {b.tier === 0 ? <IconLock /> : <IconMedal size={20} />}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{b.name}</span>
        <span style={{ fontSize: 12, color: t.sub }}>{badgeCaption(b)}</span>
      </div>
    </div>
  )
}
