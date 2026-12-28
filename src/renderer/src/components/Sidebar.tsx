import { glass, rad } from '../glass'
import type { ReactNode } from 'react'
import type { ProfileView } from '../../../shared/api'
import { fmtNum } from '../format'
import { Avatar } from '../look'
import { useTheme } from '../theme'
import { IconFriends, IconGear, IconGrid, IconHome, IconTag, IconTrophy, IconUser } from './Icons'
import { ProgressBar } from './ProgressBar'
import { Slider, useGrow } from './motion'

export type ScreenName = 'home' | 'library' | 'game' | 'achievements' | 'discover' | 'friends' | 'profile' | 'settings'

export const ITEMS: { key: ScreenName; label: string; icon: ReactNode; also?: ScreenName }[] = [
  { key: 'home', label: 'Início', icon: <IconHome /> },
  { key: 'library', label: 'Biblioteca', icon: <IconGrid />, also: 'game' },
  { key: 'achievements', label: 'Conquistas', icon: <IconTrophy /> },
  { key: 'discover', label: 'Loja', icon: <IconTag /> },
  { key: 'friends', label: 'Amigos', icon: <IconFriends /> },
  { key: 'profile', label: 'Perfil', icon: <IconUser /> },
  { key: 'settings', label: 'Definições', icon: <IconGear /> }
]

/**
 * Barra lateral em vidro a flutuar: lista única e cartão de perfil no fundo (o nome da app está na barra de título).
 * compact: só os ícones (enquanto se edita o perfil, para o perfil e o editor caberem lado a lado).
 */
export function Sidebar({
  profile, active, onNavigate, compact = false
}: { profile: ProfileView | null; active: ScreenName; onNavigate: (s: ScreenName) => void; compact?: boolean }): JSX.Element {
  const t = useTheme()
  if (compact) return <SidebarRail profile={profile} active={active} onNavigate={onNavigate} />
  const name = profile?.name ?? 'Jogador'
  const into = profile?.xpIntoLevel ?? 0
  const next = profile?.xpForNext ?? 100
  return (
    <div style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '16px 10px 16px 16px', display: 'flex', minHeight: '100%' }}>
      <nav
        aria-label="Navegação principal"
        style={{ flex: 1, minWidth: 0, boxSizing: 'border-box', padding: '6px 0 12px 0', display: 'flex', flexDirection: 'column', gap: 14, color: t.text }}
      >
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Slider style={{ borderRadius: rad(12), background: t.accentSoft, boxShadow: `inset 0 0 0 1px ${t.edge}` }} />
          {ITEMS.map((i) => {
            const on = active === i.key || active === i.also
            return (
              <button
                key={i.key} type="button" onClick={() => onNavigate(i.key)} aria-current={on ? 'page' : undefined} className="ag-nav"
                style={{
                  position: 'relative', display: 'flex', alignItems: 'center', gap: 12, minHeight: 42, padding: '0 12px', border: 0, borderRadius: rad(12), font: 'inherit', fontSize: 14,
                  cursor: 'pointer', textAlign: 'left', color: on ? t.accentText : t.text, background: 'transparent', fontWeight: on ? 600 : 400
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
          style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: rad(20), background: t.glassStrong, border: `1px solid ${t.edge}`, color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar url={profile?.customAvatarUrl ?? profile?.avatarUrl ?? null} name={name} emblem={profile?.emblem ?? null} size={42} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
              <span style={{ fontSize: 12, color: t.sub }}>Nível {profile?.level ?? 1}{profile?.title ? ` · ${profile.title}` : ''}</span>
            </div>
          </div>
          <ProgressBar value={into} max={next} />
          <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: t.sub }}>
            {/* a chave é o nível: ao subir de nível, a conta recomeça em vez de andar para trás */}
            <LevelXp key={profile?.level ?? 0} into={into} next={next} />
          </span>
        </button>
      </nav>
    </div>
  )
}

/** O XP do nível, a somar até ao valor novo quando se ganha alguma coisa. */
function LevelXp({ into, next }: { into: number; next: number }): JSX.Element {
  const n = Math.round(useGrow(into))
  return (
    <>
      <span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtNum(n)} / {fmtNum(next)} XP</span>
      <span>{next > 0 ? Math.floor((n / next) * 100) : 0}%</span>
    </>
  )
}

function SidebarRail({ profile, active, onNavigate }: { profile: ProfileView | null; active: ScreenName; onNavigate: (s: ScreenName) => void }): JSX.Element {
  const t = useTheme()
  const name = profile?.name ?? 'Jogador'
  return (
    <div style={{ width: '100%', boxSizing: 'border-box', padding: '16px 6px 16px 16px', display: 'flex', minHeight: '100%' }}>
      <nav aria-label="Navegação principal" style={{ flex: 1, padding: '6px 0 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, color: t.text }}>
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Slider style={{ borderRadius: rad(12), background: t.accentSoft, boxShadow: `inset 0 0 0 1px ${t.edge}` }} />
          {ITEMS.map((i) => {
            const on = active === i.key || active === i.also
            return (
              <button
                key={i.key} type="button" onClick={() => onNavigate(i.key)} aria-current={on ? 'page' : undefined} aria-label={i.label} title={i.label} className="ag-nav"
                style={{ position: 'relative', width: 44, height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, border: 0, borderRadius: rad(12), cursor: 'pointer', color: on ? t.accentText : t.text, background: 'transparent' }}
              >
                {i.icon}
              </button>
            )
          })}
        </div>
        <div style={{ flexGrow: 1 }} />
        <button type="button" onClick={() => onNavigate('profile')} aria-label="Abrir perfil" title={name} className="ag-lift"
          style={{ padding: 4, borderRadius: '50%', border: `1px solid ${t.edge}`, background: t.glassStrong, cursor: 'pointer' }}>
          <Avatar url={profile?.customAvatarUrl ?? profile?.avatarUrl ?? null} name={name} emblem={profile?.emblem ?? null} size={36} />
        </button>
      </nav>
    </div>
  )
}

/** altura que a barra em baixo tapa no fim de cada ecrã */
export const DOCK_SPACE = 84

/** Menu em baixo (Definições › Aparência › Menu): uma barra a flutuar ao centro, só com ícones. */
export function Dock({ profile, active, onNavigate }: { profile: ProfileView | null; active: ScreenName; onNavigate: (s: ScreenName) => void }): JSX.Element {
  const t = useTheme()
  return (
    <nav
      aria-label="Navegação principal" data-testid="dock"
      style={{ position: 'absolute', left: '50%', bottom: 16, transform: 'translateX(-50%)', zIndex: 15, display: 'flex', gap: 4, padding: 6, borderRadius: rad(20), color: t.text, ...glass(t, true), background: t.side, boxShadow: '0 14px 36px rgba(0,0,0,0.35)' }}
    >
      <Slider style={{ borderRadius: rad(12), background: t.accentBtn }} />
      {ITEMS.map((i) => {
        const on = active === i.key || active === i.also
        return (
          <button
            key={i.key} type="button" onClick={() => onNavigate(i.key)} aria-current={on ? 'page' : undefined} aria-label={i.label} title={i.label} className="ag-chip"
            style={{ position: 'relative', width: 52, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, border: 0, borderRadius: rad(12), cursor: 'pointer', color: on ? t.onAccent : t.text, background: 'transparent' }}
          >
            {i.key === 'profile' && profile ? <Avatar url={profile.customAvatarUrl ?? profile.avatarUrl ?? null} name={profile.name ?? 'Jogador'} emblem={null} size={28} /> : i.icon}
          </button>
        )
      })}
    </nav>
  )
}
