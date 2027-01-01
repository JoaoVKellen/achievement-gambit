import { useEffect, useRef, type RefObject } from 'react'
import { PetBrain, SIT, type PetHands, type PetOptions, type PetWorld, type Platform } from '../../../shared/pet/brain'
import type { PetWear } from '../../../shared/pet/outfits'
import type { PetId } from '../../../shared/pet/settings'
import { calm } from '../components/motion'
import { loadSheet } from './art'
import { drawPet, type Sheet } from './draw'

/** altura do pet no perfil, em pontos */
export const PROFILE_PET = 76
const K = PROFILE_PET / SIT
/** a tela à volta dele, com espaço para as partículas; (AX, AY) é onde assentam os pés */
const W = Math.ceil(400 * K + 120), H = Math.ceil(455 * K + 70), AX = W / 2, AY = H - 30
/** o que se carrega por baixo do pet tem prioridade sobre ele */
const ACTIVE = 'button,a,input,select,textarea,label,summary,[role=button],[role=radio],[role=slider],[role=tab],[contenteditable=true]'
const NO_HANDS: PetHands = { rect: () => null, move: () => false, swallow: () => undefined, ice: () => undefined }

const zoom = (el: HTMLElement | null, r: DOMRect | undefined): number => (el && r && el.offsetWidth > 0 && r.width > 0 ? r.width / el.offsetWidth : 1)

interface Spot {
  /** o mundo dele, em pontos da caixa onde a tela está; null enquanto não houver onde andar */
  world(): PetWorld | null
  /** a parte da caixa que está à vista, de cima a baixo */
  view?(): { top: number; bottom: number }
  still: boolean
}

/**
 * Um pet dentro de uma página da app: o mesmo comportamento e o mesmo desenho do do ecrã, sem janelas nem traquinices.
 * A tela deixa passar o rato; só o corpo do pet o apanha, e nunca por cima de um botão.
 */
function usePet(pet: PetId, { outfit, hat }: PetWear, box: RefObject<HTMLElement>, canvas: RefObject<HTMLCanvasElement>, body: RefObject<HTMLDivElement>, spot: RefObject<Spot>): void {
  useEffect(() => {
    let live = true, raf = 0, brain: PetBrain | null = null, sheet: Sheet | null = null
    let last = 0, due = 0, lost = 0, held = false, over = false
    const mouse = { x: -9999, y: -9999 }
    const options = (): PetOptions => ({ pet, size: PROFILE_PET, quiet: false, may: null, every: 1e9, calm: calm() || !!spot.current?.still })
    loadSheet(pet, { outfit, hat }).then((s) => { if (live) sheet = s }).catch(() => undefined)

    const local = (): { x: number; y: number } | null => {
      const r = box.current?.getBoundingClientRect()
      // o cartão aparece encolhido no editor
      const z = zoom(box.current, r)
      return r ? { x: (mouse.x - r.left) / z, y: (mouse.y - r.top) / z } : null
    }
    /** o rato está no pet e não há nada para carregar por baixo */
    const touching = (): boolean => {
      const p = local()
      if (!p || !brain?.touches(p.x, p.y)) return false
      const under = document.elementsFromPoint?.(mouse.x, mouse.y).find((e) => e !== body.current && e !== canvas.current)
      return !!under && !under.closest(ACTIVE) && !under.closest('[role=dialog],aside')
    }
    const move = (e: PointerEvent): void => { mouse.x = e.clientX; mouse.y = e.clientY }
    const release = (): void => { if (held) { held = false; brain?.release() } }
    const grab = (e: PointerEvent): void => {
      if (e.button !== 0 || !brain) return
      e.preventDefault()
      e.stopPropagation()
      move(e)
      const p = local()
      if (!p) return
      body.current?.setPointerCapture?.(e.pointerId)
      held = true
      brain.pointer(p.x, p.y, true)
      brain.grab()
    }

    const step = (at: number): void => {
      raf = requestAnimationFrame(step)
      const c = canvas.current, s = spot.current
      if (!live || !c || !s || !sheet || at < due) return
      const world = s.world()
      if (!world) return
      if (!brain) { brain = new PetBrain(options(), world, NO_HANDS); last = at }
      brain.setWorld(world)
      const dt = Math.min(0.05, (at - last) / 1000)
      last = at
      const view = s.view?.()
      // ficou fora da parte à vista (a página rolou, ou caiu para baixo): volta a entrar por cima
      if (view && !held) {
        lost = brain.y < view.top - PROFILE_PET || brain.y - PROFILE_PET > view.bottom ? lost + dt : 0
        if (lost > 1.2) { lost = 0; brain.stop(); brain.x = world.area.left + (world.area.right - world.area.left) * (0.15 + Math.random() * 0.7); brain.y = view.top - 10; brain.grab(); brain.release() }
      }
      const p = local()
      over = held || touching()
      if (p) brain.pointer(p.x, p.y, over)
      brain.step(dt)
      due = at + (over ? 0 : brain.wait * 1000 - 8)
      const f = brain.frame()
      const ox = Math.round(f.x - AX), oy = Math.round(f.hang === null ? f.y - AY : f.y - 50)
      const r = window.devicePixelRatio || 1
      if (c.width !== Math.round(W * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r) }
      const g = c.getContext('2d')
      if (!g) return
      g.setTransform(r, 0, 0, r, 0, 0)
      g.clearRect(0, 0, W, H)
      drawPet(g, sheet, f, ox, oy)
      c.style.transform = `translate(${ox}px,${oy}px)`
      const b = body.current
      if (b) {
        b.style.transform = `translate(${f.x - PROFILE_PET * 0.45}px,${f.hang === null ? f.y - PROFILE_PET * 1.05 : f.y - 10}px)`
        b.style.pointerEvents = over ? 'auto' : 'none'
        b.style.cursor = held ? 'grabbing' : 'grab'
      }
    }
    raf = requestAnimationFrame(step)
    const b = body.current
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('blur', release)
    b?.addEventListener('pointerdown', grab)
    return () => {
      live = false
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
      b?.removeEventListener('pointerdown', grab)
    }
  }, [pet, outfit, hat, box, canvas, body, spot])
}

