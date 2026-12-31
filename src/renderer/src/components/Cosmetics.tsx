import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  NO_SCENE, SHAPE_CLIP, sceneOf, secretSet, tintOf, type ArtColors, type NameFxKey, type ParticleKey, type ShapeKey, type TintKey
} from '../../../shared/cosmetics'
import type { BannerView, FriendLook, SecretInfo } from '../../../shared/api'
import type { ProfileCustom } from '../../../shared/profileCustom'
import { outlineSrc, sceneSrc, softSrc, useSecret } from '../cosmeticArt'
import { bannerSrc } from '../look'
import { useTheme } from '../theme'
import { calm, useWindowVisible } from './motion'
import { Particles, particlesOf } from './Particles'

/** De quem é o perfil à vista (id do Discord); null é o meu. Os conjuntos com código pedem-se em nome dessa pessoa. */
export const ArtOwner = createContext<string | null>(null)

export const COSMETICS_CSS = `
.cx-scene{position:absolute;left:-4%;top:-4%;width:108%;height:108%;object-fit:cover;pointer-events:none;transform:translate(calc(var(--mx,0)*-46px),calc(var(--my,0)*-22px));transition:transform .25s ease-out}
.cx-n{position:relative;display:inline-block}
.cx-n-cromado{background:linear-gradient(#FDFEFF 8%,#9FB4D2 42%,#5E7190 50%,#D8E2F0 56%,#fff 90%);-webkit-background-clip:text;background-clip:text;color:transparent!important}
@scope ([data-theme]) to ([data-theme]){:scope[data-theme=light] .cx-n-cromado{background-image:linear-gradient(#4A5C7C 8%,#22304A 42%,#6E83A6 50%,#33435F 56%,#1B2536 90%)}}
.cx-n-contorno{color:transparent!important;-webkit-text-stroke:max(1.4px,.045em) var(--acc)}
.cx-n-sombra{text-shadow:.03em .03em 0 var(--ac2),.06em .06em 0 var(--ac2),.09em .09em 0 var(--ac2),.12em .12em 0 var(--ac2)}
.cx-n-lava{background:linear-gradient(100deg,#FFE27A,#FF7A1F 25%,#D3121F 45%,#FF7A1F 65%,#FFE27A) 0 0/300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent!important;animation:cxLava 6s linear infinite}
@keyframes cxLava{to{background-position:-300% 0}}
.cx-n-cortado{color:transparent!important}
.cx-n-cortado::before,.cx-n-cortado::after{content:attr(data-n);position:absolute;left:0;top:0;width:100%}
.cx-n-cortado::before{color:var(--nm);clip-path:polygon(0 0,100% 0,100% 38%,0 58%);transform:translate(-.08em,-.05em)}
.cx-n-cortado::after{color:var(--acc);clip-path:polygon(0 62%,100% 42%,100% 100%,0 100%);transform:translate(.08em,.05em)}
.cx-line{position:absolute;pointer-events:none;z-index:3;border:0 solid transparent}
.cx-crest{position:absolute;left:50%;top:-46px;transform:translateX(-50%);pointer-events:none;z-index:4}
.cx-rain{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3;container-type:size}
.cx-rain i{position:absolute;top:-46px;background:center/contain no-repeat;animation:cxFall linear infinite}
@keyframes cxFall{to{transform:translate(18px,calc(100cqh + 96px)) rotate(300deg)}}
.cx-soft{position:absolute;inset:-20px;z-index:3;pointer-events:none;-webkit-mask:linear-gradient(90deg,transparent,#000 22px calc(100% - 22px),transparent),linear-gradient(transparent,#000 22px calc(100% - 22px),transparent);-webkit-mask-composite:source-in;mask:linear-gradient(90deg,transparent,#000 22px calc(100% - 22px),transparent),linear-gradient(transparent,#000 22px calc(100% - 22px),transparent);mask-composite:intersect}
.cx-soft i{position:absolute;top:0;bottom:0;left:0;height:100%;aspect-ratio:.957;max-width:50%;background:left/auto 100% no-repeat;-webkit-mask:linear-gradient(90deg,#000 68%,transparent);mask:linear-gradient(90deg,#000 68%,transparent);transform-origin:0 50%}
.cx-soft i+i{left:auto;right:0;background-position:right;-webkit-mask:linear-gradient(270deg,#000 68%,transparent);mask:linear-gradient(270deg,#000 68%,transparent);transform-origin:100% 50%}
.cx-soft[data-moves="1"] i{animation:cxBreathe 6s ease-in-out infinite alternate}
.cx-soft[data-moves="1"] i+i{animation-delay:-2.4s}
@keyframes cxBreathe{from{transform:scale(1);opacity:.86}to{transform:scale(1.035);opacity:1}}
.cx-soft[data-moves="1"][data-outline=arcos] i{animation:cxArcs 2.6s steps(1) infinite}
@keyframes cxArcs{0%,100%{opacity:.6}8%{opacity:1}12%{opacity:.5}30%{opacity:.75}62%{opacity:.95}66%{opacity:.55}70%{opacity:.85}}
.cx-soft[data-moves="1"][data-outline=chamas] i{animation:cxFlames 1.1s ease-in-out infinite alternate;transform-origin:50% 100%}
@keyframes cxFlames{from{transform:skewX(-1.4deg) scaleY(.97);opacity:.88}to{transform:skewX(1.4deg) scaleY(1.04);opacity:1}}
.cx-out .pf-headbox{padding:24px}
.cx-out .pf-medals{right:42px;top:40px}
.cx-out .pf-headbox[data-h=faixa] .pf-medals{bottom:32px}
.cx-softly{isolation:isolate}
.cx-softly .pf-headbox{isolation:auto;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
.cx-softly:has(>.pf-headbox[style*=backdrop])::before{content:"";position:absolute;inset:0;border-radius:calc(20px * var(--ag-r,1));-webkit-backdrop-filter:blur(30px) saturate(175%);backdrop-filter:blur(30px) saturate(175%)}
.cx-softly .pf-id{padding:0 22px 20px}
.cx-softly .pf-sheet{margin-right:44px}
.cx-softly .pf-xp>span{color:var(--nm)!important;text-shadow:0 0 3px var(--pf-halo),0 0 9px var(--pf-halo),0 0 9px var(--pf-halo)}
@media (prefers-reduced-motion: reduce){.cx-scene{transition:none;transform:none}.cx-n-lava{animation:none}.cx-rain{display:none}}
`

