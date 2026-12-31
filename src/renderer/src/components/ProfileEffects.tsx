import { SHAPE_CLIP, type ShapeKey } from '../../../shared/cosmetics'
import type { AvatarFrame } from '../../../shared/profileCustom'

/** O que anda à volta da foto. Só CSS, para não pesar. */

export const EFFECTS_CSS = `
.pf-orb{position:absolute;inset:-7%;border-radius:50%;animation:pf-spin var(--d) linear infinite}
.pf-orb::before{content:"";position:absolute;left:50%;top:0;width:var(--s);height:var(--s);margin-left:calc(var(--s)/-2);border-radius:50%;background:radial-gradient(circle,#fff 0 35%,var(--c) 60%);box-shadow:0 0 8px var(--c)}
@media (prefers-reduced-motion: reduce){.pf-orb{animation:none}}
`

/** O anel da foto, com os satélites (Órbita) ou os chifres (Chifres de ouro). `size` é o lado do anel em px. */
export function FrameRing({ frame, look, size, shape = 'circulo' }: { frame: AvatarFrame; look: { background: string; spin: boolean; seconds?: number }; size: number; shape?: ShapeKey }): JSX.Element {
  const clip = SHAPE_CLIP[shape]
  const ring = <span className={look.spin ? 'pf-spin' : undefined} style={{ position: 'absolute', inset: clip ? '-25%' : 0, borderRadius: '50%', background: look.background, animationDuration: look.seconds ? `${look.seconds}s` : undefined }} />
  const dot = (s: number, seconds: number, c: string, back: boolean): JSX.Element => (
    <span className="pf-orb" style={{ ['--s' as string]: `${Math.max(3, size * s)}px`, ['--d' as string]: `${seconds}s`, ['--c' as string]: c, animationDirection: back ? 'reverse' : undefined }} />
  )
  return (
    <span aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
      {clip ? <span style={{ position: 'absolute', inset: 0, overflow: 'hidden', clipPath: clip }}>{ring}</span> : ring}
      {frame === 'orbita' && <>{dot(0.09, 4, '#8CA9FF', false)}{dot(0.065, 6.5, '#D59BF2', true)}</>}
      {frame === 'chifres' && (
        <svg viewBox="0 0 130 70" style={{ position: 'absolute', left: '-17.7%', top: '-31%', width: '135.4%', height: '73%' }}>
          <defs><linearGradient id="pf-horn" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#FFF3C9" /><stop offset=".5" stopColor="#E2B24E" /><stop offset="1" stopColor="#94701F" /></linearGradient></defs>
          <path d="M46 36C24 38 8 26 12 2C18 16 30 21 52 24Z" fill="url(#pf-horn)" />
          <path d="M46 36C24 38 8 26 12 2C18 16 30 21 52 24Z" fill="url(#pf-horn)" transform="matrix(-1 0 0 1 130 0)" />
        </svg>
      )}
    </span>
  )
}
