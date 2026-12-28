import type { CSSProperties } from 'react'
import type { BorderKey } from '../../shared/appStyle'
import { SCENE_CSS } from './skinsScene'

const FILES = import.meta.glob<string>('./assets/cosmetica/borda/*.webp', { eager: true, import: 'default' })
export const borderUrl = (b: BorderKey): string | null => FILES[`./assets/cosmetica/borda/${b}.webp`] ?? null

/** Quanto se corta da imagem (px), a largura nos painéis e quanto sai para fora, por causa das pontas irregulares. */
const CUT: Partial<Record<BorderKey, [slice: number, width: number, out: number]>> = {
  azulejo: [66, 24, 0], fanzine: [96, 34, 8], secretaria: [70, 22, 0], grimorio: [92, 32, 0],
  cassete: [92, 34, 2], metro: [72, 26, 0], eclipse: [92, 36, 6], caveiras: [88, 34, 5],
  vitral: [120, 44, 0], horizonte: [118, 42, 5], espectro: [104, 38, 6], tarot: [118, 42, 0], novela: [104, 40, 0], aero: [84, 34, 0], morcegos: [142, 50, 0]
}

/** Variáveis da borda para a raiz da app; sem borda não há nenhuma. */
export function borderVars(b: BorderKey): CSSProperties {
  const url = borderUrl(b)
  const c = CUT[b]
  if (!url || !c) return {}
  return { '--bd': `url("${url}")`, '--bd-s': c[0], '--bd-w': `${c[1]}px`, '--bd-o': `${c[2]}px` } as CSSProperties
}

const B = ':scope[data-border]:not([data-border=nenhuma])'
const S = (k: string): string => `:scope[data-skin=${k}]`
/** temas em que o Início é feito de folhas ou janelas: a borda vai na folha e o que está lá dentro leva só um traço */
const SHEET = ':is([data-skin=azulejo],[data-skin=secretaria])'

/**
 * Cada raiz (.ag-root) só manda no que está dentro dela até à raiz seguinte: o perfil de um amigo, com o tema dele,
 * fica dentro da janela de quem o vê, com outro tema.
 * Bordas e disposição dos temas Azulejo, Fanzine, Secretária antiga, Grimório, Cassete e Metro; os que têm cenário estão em skinsScene.ts.
 */
