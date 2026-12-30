import type { MenuKey } from '../../../shared/appStyle'
import { ITEMS, type ScreenName } from '../components/Sidebar'
import { hour, shortDay, useNow } from '../consolas/ConsoleMenu'
import { GENERAL_ONLY, useData } from '../data'
import { Avatar } from '../look'

export const PALCO_MENUS = ['coluna', 'titulo', 'botoes'] as const
export type PalcoMenuKey = (typeof PALCO_MENUS)[number]
export const isPalcoMenu = (m: string): m is PalcoMenuKey => (PALCO_MENUS as readonly string[]).includes(m)
/** altura das barras de cima, como em css.ts */
export const palcoBar = (m: MenuKey): number => (m === 'titulo' ? 60 : m === 'botoes' ? 76 : 0)

/** O menu principal dos temas Cristal (coluna), Cinema (titulo) e Convés (botoes). As cores são as do tema em uso, para servirem com os outros. */
export function PalcoMenu({ kind, active, onNavigate }: { kind: PalcoMenuKey; active: ScreenName; onNavigate: (s: ScreenName) => void }): JSX.Element {
  const { data: profile } = useData((a) => a.getProfile(), [], 'profile', GENERAL_ONLY)
  const now = useNow()
  const name = profile?.name ?? 'Jogador'
  const side = kind === 'coluna'
  // na coluna o Perfil é a fotografia, em baixo
  const buttons = ITEMS.map((i) => {
    const me = side && i.key === 'profile'
    return (
      <button key={i.key} type="button" title={i.label} className={me ? 'eu' : undefined} style={side ? { order: me ? 2 : 1 } : undefined} onClick={() => onNavigate(i.key)} aria-current={active === i.key || active === i.also ? 'page' : undefined}>
        {me ? <Avatar url={profile?.customAvatarUrl ?? profile?.avatarUrl ?? null} name={name} emblem={null} size={40} /> : i.icon}<b>{i.label}</b>
      </button>
    )
  })
  if (side) return <nav aria-label="Navegação principal" data-testid="skin-menu" data-kind={kind} className="pm pm-coluna"><div>{buttons}</div></nav>
  return (
    <div data-testid="skin-menu" data-kind={kind} className={`pm pm-topo pm-${kind}`}>
      <div>
        <button type="button" className="eu" aria-label="Abrir perfil" onClick={() => onNavigate('profile')}>
          <Avatar url={profile?.customAvatarUrl ?? profile?.avatarUrl ?? null} name={name} emblem={null} size={kind === 'titulo' ? 32 : 42} /><span>{name}, nível {profile?.level ?? 1}</span>
        </button>
      </div>
      <nav aria-label="Navegação principal">{buttons}</nav>
      <div><time>{shortDay(now)}, {hour(now)}</time></div>
    </div>
  )
}
