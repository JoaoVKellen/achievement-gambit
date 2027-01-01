import { useEffect, useRef, type RefObject } from 'react'
import { PetBrain, SIT, type PetHands, type PetHome, type PetOptions, type PetWorld, type Platform } from '../../../shared/pet/brain'
import { CHORES, type Chore } from '../../../shared/pet/house'
import type { PetWear } from '../../../shared/pet/outfits'
import type { PetId } from '../../../shared/pet/settings'
import { calm } from '../components/motion'
import { loadSheet } from './art'
import { drawPet, type Sheet } from './draw'
import { CALL_PET, PET_DOES, type HouseMap, type PetDoing } from './House'

/** altura do pet no perfil, em pontos */
export const PROFILE_PET = 76
const K = PROFILE_PET / SIT
/** a tela à volta dele, com espaço para as partículas; (AX, AY) é onde assentam os pés */
const W = Math.ceil(400 * K + 120), H = Math.ceil(455 * K + 70), AX = W / 2, AY = H - 30
/** por baixo do pet, um clique sem arrastar continua a ser destes: os blocos e as capas dos jogos enchem a página */
const CLICKS = 'button,a,label,summary,[role=button],[role=radio],[role=tab]'
/** e estes, que se arrastam ou onde se escreve, têm prioridade sobre ele */
const KEEPS = 'input,select,textarea,[role=slider],[contenteditable=true]'
/** a partir daqui, carregar no pet é arrastá-lo */
const DRAG = 4
const NO_HANDS: PetHands = { rect: () => null, move: () => false, swallow: () => undefined, ice: () => undefined }

const zoom = (el: HTMLElement | null, r: DOMRect | undefined): number => (el && r && el.offsetWidth > 0 && r.width > 0 ? r.width / el.offsetWidth : 1)

/** O pet fica com o rato? Não, por cima de um campo, nem quando está por trás de uma janela ou de um painel (o do cartão vive dentro de um, e esse conta). */
export function petTakes(under: Element | undefined, box: Element | null): boolean {
  const front = under?.closest('[role=dialog],aside')
  return !!under && !under.closest(KEEPS) && (!front || front.contains(box))
}

interface Spot {
  /** o mundo dele, em pontos da caixa onde a tela está; null enquanto não houver onde andar */
  world(): PetWorld | null
  /** a parte da caixa que está à vista, de cima a baixo */
  view?(): { top: number; bottom: number }
  still: boolean
  /** a casa dele, se houver uma na página */
  house?(): { el: HTMLElement; map: HouseMap; x: number; y: number } | null
  /** a parte da frente da banheira, que o tapa enquanto lá está */
  tub?: RefObject<HTMLImageElement>
}

/**
 * Um pet dentro de uma página da app: o mesmo comportamento e o mesmo desenho do do ecrã, sem janelas nem traquinices.
 * A tela deixa passar o rato; só o corpo do pet o apanha. Arrastar leva o pet; um clique vai para o botão que estiver por baixo.
 */
