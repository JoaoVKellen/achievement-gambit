import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CARD_FRAMES, NO_SCENE, PARTICLES, SCENES, SHAPES, sceneOf, type CardFrameKey, type ParticleKey } from '../../../../shared/cosmetics'
import {
  CARD_H, CARD_IMAGES, CARD_W, FIGURES, FRONTS, KNIGHT_POSES, MAX_PIECES, MAX_PIECE_TEXT, MAX_SCALE, MIN_SCALE, PIECE_AREA, PIECE_NAMES, SIGN_H, SIGN_W,
  cardFacts, cardImagesOf, cleanPieceText, cleanStrokes, isLoose, type CardChoices, type CardFace, type CardFree, type CardImageKind, type CardPiece, type CardSide, type PieceKind, type Strokes
} from '../../../../shared/cardFree'
import { NAME_FONTS } from '../../../../shared/profileCustom'
import { MAX_PLATE_BYTES, STICKER_ART } from '../../../../shared/profileLook'
import { frameArt, sceneSrc, softSrc, stickerSrc } from '../../cosmeticArt'
import { rad } from '../../glass'
import { Slider, FileButton, selected } from '../../components/ProfileEditor'
import { calm } from '../../components/motion'
import { NAME_STYLE } from '../../components/ProfileHead'
import { TITLE_BAR_HEIGHT } from '../../components/TitleBar'
import { themes, ThemeContext } from '../../theme'
import { FREE_CARD_CSS, FreeCard, centerOf, freeRoom, realign, signPath, type CardData } from './FreeCard'
import { shrink } from './encolhe'
import { CardImagesContext, useCardImage, type CardImages } from './imagens'
import { STARTERS, fromClassic } from './modelos'

/** o que se desfaz e refaz de uma vez */
/** imagens novas por guardar, cada uma no seu lugar */
export type NewImages = { kind: CardImageKind; base64: string }[]

type Tab = 'modelos' | 'pecas' | 'fundo' | 'camadas'
const TABS: { key: Tab; name: string }[] = [{ key: 'modelos', name: 'Começar' }, { key: 'pecas', name: 'Peças' }, { key: 'fundo', name: 'Fundo' }, { key: 'camadas', name: 'Camadas' }]
const COLORS = ['#FFFFFF', '#FFD27A', '#FF7A6B', '#FF9BD0', '#B79BFF', '#8FD4F5', '#8BE0A4', '#17151B']
const MARK = '#FFD27A'
const SNAP = 5
const HISTORY = 80
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

const CSS = `
.cs-sel{position:absolute;pointer-events:none;border:2px solid ${MARK};border-radius:6px;box-shadow:0 0 0 1px rgba(0,0,0,.6);z-index:20;box-sizing:border-box}
.cs-sel i{position:absolute;width:20px;height:20px;box-sizing:border-box;border-radius:50%;background:${MARK};border:3px solid #17151B;pointer-events:auto;touch-action:none}
.cs-sel i::after{content:"";position:absolute;inset:-14px}
.cs-turn{left:50%;top:-34px;margin-left:-10px;cursor:grab}
.cs-size{right:-11px;bottom:-11px;cursor:nwse-resize}
.cs-guide{position:absolute;background:${MARK};pointer-events:none;z-index:19}
.cs-stage{touch-action:none;user-select:none;-webkit-user-select:none}
.cs-item>button:hover{background:rgba(255,255,255,.08)!important}
`

/** Um gesto com o rato ou com dois dedos, com a peça como estava quando começou. */
type Gesture = { kind: 'move' | 'size' | 'turn' | 'pinch'; id: number; start: CardPiece; at: [number, number]; center: [number, number]; length: number; angle: number }

const tidyAngle = (r: number, snap: boolean): number => {
  const a = ((((r + 180) % 360) + 360) % 360) - 180
  if (snap) for (const q of [-180, -135, -90, -45, 0, 45, 90, 135, 180]) if (Math.abs(a - q) < 4) return q
  return Math.round(a * 10) / 10
}

/* ───────────── pecinhas do painel ───────────── */

const t = themes.escuro
const button: CSSProperties = { minHeight: 36, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'rgba(255,255,255,.06)', color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }
function Btn({ on, children, ...p }: { on?: boolean; children: ReactNode; onClick: () => void; disabled?: boolean; style?: CSSProperties; 'aria-label'?: string; title?: string }): JSX.Element {
  return <button type="button" {...p} aria-pressed={on} style={{ ...button, ...(on ? selected(t, true) : {}), ...(p.disabled ? { opacity: 0.45, cursor: 'default' } : {}), ...p.style }}>{children}</button>
}
function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }): JSX.Element {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>{title}</h3>
      {hint && <span style={{ fontSize: 12, color: t.sub, marginTop: -6 }}>{hint}</span>}
      {children}
    </section>
  )
}
const Row = ({ children }: { children: ReactNode }): JSX.Element => <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>{children}</div>
const Tiles = ({ label, children }: { label: string; children: ReactNode }): JSX.Element => <div role="group" aria-label={label} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))', gap: 8 }}>{children}</div>
/** uma escolha com imagem; sem imagem mostra o nome */
function Tile({ name, src, on, contain = false, onClick, disabled = false }: { name: string; src?: string | null; on: boolean; contain?: boolean; onClick: () => void; disabled?: boolean }): JSX.Element {
  return (
    <button type="button" aria-label={name} title={name} aria-pressed={on} disabled={disabled} onClick={onClick}
      style={{ height: 60, padding: contain ? 4 : 0, boxSizing: 'border-box', overflow: 'hidden', borderRadius: rad(12), ...selected(t, on), color: t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.4 : 1, ...(contain ? { backgroundColor: 'rgba(255,255,255,.14)' } : {}) }}>
      {src ? <img src={src} alt="" loading="lazy" draggable={false} style={{ width: '100%', height: '100%', objectFit: contain ? 'contain' : 'cover', display: 'block' }} /> : name}
    </button>
  )
}
const ImageTile = ({ image, ...p }: { image: string; name: string; on: boolean; onClick: () => void }): JSX.Element => <Tile {...p} contain src={useCardImage(image)} />

