import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  CARD_FX, NO_SCENE, SHAPE_CLIP, sceneOf, secretSet, tintOf, type ArtColors, type CardOverKey, type NameFxKey, type ShapeKey, type TintKey
} from '../../../shared/cosmetics'
import type { BannerView, FriendLook, SecretInfo } from '../../../shared/api'
import type { ProfileCustom } from '../../../shared/profileCustom'
import { fxSrc, outlineSrc, overSrc, sceneSrc, useSecret } from '../cosmeticArt'
import { bannerSrc } from '../look'
import { useTheme } from '../theme'
import { calm, useWindowVisible } from './motion'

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
.cx-rain[data-rises="1"] i{top:auto;bottom:-46px;animation-name:cxRise}
@keyframes cxRise{50%{transform:translate(14px,calc(-50cqh - 48px)) rotate(9deg)}to{transform:translate(-10px,calc(-100cqh - 96px)) rotate(-7deg)}}
.cx-out .pf-headbox{padding:24px}
.cx-over{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:2;opacity:.3;animation:cxSettle 2.2s ease-in-out}
@keyframes cxSettle{0%,62%{opacity:1;z-index:5}100%{opacity:.3;z-index:2}}
.cx-over span,.cx-over img{position:absolute;left:0;bottom:0;width:100%;aspect-ratio:2/3}
.cx-over>div{position:absolute;inset:0;transform:translate(calc(var(--mx,0)*var(--k)*1px),calc(var(--my,0)*var(--k)*1px));transition:transform .2s ease-out}
.cx-over>div>div{position:absolute;inset:0;animation:cxBreathe 5s ease-in-out infinite alternate}
.cx-over span{-webkit-mask:var(--src) 0 0/100% 100% no-repeat;mask:var(--src) 0 0/100% 100% no-repeat;background:var(--dots,#fff)}
@keyframes cxBreathe{from{transform:none}to{transform:translateY(-1.2%) scale(1.012)}}
@media (prefers-reduced-motion: reduce){.cx-scene,.cx-over>div{transition:none;transform:none}.cx-n-lava,.cx-over,.cx-over>div>div{animation:none}.cx-rain{display:none}}
`

/* ───────────── pausa ───────────── */

let gameOpen = false
const listeners = new Set<() => void>()
/** Com um jogo aberto, os banners e os efeitos param para não lhe tirar nada. */
export function setGameOpen(on: boolean): void {
  if (gameOpen === on) return
  gameOpen = on
  listeners.forEach((f) => f())
}
/** Verdadeiro quando se pode animar: janela à vista, sem jogo aberto e sem "reduzir movimento". */
export function useMotion(): boolean {
  const visible = useWindowVisible()
  const [, redraw] = useState(0)
  useEffect(() => {
    const f = (): void => redraw((n) => n + 1)
    listeners.add(f)
    return () => { listeners.delete(f) }
  }, [])
  return visible && !gameOpen && !calm()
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
const tinted = (tint: TintKey, more = ''): string | undefined => [tintOf(tint).filter, more].filter(Boolean).join(' ') || undefined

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
export function Outlined({ outline, tint, children }: { outline: string; tint: TintKey; children: ReactNode }): JSX.Element {
  const secret = useSecret(outline, useContext(ArtOwner))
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
/** O que cai (ou sobe) por cima do cartão. */
export function CardRain({ fx, tint }: { fx: string; tint: TintKey }): JSX.Element | null {
  const secret = useSecret(fx, useContext(ArtOwner))
  const moves = useMotion()
  const src = secretSet(fx) ? secret?.art.efeito : fxSrc(fx)
  if (!src || !moves) return null
  const def = CARD_FX.find((x) => x.key === fx)
  const dark = def?.dark || secretSet(fx) !== null
  const r = (i: number, k: number): number => ((i + 1) * k * GOLDEN) % 1
  return (
    <div className="cx-rain" data-testid="chuva" data-fx={fx} data-rises={def?.rises ? '1' : undefined} aria-hidden="true">
      {Array.from({ length: DROPS }, (_, i) => {
        const size = Math.round((dark ? 24 : 15) + r(i, 3) * 15)
        const seconds = 7 + r(i, 5) * 6
        return <i key={i} style={{ left: `${Math.round(((i + r(i, 7)) / DROPS) * 94)}%`, width: size, height: size, backgroundImage: `url(${JSON.stringify(src)})`, filter: tinted(tint, dark ? 'brightness(1.7) drop-shadow(0 0 3px var(--acc))' : ''), animationDuration: `${seconds.toFixed(1)}s`, animationDelay: `-${(r(i, 11) * seconds).toFixed(1)}s` }} />
      })}
    </div>
  )
}

/** Cada camada mexe-se de forma diferente com o rato (px para cada lado). */
const OVER_LAYERS: Record<Exclude<CardOverKey, 'nenhum'>, { src: string; depth: number; seconds: number }[]> = {
  maos: [{ src: 'maos-cav', depth: -14, seconds: 6 }, { src: 'maos-esq', depth: 10, seconds: 4.2 }, { src: 'maos-dir', depth: 12, seconds: 5.1 }],
  eclipse: [{ src: 'eclipse', depth: -8, seconds: 7 }],
  serpente: [{ src: 'serpente', depth: 9, seconds: 5.5 }],
  gato: [{ src: 'gato', depth: 8, seconds: 4.6 }]
}

/** Desenho em pontos encostado ao vidro do cartão: chega por cima de tudo e depois recua para trás do texto, para se ler. */
export function CardOver({ over, tint }: { over: CardOverKey; tint: TintKey }): JSX.Element | null {
  if (over === 'nenhum') return null
  return (
    <div className="cx-over" data-testid="vidro" data-over={over} aria-hidden="true" style={{ ['--dots' as string]: tintOf(tint).colors?.acc ?? '#fff' }}>
      {OVER_LAYERS[over].map((l) => (
        <div key={l.src} style={{ ['--k' as string]: l.depth }}>
          <div style={{ animationDuration: `${l.seconds}s` }}>
            <img src={overSrc(`${l.src}-fundo`)} alt="" />
            <span style={{ ['--src' as string]: `url(${JSON.stringify(overSrc(l.src))})` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

/* ───────────── lista de amigos ───────────── */

/** O fundo próprio de alguém na lista de amigos; a imagem fica à direita e desaparece antes do nome. */
export function Plate({ look, owner }: { look: Pick<FriendLook, 'plate' | 'scene' | 'tint'>; owner: string | null }): JSX.Element | null {
  const t = useTheme()
  const secret = useSecret(look.scene, owner)
  if (look.plate === 'nenhuma') return null
  const k = tintOf(look.tint).colors ?? secret?.set.colors ?? sceneOf(look.scene)?.colors ?? { acc: t.accentText, ac2: t.accentBtn }
  const box: CSSProperties = { position: 'absolute', inset: '2px 0', borderRadius: 'calc(12px * var(--ag-r,1))', pointerEvents: 'none', overflow: 'hidden' }
  const fade = 'linear-gradient(90deg, transparent 39%, #000 88%)'
  if (look.plate === 'cena') {
    const src = secretSet(look.scene) ? secret?.art.parado : sceneSrc(look.scene, 'b')
    if (!src) return null
    return <span aria-hidden="true" data-testid="placa" data-plate="cena" style={box}><span style={{ position: 'absolute', inset: 0, background: `right 45% / 62% auto no-repeat url(${JSON.stringify(src)})`, filter: tinted(look.tint), opacity: 0.75, WebkitMaskImage: fade, maskImage: fade }} /></span>
  }
  const bg = look.plate === 'riscas'
    ? `repeating-linear-gradient(115deg, ${k.acc}30 0 14px, ${k.ac2}38 14px 28px)`
    : 'linear-gradient(100deg, rgba(148,112,31,.08), rgba(247,215,116,.36) 55%, rgba(148,112,31,.30))'
  return <span aria-hidden="true" data-testid="placa" data-plate={look.plate} style={{ ...box, background: bg, boxShadow: `inset 0 0 0 1px ${look.plate === 'ouro' ? 'rgba(247,215,116,.45)' : `${k.acc}40`}` }} />
}
