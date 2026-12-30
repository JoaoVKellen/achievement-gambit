import { isScene, type BackdropKey, type SceneKey, type SkinKey } from '../../../shared/appStyle'
import { useMemo } from 'react'
import { useTheme } from '../theme'
import { useMotion } from './Cosmetics'
import { AmbientLayer } from './AmbientLayer'
import { LiveCanvas } from '../cenas/LiveCanvas'
import { bubbles, embers } from '../cenas/agua'
import { rgb } from '../cenas/cor'
import { phosphor } from '../cenas/fosforo'
import { neon, type NeonScene } from '../cenas/neon'
import { PalcoBackdrop, palcoVars } from '../palcos/parts'
import { silk } from '../cenas/onda'
import { COMIC_TONE, comic, zine, type ComicPattern } from '../cenas/papel'
import { towers } from '../cenas/torres'

const SILK_DAY = silk('60,120,200', 0.7)
const EMBERS = embers('255,170,80')
const POWER: Record<string, number> = { suave: 0.6, calmo: 0.5, normal: 1, forte: 1.55, treme: 1.1 }

/** Só transform e opacity mudam, para o movimento correr na placa gráfica sem voltar a desenhar a janela. */
const CSS = `
.bd{container-type:size;position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
.bd-eclipse{transform:scaleX(-1);inset:44% auto auto -200px!important;width:1480px;height:833px;-webkit-mask:linear-gradient(transparent,#000 18%);mask:linear-gradient(transparent,#000 18%)}
.bd svg{position:absolute;left:0;bottom:0;width:100%;height:70%}
.bd-sol{animation:bdSol 14s ease-in-out infinite alternate}
@keyframes bdSol{from{transform:translateY(0)}to{transform:translateY(26px)}}
.bd-onda{animation:bdOnda 16s linear infinite}
.bd-onda.b{animation-duration:23s;animation-direction:reverse}
.bd-onda.c{animation-duration:31s}
@keyframes bdOnda{to{transform:translateX(-1440px)}}
.bd-chao{position:absolute;left:-50%;right:-50%;bottom:-6%;height:85%;overflow:hidden;transform:perspective(900px) rotateX(52deg);transform-origin:50% 100%;opacity:.45;-webkit-mask-image:linear-gradient(transparent,#000 60%);mask-image:linear-gradient(transparent,#000 60%)}
.bd-linhas{position:absolute;inset:-60px 0 0;animation:bdGrelha 4s linear infinite}
@keyframes bdGrelha{to{transform:translateY(60px)}}
.bd-ceu{position:absolute;inset:0}
.bd-ceu.b{animation:bdPisca 6s ease-in-out infinite alternate}
@keyframes bdPisca{from{opacity:.25}to{opacity:.8}}
.bd-deriva{animation:bdDeriva 24s ease-in-out infinite alternate}
@keyframes bdDeriva{from{transform:translate3d(-1.5%,1%,0) scale(1.01)}to{transform:translate3d(1.5%,-1%,0) scale(1.05)}}
.bd-ruido{position:absolute;left:0;right:0;top:0;height:44px;opacity:.35;background:repeating-linear-gradient(0deg,rgba(255,255,255,.5) 0 2px,transparent 2px 5px,rgba(255,255,255,.22) 5px 6px,transparent 6px 11px);animation:bdRuido 9s linear infinite}
@keyframes bdRuido{from{transform:translateY(-60px)}to{transform:translateY(105vh)}}
@media (prefers-reduced-motion:reduce){.bd *{animation:none!important}}
`
const SCENE = import.meta.glob<string>('../assets/cosmetica/fundo/*.webp', { eager: true, import: 'default' })
/** a imagem do cenário de um tema */
export const sceneUrl = (k: SceneKey): string => SCENE[`../assets/cosmetica/fundo/${k}.webp`]
/** véu por cima do cenário, para o texto que assenta nele se ler */
const VEIL: Partial<Record<SceneKey, string>> = {
  espectro: 'linear-gradient(90deg,rgba(0,0,0,.4),rgba(0,0,0,.8))',
  tarot: 'linear-gradient(rgba(13,20,48,.62),rgba(13,20,48,.62))',
  novela: 'linear-gradient(rgba(23,18,58,.3),rgba(23,18,58,.72) 60%)',
  aero: 'linear-gradient(rgba(255,255,255,.18),rgba(255,255,255,.18))'
}
const WAVE = (y: number, h: number): string => `M0 ${y} C240 ${y - h} 480 ${y + h} 720 ${y} S1200 ${y - h} 1440 ${y} S1920 ${y + h} 2160 ${y} S2640 ${y - h} 2880 ${y} V700 H0Z`


