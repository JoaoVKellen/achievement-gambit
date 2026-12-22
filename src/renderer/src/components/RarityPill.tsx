import { rad } from '../glass'
import type { CSSProperties } from 'react'
import type { RarityTier } from '../../../shared/api'
import { rarityTier } from '../../../main/xp/rules'
import { fmtPct } from '../format'
import { RARITY, useTheme } from '../theme'

export function RarityPill({ pct, tier }: { pct: number | null; tier?: RarityTier }): JSX.Element {
  const t = useTheme()
  const k: RarityTier = pct === null ? 'sem-dados' : (tier && tier !== 'sem-dados' ? tier : rarityTier(pct))
  const style = RARITY[k]
  const text = k === 'sem-dados' || pct === null ? style.label : `${style.label} · ${fmtPct(pct)}`
  const css: CSSProperties = {
    padding: '3px 8px', borderRadius: rad(999), background: style.bg(t), color: style.fg(t),
    fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap'
  }
  return <span style={css}>{text}</span>
}