/** Onde se desenha a assinatura: cada vez que se começa do zero, a anterior sai. */
function SignPad({ value, color, onChange }: { value: Strokes; color: string; onChange: (s: Strokes) => void }): JSX.Element {
  const drawing = useRef<number[] | null>(null)
  const mine = useRef<Strokes | null>(null)
  const [live, setLive] = useState<number[] | null>(null)
  const at = (e: ReactPointerEvent<SVGSVGElement>): [number, number] => {
    const b = e.currentTarget.getBoundingClientRect()
    return [clamp(((e.clientX - b.left) / b.width) * SIGN_W, 0, SIGN_W), clamp(((e.clientY - b.top) / b.height) * SIGN_H, 0, SIGN_H)]
  }
  const end = (): void => {
    const line = drawing.current
    if (!line) return
    drawing.current = null
    setLive(null)
    // um toque só também deixa um ponto
    mine.current = cleanStrokes([...(mine.current ?? []), line.length < 4 ? [...line, line[0] + 0.5, line[1]] : line])
    onChange(mine.current)
  }
  return (
    <>
      <svg viewBox={`0 0 ${SIGN_W} ${SIGN_H}`} role="img" aria-label="Desenha aqui a tua assinatura" onPointerUp={end} onPointerCancel={end}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); drawing.current = at(e); setLive(drawing.current) }}
        onPointerMove={(e) => {
          const line = drawing.current
          if (!line) return
          const [x, y] = at(e)
          if (Math.hypot(x - line[line.length - 2], y - line[line.length - 1]) > 1.6) { drawing.current = [...line, x, y]; setLive(drawing.current) }
        }}
        style={{ width: '100%', aspectRatio: `${SIGN_W} / ${SIGN_H}`, borderRadius: rad(12), background: '#131217', border: '1px dashed rgba(255,255,255,.3)', cursor: 'crosshair', touchAction: 'none' }}>
        {[...(live ? mine.current ?? [] : value), ...(live ? [live] : [])].map((l, i) => <path key={i} d={l.length > 3 ? signPath(l) : `M${l[0]} ${l[1]}l.5 0`} fill="none" stroke={color} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />)}
      </svg>
      <Row><Btn onClick={() => { mine.current = []; onChange([]) }}>Apagar e desenhar outra</Btn><span style={{ fontSize: 12, color: t.sub }}>Escreve-se sozinha quando o amigo vira o cartão.</span></Row>
    </>
  )
}

/* ───────────── o editor ───────────── */

/**
 * O editor do cartão Novo, na janela toda. Nada sai daqui até se carregar em Guardar: as imagens novas ficam
 * na memória ("nova:<n>") e só então recebem um dos seis lugares.
 */
