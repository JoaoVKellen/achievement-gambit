import { useCallback, useRef, useState, type CSSProperties } from 'react'
import type { Appearance } from '../../../shared/api'
import { GENERAL_ONLY, useData } from '../data'
import { rad } from '../glass'
import { Home } from '../screens/Home'
import { LookLayers, LookProvider, rootProps, useLook } from '../themeArea'
import { DOCK_SPACE, Dock, Sidebar } from './Sidebar'
import { SKIN_MENU_WIDTH, SkinMenu, TASKBAR, Taskbar, isLowMenu, isRightMenu, isTopMenu, placedMenu } from './SkinMenu'

/** o tamanho a que o Início se desenha antes de encolher */
const W = 1360
const H = 850
const nowhere = (): void => undefined
/** é só para ver: sem foco, sem cliques e fora do leitor de ecrã */
const still = (el: HTMLElement | null): void => { if (el) el.inert = true }

/** O Início do jogador, a sério, encolhido e com outra aparência (Definições › Aparência). */
export function MiniApp({ appearance }: { appearance: Appearance }): JSX.Element {
  const look = useLook(appearance, null)
  const profile = useData((a) => a.getProfile(), [], 'profile', GENERAL_ONLY)
  const [width, setWidth] = useState(0)
  const watch = useRef<ResizeObserver | null>(null)
  const box = useCallback((el: HTMLDivElement | null) => {
    still(el)
    watch.current?.disconnect()
    if (!el || typeof ResizeObserver === 'undefined') return
    watch.current = new ResizeObserver(() => setWidth(el.clientWidth))
    watch.current.observe(el)
  }, [])
  const { menu } = look.style
  const skin = menu === 'lado' || menu === 'icones' || menu === 'baixo' ? null : menu
  const side = menu !== 'baixo' && !isTopMenu(placedMenu(look.style)) && !isLowMenu(menu)
  const root = rootProps(look, 'home', 'Início')
  const room: CSSProperties = menu === 'baixo' ? { boxSizing: 'border-box', padding: `0 0 ${DOCK_SPACE}px 12px` } : menu === 'ambiente' ? { boxSizing: 'border-box', paddingBottom: TASKBAR } : {}
  return (
    <div ref={box} aria-hidden="true" data-testid="mini-app" style={{ position: 'relative', width: '100%', aspectRatio: `${W} / ${H}`, overflow: 'hidden', borderRadius: rad(12), pointerEvents: 'none' }}>
      <LookProvider look={look} setScene={nowhere}>
        <div {...root} style={{ fontSizeAdjust: 'none', ...root.style, ...({ '--ag-h': `${H}px` } as CSSProperties), position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${width / W})`, transformOrigin: '0 0', display: 'flex', flexDirection: 'column', overflow: 'hidden', textAlign: 'left' }}>
          <LookLayers look={look} />
          {/* o lugar da barra de título */}
          <div style={{ flex: '0 0 36px' }} />
          {skin && isTopMenu(placedMenu(look.style)) && <SkinMenu kind={skin} active="home" onNavigate={nowhere} />}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: isRightMenu(menu) ? 'row-reverse' : 'row' }}>
            {side && (
              <div style={{ flex: `0 0 ${menu === 'icones' ? 76 : SKIN_MENU_WIDTH[menu] ?? 248}px`, display: 'flex', overflow: 'hidden' }}>
                {skin ? <SkinMenu kind={skin} active="home" onNavigate={nowhere} /> : <Sidebar profile={profile.data} active="home" onNavigate={nowhere} compact={menu === 'icones'} />}
              </div>
            )}
            <div data-testid="content" style={{ flex: 1, minWidth: 0, overflow: 'hidden', display: 'flex', alignItems: 'flex-start', ...room }}>
              <Home onOpenGame={nowhere} onNavigate={nowhere} />
            </div>
          </div>
          {skin && isLowMenu(skin) && <SkinMenu kind={skin} active="home" onNavigate={nowhere} />}
          {menu === 'baixo' && <Dock profile={profile.data} active="home" onNavigate={nowhere} />}
          {menu === 'ambiente' && <Taskbar profile={profile.data} active="home" onNavigate={nowhere} />}
        </div>
      </LookProvider>
    </div>
  )
}