/* ───────────── pausa ───────────── */

let gameOpen = false
const listeners = new Set<() => void>()
/** Com um jogo aberto e à frente, os banners e os efeitos param para não lhe tirar nada. */
export function setGameOpen(on: boolean): void {
  if (gameOpen === on) return
  gameOpen = on
  listeners.forEach((f) => f())
}
/**
 * Verdadeiro quando se pode animar: janela à vista e sem "reduzir movimento". Com um jogo aberto, só enquanto se
 * está a usar o Ourox: um launcher que fica aberto atrás também conta como jogo e parava tudo sem se perceber porquê.
 */
export function useMotion(): boolean {
  const visible = useWindowVisible()
  const [, redraw] = useState(0)
  useEffect(() => {
    const f = (): void => redraw((n) => n + 1)
    // sem jogo aberto, mudar de janela não muda nada
    const turn = (): void => { if (gameOpen) f() }
    listeners.add(f)
    window.addEventListener('focus', turn)
    window.addEventListener('blur', turn)
    return () => {
      listeners.delete(f)
      window.removeEventListener('focus', turn)
      window.removeEventListener('blur', turn)
    }
  }, [])
  return visible && (!gameOpen || document.hasFocus()) && !calm()
}

/* ───────────── cores ───────────── */

/** As cores da arte: a "Cor da arte", senão as do banner desenhado, senão as do tema. */
export function useArtColors(c: Pick<ProfileCustom, 'tint' | 'scene'>): ArtColors {
  const t = useTheme()
  const secret = useSecret(c.scene, useContext(ArtOwner))
  return tintOf(c.tint).colors ?? secret?.set.colors ?? sceneOf(c.scene)?.colors ?? { acc: t.accentText, ac2: t.accentBtn, cd: t.surface, fd: t.bg }
}
export const colorVars = (k: ArtColors, text: string, dark = true): CSSProperties => ({
  // sobre painéis claros o destaque escurece, para se ler
  ['--acc' as string]: dark ? k.acc : `color-mix(in srgb, ${k.acc} 45%, #1E2128)`, ['--ac2' as string]: k.ac2, ['--nm' as string]: text
})
export const tinted = (tint: TintKey, more = ''): string | undefined => [tintOf(tint).filter, more].filter(Boolean).join(' ') || undefined