const LAYER = { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' } as const
/** um clique no pet não abre o que está à volta (o cartão abre o perfil) */
const stop = (e: { stopPropagation(): void }): void => e.stopPropagation()
function Stage({ canvas, body }: { canvas: RefObject<HTMLCanvasElement>; body: RefObject<HTMLDivElement> }): JSX.Element {
  return (
    <>
      <canvas ref={canvas} style={{ ...LAYER, width: W, height: H }} />
      <div ref={body} onClick={stop} style={{ ...LAYER, width: PROFILE_PET * 0.9, height: PROFILE_PET * 1.08, touchAction: 'none' }} />
    </>
  )
}

/** O pet que passeia por cima das secções do perfil. Vai dentro da caixa das secções, que tem de ter espaço no fundo para ele (PAGE_PET_ROOM). */
export const PAGE_PET_ROOM = PROFILE_PET + 24
export function PagePet({ pet, wear = {} }: { pet: PetId; wear?: PetWear }): JSX.Element {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), body = useRef<HTMLDivElement>(null)
  const spot = useRef<Spot>({
    still: false,
    view: () => {
      const top = box.current?.getBoundingClientRect().top ?? 0
      return { top: -top, bottom: window.innerHeight - top }
    },
    world: () => {
      const el = box.current, r = el?.getBoundingClientRect()
      if (!el?.parentElement || !r || r.width < 200) return null
      // (a mesma secção pode aparecer mais de uma vez, por isso a chave leva a ordem) só as secções com o topo à vista: assim não sobe para onde ninguém o vê
      const platforms: Platform[] = [...el.parentElement.querySelectorAll<HTMLElement>('[data-section]')].flatMap((s, i) => {
        const b = s.getBoundingClientRect()
        return b.height > 0 && b.top > PROFILE_PET && b.top < window.innerHeight - 20 ? [{ id: `${s.dataset.section}-${i}`, x: b.left - r.left, y: b.top - r.top, w: b.width }] : []
      })
      return { area: { left: 0, right: r.width, top: -PROFILE_PET * 2, bottom: r.height - 6 }, platforms, targets: [], game: false }
    }
  })
  usePet(pet, wear, box, canvas, body, spot)
  return <div ref={box} aria-hidden="true" data-testid="pet-pagina" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 6 }}><Stage canvas={canvas} body={body} /></div>
}

/** O pet sentado na borda de cima do cartão. A caixa não tem altura: o chão dele é a borda. */
export function CardPet({ pet, wear = {}, width }: { pet: PetId; wear?: PetWear; width: number }): JSX.Element {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), body = useRef<HTMLDivElement>(null)
  const spot = useRef<Spot>({
    still: true,
    world: () => ({ area: { left: width * 0.5, right: width, top: -4, bottom: 4 }, platforms: [], targets: [], game: false })
  })
  usePet(pet, wear, box, canvas, body, spot)
  return <div ref={box} aria-hidden="true" data-testid="pet-cartao" style={{ position: 'absolute', left: 0, top: 0, width, height: 0, pointerEvents: 'none', zIndex: 7 }}><Stage canvas={canvas} body={body} /></div>
}
