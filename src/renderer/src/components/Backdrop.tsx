import { isScene, type BackdropKey, type SceneKey, type SkinKey } from '../../../shared/appStyle'
import { art } from '../consolas/art'
import { useTheme } from '../theme'
import { useMotion } from './Cosmetics'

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
  horizonte: 'linear-gradient(90deg,transparent 14%,rgba(6,3,4,.82) 25%)',
  cripta: 'linear-gradient(rgba(12,10,7,.55),rgba(12,10,7,.72))',
  vitral: 'linear-gradient(rgba(10,11,18,.25),rgba(10,11,18,.78) 60%)',
  espectro: 'linear-gradient(90deg,rgba(0,0,0,.4),rgba(0,0,0,.8))',
  tarot: 'linear-gradient(rgba(13,20,48,.62),rgba(13,20,48,.62))',
  novela: 'linear-gradient(rgba(23,18,58,.3),rgba(23,18,58,.72) 60%)',
  aero: 'linear-gradient(rgba(255,255,255,.18),rgba(255,255,255,.18))'
}
const WAVE = (y: number, h: number): string => `M0 ${y} C240 ${y - h} 480 ${y + h} 720 ${y} S1200 ${y - h} 1440 ${y} S1920 ${y + h} 2160 ${y} S2640 ${y - h} 2880 ${y} V700 H0Z`