/* ───────────── banner desenhado ───────────── */

/** A imagem parada do banner que se vê: o desenhado, a do jogador ou a pré-definida; null nos gradientes. */
export function useBannerArt(banner: BannerView | null, c: Pick<ProfileCustom, 'scene'> | null): string | null {
  const secret = useSecret(c?.scene ?? NO_SCENE, useContext(ArtOwner))
  if (c && c.scene !== NO_SCENE) {
    const src = secretSet(c.scene) ? secret?.art.parado : sceneSrc(c.scene, 'b')
    if (src) return src
  }
  if (!banner) return null
  return banner.kind === 'file' ? banner.url : bannerSrc(banner.key) ?? null
}

/** O banner desenhado que enche a caixa de fora; quem o mostra dá as variáveis --mx e --my (-0,5 a 0,5) para fugir do rato. */
export function SceneArt({ custom: c, still = false }: { custom: Pick<ProfileCustom, 'scene' | 'sceneMoves' | 'tint' | 'bannerY'>; still?: boolean }): JSX.Element | null {
  const moves = useMotion() && c.sceneMoves && !still
  const secret = useSecret(c.scene, useContext(ArtOwner))
  if (c.scene === NO_SCENE) return null
  const src = secretSet(c.scene) ? (moves ? secret?.art.cena ?? secret?.art.parado : secret?.art.parado) : sceneSrc(c.scene, moves ? 'a' : 'b')
  if (!src) return null
  return <img data-testid="cena" data-scene={c.scene} data-moves={moves ? '1' : '0'} className="cx-scene" src={src} alt="" draggable={false} style={{ objectPosition: `center ${c.bannerY}%`, filter: tinted(c.tint) }} />
}

/** Dá --mx e --my ao elemento, conforme o sítio do rato (de -0,5 a 0,5). */
export const followMouse = {
  onPointerMove: (e: React.PointerEvent<HTMLElement>): void => {
    if (e.pointerType === 'touch' || calm()) return
    const b = e.currentTarget.getBoundingClientRect()
    if (b.width === 0 || b.height === 0) return
    const at = (v: number): string => Math.max(-0.5, Math.min(0.5, v)).toFixed(3)
    e.currentTarget.style.setProperty('--mx', at((e.clientX - b.left) / b.width - 0.5))
    e.currentTarget.style.setProperty('--my', at((e.clientY - b.top) / b.height - 0.5))
  },
  onPointerLeave: (e: React.PointerEvent<HTMLElement>): void => {
    e.currentTarget.style.setProperty('--mx', '0')
    e.currentTarget.style.setProperty('--my', '0')
  }
}

/* ───────────── foto e nome ───────────── */

export const clipOf = (shape: ShapeKey): CSSProperties => (SHAPE_CLIP[shape] ? { clipPath: SHAPE_CLIP[shape] as string, borderRadius: 0 } : {})

/** O nome com o efeito escolhido; as cores vêm de colorVars num elemento de fora. */
export function NameText({ fx, children }: { fx: NameFxKey; children: string }): JSX.Element {
  if (fx === 'simples') return <>{children}</>
  return <span className={`cx-n cx-n-${fx}`} data-n={children}>{children}</span>
}

/* ───────────── moldura do perfil ───────────── */

/** crest: largura do enfeite do topo (moldura/<chave>-topo.webp) */
interface Line { slice: string; width: string; inset: number; repeat: 'round' | 'stretch'; crest?: number | null }
const wide = (slice: string, width: string): Line => ({ slice, width, inset: 22, repeat: 'stretch' })
const LINES: Record<string, Line> = {
  hera: wide('104 130', '104px 130px'),
  corrente: { slice: '88 78', width: '88px 78px', inset: 22, repeat: 'round' },
  talha: wide('100 132', '100px 132px'),
  lava: wide('104 134', '104px 134px'),
  neon: wide('118 128', '118px 128px'),
  gelo: wide('112 122', '112px 122px'),
  ossos: wide('118 150', '118px 150px'),
  pixel: wide('94 106', '94px 106px'),
  eclipse: { slice: '112', width: '78px', inset: 24, repeat: 'round' },
  caveiras: { slice: '112', width: '78px', inset: 22, repeat: 'round' },
  gotica: { slice: '162 146 165', width: '116px 105px 118px', inset: 34, repeat: 'round', crest: 150 }
}

