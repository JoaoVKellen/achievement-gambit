import { SHAPE_CLIP, type ShapeKey } from '../../../shared/cosmetics'
import type { AvatarFrame, BannerEffect } from '../../../shared/profileCustom'

/** Efeitos do perfil: o que cai no banner e o que anda à volta da foto. Só CSS, para não pesar. */

export const EFFECTS_CSS = `
.pfx{position:absolute;inset:0;overflow:hidden;pointer-events:none;container-type:size}
.pfx i{position:absolute;display:block;width:var(--s);height:var(--s);left:var(--x)}
.pfx-neve i{top:-8px;border-radius:50%;background:#fff;opacity:.9;animation:pfxNeve linear infinite}
@keyframes pfxNeve{to{transform:translate(26px,calc(100cqh + 20px))}}
.pfx-brasas i{bottom:-8px;border-radius:50%;background:#FFB443;box-shadow:0 0 8px 2px #FF6A2B;animation:pfxBrasas linear infinite}
@keyframes pfxBrasas{to{transform:translate(-22px,calc(-100cqh - 20px));opacity:0}}
.pfx-estrelas i{top:var(--y);border-radius:50%;background:#fff;box-shadow:0 0 6px 1px #BFD0FF;animation:pfxEstrelas ease-in-out infinite alternate}
@keyframes pfxEstrelas{from{opacity:.05}to{opacity:1}}
.pfx-chuva i{top:-30px;width:1px;height:22px;background:linear-gradient(transparent,#CFE3FF);animation:pfxChuva linear infinite}
@keyframes pfxChuva{to{transform:translate(-30px,calc(100cqh + 50px))}}
.pfx-ouro i{top:-10px;background:linear-gradient(135deg,#FFF7DA,#D9A845);animation:pfxOuro linear infinite}
@keyframes pfxOuro{to{transform:translateY(calc(100cqh + 20px)) rotate(540deg)}}
.pfx i{animation-duration:var(--d);animation-delay:var(--o)}
.pf-orb{position:absolute;inset:-7%;border-radius:50%;animation:pf-spin var(--d) linear infinite}
.pf-orb::before{content:"";position:absolute;left:50%;top:0;width:var(--s);height:var(--s);margin-left:calc(var(--s)/-2);border-radius:50%;background:radial-gradient(circle,#fff 0 35%,var(--c) 60%);box-shadow:0 0 8px var(--c)}
@media (prefers-reduced-motion: reduce){.pfx i{animation:none;top:var(--y);bottom:auto}.pf-orb{animation:none}}
`

const COUNT: Record<BannerEffect, number> = { nada: 0, neve: 34, estrelas: 44, chuva: 46, brasas: 26, ouro: 26 }
const GOLDEN = 0.6180339

/** Lugar, tamanho e ritmo de cada ponto: espalhados, mas sempre iguais (não saltam ao redesenhar). */
export function particles(fx: BannerEffect): { x: number; y: number; size: number; seconds: number; offset: number }[] {
  return Array.from({ length: COUNT[fx] }, (_, i) => {
    const r = (k: number): number => ((i + 1) * k * GOLDEN) % 1
    const seconds = fx === 'chuva' ? 0.7 + r(5) * 0.5 : fx === 'estrelas' ? 1.2 + r(5) * 2.5 : 4 + r(5) * 5
    return { x: r(1) * 104, y: r(7) * 75, size: fx === 'ouro' ? 4 + r(3) * 5 : 2 + r(3) * 3, seconds, offset: -r(11) * 9 }
  })
}

export function BannerFx({ fx }: { fx: BannerEffect }): JSX.Element | null {
  if (COUNT[fx] === 0) return null
  return (
    <div className={`pfx pfx-${fx}`} data-testid="banner-fx" data-fx={fx} aria-hidden="true">
      {particles(fx).map((p, i) => (
        <i key={i} style={{ ['--x' as string]: `${p.x.toFixed(1)}%`, ['--y' as string]: `${p.y.toFixed(1)}%`, ['--s' as string]: `${p.size.toFixed(1)}px`, ['--d' as string]: `${p.seconds.toFixed(2)}s`, ['--o' as string]: `${p.offset.toFixed(2)}s` }} />
      ))}
    </div>
  )
}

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