/** Um azulejo de 120 px; repetido, os cantos fazem círculos inteiros. */
const TILE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><path fill="#F7FAFE" d="M0 0h120v120H0z"/><g fill="none" stroke="#1D4FA3" stroke-width="5"><circle r="46"/><circle cx="120" r="46"/><circle cy="120" r="46"/><circle cx="120" cy="120" r="46"/></g><g fill="#5C88CC"><circle r="30"/><circle cx="120" r="30"/><circle cy="120" r="30"/><circle cx="120" cy="120" r="30"/></g><path fill="#1D4FA3" d="M60 14Q74 38 60 60Q46 38 60 14ZM60 106Q74 82 60 60Q46 82 60 106ZM14 60Q38 74 60 60Q38 46 14 60ZM106 60Q82 74 60 60Q82 46 106 60Z"/><g fill="#F0B429"><circle cx="60" cy="60" r="9"/><circle r="11"/><circle cx="120" r="11"/><circle cy="120" r="11"/><circle cx="120" cy="120" r="11"/></g><path fill="none" stroke="#B9C9E0" stroke-width="2" d="M0 0h120v120H0z"/></svg>')}`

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
export function Backdrop({ kind, skin = null }: { kind: BackdropKey; skin?: SkinKey | null }): JSX.Element | null {
  const t = useTheme()
  const moves = useMotion()
  if (kind === 'nenhum') return null
  const c = t.dark ? t.accentBright : t.accentText
  return (
    <div className="bd" aria-hidden="true" data-testid="backdrop" data-kind={kind} data-parado={moves ? undefined : ''}>
      <style>{CSS}</style>
      {isScene(kind) && <div className={`bd-ceu bd-${kind}`} style={{ background: `${VEIL[kind] ? `${VEIL[kind]}, ` : ''}${kind === 'horizonte' ? '0 50%/max(130cqw,178cqh) auto' : 'center/cover'} no-repeat url("${sceneUrl(kind)}")` }} />}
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
      {/* no tema dele a parede fica cheia de cor; com outros temas o texto assenta nela, por isso fica ao de leve */}
      {kind === 'azulejos' && <div className="bd-ceu" style={{ opacity: skin === 'azulejo' ? 1 : 0.1, background: `url("${TILE}") 0 0/110px` }} />}
      {kind === 'colagem' && (
        <>
          <div className="bd-ceu" style={{ opacity: 0.16, background: `radial-gradient(circle,${t.text} 0 1.5px,transparent 2px) 0 0/8px 8px` }} />
          <div className="bd-ceu" style={{ opacity: skin === 'fanzine' ? 1 : 0.25, background: skin === 'fanzine' ? '#FF2E7E' : c, clipPath: 'polygon(100% 0,82% 0,90% 34%,84% 62%,100% 74%)' }} />
        </>
      )}
      {kind === 'livro' && (skin === 'grimorio' ? <Book /> : (
        <div className="bd-ceu" style={{ opacity: 0.5, background: `linear-gradient(90deg,transparent 44%,${t.side} 50%,transparent 56%)` }} />
      ))}
      {kind === 'fita' && (
        <>
          <div className="bd-ceu" style={{ background: 'repeating-linear-gradient(transparent 0 3px,rgba(0,0,40,.16) 3px 5px)' }} />
          <div className="bd-ruido" />
        </>
      )}
      {kind === 'linhas' && (
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" style={{ height: '100%', opacity: t.dark ? 0.22 : 0.16 }}>
          <g fill="none" strokeWidth="14" strokeLinejoin="round">
            <path d="M-20 700 H420 L640 480 H1460" stroke="#0F6FC5" /><path d="M260 920 V620 L560 320 V-20" stroke="#14804A" /><path d="M-20 260 H820 L1180 620 V920" stroke="#C92A23" /><path d="M1460 180 H1080 L700 560 V920" stroke="#C47A10" />
          </g>
          <g fill={t.bg} stroke={t.text} strokeWidth="7"><circle cx="420" cy="480" r="15" /><circle cx="560" cy="260" r="15" /><circle cx="1040" cy="480" r="15" /><circle cx="700" cy="560" r="15" /><circle cx="1180" cy="480" r="15" /></g>
        </svg>
      )}
      {kind === 'torres' && (
        <>
          <div className="bd-ceu bd-deriva" style={{ inset: '-4%', opacity: 0.5, background: `center bottom/cover no-repeat url("${art('fd-torres')}")`, WebkitMaskImage: 'linear-gradient(transparent 30%,#000)', maskImage: 'linear-gradient(transparent 30%,#000)' }} />
          <div className="bd-ceu" style={{ background: 'radial-gradient(60% 70% at 30% 45%,#1B3F9C88,transparent 70%),radial-gradient(50% 60% at 85% 85%,#2A1F7A77,transparent 70%),linear-gradient(rgba(3,6,18,.35),rgba(3,6,18,.62))' }} />
        </>
      )}
      {kind === 'seda' && (
        <>
          <div className="bd-ceu bd-deriva" style={{ inset: '-4%', opacity: t.dark ? 0.8 : 0.25, background: `center/cover no-repeat url("${art('fd-fita')}")` }} />
          <svg viewBox="0 0 1440 700" preserveAspectRatio="none">
            <path className="bd-onda c" d={WAVE(420, 70)} fill={c} opacity=".07" /><path className="bd-onda b" d={WAVE(520, 60)} fill={c} opacity=".08" />
          </svg>
          <div className="bd-ceu" style={{ background: t.dark ? 'linear-gradient(rgba(4,20,58,.42),rgba(4,20,58,.6))' : 'none' }} />
        </>
      )}
      {kind === 'canais' && <div className="bd-ceu" style={{ background: t.dark ? 'repeating-linear-gradient(rgba(255,255,255,.035) 0 3px,transparent 3px 6px)' : 'repeating-linear-gradient(#fff 0 3px,#EDF1F4 3px 6px)' }} />}
      {kind === 'encaixe' && <div className="bd-ceu" style={{ background: 'linear-gradient(#2BA8DB,#2BA8DB) 0 0/10px 100% no-repeat,linear-gradient(#F2604C,#F2604C) 100% 0/10px 100% no-repeat' }} />}
      {kind === 'ecra' && (
        <div className="bd-ceu" style={{ background: `repeating-linear-gradient(transparent 0 3px,rgba(0,0,0,${t.dark ? 0.3 : 0.07}) 3px 5px),radial-gradient(ellipse at 50% 40%,${t.accentSoft},transparent 65%)` }} />
      )}
    </div>
  )
}
