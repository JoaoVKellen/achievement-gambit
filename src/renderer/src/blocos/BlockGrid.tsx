import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { BLOCKS, BLOCK_COLS, BLOCK_GAP, BLOCK_ROW, MAX_BLOCK_ROWS, bottomOf, factKey, formOf, inReadingOrder, nudge, place, type BlockFacts, type ProfileBlock } from '../../../shared/profileBlocks'
import type { PetId } from '../../../shared/pet/settings'
import { usePageTheme } from '../components/ProfileHead'
import { rad } from '../glass'
import { useTheme } from '../theme'
import { BlockView, blockVars } from './BlockBody'
import { BLOCK_CSS } from './css'
import type { BlockEditing } from './editing'

/** abaixo desta largura os blocos empilham-se */
const NARROW = 560
/** a montar ao lado do editor nunca se empilha, senão não se arrastava nada: a grelha desenha-se com esta largura e encolhe inteira */
const EDIT_MIN = 720
/** sem medidas (fora de um browser) conta-se com esta largura */
const GUESS = 980

interface Spot { left: number; top: number; width: number; height: number }
const tall = (h: number): number => h * BLOCK_ROW + (h - 1) * BLOCK_GAP

/** Onde fica cada bloco, em px. Num espaço estreito: um por linha, e os de duas colunas dois a dois. */
export function spotsOf(blocks: readonly ProfileBlock[], width: number): { spots: Map<number, Spot>; height: number; narrow: boolean; col: number } {
  const spots = new Map<number, Spot>()
  const narrow = width < NARROW
  if (!narrow) {
    const col = (width - BLOCK_GAP * (BLOCK_COLS - 1)) / BLOCK_COLS
    for (const b of blocks) spots.set(b.id, { left: b.x * (col + BLOCK_GAP), top: b.y * (BLOCK_ROW + BLOCK_GAP), width: b.w * col + (b.w - 1) * BLOCK_GAP, height: tall(b.h) })
    const rows = bottomOf(blocks)
    return { spots, height: rows > 0 ? tall(rows) : 0, narrow, col }
  }
  const col = (width - BLOCK_GAP) / 2
  const order = inReadingOrder(blocks)
  let top = 0
  for (let i = 0; i < order.length; i++) {
    const a = order[i]
    const b = a.w === 2 && order[i + 1]?.w === 2 ? order[i + 1] : null
    const height = tall(Math.max(a.h, b?.h ?? 0))
    spots.set(a.id, { left: 0, top, width: b ? col : width, height })
    if (b) { spots.set(b.id, { left: col + BLOCK_GAP, top, width: col, height }); i++ }
    top += height + BLOCK_GAP
  }
  return { spots, height: Math.max(0, top - BLOCK_GAP), narrow, col }
}

/** O que se está a arrastar ou a esticar: a grelha como ficava se largasse agora e o bloco debaixo do rato. */
interface Hold { id: number; blocks: ProfileBlock[]; at: Spot; pull: boolean }
interface Grab { b: ProfileBlock; pointer: number; x: number; y: number; dx: number; dy: number; pull: boolean; free: boolean; start: Spot; col: number; moved: boolean; last: { x: number; y: number } | null; blocks: ProfileBlock[] }

const scroller = (el: HTMLElement | null): HTMLElement | null => {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p
  return null
}
const EDGE = 70
/** a barra de cima da janela tapa o princípio da página */
const HEAD = 60

