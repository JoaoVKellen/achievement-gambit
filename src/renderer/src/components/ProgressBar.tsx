import { useTheme } from '../theme'

export function ProgressBar({
  value, max, height = 6, color
}: { value: number; max: number; height?: number; color?: string }): JSX.Element {
  const t = useTheme()
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <div
      role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)}
      // a altura mínima e máxima valem também dentro de uma coluna, onde flex: 1 a deixava com 0 px
      style={{ height, minHeight: height, maxHeight: height, borderRadius: height / 2, background: t.fill, overflow: 'hidden', flex: 1 }}
    >
      <div className="ag-grow" style={{ width: `${pct}%`, height: '100%', borderRadius: height / 2, background: color ?? t.accentBtn }} />
    </div>
  )
}
