import { rad } from '../glass'
import type { Origin, Platform } from '../../../shared/api'
import { originLabel, useTheme } from '../theme'

export function OriginBadge({ origin, platform }: { origin: Origin; platform: Platform | null }): JSX.Element {
  const t = useTheme()
  return (
    <span
      style={{
        padding: '2px 6px', borderRadius: rad(6), border: `1px solid ${t.sep}`,
        color: origin === 'app' ? t.accentText : t.sub, fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap'
      }}
    >
      {originLabel(origin, platform)}
    </span>
  )
}
