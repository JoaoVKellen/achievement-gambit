import type { ReactNode } from 'react'
import type { ProfileView } from '../../../shared/api'
import { fmtNum } from '../format'
import { useTheme } from '../theme'
import { IconGear, IconGrid, IconHome, IconList, IconMedal, IconTrophy } from './Icons'
import { ProgressBar } from './ProgressBar'

export type ScreenName = 'home' | 'library' | 'game' | 'achievements' | 'badges' | 'timeline' | 'profile' | 'settings'

const ITEMS: { key: ScreenName; label: string; icon: ReactNode; also?: ScreenName }[] = [
  { key: 'home', label: 'Início', icon: <IconHome /> },
  { key: 'library', label: 'Biblioteca', icon: <IconGrid />, also: 'game' },
  { key: 'achievements', label: 'Conquistas', icon: <IconTrophy /> },
  { key: 'badges', label: 'Distintivos', icon: <IconMedal /> },
  { key: 'timeline', label: 'Percurso', icon: <IconList /> }
]

export function Sidebar({
  profile, active, onNavigate
}: { profile: ProfileView | null; active: ScreenName; onNavigate: (s: ScreenName) => void }): JSX.Element {
  const t = useTheme()
  const name = profile?.name ?? 'Jogador'
  const link = (key: ScreenName, label: string, icon: ReactNode, on: boolean): JSX.Element => (
    <button
      key={key} type="button" onClick={() => onNavigate(key)} aria-current={on ? 'page' : undefined}
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '9px 10px', border: 0, borderRadius: 10, font: 'inherit', fontSize: 14,
        cursor: 'pointer', textAlign: 'left', color: on ? t.accentText : t.text, background: on ? t.accentSoft : 'transparent', fontWeight: on ? 600 : 400
      }}
    >
      {icon}{label}
    </button>
  )
  return (
    <nav
      aria-label="Navegação principal"
      style={{ width: 240, boxSizing: 'border-box', padding: '20px 14px', display: 'flex', flexDirection: 'column', gap: 20, background: t.side, borderRight: `1px solid ${t.sep}`, color: t.text }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px', color: t.accentText }}>
        <IconTrophy size={20} />
        <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: '-0.01em', color: t.text }}>Achievement Gambit</span>
      </div>
      <button
        type="button" onClick={() => onNavigate('profile')} aria-label="Abrir perfil"
        style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, border: 0, borderRadius: 14, background: t.surface, color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {profile?.avatarUrl ? (
            <img src={profile.avatarUrl} alt="" width={40} height={40} style={{ borderRadius: '50%', flexShrink: 0, objectFit: 'cover' }} />
          ) : (
            <div aria-hidden="true" style={{ width: 40, height: 40, flexShrink: 0, borderRadius: '50%', background: t.accentBtn, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: 16 }}>
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <span style={{ fontSize: 15, fontWeight: 600 }}>{name}</span>
            <span style={{ fontSize: 12, color: t.sub }}>Nível {profile?.level ?? 1}{profile?.title ? ` · ${profile.title}` : ''}</span>
          </div>
        </div>
        <ProgressBar value={profile?.xpIntoLevel ?? 0} max={profile?.xpForNext ?? 100} />
        <span style={{ fontSize: 12, color: t.sub }}>
          {fmtNum(profile?.xpIntoLevel ?? 0)} / {fmtNum(profile?.xpForNext ?? 100)} XP para o nível {(profile?.level ?? 1) + 1}
        </span>
      </button>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {ITEMS.map((i) => link(i.key, i.label, i.icon, active === i.key || active === i.also))}
      </div>
      <div style={{ flexGrow: 1 }} />
      {link('settings', 'Definições', <IconGear />, active === 'settings')}
    </nav>
  )
}
