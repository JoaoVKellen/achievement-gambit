import { useEffect, useRef, useState } from 'react'
import { calm } from '../../components/motion'

const CELL = 12
/** parte do cartão raspada a partir da qual o resto cai sozinho */
const ENOUGH = 0.5
const SPARKS = ['#FFD27A', '#FF7A6B', '#FFFFFF', '#8FD4F5']

function sparks(box: HTMLElement): void {
  if (calm() || typeof box.animate !== 'function') return
  for (let i = 0; i < 26; i++) {
    const n = document.createElement('i')
    n.style.cssText = `position:absolute;left:50%;top:50%;width:9px;height:9px;border-radius:2px;pointer-events:none;z-index:9;background:${SPARKS[i % 4]}`
    box.append(n)
    const a = (i / 26) * Math.PI * 2, d = 70 + ((i * 37) % 80)
    const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.7
    n.animate([{ transform: 'none' }, { transform: `translate(${x}px,${y}px) rotate(${i * 50}deg)`, offset: 0.5 }, { transform: `translate(${x * 1.1}px,${y + 90}px) rotate(${i * 90}deg)`, opacity: 0 }], { duration: 1100, easing: 'ease-out' }).onfinish = () => n.remove()
  }
}

/** O segredo: tapado com uma camada que se raspa com o rato ou o dedo. Volta a tapar-se cada vez que o cartão abre. */
export function Secret({ text, covered }: { text: string; covered: boolean }): JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const last = useRef<[number, number] | null>(null)
  const cells = useRef(new Set<string>())
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const cv = canvas.current, el = box.current
    let g: CanvasRenderingContext2D | null = null
    try { g = cv?.getContext('2d') ?? null } catch { /* sem canvas */ }
    if (!cv || !el || !g) return
    const w = el.clientWidth, h = el.clientHeight
    cv.width = w * 2
    cv.height = h * 2
    g.scale(2, 2)
    const metal = g.createLinearGradient(0, 0, w, h)
    ;['#8D8794', '#D9D5DF', '#9A94A2', '#E8E4EE', '#87818E'].forEach((c, i) => metal.addColorStop(i / 4, c))
    g.fillStyle = metal
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#3B3642'
    g.font = `700 14px ${getComputedStyle(el).fontFamily}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('Raspa para veres o segredo', w / 2, h / 2)
  }, [covered])
  const finish = (): void => {
    if (open) return
    setOpen(true)
    if (box.current?.parentElement) sparks(box.current.parentElement)
  }
  const scratch = (x: number, y: number): void => {
    const g = canvas.current?.getContext('2d'), from = last.current, el = box.current
    if (!g || !from || !el || open) return
    g.globalCompositeOperation = 'destination-out'
    g.lineWidth = 26
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(...from)
    g.lineTo(x, y)
    g.stroke()
    for (let i = 0; i <= 6; i++) {
      const px = from[0] + ((x - from[0]) * i) / 6, py = from[1] + ((y - from[1]) * i) / 6
      for (const o of [-9, 0, 9]) if (px >= 0 && px < el.clientWidth && py + o >= 0 && py + o < el.clientHeight) cells.current.add(`${Math.floor(px / CELL)},${Math.floor((py + o) / CELL)}`)
    }
    last.current = [x, y]
    if (cells.current.size > (el.clientWidth / CELL) * (el.clientHeight / CELL) * ENOUGH) finish()
  }
  const end = (): void => { last.current = null }
  const hidden = covered && !open
  return (
    <div ref={box} data-secret="" onClick={(e) => { if (covered) e.stopPropagation() }}
      style={{ position: 'relative', width: 240, minHeight: 62, boxSizing: 'border-box', display: 'grid', placeItems: 'center', textAlign: 'center', padding: '10px 14px', borderRadius: 12, background: '#0E0C12', border: '1px dashed rgba(255,255,255,.33)', fontWeight: 700, fontSize: 15, lineHeight: 1.25, overflow: 'hidden', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
      <span aria-hidden={hidden}>{text}</span>
      {covered && (
        <canvas ref={canvas} role="button" tabIndex={hidden ? 0 : -1} aria-label="Raspa para veres o segredo"
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish() } }}
          onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); last.current = [e.nativeEvent.offsetX, e.nativeEvent.offsetY] }}
          onPointerMove={(e) => scratch(e.nativeEvent.offsetX, e.nativeEvent.offsetY)} onPointerUp={end} onPointerCancel={end}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', cursor: 'crosshair', touchAction: 'none', transition: 'opacity .5s', opacity: open ? 0 : 1, pointerEvents: open ? 'none' : undefined }} />
      )}
    </div>
  )
}
