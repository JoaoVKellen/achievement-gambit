import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { ArtFrameKey, CardFrameKey, ShapeKey } from '../../../shared/cosmetics'
import { artFrameOf, type AvatarFrame, type ProfileCustom } from '../../../shared/profileCustom'
import { frameArt } from '../cosmeticArt'
import { fitFrame, showFrame, type FrameKind } from '../luz/molduras'
import { useMotion } from './Cosmetics'
import { FrameRing } from './ProfileEffects'

/** As molduras desenhadas são redondas: a foto fica em círculo enquanto se usa uma. */
export const photoShape = (c: Pick<ProfileCustom, 'frame' | 'shape'>): ShapeKey => (artFrameOf(c.frame) ? 'circulo' : c.shape)

function ArtCanvas({ kind, frame, W, H, style }: { kind: FrameKind; frame: ArtFrameKey; W: number; H: number; style?: CSSProperties }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const moves = useMotion()
  const fit = fitFrame(frame, W, H, kind)
  useLayoutEffect(() => (ref.current && W > 0 && H > 0 ? showFrame(ref.current, kind, frame, fitFrame(frame, W, H, kind), moves) : undefined), [kind, frame, W, H, moves])
  return <canvas ref={ref} aria-hidden="true" data-testid={`moldura-${kind}`} data-frame={frame} style={{ position: 'absolute', left: fit.left, top: fit.top, width: fit.width, height: fit.height, maxWidth: 'none', pointerEvents: 'none', ...style }} />
}

/** A moldura da foto: desenhada (por cima da foto) ou em anel (por trás). `size` é o lado, com o anel. */
export function PhotoFrame({ frame, look, size, shape }: { frame: AvatarFrame; look: { background: string; spin: boolean; seconds?: number }; size: number; shape: ShapeKey }): JSX.Element {
  const art = artFrameOf(frame)
  return art ? <ArtCanvas kind="foto" frame={art} W={size} H={size} style={{ zIndex: 1 }} /> : <FrameRing frame={frame} look={look} size={size} shape={shape} />
}

/** A moldura à volta do cartão: mede o elemento onde está e acompanha-o quando ele cresce. */
export function CardFrame({ frame }: { frame: CardFrameKey }): JSX.Element | null {
  const at = useRef<HTMLSpanElement>(null)
  const [size, setSize] = useState({ W: 320, H: 400 })
  useLayoutEffect(() => {
    const box = at.current?.parentElement
    if (!box) return
    const measure = (): void => setSize((s) => (box.offsetWidth === s.W && box.offsetHeight === s.H ? s : { W: box.offsetWidth, H: box.offsetHeight }))
    measure()
    if (typeof ResizeObserver !== 'function') return
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    return () => watch.disconnect()
  }, [frame])
  if (frame === 'nenhuma') return null
  return <span ref={at} className="fc-mold"><ArtCanvas kind="cartao" frame={frame} {...size} /></span>
}

/** A figura parada e pequena, para escolher. */
export function FrameSample({ kind, frame, height }: { kind: FrameKind; frame: ArtFrameKey; height: number }): JSX.Element {
  return <img src={frameArt(kind, frame)} alt="" loading="lazy" style={{ height, width: 'auto', maxWidth: '100%', objectFit: 'contain', display: 'block' }} />
}
