import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKey, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { PLATE_SIZE } from '../../../shared/cosmetics'
import { usePop } from '../components/motion'
import { glass, rad } from '../glass'
import { useTheme } from '../theme'
import { cutImage, dataUrlOf, fitCrop, placeCrop, sizeOf, type Size } from './corta'

const { width: W, height: H } = PLATE_SIZE
/** abaixo disto a parte escolhida é esticada demais */
const SOFT_BELOW = 560
const zone: CSSProperties = { position: 'absolute', top: 0, bottom: 0, pointerEvents: 'none', display: 'flex', alignItems: 'flex-end', padding: '5px 9px', boxSizing: 'border-box', fontSize: 12, fontWeight: 600, color: '#fff', textShadow: '0 1px 3px #000' }

/** Escolher a parte da imagem (ou do GIF) que fica na lista de amigos. onUse recebe-a já cortada e encolhida. */
export function CropDialog({ file, onUse, onClose }: { file: File; onUse: (cut: Blob) => void; onClose: () => void }): JSX.Element {
  const t = useTheme()
  const pop = usePop()
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)
  const [img, setImg] = useState<(Size & { url: string }) | null>(null)
  const [zoom, setZoom] = useState(1)
  const [at, setAt] = useState({ x: 0.5, y: 0.5 })
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  useEffect(() => {
    dataUrlOf(file).then(async (url) => ({ url, ...(await sizeOf(url)) }))
      .then((x) => { if (live.current) setImg(x) }, () => { if (live.current) setError('Não foi possível abrir esta imagem.') })
  }, [file])
  useEffect(() => {
    // antes dos outros: o Escape da app voltava ao ecrã anterior
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const crop = img && fitCrop(img, zoom, at)
  const moveTo = (x: number, y: number): void => { if (img && crop) setAt(placeCrop(img, crop, x, y)) }
  const down = (e: PointerEvent<HTMLDivElement>): void => {
    if (!crop || busy !== null) return
    drag.current = { px: e.clientX, py: e.clientY, x: crop.x, y: crop.y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    const wide = frame.current?.clientWidth
    if (!d || !crop || !wide) return
    const k = crop.w / wide
    moveTo(d.x - (e.clientX - d.px) * k, d.y - (e.clientY - d.py) * k)
  }
  const up = (): void => { drag.current = null }
  const keys = (e: ReactKey): void => {
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] ?? [0, 0]
    if (!crop || busy !== null || (!dx && !dy)) return
    e.preventDefault()
    moveTo(crop.x + dx * crop.w * 0.02, crop.y + dy * crop.h * 0.1)
  }
  const zoomTo = (z: number): void => {
    if (!img || !crop) return
    // aproxima para o meio do que está à vista
    const next = fitCrop(img, z, at)
    setZoom(z)
    setAt(placeCrop(img, next, crop.x + (crop.w - next.w) / 2, crop.y + (crop.h - next.h) / 2))
  }
  const use = (): void => {
    if (!crop) return
    setError(null)
    setBusy(0)
    cutImage(file, crop, (n) => { if (live.current) setBusy(n) }).then(
      (cut) => { if (live.current) onUse(cut) },
      (e: unknown) => { if (live.current) { setBusy(null); setError(e instanceof Error && e.message ? e.message : 'Não foi possível cortar esta imagem.') } }
    )
  }

  const button: CSSProperties = { height: 36, padding: '0 16px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }
  const ready = img !== null && busy === null
  return createPortal(
    <div
      className="ag-scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.45)' }}
    >
      <div
        className="ag-pane" ref={pop} role="dialog" aria-modal="true" aria-label="Cortar a imagem"
        style={{ ...glass(t, true), width: 760, maxWidth: 'calc(100vw - 48px)', boxSizing: 'border-box', padding: 22, borderRadius: rad(20), display: 'flex', flexDirection: 'column', gap: 16, color: t.text, ['--pf-acc' as string]: t.accentText }}
      >
        <div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>Escolhe a parte que fica</div>
          <div style={{ marginTop: 4, fontSize: 13, color: t.sub }}>
            {!img || !crop ? 'A abrir a imagem…'
              : img.w === W && img.h === H ? 'Tem a medida certa, não é preciso cortar nada.'
                : `A tua imagem tem ${img.w} × ${img.h} px. Arrasta-a para acertar.${crop.w < SOFT_BELOW ? ' Assim tão perto vai ficar desfocada.' : ''}`}
          </div>
        </div>
        <div
          ref={frame} tabIndex={0} role="group" aria-label="Parte da imagem que fica: usa as setas para a mover" onKeyDown={keys}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          style={{ position: 'relative', width: '100%', aspectRatio: `${W} / ${H}`, overflow: 'hidden', borderRadius: rad(10), background: '#0B101C', cursor: 'grab', touchAction: 'none' }}
        >
          {img && crop && (
            <img src={img.url} alt="" draggable={false} style={{ position: 'absolute', maxWidth: 'none', width: `${(img.w / crop.w) * 100}%`, height: `${(img.h / crop.h) * 100}%`, left: `${(-crop.x / crop.w) * 100}%`, top: `${(-crop.y / crop.h) * 100}%`, userSelect: 'none' }} />
          )}
          <div aria-hidden="true" style={{ ...zone, left: 0, width: '42%', background: 'linear-gradient(90deg, rgba(10,14,26,.9), rgba(10,14,26,0))' }}>Aqui fica o teu nome</div>
          <div aria-hidden="true" style={{ ...zone, right: 0, width: '17.5%', justifyContent: 'flex-end', borderLeft: '1px dashed rgba(255,255,255,.5)', background: 'rgba(10,14,26,.33)' }}>Botões</div>
        </div>
        {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{error}</p>}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, marginRight: 'auto' }}>
            Aproximar
            <input type="range" className="pf-range" min={1} max={4} step={0.01} value={zoom} disabled={!ready} onChange={(e) => zoomTo(Number(e.target.value))} style={{ width: 180 }} />
          </label>
          <button type="button" onClick={onClose} style={button}>Cancelar</button>
          <button type="button" className="ag-btn" onClick={use} disabled={!ready} style={{ ...button, border: 0, background: t.accentBtn, color: t.onAccent, opacity: ready ? 1 : 0.6, cursor: ready ? 'pointer' : 'default' }}>
            {busy === null ? 'Usar no banner' : `A preparar… ${Math.round(busy * 100)}%`}
          </button>
        </div>
      </div>
    </div>,
    // fora do painel do editor, que prendia a janela lá dentro, mas ainda com a letra e o tema da app
    document.querySelector('.ag-root') ?? document.body
  )
}
