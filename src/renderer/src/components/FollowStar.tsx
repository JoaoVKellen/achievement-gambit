import { useEffect, useState } from 'react'
import type { AchievementView, FollowResult } from '../../../shared/api'
import { api } from '../data'
import { useTheme } from '../theme'

export const FOLLOW_ERRORS: Record<Exclude<FollowResult, { ok: true }>['error'], string> = {
  limite: 'Já segues 5 neste jogo. Tira uma para seguir outra.',
  indisponivel: 'Esta conquista já não se pode seguir.'
}

export const StarIcon = ({ on, size = 20 }: { on: boolean; size?: number }): JSX.Element => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />
  </svg>
)

/** Só se seguem as oficiais que faltam e que se conseguem confirmar. */
export const canFollow = (a: AchievementView): boolean => a.origin !== 'app' && a.unlockedAt === null && a.saveState !== 'unverifiable'

/** Estrela das listas da app: segue a conquista no overlay. */
export function FollowStar({ a }: { a: AchievementView }): JSX.Element {
  const t = useTheme()
  const [on, setOn] = useState(a.followed === true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => setOn(a.followed === true), [a.followed])
  useEffect(() => {
    if (!error) return
    const h = setTimeout(() => setError(null), 4000)
    return () => clearTimeout(h)
  }, [error])
  const toggle = (): void => {
    const next = !on
    setOn(next)
    setError(null)
    void api().setFollowed(a.id, next).then((r) => { if (!r.ok) { setOn(!next); setError(FOLLOW_ERRORS[r.error]) } }).catch(() => setOn(!next))
  }
  return (
    <span style={{ position: 'relative', flexShrink: 0 }}>
      <button type="button" className="ag-btn" aria-pressed={on} aria-label={`${on ? 'Deixar de seguir' : 'Seguir'} ${a.name}`} title={on ? 'Deixar de seguir no overlay' : 'Seguir no overlay'} onClick={toggle}
        style={{ width: 32, height: 32, padding: 0, border: 0, borderRadius: '50%', background: 'transparent', color: on ? t.gold : t.sub, display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
        <StarIcon on={on} size={18} />
      </button>
      {error && <span role="status" style={{ position: 'absolute', right: 0, top: '100%', zIndex: 5, width: 200, padding: '8px 10px', borderRadius: 10, background: '#1D2029', color: '#F2F4F8', fontSize: 12, lineHeight: 1.35 }}>{error}</span>}
    </span>
  )
}