export function CardStudio({ start, startTab = 'pecas', data, choices, banner, versions, knight, onSave, onClose }: {
  start: CardFree
  startTab?: Tab
  data: Omit<CardData, 'facts'>
  choices: CardChoices | null
  banner: string | null
  versions: CardImages['versions']
  /** já abriu a cena do cavaleiro com o código */
  knight: boolean
  onSave: (draft: CardFree, images: NewImages) => Promise<void>
  onClose: () => void
}): JSX.Element {
  const [history, setHistory] = useState<{ past: CardFree[]; now: CardFree; next: CardFree[] }>({ past: [], now: start, next: [] })
  const lastEdit = useRef<{ tag: string; at: number } | null>(null)
  const [side, setSide] = useState<CardSide>('front')
  const [viewing, setViewing] = useState(false)
  const [tab, setTab] = useState<Tab>(startTab)
  const [picked, setPicked] = useState<string | null>(null)
  const [snap, setSnap] = useState(true)
  const [shake, setShake] = useState(0)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [note, setNote] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [saving, setSaving] = useState(false)
  const [scale, setScale] = useState(1)
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null })
  const [box, setBox] = useState<CSSProperties | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const fingers = useRef(new Map<number, [number, number]>())
  const gesture = useRef<Gesture | null>(null)
  const gestures = useRef(0)

  const { now } = history
  const free = now
  const face = free[side]
  const piece = face.pieces.find((p) => p.id === picked) ?? null
  const dirty = now !== start
  const images = useMemo(() => ({ versions, drafts }), [versions, drafts])
  const facts = useMemo(() => choices && cardFacts(choices, { platinum: free.platinum, game: free.game }), [choices, free.platinum, free.game])
  const shown = useMemo<CardData>(() => ({ ...data, facts }), [data, facts])

  /** `tag`: mudanças seguidas com o mesmo nome desfazem-se de uma vez */
  const edit = useCallback((f: (d: CardFree) => CardFree, tag?: string): void => {
    const last = lastEdit.current
    const same = !!tag && last?.tag === tag && (tag.startsWith('gesto') || performance.now() - last.at < 900)
    lastEdit.current = tag ? { tag, at: performance.now() } : null
    setHistory((h) => {
      const n = f(h.now)
      if (n === h.now) return h
      return { past: same && h.past.length ? h.past : [...h.past, h.now].slice(-HISTORY), now: n, next: [] }
    })
  }, [])
  const setFree = (f: (c: CardFree) => CardFree, tag?: string): void => edit(f, tag)
  const setFace = (patch: Partial<CardFace> | ((x: CardFace) => CardFace), tag?: string): void =>
    setFree((c) => ({ ...c, [side]: typeof patch === 'function' ? patch(c[side]) : { ...c[side], ...patch } }), tag)
  const setPiece = (id: string, patch: Partial<CardPiece> | ((p: CardPiece) => CardPiece), tag?: string): void =>
    setFace((x) => ({ ...x, pieces: x.pieces.map((p) => (p.id === id ? (typeof patch === 'function' ? patch(p) : { ...p, ...patch }) : p)) }), tag)
  const undo = (): void => { lastEdit.current = null; setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], next: [h.now, ...h.next] } : h)) }
  const redo = (): void => { lastEdit.current = null; setHistory((h) => (h.next.length ? { past: [...h.past, h.now], now: h.next[0], next: h.next.slice(1) } : h)) }
  const wobble = (): void => setShake((n) => n + 1)
  const turn = (to: CardSide): void => { if (to !== side) { setSide(to); setPicked(null) } }
  const pick = (id: string | null): void => { setPicked(id); if (id) { setViewing(false); setTab('pecas') } }

  const add = (p: Partial<CardPiece> & { t: PieceKind }): void => {
    if (face.pieces.length >= MAX_PIECES) { setNote(`Cada lado leva até ${MAX_PIECES} peças. Tira uma para pôr outra.`); return }
    const ids = new Set(face.pieces.map((x) => x.id))
    let n = face.pieces.length
    while (ids.has(`n${n}`)) n++
    const whole: CardPiece = { x: CARD_W / 2, y: 210, s: 1.2, r: 0, d: 16, al: 'c', ...p, id: `n${n}` }
    setFace((x) => ({ ...x, pieces: p.t === 'per' ? [whole, ...x.pieces] : [...x.pieces, whole] }))
    pick(whole.id)
  }
  const hero = face.pieces.find((p) => p.t === 'per')
  const setHero = (img: string | null): void => {
    if (!img) setFace((x) => ({ ...x, pieces: x.pieces.filter((p) => p.t !== 'per') }))
    else if (hero) setPiece(hero.id, { img, hide: undefined })
    else {
      add({ t: 'per', img, y: 190, s: 1.1, d: 34, out: true })
      setTab('fundo')
    }
    wobble()
  }
  const drop = (p: CardPiece): void => {
    if (isLoose(p.t)) setFace((x) => ({ ...x, pieces: x.pieces.filter((q) => q.id !== p.id) }))
    else setPiece(p.id, { hide: true })
    setPicked(null)
  }
  const order = (p: CardPiece, step: 1 | -1): void => setFace((x) => {
    const list = [...x.pieces], i = list.findIndex((q) => q.id === p.id), j = i + step
    if (!list[j] || list[j].t === 'per') return x
    ;[list[i], list[j]] = [list[j], list[i]]
    return { ...x, pieces: list }
  })

  const ownImages = (c: CardFree): string[] => [...new Set([...cardImagesOf(c), ...[c.front, c.back].flatMap((f) => [f.img, ...f.pieces.map((p) => p.img)]).filter((x): x is CardImageKind => !!x?.startsWith('nova:'))])]
  const upload = async (file: File, use: (key: string) => void): Promise<void> => {
    if (ownImages(free).length >= CARD_IMAGES.length) { setNote(`O cartão leva até ${CARD_IMAGES.length} imagens tuas. Tira uma para pôr outra.`); return }
    try {
      const url = await shrink(file, MAX_PLATE_BYTES)
      const key = `nova:${Object.keys(drafts).length + 1}`
      setDrafts((d) => ({ ...d, [key]: url }))
      setNote(null)
      use(key)
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Não consegui abrir essa imagem.')
    }
  }

  const save = async (): Promise<void> => {
    const used = cardImagesOf(free)
    const kept = cardImagesOf(start)
    // primeiro os lugares vazios, para a imagem antiga só sair no fim
    const places = CARD_IMAGES.filter((k) => !used.includes(k)).sort((a, b) => Number(kept.includes(a)) - Number(kept.includes(b)))
    const fresh = ownImages(free).filter((k) => k.startsWith('nova:'))
    const place = new Map(fresh.map((k, i) => [k, places[i]]))
    const swap = (f: CardFace): CardFace => ({
      ...f, ...(f.img && place.has(f.img) ? { img: place.get(f.img) } : {}),
      pieces: f.pieces.map((p) => (p.img && place.has(p.img) ? { ...p, img: place.get(p.img) } : p))
    })
    setSaving(true)
    setNote(null)
    try {
      await onSave({ ...free, front: swap(free.front), back: swap(free.back) }, fresh.map((k) => ({ kind: place.get(k) as CardImageKind, base64: drafts[k].slice(drafts[k].indexOf(',') + 1) })))
      onClose()
    } catch (e) {
      const why = e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : ''
      setNote(`Não foi possível guardar o cartão. ${why}`)
      setSaving(false)
    }
  }
  const leave = (): void => { if (dirty && !leaving) setLeaving(true); else onClose() }

  /* ── tamanho no ecrã ── */
  const room = freeRoom(free)
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const measure = (): void => {
      const w = el.clientWidth, h = el.clientHeight
      if (!w || !h) return
      setScale(clamp(Math.min((w - 48) / (CARD_W + 2 * room.x), (h - 40) / (CARD_H + room.top + room.bottom + (viewing ? 60 : 24))), 0.45, 1.7))
    }
    measure()
    if (typeof ResizeObserver !== 'function') return
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [room.x, room.top, room.bottom, viewing])

  /* ── a caixa à volta da peça escolhida ── */
  const nodeOf = (id: string): HTMLElement | null => card.current?.querySelector<HTMLElement>(`[data-side="${side}"] [data-piece="${CSS_ID(id)}"]`) ?? null
  const sizeOf = (p: CardPiece): { w: number; h: number; cx: number; cy: number } => {
    const n = nodeOf(p.id)
    const w = n?.offsetWidth ?? 0, h = n?.offsetHeight ?? 0
    return { w: w * p.s, h: h * p.s, cx: centerOf(p, w), cy: p.y }
  }
  const outline = (): void => {
    if (!piece || piece.hide || viewing) { setBox(null); return }
    const m = sizeOf(piece)
    const next: CSSProperties = { left: m.cx - m.w / 2, top: m.cy - m.h / 2, width: m.w, height: m.h, transform: `rotate(${piece.r}deg)` }
    setBox((b) => (b && (Object.keys(next) as (keyof CSSProperties)[]).every((k) => b[k] === next[k]) ? b : next))
  }
  useLayoutEffect(outline)
  useEffect(() => {
    // uma imagem ou um tipo de letra que acabou de chegar muda o tamanho da peça
    const el = card.current
    const again = (): void => setBox((b) => (b ? { ...b } : b))
    el?.addEventListener('load', again, true)
    void document.fonts?.ready.then(again)
    return () => el?.removeEventListener('load', again, true)
  }, [])

  /* ── rato e dedos ── */
  const pointOf = (e: ReactPointerEvent): [number, number] => {
    const b = card.current?.getBoundingClientRect()
    return b ? [(e.clientX - b.left) / scale, (e.clientY - b.top) / scale] : [0, 0]
  }
  const pair = (): { length: number; angle: number } => {
    const [a, b] = [...fingers.current.values()]
    return { length: Math.hypot(b[0] - a[0], b[1] - a[1]), angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI }
  }
  const begin = (kind: Gesture['kind'], p: CardPiece, at: [number, number]): void => {
    const m = sizeOf(p)
    gesture.current = { kind, id: ++gestures.current, start: p, at, center: [m.cx, m.cy], ...(kind === 'pinch' ? pair() : { length: Math.hypot(at[0] - m.cx, at[1] - m.cy), angle: (Math.atan2(at[1] - m.cy, at[0] - m.cx) * 180) / Math.PI }) }
  }
  const onDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (viewing || e.button > 0) return
    const at = pointOf(e)
    fingers.current.set(e.pointerId, at)
    if (fingers.current.size === 2 && piece) { begin('pinch', piece, at); return }
    if (fingers.current.size > 1) return
    const handle = (e.target as Element).closest<HTMLElement>('[data-handle]')?.dataset.handle
    if (handle && piece) begin(handle as 'size' | 'turn', piece, at)
    else {
      const id = (e.target as Element).closest<HTMLElement>('[data-piece]')?.dataset.piece ?? null
      const p = face.pieces.find((x) => x.id === id)
      pick(p?.id ?? null)
      if (p) begin('move', p, at)
      else gesture.current = null
    }
    root.current?.focus({ preventScroll: true })
    try { e.currentTarget.setPointerCapture?.(e.pointerId) } catch { /* já largou */ }
  }
  const onMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!fingers.current.has(e.pointerId)) return
    const at = pointOf(e)
    fingers.current.set(e.pointerId, at)
    const g = gesture.current
    if (!g) return
    const tag = `gesto${g.id}`
    const s = g.start
    const free = e.altKey || !snap
    if (g.kind === 'move') {
      let x = s.x + at[0] - g.at[0], y = s.y + at[1] - g.at[1]
      let gx: number | null = null, gy: number | null = null
      if (!free) {
        const m = sizeOf({ ...s, x, y })
        const near = (values: number[], goals: number[]): [number, number | null] => {
          for (const v of values) for (const goal of goals) if (Math.abs(v - goal) < SNAP / scale) return [goal - v, goal]
          return [0, null]
        }
        // torta, só o centro é que alinha
        const straight = Math.abs(s.r) < 1
        const [dx, nx] = near(straight ? [m.cx, m.cx - m.w / 2, m.cx + m.w / 2] : [m.cx], [CARD_W / 2, 16, CARD_W - 16])
        const [dy, ny] = near(straight ? [m.cy, m.cy - m.h / 2, m.cy + m.h / 2] : [m.cy], [CARD_H / 2, 16, CARD_H - 16])
        x += dx; y += dy; gx = nx; gy = ny
      }
      setGuides({ x: gx, y: gy })
      setPiece(s.id, { x: clamp(x, PIECE_AREA.left, PIECE_AREA.right), y: clamp(y, PIECE_AREA.top, PIECE_AREA.bottom) }, tag)
      return
    }
    const now = g.kind === 'pinch'
      ? (fingers.current.size > 1 ? pair() : null)
      : { length: Math.hypot(at[0] - g.center[0], at[1] - g.center[1]), angle: (Math.atan2(at[1] - g.center[1], at[0] - g.center[0]) * 180) / Math.PI }
    if (!now) return
    setPiece(s.id, (p) => ({
      ...p,
      ...(g.kind !== 'turn' ? { s: clamp((s.s * now.length) / Math.max(4, g.length), MIN_SCALE, MAX_SCALE) } : {}),
      ...(g.kind !== 'size' ? { r: tidyAngle(s.r + now.angle - g.angle, !free) } : {})
    }), tag)
  }
  const onUp = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!fingers.current.delete(e.pointerId)) return
    gesture.current = null
    setGuides({ x: null, y: null })
  }

  /* ── teclado ── */
  const onKey = (e: KeyboardEvent): void => {
    const el = e.target as HTMLElement
    const typing = el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'range')
    const k = e.key.toLowerCase()
    if ((e.ctrlKey || e.metaKey) && !typing && (k === 'z' || k === 'y')) {
      e.preventDefault()
      if (k === 'z' && !e.shiftKey) undo(); else redo()
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation()
      if (leaving) setLeaving(false); else if (picked) setPicked(null); else leave()
      return
    }
    // as setas de uma lista ou de um controlo são dele
    if (typing || el.tagName === 'INPUT' || el.tagName === 'SELECT' || !piece || viewing) return
    const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]
    if (step) {
      e.preventDefault()
      const n = e.shiftKey ? 10 : 1
      setPiece(piece.id, (p) => ({ ...p, x: clamp(p.x + step[0] * n, PIECE_AREA.left, PIECE_AREA.right), y: clamp(p.y + step[1] * n, PIECE_AREA.top, PIECE_AREA.bottom) }), `setas${piece.id}`)
    } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); drop(piece) }
  }
  const keys = useRef(onKey)
  keys.current = onKey
  useEffect(() => {
    const f = (e: KeyboardEvent): void => keys.current(e)
    window.addEventListener('keydown', f, true)
    const before = document.activeElement
    root.current?.focus({ preventScroll: true })
    return () => { window.removeEventListener('keydown', f, true); if (before instanceof HTMLElement) before.focus({ preventScroll: true }) }
  }, [])

  /* ── painel ── */
  const list = [...face.pieces].reverse()
  const back = face.scene === 'imagem' ? null : sceneSrc(face.scene, 't')
  const starters = STARTERS.filter((s) => !s.knight || knight)
  const begins = (make: () => CardFree): void => { edit(() => ({ ...make(), platinum: free.platinum, game: free.game })); setPicked(null); wobble() }

  const overlay = !viewing && (
    <>
      {guides.x !== null && <span className="cs-guide" style={{ left: guides.x, top: -20, bottom: -20, width: 1 }} />}
      {guides.y !== null && <span className="cs-guide" style={{ top: guides.y, left: -20, right: -20, height: 1 }} />}
      {box && piece && !piece.hide && <div className="cs-sel" data-testid="selecao" style={box}><i className="cs-turn" data-handle="turn" style={{ scale: 1 / scale }} /><i className="cs-size" data-handle="size" style={{ scale: 1 / scale }} /></div>}
    </>
  )

  const content = (
    <ThemeContext.Provider value={t}>
      <CardImagesContext.Provider value={images}>
        <style>{FREE_CARD_CSS + CSS}</style>
        <div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Editar o cartão" data-testid="cartao-editor"
          style={{ position: 'fixed', left: 0, right: 0, bottom: 0, top: TITLE_BAR_HEIGHT, zIndex: 70, outline: 'none', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) clamp(320px, 34vw, 420px)', background: '#0B0A0E', color: t.text, colorScheme: 'dark' }}>
          <div style={{ position: 'relative', minWidth: 0, minHeight: 0, display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr) auto', overflow: 'hidden', isolation: 'isolate' }}>
            {back && <img src={back} alt="" aria-hidden="true" style={{ position: 'absolute', inset: -60, width: 'calc(100% + 120px)', height: 'calc(100% + 120px)', objectFit: 'cover', filter: 'blur(38px) brightness(.4)', zIndex: -1 }} />}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', padding: '14px 12px 0' }}>
              <Btn on={side === 'front'} onClick={() => turn('front')}>Frente</Btn>
              <Btn on={side === 'back'} onClick={() => turn('back')}>Verso</Btn>
              <span aria-hidden="true" style={{ width: 8 }} />
              <Btn on={viewing} onClick={() => { setViewing((v) => !v); setPicked(null) }}>Como o amigo vê</Btn>
            </div>
            <div ref={stage} className="cs-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} style={{ display: 'grid', placeItems: 'center', minHeight: 0 }}>
              <div style={{ width: CARD_W, height: CARD_H, transform: `translateY(${((room.top - room.bottom) / 2) * scale}px) scale(${scale})` }}>
                <FreeCard key={viewing ? 'ver' : 'editar'} free={free} data={shown} banner={banner} side={side} editing={!viewing} shake={shake} boxRef={card} overlay={overlay} />
              </div>
            </div>
            <p style={{ margin: 0, minHeight: 20, padding: '0 16px 14px', textAlign: 'center', fontSize: 13, color: '#D8D1DE' }}>{viewing ? 'Passa o rato pelo cartão. O segredo raspa-se.' : 'Arrasta as peças. Os pontos amarelos rodam e mudam o tamanho; as setas acertam ao pormenor.'}</p>
          </div>

          <aside style={{ minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', background: '#18161C', borderLeft: '1px solid rgba(255,255,255,.08)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 16px 10px' }}>
              <h2 style={{ margin: 0, marginRight: 'auto', fontSize: 17, fontWeight: 700 }}>Editar o cartão</h2>
              <Btn onClick={undo} disabled={history.past.length === 0} title="Ctrl+Z">Desfazer</Btn>
              <Btn onClick={redo} disabled={history.next.length === 0} title="Ctrl+Y">Refazer</Btn>
            </div>
            <div role="tablist" aria-label="Partes do editor" style={{ display: 'grid', gridTemplateColumns: `repeat(${TABS.length}, 1fr)`, gap: 4, margin: '0 16px', padding: 3, borderRadius: rad(12), background: 'rgba(0,0,0,.3)' }}>
              {TABS.map((x) => (
                <button key={x.key} type="button" role="tab" aria-selected={tab === x.key} onClick={() => setTab(x.key)}
                  style={{ height: 32, border: 0, borderRadius: rad(8), background: tab === x.key ? '#F3EEF6' : 'transparent', color: tab === x.key ? '#17151B' : t.sub, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{x.name}</button>
              ))}
            </div>
            <div role="tabpanel" className="ag-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 24 }}>
              {tab === 'modelos' && (
                <>
                  <Group title="Ponto de partida" hint="Troca os dois lados. Podes sempre desfazer.">
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      {[{ key: 'atual', name: 'O cartão de agora', how: 'O Clássico, para partires dele', scene: data.custom.scene, figure: '', make: () => fromClassic(data.custom) }, ...starters].map((s) => (
                        <button key={s.key} type="button" onClick={() => begins(s.make)}
                          style={{ padding: 0, overflow: 'hidden', borderRadius: rad(16), border: `1px solid ${t.sep}`, background: '#221F28', color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
                          <StarterArt scene={s.scene} figure={s.figure} banner={banner} />
                          <b style={{ display: 'block', padding: '8px 12px 0', fontSize: 13 }}>{s.name}</b><span style={{ display: 'block', padding: '0 12px 10px', fontSize: 12, color: t.sub }}>{s.how}</span>
                        </button>
                      ))}
                    </div>
                  </Group>
                  <Group title="Como vira">
                    <Row>
                      <Btn on={free.flip === 'lado'} onClick={() => setFree((c) => ({ ...c, flip: 'lado' }))}>De lado</Btn>
                      <Btn on={free.flip === 'cima'} onClick={() => setFree((c) => ({ ...c, flip: 'cima' }))}>Por cima</Btn>
                      <Btn on={free.sway} onClick={() => setFree((c) => ({ ...c, sway: !c.sway }))}>Mexe-se sozinho</Btn>
                    </Row>
                  </Group>
                </>
              )}
              {tab === 'pecas' && (
                <>
                  {piece && !piece.hide
                    ? <Inspector key={`${side}${piece.id}`} piece={piece} free={free} choices={choices} width={() => nodeOf(piece.id)?.offsetWidth ?? 0} set={(patch, tag) => { setPiece(piece.id, patch, tag); if (tag?.startsWith('d')) wobble() }} setFree={setFree} onDrop={() => drop(piece)} onOrder={(n) => order(piece, n)} />
                    : <span style={{ fontSize: 13, color: t.sub }}>Toca numa peça do cartão ou desta lista para a mudares.</span>}
                  <Group title={side === 'front' ? 'Peças da frente' : 'Peças do verso'}>
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
                      {list.map((p) => (
                        <li key={p.id} className="cs-item" style={{ display: 'flex', borderRadius: rad(12), overflow: 'hidden', background: '#221F28', border: `1px solid ${picked === p.id ? MARK : 'transparent'}` }}>
                          <button type="button" aria-pressed={picked === p.id} onClick={() => { if (p.hide) setPiece(p.id, { hide: undefined }); pick(p.id) }}
                            style={{ flex: 1, minWidth: 0, minHeight: 40, padding: '0 12px', border: 0, background: 'none', color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, textAlign: 'left', cursor: 'pointer', opacity: p.hide ? 0.5 : 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{PIECE_NAMES[p.t]}{p.t === 'texto' && p.text ? `: ${p.text}` : ''}</button>
                          <button type="button" aria-label={`${p.hide ? 'Mostrar' : isLoose(p.t) ? 'Tirar' : 'Esconder'} ${PIECE_NAMES[p.t]}`} onClick={() => { if (p.hide) { setPiece(p.id, { hide: undefined }); pick(p.id) } else drop(p) }}
                            style={{ padding: '0 12px', border: 0, background: 'none', color: t.sub, font: 'inherit', fontSize: 12, cursor: 'pointer' }}>{p.hide ? 'Mostrar' : isLoose(p.t) ? 'Tirar' : 'Esconder'}</button>
                        </li>
                      ))}
                    </ul>
                  </Group>
                  <Group title="Juntar">
                    <Row>
                      <Btn onClick={() => add({ t: 'texto', text: 'Escreve aqui' })}>Texto</Btn>
                      <FileButton label="Imagem minha" onFile={(f) => void upload(f, (img) => add({ t: 'st', img, s: 1.3, d: 40 }))} />
                      {(Object.keys(PIECE_NAMES) as PieceKind[]).filter((k) => !isLoose(k) && !face.pieces.some((p) => p.t === k)).map((k) => <Btn key={k} onClick={() => add({ t: k, s: 1, ...(k === 'segredo' ? { text: 'Escreve aqui o teu segredo' } : k === 'assin' ? { strokes: [] } : {}) })}>{PIECE_NAMES[k]}</Btn>)}
                    </Row>
                    <Tiles label="Autocolantes">{STICKER_ART.map((s) => <Tile key={s.key} name={s.name} src={stickerSrc(s.key)} contain on={false} onClick={() => add({ t: 'st', img: s.key, d: 46 })} />)}</Tiles>
                  </Group>
                  <Row><Btn on={snap} onClick={() => setSnap((v) => !v)}>Alinhar sozinho</Btn><span style={{ fontSize: 12, color: t.sub }}>Com Alt, não alinha.</span></Row>
                </>
              )}
              {tab === 'fundo' && (
                <>
                  <Group title="Fundo">
                    <Tiles label="Fundo">
                      <Tile name="O teu banner" src={banner} on={face.scene === 'banner'} onClick={() => { setFace({ scene: 'banner', img: undefined }); wobble() }} />
                      {SCENES.filter((s) => s.key !== NO_SCENE).map((s) => <Tile key={s.key} name={s.name} src={sceneSrc(s.key, 't')} on={face.scene === s.key} onClick={() => { setFace({ scene: s.key, img: undefined }); wobble() }} />)}
                    </Tiles>
                    <Row>
                      <FileButton label="Imagem minha" ariaLabel="Fundo: imagem minha" onFile={(f) => void upload(f, (img) => setFace({ scene: 'imagem', img: img as CardImageKind }))} />
                      <Btn on={face.full} onClick={() => setFace({ full: !face.full, ...(!face.full && face.dark < 40 ? { dark: 65 } : {}) })}>Cartão inteiro</Btn>
                    </Row>
                    <Slider label="Que parte se vê" value={face.at} min={0} max={100} unit="%" onChange={(at) => setFace({ at }, 'at')} />
                    <Slider label="Escurecer" value={face.dark} min={0} max={100} unit="%" onChange={(dark) => setFace({ dark }, 'dark')} />
                  </Group>
                  <Group title="Personagem">
                    <Tiles label="Personagem">
                      <Tile name="Nenhuma" on={!hero} onClick={() => setHero(null)} />
                      {knight && KNIGHT_POSES.map((k) => <ImageTile key={k.key} image={k.key} name={k.name} on={hero?.img === k.key} onClick={() => setHero(k.key)} />)}
                      {FIGURES.map((f) => <ImageTile key={f.key} image={f.key} name={f.name} on={hero?.img === f.key} onClick={() => setHero(f.key)} />)}
                    </Tiles>
                    <Row>
                      <FileButton label="Imagem minha" ariaLabel="Personagem: imagem minha" onFile={(f) => void upload(f, setHero)} />
                      {hero && <Btn on={!!hero.out} onClick={() => setPiece(hero.id, { out: hero.out ? undefined : true })}>Sai do cartão</Btn>}
                      {hero && <Btn on={!!hero.fade} onClick={() => setPiece(hero.id, { fade: hero.fade ? undefined : true })}>Bordas esbatidas</Btn>}
                    </Row>
                  </Group>
                  <Group title="No ar"><Row>{PARTICLES.map((p) => <Btn key={p.key} on={face.air === p.key} onClick={() => setFace({ air: p.key as ParticleKey })}>{p.key === 'nenhuma' ? 'Nada' : p.name}</Btn>)}</Row></Group>
                  <Group title="À frente de tudo">
                    <Tiles label="À frente de tudo"><Tile name="Nada" on={!face.front} onClick={() => setFace({ front: '' })} />{FRONTS.map((f) => <Tile key={f.key} name={f.name} src={softSrc(f.key)} on={face.front === f.key} onClick={() => { setFace({ front: f.key }); wobble() }} />)}</Tiles>
                  </Group>
                  <Group title="Moldura" hint="A mesma nos dois lados, e também no cartão Clássico.">
                    <Tiles label="Moldura">{CARD_FRAMES.map((f) => <Tile key={f.key} name={f.name} src={f.key === 'nenhuma' ? null : frameArt('cartao', f.key)} contain={f.key !== 'nenhuma'} on={free.frame === f.key} onClick={() => { edit((d) => ({ ...d, frame: f.key })); wobble() }} />)}</Tiles>
                  </Group>
                </>
              )}
              {tab === 'camadas' && (
                <Group title="Profundidade" hint="Quanto maior o número, mais essa camada se mexe quando passas o rato.">
                  <Slider label="Força de tudo" value={free.force} min={0} max={200} unit="%" onChange={(force) => { setFree((c) => ({ ...c, force }), 'force'); wobble() }} />
                  <Slider label="Fundo" value={face.depth} min={0} max={80} unit="" onChange={(depth) => { setFace({ depth }, 'depth'); wobble() }} />
                  {hero && <Slider label="Personagem" value={hero.d} min={0} max={90} unit="" onChange={(d) => { setPiece(hero.id, { d }, 'heroi'); wobble() }} />}
                  <Slider label="Peças" value={Math.max(0, ...face.pieces.filter((p) => p.t !== 'per').map((p) => p.d))} min={0} max={90} unit="" onChange={(d) => { setFace((x) => ({ ...x, pieces: x.pieces.map((p) => (p.t === 'per' ? p : { ...p, d })) }), 'pecas'); wobble() }} />
                  {face.front && <Slider label="Frente" value={face.frontDepth} min={0} max={110} unit="" onChange={(frontDepth) => { setFace({ frontDepth }, 'frontDepth'); wobble() }} />}
                  {calm() && <span style={{ fontSize: 12, color: t.sub }}>Tens “reduzir movimento” ligado no sistema, por isso aqui o cartão fica parado.</span>}
                </Group>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 16px 16px', borderTop: '1px solid rgba(255,255,255,.1)' }}>
              {note && <p role="alert" style={{ margin: 0, fontSize: 13, color: '#FFB59C' }}>{note}</p>}
              {leaving ? (
                <div role="group" aria-label="Sair sem guardar?" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontSize: 13, marginRight: 'auto' }}>Sair sem guardar?</span>
                  <Btn onClick={onClose}>Sair sem guardar</Btn><Btn onClick={() => setLeaving(false)}>Continuar</Btn>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 8 }}>
                  <Btn onClick={leave} disabled={saving}>Cancelar</Btn>
                  <button type="button" disabled={saving} onClick={() => void save()} style={{ ...button, marginLeft: 'auto', minHeight: 40, padding: '0 22px', border: 0, background: MARK, color: '#1B1510', fontWeight: 700, opacity: saving ? 0.6 : 1 }}>{saving ? 'A guardar…' : 'Guardar'}</button>
                </div>
              )}
            </div>
          </aside>
        </div>
      </CardImagesContext.Provider>
    </ThemeContext.Provider>
  )
  return createPortal(content, document.querySelector('.ag-root') ?? document.body)
}
const CSS_ID = (id: string): string => id.replace(/[^a-z0-9]/g, '')

function StarterArt({ scene, figure, banner }: { scene: string; figure: string; banner: string | null }): JSX.Element {
  const src = useCardImage(figure || undefined)
  const art = sceneSrc(scene, 't') ?? banner
  return (
    <span aria-hidden="true" style={{ position: 'relative', display: 'block', height: 96, overflow: 'hidden', background: sceneOf(scene)?.colors.cd ?? '#2A2E38' }}>
      {art && <img src={art} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
      {src && <img src={src} alt="" style={{ position: 'absolute', left: '50%', bottom: -30, height: 124, translate: '-50% 0' }} />}
    </span>
  )
}

/* ───────────── a peça escolhida ───────────── */

function Inspector({ piece: p, free, choices, width, set, setFree, onDrop, onOrder }: {
  piece: CardPiece; free: CardFree; choices: CardChoices | null; /** largura da peça sem a escala */ width: () => number
  set: (patch: Partial<CardPiece> | ((p: CardPiece) => CardPiece), tag?: string) => void
  setFree: (f: (c: CardFree) => CardFree, tag?: string) => void
  onDrop: () => void; onOrder: (step: 1 | -1) => void
}): JSX.Element {
  const flip = (k: 'plate' | 'col' | 'big' | 'out' | 'fade'): void => set({ [k]: p[k] ? undefined : true })
  const field: CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '8px 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: '#131217', color: t.text, font: 'inherit', fontSize: 14 }
  const games = p.t === 'platina' ? choices?.platinums : p.t === 'jogo' ? choices?.games : undefined
  const chosen = p.t === 'platina' ? 'platinum' : 'game'
  return (
    <section aria-label={PIECE_NAMES[p.t]} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14, borderRadius: rad(16), background: '#221F28' }}>
      <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>{PIECE_NAMES[p.t]}</h3>
      {(p.t === 'texto' || p.t === 'segredo') && (
        <label style={{ display: 'grid', gap: 5, fontSize: 12, color: t.sub }}>{p.t === 'texto' ? 'Texto' : 'O segredo (o amigo raspa para o ver)'}
          <textarea rows={2} maxLength={MAX_PIECE_TEXT} value={p.text ?? ''} onChange={(e) => set({ text: cleanPieceText(e.target.value) }, `texto${p.id}`)} style={{ ...field, resize: 'vertical' }} />
        </label>
      )}
      {games && (
        <label style={{ display: 'grid', gap: 5, fontSize: 12, color: t.sub }}>{p.t === 'platina' ? 'Que platina' : 'Que jogo'}
          <select value={free[chosen] ?? ''} onChange={(e) => { const id = Number(e.target.value) || null; setFree((c) => ({ ...c, [chosen]: id })) }} style={field}>
            <option value="">{p.t === 'platina' ? 'A mais difícil' : 'O favorito do perfil'}</option>
            {games.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      )}
      {(p.t === 'nome' || p.t === 'texto') && (
        <Row>{NAME_FONTS.map((f) => <Btn key={f.key} on={p.font === f.key} onClick={() => set({ font: p.font === f.key ? undefined : f.key })} style={NAME_STYLE[f.key]}>{f.name}</Btn>)}</Row>
      )}
      {['nome', 'texto', 'titulo', 'nivel', 'estado', 'assin'].includes(p.t) && (
        <div role="group" aria-label="Cor" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Dot name="A cor do cartão" on={!p.color} background="conic-gradient(#FF7A6B,#FFD27A,#8BE0A4,#8FD4F5,#B79BFF,#FF7A6B)" onClick={() => set({ color: undefined })} />
          {COLORS.map((c) => <Dot key={c} name={`Cor ${c}`} on={p.color === c} background={c} onClick={() => set({ color: c })} />)}
          <label title="Outra cor" style={{ position: 'relative', width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center', border: `1px dashed ${t.sub}`, boxSizing: 'border-box', cursor: 'pointer' }}>+
            <input type="color" aria-label="Outra cor" value={p.color ?? '#FFFFFF'} onChange={(e) => set({ color: e.target.value.toUpperCase() }, `cor${p.id}`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
          </label>
        </div>
      )}
      {p.t === 'foto' && (
        <Row>
          <Btn on={!p.shape} onClick={() => set({ shape: undefined })}>Como no perfil</Btn>
          <Btn on={p.shape === 'quadrado'} onClick={() => set({ shape: 'quadrado' })}>Quadrado</Btn>
          {SHAPES.map((s) => <Btn key={s.key} on={p.shape === s.key} onClick={() => set({ shape: s.key })}>{s.name}</Btn>)}
        </Row>
      )}
      {p.t === 'assin' && <SignPad value={p.strokes ?? []} color={p.color ?? '#FFFFFF'} onChange={(strokes) => set({ strokes })} />}
      <Slider label="Tamanho" value={Math.round(p.s * 100)} min={MIN_SCALE * 100} max={MAX_SCALE * 100} unit="%" onChange={(v) => set({ s: v / 100 }, `s${p.id}`)} />
      <Slider label="Rodar" value={Math.round(p.r)} min={-180} max={180} unit="°" onChange={(r) => set({ r }, `r${p.id}`)} />
      <Slider label="Profundidade" value={p.d} min={0} max={90} unit="" onChange={(d) => set({ d }, `d${p.id}`)} />
      <Slider label="Opacidade" value={p.o ?? 100} min={10} max={100} unit="%" onChange={(o) => set({ o: o < 100 ? o : undefined }, `o${p.id}`)} />
      <Row>
        {(p.t === 'nums' || p.t === 'tags') && <Btn on={!!p.col} onClick={() => flip('col')}>Em coluna</Btn>}
        {p.t === 'nums' && <Btn on={!!p.big} onClick={() => flip('big')}>Números grandes</Btn>}
        {!['per', 'st', 'foto', 'segredo', 'assin'].includes(p.t) && <Btn on={!!p.plate} onClick={() => flip('plate')}>Placa por trás</Btn>}
        {p.t === 'per' && <><Btn on={!!p.out} onClick={() => flip('out')}>Sai do cartão</Btn><Btn on={!!p.fade} onClick={() => flip('fade')}>Bordas esbatidas</Btn></>}
        {p.t !== 'per' && <><Btn onClick={() => onOrder(1)}>Para a frente</Btn><Btn onClick={() => onOrder(-1)}>Para trás</Btn></>}
        <Btn onClick={() => set((q) => ({ ...realign(q, 'c', width()), x: CARD_W / 2, r: 0 }))}>Direito e ao centro</Btn>
        <Btn onClick={onDrop}>{isLoose(p.t) ? 'Tirar' : 'Esconder'}</Btn>
      </Row>
    </section>
  )
}
const Dot = ({ name, on, background, onClick }: { name: string; on: boolean; background: string; onClick: () => void }): JSX.Element => (
  <button type="button" aria-label={name} title={name} aria-pressed={on} onClick={onClick} style={{ width: 30, height: 30, padding: 0, borderRadius: '50%', border: 0, background, cursor: 'pointer', boxShadow: on ? `0 0 0 2px #221F28, 0 0 0 4px ${MARK}` : 'inset 0 0 0 1px rgba(255,255,255,.3)' }} />
)