/** O livro do Grimório: duas páginas abertas sobre a capa de couro. */
function Book(): JSX.Element {
  const page = (dir: string): string => `linear-gradient(${dir},#C9A162 0,#E3C98F 7%,#EDD9AC 20%,#EDD9AC 90%,#D8BC83 100%)`
  return (
    <div style={{ position: 'absolute', inset: 'var(--ag-livro, 62px) 26px 12px', display: 'flex', borderRadius: 8, boxShadow: '0 0 0 8px #4A2115,0 10px 30px rgba(0,0,0,.6)' }}>
      <div style={{ flex: 1, background: page('270deg'), borderRadius: '6px 0 0 6px' }} />
      <div style={{ flex: 1, background: page('90deg'), borderRadius: '0 6px 6px 0' }} />
    </div>
  )
}

/** Fundo vivo por trás de toda a janela (Definições › Aparência › Fundo), na cor da app. */
export function Backdrop({ kind, skin = null, opts = [], art = null }: {
  kind: BackdropKey
  skin?: SkinKey | null
  /** as escolhas do tema (optsOf) */
  opts?: string[]
  /** a arte do jogo em destaque */
  art?: string | null
}): JSX.Element | null {
  const t = useTheme()
  const moves = useMotion()
  const own = opts.join()
  // o desenho em direto de cada fundo; só se refaz quando muda o tema ou uma opção
  const live = useMemo(() => {
    const [a, b] = [rgb(t.accentBright), rgb(t.duo)]
    const [o1, o2, o3] = own.split(',')
    if (kind === 'torres') return towers(0.42, 1, skin === 'torres' ? b : a)
    if (kind === 'seda') return t.dark ? silk(rgb(t.accentBright)) : SILK_DAY
    if (kind === 'grelha') return skin === 'neon' ? neon(o2 as NeonScene, rgb(t.accentText), b, POWER[o3] ?? 1, o3 === 'treme') : neon('sol', a, a, 0.5, false)
    if (kind === 'pontos' && skin === 'bd') return comic(o2 as ComicPattern, rgb(t.text), rgb(COMIC_TONE[o1] ?? COMIC_TONE.amarelo))
    if (kind === 'colagem' && skin === 'fanzine') return zine(b)
    if (kind === 'ecra') return phosphor(a, skin === 'terminal' ? POWER[own] ?? 1 : 0.4)
    return null
  }, [kind, skin, own, t.accentBright, t.accentText, t.duo, t.dark, t.text])
  if (kind === 'nenhum') return null
  const c = t.dark ? t.accentBright : t.accentText
  return (
    <div className="bd" aria-hidden="true" data-testid="backdrop" data-kind={kind} data-parado={moves ? undefined : ''}>
      <style>{CSS}</style>
      {(kind === 'prisma' || kind === 'cena') && <div className="bd-ceu" style={palcoVars('prisma', kind === 'prisma' && skin === 'prisma' ? opts[0] : 'magenta')}><PalcoBackdrop kind={kind} color={skin === 'prisma' ? opts[0] : 'magenta'} art={art} /></div>}
      {isScene(kind) && <div className={`bd-ceu bd-${kind}`} style={{ background: `${VEIL[kind] ? `${VEIL[kind]}, ` : ''}center/cover no-repeat url("${sceneUrl(kind)}")` }} />}
      {kind === 'aero' && <LiveCanvas draw={bubbles} />}
      {kind === 'dunas' && (
        <svg viewBox="0 0 1440 700" preserveAspectRatio="xMidYMax slice">
          <circle className="bd-sol" cx="960" cy="230" r="110" fill={c} opacity=".5" />
          <path d="M0 330 Q300 180 620 300 T1440 230 V700 H0Z" fill={c} opacity=".14" />
          <path d="M0 450 Q400 300 800 430 T1440 360 V700 H0Z" fill={c} opacity=".14" />
          <path d="M0 580 Q360 440 760 560 T1440 500 V700 H0Z" fill={t.side} opacity=".45" />
        </svg>
      )}
      {kind === 'ondas' && (
        <svg viewBox="0 0 1440 700" preserveAspectRatio="none">
          <path className="bd-onda" d={WAVE(200, 110)} fill={c} opacity=".10" />
          <path className="bd-onda b" d={WAVE(330, 90)} fill={c} opacity=".12" />
          <path className="bd-onda c" d={WAVE(480, 100)} fill={c} opacity=".15" />
        </svg>
      )}
      {(kind === 'grelha' || (kind === 'pontos' && skin === 'bd') || (kind === 'colagem' && skin === 'fanzine')) && live && <LiveCanvas draw={live} />}
      {kind === 'estrelas' && (
        <>
          <div className="bd-ceu" style={{ opacity: 0.45, background: `radial-gradient(circle,${t.text} 1.2px,transparent 1.8px) 0 0/170px 130px,radial-gradient(circle,${t.text} 1px,transparent 1.6px) 110px 90px/90px 110px` }} />
          <div className="bd-ceu b" style={{ opacity: 0.6, background: `radial-gradient(circle,${c} 1.6px,transparent 2.4px) 60px 40px/230px 190px` }} />
        </>
      )}
      {kind === 'pontos' && skin !== 'bd' && (
        <div className="bd-ceu" style={{ opacity: 0.14, background: `radial-gradient(circle,${t.text} 0 26%,transparent 28%) 0 0/16px 16px`, WebkitMaskImage: 'linear-gradient(115deg,transparent 35%,#000)', maskImage: 'linear-gradient(115deg,transparent 35%,#000)' }} />
      )}
      {kind === 'colagem' && skin !== 'fanzine' && (
        <>
          <div className="bd-ceu" style={{ opacity: 0.16, background: `radial-gradient(circle,${t.text} 0 1.5px,transparent 2px) 0 0/8px 8px` }} />
          <div className="bd-ceu" style={{ opacity: 0.25, background: c, clipPath: 'polygon(100% 0,82% 0,90% 34%,84% 62%,100% 74%)' }} />
        </>
      )}
      {kind === 'livro' && (skin === 'grimorio' ? <><Book /><LiveCanvas draw={EMBERS} /></> : (
        <div className="bd-ceu" style={{ opacity: 0.5, background: `linear-gradient(90deg,transparent 44%,${t.side} 50%,transparent 56%)` }} />
      ))}
      {kind === 'fita' && (
        <>
          <div className="bd-ceu" style={{ background: 'repeating-linear-gradient(transparent 0 3px,rgba(0,0,40,.16) 3px 5px)' }} />
          <div className="bd-ruido" />
        </>
      )}
      {kind === 'torres' && (
        <>
          <div className="bd-ceu" style={{ background: `radial-gradient(60% 70% at 38% 42%,${t.accentBtn}77,transparent 70%),radial-gradient(50% 60% at 88% 88%,${t.duo}33,transparent 70%)` }} />
          {live && <LiveCanvas draw={live} style={{ opacity: skin === 'torres' ? 0.55 : 0.4 }} />}
        </>
      )}
      {kind === 'seda' && (
        <>
          <div className="bd-ceu" style={{ background: t.dark && skin === 'onda' ? `radial-gradient(120% 90% at 74% 4%,${t.duo},color-mix(in srgb,${t.duo} 40%,${t.bg}) 38%,${t.bg} 74%,${t.side})` : 'none' }} />
          {live && <LiveCanvas draw={live} />}
        </>
      )}
      {kind === 'encaixe' && opts[0] !== 'liso' && art && (
        <div className="bd-ceu" style={{ opacity: t.dark ? 0.34 : 0.3 }}><AmbientLayer art={art} blur={90} opacity={1} /></div>
      )}
      {kind === 'ecra' && live && <LiveCanvas draw={live} fps={20} />}
      {kind === 'ecra' && (
        <div className="bd-ceu" style={{ background: `repeating-linear-gradient(transparent 0 3px,rgba(0,0,0,${t.dark ? 0.3 : 0.07}) 3px 5px),radial-gradient(ellipse at 50% 40%,${t.accentSoft},transparent 65%)` }} />
      )}
    </div>
  )
}
