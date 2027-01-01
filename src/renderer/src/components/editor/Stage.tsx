import { createContext, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { rad } from '../../glass'
import { useTheme } from '../../theme'

export interface Size { width: number; height: number }
/** onde se põe o cartão em grande, e o espaço que lá há */
export interface StageRoom extends Size { el: HTMLElement }
export const StageCtx = createContext<StageRoom | null>(null)

const MAX_ZOOM = 1.3
/** Quanto se amplia o cartão para caber no espaço que há; sem medidas ainda, fica ao tamanho dele. */
export const stageZoom = (room: Size, card: Size): number =>
  room.width > 0 && room.height > 0 ? Math.min(MAX_ZOOM, room.width / card.width, room.height / card.height) : 1

const GAP = 16
/** Enquanto se mexe no cartão, é ele que está à vista, em grande, por cima do perfil. Vive dentro do painel, que não sai do sítio. */
export function Stage({ onRoom }: { onRoom: (r: StageRoom | null) => void }): JSX.Element {
  const t = useTheme()
  const box = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = slot.current
    const page = box.current?.closest('aside')?.previousElementSibling as HTMLElement | null | undefined
    if (!el || !box.current) return
    const measure = (): void => {
      if (page && box.current) box.current.style.width = `${Math.max(0, page.offsetWidth - 2 * GAP)}px`
      onRoom({ el, width: el.clientWidth, height: el.clientHeight })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return () => onRoom(null)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    if (page) ro.observe(page)
    return () => { ro.disconnect(); onRoom(null) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const style: CSSProperties = {
    position: 'absolute', top: GAP, bottom: GAP, right: `calc(100% + ${GAP}px)`, boxSizing: 'border-box', padding: '16px 20px 20px', borderRadius: rad(20), border: `1px solid ${t.edge}`, overflow: 'hidden',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, color: t.text, background: t.dark ? 'rgba(10,10,16,.62)' : 'rgba(235,237,243,.66)', WebkitBackdropFilter: 'blur(14px)', backdropFilter: 'blur(14px)'
  }
  return (
    <div ref={box} role="region" aria-label="O teu cartão" className="pe-stage" style={style}>
      <span style={{ fontSize: 13, color: t.sub, textAlign: 'center' }}>O que os amigos veem ao parar o rato no teu nome</span>
      <div ref={slot} style={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }} />
    </div>
  )
}