export const SKIN_CSS = `@scope (.ag-root) to (.ag-root){
.ag-piece:empty{display:none}
${B}:not([data-layout=continuo]) :is(.ag-pane,.ag-hero,.ag-card),${B} .ag-flow,${B}${SHEET} .ag-home>.ag-piece{border:var(--bd-w) solid transparent!important;border-image:var(--bd) var(--bd-s) / var(--bd-w) / var(--bd-o) round!important;border-radius:0!important;box-shadow:none!important}
${B}:not([data-layout=continuo]) :is(.ag-card,.ag-pane.fino){border-width:calc(var(--bd-w)*.62)!important;border-image-width:calc(var(--bd-w)*.62)!important;border-image-outset:calc(var(--bd-o)*.6)!important}
${B} .ag-pane .ag-pane,${B}${SHEET} .ag-piece :is(.ag-pane,.ag-card){border:2px solid var(--ag-edge)!important;border-image:none!important}
${B} .ag-hero{background:#111!important}
:scope[data-skin] .ag-main{position:relative}
:scope[data-skin] .ag-home{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
:scope[data-skin] .ag-home>:is(.ag-hero,.ag-pane,[data-piece=desafios],[data-piece=continuar]){grid-column:1/-1}
@media (max-width:1080px){:scope[data-skin] .ag-home{grid-template-columns:minmax(0,1fr)}}

${S('azulejo')} [data-testid=title-bar]{background:#DDE7F5!important}
${S('azulejo')} .ag-main:not(.ag-home){background:#FBFDFF;border:3px solid #1D4FA3;outline:1px solid #1D4FA3;outline-offset:-10px;margin:18px 24px 28px 10px;padding:30px 34px 40px!important}
${S('azulejo')} .ag-home{padding:18px 24px 32px 10px!important;gap:18px!important}
${S('azulejo')} .ag-home>.ag-piece{background:#FBFDFF;padding:18px 20px 20px}
${S('azulejo')} :is(.ag-hero-art,.ag-art){filter:grayscale(1) sepia(1) hue-rotate(182deg) saturate(2.4) brightness(1.06)}
${S('azulejo')} .ag-hero-veil{background:linear-gradient(90deg,rgba(18,47,102,.94) 0%,rgba(18,47,102,.8) 36%,rgba(18,47,102,.1) 72%)!important}

${S('fanzine')} :is(h1,h2){text-transform:uppercase;font-weight:400!important;letter-spacing:.01em!important}
${S('fanzine')}:not([data-screen=profile],[data-screen=friends]) .ag-main h1{font-size:52px!important;justify-self:start;align-self:flex-start;background:#111;color:#fff;padding:2px 16px;rotate:-1.6deg}
${S('fanzine')} .ag-main h2:not(.ag-hero h2){font-size:28px!important;line-height:1.15;background:#fff;color:#111;padding:2px 12px;rotate:-1.2deg;box-shadow:0 4px 8px rgba(0,0,0,.22);width:fit-content}
${S('fanzine')} .ag-piece:nth-of-type(even) h2{background:#FFE14A!important;rotate:1.2deg!important}
${S('fanzine')} .ag-piece:nth-of-type(3n) h2{background:#111!important;color:#fff!important}
${S('fanzine')} .ag-home .ag-hero{rotate:-.7deg}
${S('fanzine')} .ag-home{gap:34px 30px!important}
${S('fanzine')} .ag-home .ag-card:nth-child(odd){rotate:-1.1deg}
${S('fanzine')} .ag-home .ag-card:nth-child(even){rotate:1.2deg;translate:0 8px}
${S('fanzine')} .ag-home .ag-piece:not([data-piece=continuar]):nth-of-type(odd) .ag-tile{rotate:-.7deg}
${S('fanzine')} .ag-home .ag-tile:nth-child(even){rotate:.8deg}
${S('fanzine')} :is(.ag-hero-art,.ag-art){filter:grayscale(1) contrast(1.35)}
${S('fanzine')} .ag-hero-veil{background:linear-gradient(90deg,rgba(17,17,17,.82) 0%,rgba(17,17,17,.55) 40%,transparent 70%)!important}
.ag-ransom{display:flex!important;flex-wrap:wrap;gap:4px;overflow:visible!important}
.ag-ransom span{display:inline-block;padding:2px 7px;background:#fff;color:#111;font:400 1em/1.1 Anton,Impact,sans-serif;rotate:-4deg}
.ag-ransom span:nth-child(3n){background:#111;color:#fff;font-family:"Special Elite",monospace;rotate:3deg}
.ag-ransom span:nth-child(4n+1){background:#FF2E7E;color:#111;rotate:2deg}
.ag-ransom span:nth-child(5n){background:#FFE14A;color:#111;font-family:"Permanent Marker",cursive;rotate:-7deg}
.ag-ransom span[data-gap]{background:none;padding:0;width:12px}

${S('secretaria')} [data-testid=title-bar]{background:#C9C9C9!important;color:#111!important;box-shadow:inset 0 2px #fff,inset 0 -2px #6B6B6B}
${S('secretaria')} .ag-main:not(.ag-home){background:#D4D2CC;margin:20px 26px 28px 8px;padding:58px 26px 32px!important;box-shadow:inset 2px 2px #fff,inset -2px -2px #5a5a5a,4px 5px 0 rgba(0,0,0,.35)}
${S('secretaria')} .ag-main:not(.ag-home)::before{content:var(--ag-screen);position:absolute;left:5px;right:5px;top:5px;height:32px;box-sizing:border-box;padding:0 10px;font:700 15px/32px var(--ag-body);color:#fff;background:linear-gradient(90deg,#1C2F8C,#3A6DB8)}
${S('secretaria')} .ag-home{padding:20px 26px 30px 8px!important;gap:20px!important}
${S('secretaria')} .ag-home>.ag-piece{background:#D4D2CC;padding:4px 4px 12px}
${S('secretaria')} .ag-home>.ag-piece>section>:not(:first-child){margin-left:10px;margin-right:10px}
${S('secretaria')} .ag-home>.ag-piece>section>:first-child{box-sizing:border-box;align-items:center!important;min-height:32px;padding:5px 10px;background:linear-gradient(90deg,#1C2F8C,#3A6DB8)}
${S('secretaria')} .ag-home>.ag-piece>section>:first-child,${S('secretaria')} .ag-home>.ag-piece>section>:first-child *{color:#fff!important}
${S('secretaria')} .ag-home>.ag-piece h2{font-size:15px!important}
${S('secretaria')} :is(.ag-tile,.ag-piece .ag-card,.ag-piece .ag-pane){border:0!important;border-radius:0!important;box-shadow:inset 1px 1px #fff,inset -1px -1px #6B6B6B,inset 2px 2px #F1F0EC!important}
${S('secretaria')} :is(.ag-btn,.ag-chip){box-shadow:inset 1px 1px rgba(255,255,255,.75),inset -1px -1px rgba(0,0,0,.55)!important}
@media (min-width:1080px){${S('secretaria')} .ag-home>.ag-piece:nth-of-type(even):not([data-piece=continuar],[data-piece=desafios]){margin-top:26px;margin-left:-8px;margin-right:8px}}

${S('grimorio')} [data-testid=title-bar]{background:#22110D!important;color:#E9D3A2!important}
${S('grimorio')} [data-testid=title-bar] button{color:#E9D3A2!important}
${S('grimorio')} [data-testid=content]{margin:0 40px 22px}
${S('grimorio')} .ag-main{padding:34px 44px 60px!important}
${S('grimorio')} .ag-home{gap:26px 104px!important;grid-auto-flow:dense}
${S('grimorio')}:not([data-screen=profile],[data-screen=friends]) .ag-main :is(h1,h2):not(.ag-hero h2){color:#8E1B1B;font-weight:400!important;letter-spacing:.01em!important;font-size:32px!important;font-size-adjust:none}
${S('grimorio')}:not([data-screen=profile],[data-screen=friends]) .ag-main h1{font-size:50px!important}
@media (min-width:1081px){${S('grimorio')} .ag-home>:is(.ag-hero,.ag-pane,[data-piece=desafios],[data-piece=continuar]){grid-column:auto}
${S('grimorio')} .ag-home>.ag-piece:is([data-piece=desafios],[data-piece=continuar]){grid-row:span 3}
${S('grimorio')} .ag-hero-box{width:auto!important;right:24px}${S('grimorio')} .ag-hero-cover{display:none}}
${S('grimorio')} .ag-hero h2{display:block!important;font-size:40px!important;font-weight:400!important;font-size-adjust:none}
${S('grimorio')} .ag-hero h2::first-letter{color:#F2C65A;font-size:1.5em}
${S('grimorio')} :is(.ag-hero-art,.ag-art){filter:sepia(.8) contrast(.96)}
${S('grimorio')} .ag-hero-veil{background:linear-gradient(0deg,rgba(34,17,13,.94) 0%,rgba(34,17,13,.72) 45%,rgba(34,17,13,.1) 100%)!important}

${S('cassete')} :is(h1,h2){font-weight:400!important;text-transform:uppercase;letter-spacing:0!important;font-size-adjust:none}
${S('cassete')}:not([data-screen=profile],[data-screen=friends]) .ag-main h1{font-size:60px!important;line-height:.9!important}
${S('cassete')} .ag-main h2{font-size:32px!important;line-height:1!important}
${S('cassete')} :is(h1,h2){text-shadow:2px 0 rgba(255,40,90,.7),-2px 0 rgba(0,255,240,.6)}
${S('cassete')} .ag-home .ag-hero h2{font-size:60px!important;line-height:.86!important}
${S('cassete')} .ag-hero-veil{background:linear-gradient(90deg,rgba(12,20,137,.92) 0%,rgba(12,20,137,.7) 38%,transparent 72%),repeating-linear-gradient(transparent 0 3px,rgba(0,0,40,.26) 3px 5px)!important}
${S('cassete')} .ag-hero-art{filter:saturate(1.35) contrast(1.05)}
${S('cassete')} [data-piece=continuar] section>div:last-child{grid-template-columns:minmax(0,1fr)!important;gap:6px!important}
${S('cassete')}[data-border] [data-piece=continuar] .ag-card.ag-card{flex-direction:row!important;align-items:stretch;border:0!important;border-image:none!important;border-left:14px solid #FF3B5C!important;background:#141414!important;contain-intrinsic-size:auto 96px!important}
${S('cassete')}[data-border] [data-piece=continuar] .ag-card.ag-card:nth-child(3n+2){border-left-color:#FFC53B!important}
${S('cassete')}[data-border] [data-piece=continuar] .ag-card.ag-card:nth-child(3n){border-left-color:#3BD9A8!important}
${S('cassete')} [data-piece=continuar] .ag-card>:first-child{flex:0 0 min(46%,420px)}
${S('cassete')} [data-piece=continuar] .ag-card [data-game-art]{height:100%!important;min-height:96px}
${S('cassete')} [data-piece=continuar] .ag-card>:last-child{flex:1;justify-content:center}

${S('metro')} :is(h1,h2){font-weight:800!important}
${S('metro')} .ag-main h1{font-size:42px!important}
${S('metro')} .ag-piece{--lin:#0F6FC5}
${S('metro')} .ag-piece[data-piece=quase],${S('metro')} .ag-piece[data-piece=novidades]{--lin:#14804A}
${S('metro')} .ag-piece[data-piece=amigos],${S('metro')} .ag-piece[data-piece=dia]{--lin:#A84E08}
${S('metro')} .ag-piece[data-piece=recentes],${S('metro')} .ag-piece[data-piece=breve]{--lin:#7A3FA0}
${S('metro')} .ag-piece h2{color:#fff;background:var(--lin);padding:7px 18px 4px;border-radius:30px;width:fit-content}
${S('metro')} .ag-piece:not([data-piece=continuar])>section{border-left:10px solid var(--lin);padding-left:22px;position:relative}
${S('metro')} .ag-piece:not([data-piece=continuar])>section::before{content:"";box-sizing:border-box;position:absolute;left:-22px;top:2px;width:34px;height:34px;border-radius:50%;background:#fff;border:7px solid #14181C}
${S('metro')} .ag-home{padding-left:44px!important}
${S('metro')} [data-piece=continuar] section>div:last-child{padding-top:46px;row-gap:62px!important}
${S('metro')} [data-piece=continuar] .ag-card{position:relative;overflow:visible!important;content-visibility:visible!important}
${S('metro')} [data-piece=continuar] .ag-card::before{content:"";position:absolute;left:-12px;right:-48px;top:-60px;height:34px;z-index:1;pointer-events:none;background:radial-gradient(circle at 17px 17px,#fff 10px,#14181C 10.5px 16.5px,transparent 17px),linear-gradient(#0F6FC5,#0F6FC5) 17px 12px/100% 10px no-repeat}
${SCENE_CSS}}
`
