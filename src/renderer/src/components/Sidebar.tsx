import type { ReactNode } from 'react'
import type { ProfileView } from '../../../shared/api'
import { fmtNum } from '../format'
import { glass } from '../glass'
import { Avatar, emblemSrc } from '../look'
import { useTheme } from '../theme'
import { IconGear, IconGrid, IconHome, IconList, IconMedal, IconTrophy, IconUser } from './Icons'
import { ProgressBar } from './ProgressBar'

export type ScreenName = 'home' | 'library' | 'game' | 'achievements' | 'badges' | 'timeline' | 'profile' | 'settings'

const ITEMS: { key: ScreenName; label: string; icon: ReactNode; also?: ScreenName }[] = [
  { key: 'home', label: 'Início', icon: <IconHome /> },
  { key: 'library', label: 'Biblioteca', icon: <IconGrid />, also: 'game' },
  { key: 'achievements', label: 'Conquistas', icon: <IconTrophy /> },
  { key: 'badges', label: 'Distintivos', icon: <IconMedal /> },
  { key: 'timeline', label: 'Percurso', icon: <IconList /> },
  { key: 'profile', label: 'Perfil', icon: <IconUser /> },
  { key: 'settings', label: 'Definições', icon: <IconGear /> }
]

/** Barra lateral em vidro a flutuar: logótipo, lista única e cartão de perfil no fundo. */
export function Sidebar({
  profile, active, onNavigate
}: { profile: ProfileView | null; active: ScreenName; onNavigate: (s: ScreenName) => void }): JSX.Element {
  const t = useTheme()
  const name = profile?.name ?? 'Jogador'
  const into = profile?.xpIntoLevel ?? 0
  const next = profile?.xpForNext ?? 100
  return (
    <div style={{ width: 256, boxSizing: 'border-box', padding: '16px 0 16px 16px', display: 'flex', minHeight: '100vh', position: 'sticky', top: 0, alignSelf: 'flex-start' }}>
      <nav
        aria-label="Navegação principal"
        style={{ flex: 1, boxSizing: 'border-box', padding: '20px 12px 12px', display: 'flex', flexDirection: 'column', gap: 14, borderRadius: 26, color: t.text, ...glass(t) }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 6px 14px', borderBottom: `1px solid ${t.sep}` }}>
          <img className="ag-pop" src={emblemSrc('cavalo')} alt="" width={34} height={34} style={{ borderRadius: 9, flexShrink: 0 }} />
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.2 }}>Achievement Gambit</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {ITEMS.map((i) => {
            const on = active === i.key || active === i.also
            return (
              <button
                key={i.key} type="button" onClick={() => onNavigate(i.key)} aria-current={on ? 'page' : undefined} className="ag-nav"
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, minHeight: 42, padding: '0 12px', border: 0, borderRadius: 12, font: 'inherit', fontSize: 14,
                  cursor: 'pointer', textAlign: 'left', color: on ? t.accentText : t.text, background: on ? t.accentSoft : 'transparent', fontWeight: on ? 600 : 400,
                  boxShadow: on ? `inset 0 0 0 1px ${t.edge}` : 'none'
                }}
              >
                {i.icon}{i.label}
              </button>
            )
          })}
        </div>
        <div style={{ flexGrow: 1 }} />
        <button
          type="button" onClick={() => onNavigate('profile')} aria-label="Abrir perfil" className="ag-lift"
          style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 18, background: t.glassStrong, border: `1px solid ${t.edge}`, color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar url={profile?.avatarUrl ?? null} name={name} emblem={profile?.emblem ?? null} size={42} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 15, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
              <span style={{ fontSize: 12, color: t.sub }}>Nível {profile?.level ?? 1}{profile?.title ? ` · ${profile.title}` : ''}</span>
            </div>
          </div>
          <ProgressBar value={into} max={next} />
          <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: t.sub }}>
            <span>{fmtNum(into)} / {fmtNum(next)} XP</span>
            <span>{next > 0 ? Math.floor((into / next) * 100) : 0}%</span>
          </span>
        </button>
      </nav>
    </div>
  )
}
