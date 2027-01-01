import { optsOf } from '../../../shared/appStyle'
import { useAppStyle } from '../appStyle'
import { ITEMS, type ScreenName } from '../components/Sidebar'

/** Só ícones ao lado (de origem), ou placas de madeira penduradas em cima. */
export function UrsoMenu({ active, onNavigate }: { active: ScreenName; onNavigate: (s: ScreenName) => void }): JSX.Element {
  const [menu, cor] = optsOf(useAppStyle())
  const placas = menu === 'pequenas' || menu === 'placas'
  return (
    <nav aria-label="Navegação principal" data-testid="skin-menu" data-kind="urso" className={`ur-menu ${placas ? `ur-placas ur-${menu}` : 'ur-icones'}`} data-cor={cor}>
      {ITEMS.map((i) => (
        <button key={i.key} type="button" aria-label={i.label} onClick={() => onNavigate(i.key)} aria-current={active === i.key || active === i.also ? 'page' : undefined}>
          {menu !== 'placas' && i.icon}<b>{i.label}</b>
        </button>
      ))}
    </nav>
  )
}