function usePet(pet: PetId, { outfit, hat }: PetWear, box: RefObject<HTMLElement>, canvas: RefObject<HTMLCanvasElement>, body: RefObject<HTMLDivElement>, spot: RefObject<Spot>): void {
  useEffect(() => {
    let live = true, raf = 0, brain: PetBrain | null = null, sheet: Sheet | null = null
    let last = 0, due = 0, lost = 0, held = false, over = false
    /** carregou-se no pet e ainda não se sabe se é para arrastar */
    let press: { x: number; y: number } | null = null
    /** o que a casa já sabe */
    let told = '', toldTo: Element | null = null
    const mouse = { x: -9999, y: -9999 }
    const options = (): PetOptions => ({ pet, size: PROFILE_PET, quiet: false, may: null, every: 1e9, calm: calm() || !!spot.current?.still })
    loadSheet(pet, { outfit, hat }).then((s) => { if (live) sheet = s }).catch(() => undefined)

    const local = (): { x: number; y: number } | null => {
      const r = box.current?.getBoundingClientRect()
      // o cartão aparece encolhido no editor
      const z = zoom(box.current, r)
      return r ? { x: (mouse.x - r.left) / z, y: (mouse.y - r.top) / z } : null
    }
    const below = (): Element | undefined => document.elementsFromPoint?.(mouse.x, mouse.y).find((e) => e !== body.current && e !== canvas.current)
    /** o rato está no pet, e é ele que o apanha */
    const touching = (): boolean => {
      const p = local()
      if (!p || !brain?.touches(p.x, p.y)) return false
      return petTakes(below(), box.current)
    }
    const move = (e: PointerEvent): void => {
      mouse.x = e.clientX; mouse.y = e.clientY
      if (!press || Math.hypot(mouse.x - press.x, mouse.y - press.y) <= DRAG) return
      press = null
      const p = local()
      if (!p || !brain) return
      held = true
      brain.pointer(p.x, p.y, true)
      brain.grab()
    }
    const release = (): void => { press = null; if (held) { held = false; brain?.release() } }
    const up = (): void => {
      const clicked = press !== null
      release()
      if (!clicked) return
      const target = brain?.atHomeNow ? null : below()?.closest<HTMLElement>(CLICKS)
      if (target) target.click()
      else brain?.poke()
    }
    const down = (e: PointerEvent): void => {
      if (e.button !== 0 || !brain) return
      e.preventDefault()
      e.stopPropagation()
      move(e)
      body.current?.setPointerCapture?.(e.pointerId)
      press = { x: e.clientX, y: e.clientY }
    }

    const call = (e: Event): void => {
      const z = (e as CustomEvent<Chore>).detail
      if (CHORES.includes(z)) { due = 0; brain?.call(z) }
    }
    /** diz à casa o que ele faz e tapa-o com a frente da banheira */
    const tell = (s: Spot, chore: Chore | null, home: boolean, tub: boolean): void => {
      const h = s.house?.() ?? null, front = s.tub?.current
      if (front) {
        front.style.display = tub && h ? 'block' : 'none'
        if (tub && h) {
          if (front.getAttribute('src') !== h.map.front) front.src = h.map.front
          Object.assign(front.style, { left: `${h.x + h.map.tub.x}px`, top: `${h.y + h.map.tub.y}px`, width: `${h.map.tub.w}px`, height: `${h.map.tub.h}px` })
        }
      }
      const now = `${chore} ${home}`
      if (!h || (now === told && h.el === toldTo)) return
      told = now; toldTo = h.el
      h.el.dispatchEvent(new CustomEvent<PetDoing>(PET_DOES, { detail: { chore, home } }))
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
      over = held || !!press || touching()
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
      tell(s, f.chore, f.home, f.tub)
      c.style.transform = `translate(${ox}px,${oy}px)`
      const b = body.current
      if (b) {
        b.style.transform = `translate(${f.x - PROFILE_PET * 0.45}px,${f.hang === null ? f.y - PROFILE_PET * 1.05 : f.y - 10}px)`
        b.style.pointerEvents = over ? 'auto' : 'none'
        b.style.cursor = held ? 'grabbing' : 'grab'
      }
    }
    raf = requestAnimationFrame(step)
    const b = body.current, around = box.current?.parentElement
    around?.addEventListener(CALL_PET, call)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', release)
    window.addEventListener('blur', release)
    b?.addEventListener('pointerdown', down)
    return () => {
      live = false
      cancelAnimationFrame(raf)
      around?.removeEventListener(CALL_PET, call)
      if (toldTo) toldTo.dispatchEvent(new CustomEvent<PetDoing>(PET_DOES, { detail: { chore: null, home: false } }))
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
      b?.removeEventListener('pointerdown', down)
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

/** A casa em pontos da caixa do pet, cujo topo está em `top` na janela. */
function homeOf(h: { el: HTMLElement; map: HouseMap; x: number; y: number } | null, top: number): PetHome | undefined {
  if (!h) return undefined
  const floor = h.y + h.map.floor
  return {
    left: h.x, right: h.x + h.el.clientWidth, top: h.y, floor, near: top + floor > PROFILE_PET + 40 && top + floor < window.innerHeight - 4,
    spots: Object.fromEntries(CHORES.map((c) => [c, { x: h.x + h.map.spots[c].x, y: h.y + h.map.spots[c].y }])) as PetHome['spots']
  }
}

/** O pet que passeia por cima das secções do perfil. Vai dentro da caixa das secções, que tem de ter espaço no fundo para ele (PAGE_PET_ROOM). */
export const PAGE_PET_ROOM = PROFILE_PET + 24
export function PagePet({ pet, wear = {} }: { pet: PetId; wear?: PetWear }): JSX.Element {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), body = useRef<HTMLDivElement>(null), tub = useRef<HTMLImageElement>(null)
  const read = useRef<{ text: string; map: HouseMap } | null>(null)
  const house = useRef((): ReturnType<NonNullable<Spot['house']>> => {
    const a = box.current, el = a?.parentElement?.querySelector<HTMLElement>('[data-casa]'), text = el?.dataset.casa
    if (!a || !el || !text) return null
    if (read.current?.text !== text) read.current = { text, map: JSON.parse(text) as HouseMap }
    const r = a.getBoundingClientRect(), h = el.getBoundingClientRect()
    return { el, map: read.current.map, x: h.left - r.left, y: h.top - r.top }
  })
  const spot = useRef<Spot>({
    still: false,
    tub,
    house: house.current,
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
      return { area: { left: 0, right: r.width, top: -PROFILE_PET * 2, bottom: r.height - 6 }, platforms, targets: [], game: false, home: homeOf(house.current(), r.top) }
    }
  })
  usePet(pet, wear, box, canvas, body, spot)
  return (
    <div ref={box} aria-hidden="true" data-testid="pet-pagina" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 6 }}>
      <img ref={tub} alt="" style={{ ...LAYER, display: 'none', maxWidth: 'none', imageRendering: 'pixelated', userSelect: 'none', zIndex: 1 }} />
      <Stage canvas={canvas} body={body} />
    </div>
  )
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