export function BlockGrid({ blocks, facts, card, cardKey, edit, onOpenGame, pet }: {
  blocks: ProfileBlock[]
  /** por factKey; null enquanto se calcula */
  facts: Record<string, BlockFacts> | null
  card?: ReactNode
  cardKey?: string
  edit?: BlockEditing
  onOpenGame?: (id: number) => void
  /** o pet que anda pela página, para a casa dele */
  pet?: PetId | null
}): JSX.Element {
  const t = useTheme()
  const page = usePageTheme()
  const space = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [hold, setHold] = useState<Hold | null>(null)
  const grab = useRef<Grab | null>(null)
  const roll = useRef(0)
  useLayoutEffect(() => {
    const el = space.current
    if (!el) return
    const measure = (): void => setWidth(el.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => () => cancelAnimationFrame(roll.current), [])
  // as transições só começam depois de haver medidas: ao abrir, os blocos já estão no sítio
  const [still, setStill] = useState(true)
  useEffect(() => {
    if (width === 0) return
    const id = window.setTimeout(() => setStill(false), 60)
    return () => window.clearTimeout(id)
  }, [width])

  const shown = hold?.blocks ?? blocks
  const room = width || GUESS
  const scale = edit ? Math.min(1, room / EDIT_MIN) : 1
  const { spots, height, narrow, col } = spotsOf(shown, room / scale)
  const selected = edit?.selected ?? null
  const reveal = edit?.reveal ?? 0
  useEffect(() => {
    if (!reveal) return
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    const el = selected === null ? root.current : root.current?.querySelector(`[data-block="${selected}"]`)
    const page = scroller(root.current)
    if (!el || !page) return
    // só anda a página do perfil: o scrollIntoView empurrava também a janela por trás
    const a = el.getBoundingClientRect()
    const b = page.getBoundingClientRect()
    page.scrollTo?.({ top: page.scrollTop + a.top - b.top - (selected === null ? HEAD : Math.max(HEAD, (b.height - a.height) / 2)), behavior: calm ? 'auto' : 'smooth' })
  }, [reveal]) // eslint-disable-line react-hooks/exhaustive-deps

  /** o rato em px da grelha, que pode estar encolhida */
  const inGrid = (p: { x: number; y: number }): { x: number; y: number } => {
    const box = (root.current as HTMLElement).getBoundingClientRect()
    return { x: (p.x - box.left) / scale, y: (p.y - box.top) / scale }
  }
  const follow = (): void => {
    const g = grab.current
    if (!g?.last || !root.current) return
    const at = inGrid(g.last)
    const step = g.col + BLOCK_GAP
    const line = BLOCK_ROW + BLOCK_GAP
    if (g.pull) {
      const w = Math.max(90, g.start.width + at.x - g.x)
      const h = Math.max(60, g.start.height + at.y - g.y)
      const [minW, minH] = formOf(g.b).min
      g.blocks = place(blocks, g.b.id, { w: Math.max(minW, Math.min(BLOCK_COLS - g.b.x, Math.round((w + BLOCK_GAP) / step))), h: Math.max(minH, Math.min(MAX_BLOCK_ROWS, Math.round((h + BLOCK_GAP) / line))) })
      setHold({ id: g.b.id, blocks: g.blocks, pull: true, at: { ...g.start, width: w, height: h } })
    } else {
      const left = at.x - g.dx
      const top = at.y - g.dy
      g.blocks = place(blocks, g.b.id, { x: Math.round(left / step), y: Math.max(0, Math.round(top / line)) }, true)
      setHold({ id: g.b.id, blocks: g.blocks, pull: false, at: { ...g.start, left, top } })
    }
  }
  /** perto da borda a página anda sozinha */
  const scroll = (): void => {
    const g = grab.current
    const box = scroller(root.current)
    if (!g?.last || !box) return
    const r = box.getBoundingClientRect()
    const by = g.last.y < r.top + EDGE ? -9 : g.last.y > r.bottom - EDGE ? 9 : 0
    if (by) { box.scrollTop += by; follow() }
    roll.current = requestAnimationFrame(scroll)
  }

  const onDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (!edit || e.button !== 0 || grab.current) return
    const target = e.target as HTMLElement
    const el = target.closest<HTMLElement>('[data-block]')
    const b = el && blocks.find((x) => x.id === Number(el.dataset.block))
    if (!b) { edit.select(null); return }
    const at = spots.get(b.id) as Spot
    const { x, y } = inGrid({ x: e.clientX, y: e.clientY })
    grab.current = {
      b, pointer: e.pointerId, x, y, dx: x - at.left, dy: y - at.top, pull: !!target.closest('.bk-pull'), start: at, col, moved: false, last: null, blocks,
      // com o dedo, o primeiro toque só escolhe: senão a página não deslizava
      free: !narrow && (e.pointerType === 'mouse' || selected === b.id)
    }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>): void => {
    const g = grab.current
    if (!g || g.pointer !== e.pointerId || !g.free) return
    if (!g.moved) {
      const at = inGrid({ x: e.clientX, y: e.clientY })
      if (Math.hypot(at.x - g.x, at.y - g.y) * scale < 6) return
      g.moved = true
      root.current?.setPointerCapture?.(e.pointerId)
      edit?.select(g.b.id)
      roll.current = requestAnimationFrame(scroll)
    }
    g.last = { x: e.clientX, y: e.clientY }
    follow()
  }
  const onEnd = (e: PointerEvent<HTMLDivElement>): void => {
    const g = grab.current
    if (!g || g.pointer !== e.pointerId) return
    grab.current = null
    cancelAnimationFrame(roll.current)
    setHold(null)
    if (e.type === 'pointercancel') return
    if (g.moved) edit?.change(g.blocks)
    else edit?.select(g.b.id)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>, b: ProfileBlock): void => {
    if (!edit) return
    const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]
    if (e.key === 'Enter' || e.key === ' ') edit.select(b.id)
    else if (step && e.shiftKey) { edit.select(b.id); edit.change(place(blocks, b.id, { w: Math.min(BLOCK_COLS - b.x, b.w + step[0]), h: b.h + step[1] })) }
    else if (step) { edit.select(b.id); edit.change(move(blocks, b.id, step, narrow)) }
    else if (e.key === 'Delete' || e.key === 'Backspace') edit.remove(b.id)
    else return
    e.preventDefault()
  }

  const ghost = hold && spots.get(hold.id)
  const tallest = Math.max(height, edit ? 200 : 0)
  const grid = { height: tallest, ...(scale < 1 && { width: EDIT_MIN, transform: `scale(${scale})`, transformOrigin: '0 0' }), '--bk-mark': t.ring, '--bk-r': rad(18) } as CSSProperties
  return (
    <div ref={space} className="bk-space" style={{ height: tallest * scale, marginBottom: edit ? 40 : undefined }}>
    <div ref={root} className="bk-grid" data-edit={edit ? '' : undefined} data-guide={hold || (edit && blocks.length === 0) ? '' : undefined} data-narrow={narrow ? '' : undefined} data-still={still ? '' : undefined} style={grid}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onEnd} onPointerCancel={onEnd}>
      <style>{BLOCK_CSS}</style>
      {ghost && <div className="bk-shadow" style={{ ...ghost }} />}
      {/* a ordem de leitura segue a grelha; a meio de um arrasto não muda, para o bloco não perder o rato */}
      {inReadingOrder(blocks).map((old) => {
        const b = shown.find((x) => x.id === old.id) ?? old
        const held = hold?.id === b.id ? hold : null
        const spot = spots.get(b.id) as Spot
        const info = BLOCKS[b.kind]
        return (
          <div key={b.id} className="bk" data-block={b.id} data-section={b.kind} data-held={held ? '' : undefined} data-on={edit && selected === b.id ? '' : undefined}
            {...(edit
              ? { tabIndex: 0, role: 'button', 'aria-pressed': selected === b.id, 'aria-label': `${info.name}, ${formOf(b).name}, ${b.w} por ${b.h}`, onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => onKey(e, b) }
              : { role: 'region', 'aria-label': info.name })}
            style={{ ...blockVars(t, b, page), ...(held?.at ?? spot) }}>
            <BlockView b={held?.pull ? old : b} facts={facts?.[factKey(b)]} px={held ? { w: Math.round((grab.current?.start ?? spot).width), h: Math.round((grab.current?.start ?? spot).height) } : { w: Math.round(spot.width), h: Math.round(spot.height) }}
              card={b.kind === 'cartao' ? card : undefined} cardKey={b.kind === 'cartao' ? cardKey : undefined} still={!!edit} onOpenGame={onOpenGame} pet={pet} />
            {edit && selected === b.id && <span className="bk-pull" aria-hidden="true"><i /></span>}
          </div>
        )
      })}
    </div>
    </div>
  )
}

/** Anda uma casa; empilhados, direita e esquerda também são para baixo e para cima. */
export const move = (blocks: ProfileBlock[], id: number, [dx, dy]: readonly [number, number], narrow: boolean): ProfileBlock[] =>
  narrow ? nudge(blocks, id, 0, dy || dx) : nudge(blocks, id, dx, dy)
