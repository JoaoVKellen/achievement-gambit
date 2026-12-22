import type { BackdropKey } from '../../../shared/appStyle'
import { useTheme } from '../theme'

/** Só transform e opacity mudam, para o movimento correr na placa gráfica sem voltar a desenhar a janela. */
const CSS = `
.bd{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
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
@media (prefers-reduced-motion:reduce){.bd *{animation:none!important}}
`
const WAVE = (y: number, h: number): string => `M0 ${y} C240 ${y - h} 480 ${y + h} 720 ${y} S1200 ${y - h} 1440 ${y} S1920 ${y + h} 2160 ${y} S2640 ${y - h} 2880 ${y} V700 H0Z`

/** Fundo vivo por trás de toda a janela (Definições › Aparência › Fundo), na cor da app. */
export function Backdrop({ kind }: { kind: BackdropKey }): JSX.Element | null {
  const t = useTheme()
  if (kind === 'nenhum') return null
  const c = t.dark ? t.accentBright : t.accentText
  return (
    <div className="bd" aria-hidden="true" data-testid="backdrop" data-kind={kind}>
      <style>{CSS}</style>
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
      {kind === 'grelha' && (
        <div className="bd-chao">
          <div className="bd-linhas" style={{ background: `linear-gradient(${c} 2px,transparent 2px) 0 0/100% 60px,linear-gradient(90deg,${c} 2px,transparent 2px) 50% 0/90px 100%` }} />
        </div>
      )}
      {kind === 'estrelas' && (
        <>
          <div className="bd-ceu" style={{ opacity: 0.45, background: `radial-gradient(circle,${t.text} 1.2px,transparent 1.8px) 0 0/170px 130px,radial-gradient(circle,${t.text} 1px,transparent 1.6px) 110px 90px/90px 110px` }} />
          <div className="bd-ceu b" style={{ opacity: 0.6, background: `radial-gradient(circle,${c} 1.6px,transparent 2.4px) 60px 40px/230px 190px` }} />
        </>
      )}
      {kind === 'pontos' && (
        <div className="bd-ceu" style={{ opacity: 0.14, background: `radial-gradient(circle,${t.text} 0 26%,transparent 28%) 0 0/16px 16px`, WebkitMaskImage: 'linear-gradient(115deg,transparent 35%,#000)', maskImage: 'linear-gradient(115deg,transparent 35%,#000)' }} />
      )}
      {kind === 'ecra' && (
        <div className="bd-ceu" style={{ background: `repeating-linear-gradient(transparent 0 3px,rgba(0,0,0,${t.dark ? 0.3 : 0.07}) 3px 5px),radial-gradient(ellipse at 50% 40%,${t.accentSoft},transparent 65%)` }} />
      )}
    </div>
  )
}