function lineOf(key: string, secret: SecretInfo | null): (Line & { src: string }) | null {
  const line = secretSet(key) ? secret?.set.frame : LINES[key]
  const src = secretSet(key) ? secret?.art.moldura : outlineSrc(key)
  return line && src ? { ...line, src } : null
}

/** Moldura à volta de um painel, com o espaço de que precisa para não tapar os vizinhos. */
export function Outlined({ outline, tint, force = 100, children }: { outline: string; tint: TintKey; /** força das que se desfazem, em percentagem */ force?: number; children: ReactNode }): JSX.Element {
  const secret = useSecret(outline, useContext(ArtOwner))
  const moves = useMotion()
  const soft = softSrc(outline)
  if (soft) {
    const half: CSSProperties = { backgroundImage: `url(${JSON.stringify(soft)})` }
    return (
      <div data-testid="moldura" data-outline={outline} className="cx-softly" style={{ position: 'relative', margin: '14px 14px 10px' }}>
        {children}
        <div className="cx-soft" aria-hidden="true" data-outline={outline} data-moves={moves ? '1' : undefined} style={{ opacity: force / 100, filter: tinted(tint) }}><i style={half} /><i style={half} /></div>
      </div>
    )
  }
  const l = lineOf(outline, secret)
  if (!l) return <>{children}</>
  const { crest } = l
  const top = secretSet(outline) ? secret?.art.enfeite : outlineSrc(`${outline}-topo`)
  return (
    <div data-testid="moldura" data-outline={outline} className="cx-out" style={{ position: 'relative', margin: `${l.inset + (crest ? 18 : 0)}px ${l.inset}px ${l.inset}px` }}>
      {children}
      <div className="cx-line" aria-hidden="true" style={{ inset: -l.inset, borderWidth: l.width, borderImage: `url(${JSON.stringify(l.src)}) ${l.slice} / ${l.width} ${l.repeat}`, filter: tinted(tint) }} />
      {crest && top && <img className="cx-crest" src={top} alt="" width={crest} style={{ filter: tinted(tint) }} />}
    </div>
  )
}

/* ───────────── cartão ───────────── */

const GOLDEN = 0.6180339
const DROPS = 13
/** O desenho de um tema com código, a cair por cima do painel. */
function SecretRain({ fx, tint }: { fx: string; tint: TintKey }): JSX.Element | null {
  const src = useSecret(fx, useContext(ArtOwner))?.art.efeito
  if (!src) return null
  const r = (i: number, k: number): number => ((i + 1) * k * GOLDEN) % 1
  return (
    <div className="cx-rain" data-testid="chuva" data-fx={fx} aria-hidden="true">
      {Array.from({ length: DROPS }, (_, i) => {
        const size = Math.round(24 + r(i, 3) * 15)
        const seconds = 7 + r(i, 5) * 6
        return <i key={i} style={{ left: `${Math.round(((i + r(i, 7)) / DROPS) * 94)}%`, width: size, height: size, backgroundImage: `url(${JSON.stringify(src)})`, filter: tinted(tint, 'brightness(1.7) drop-shadow(0 0 3px var(--acc))'), animationDuration: `${seconds.toFixed(1)}s`, animationDelay: `-${(r(i, 11) * seconds).toFixed(1)}s` }} />
      })}
    </div>
  )
}

type ParticleCustom = Pick<ProfileCustom, 'particles' | 'particlesAt' | 'particlesTint' | 'particlesAmount' | 'particlesSpeed' | 'tint' | 'scene'>
/** As partículas escolhidas, por cima do cartão ou do cabeçalho; paradas não se mostram. */
export function ParticleLayer({ custom: c, where, replay }: { custom: ParticleCustom; where: 'cartao' | 'cabecalho'; replay?: number }): JSX.Element | null {
  const moves = useMotion()
  const colors = useArtColors(c)
  const kind = particlesOf(c, where)
  if (!kind || !moves) return null
  if (secretSet(kind)) return <SecretRain fx={kind} tint={c.tint} />
  return <Particles kind={kind as Exclude<ParticleKey, 'nenhuma'>} where={where} color={c.particlesTint === 'tema' ? colors.acc : null} amount={c.particlesAmount} speed={c.particlesSpeed} replay={replay} />
}
