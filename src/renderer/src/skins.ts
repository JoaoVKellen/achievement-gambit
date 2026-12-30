import type { CSSProperties } from 'react'
import type { BorderKey } from '../../shared/appStyle'
import { SCENE_CSS } from './skinsScene'
import { CLEAR_CSS } from './temas/claro'
import { PERIOD_CSS, PERIOD_KEYS } from './temas/epoca'
import { LIGHT_CSS, LIGHT_PROPS } from './temas/luz'
import { PAPER_CSS } from './temas/papel'

const FILES = import.meta.glob<string>('./assets/cosmetica/borda/*.webp', { eager: true, import: 'default' })
export const borderUrl = (b: BorderKey): string | null => FILES[`./assets/cosmetica/borda/${b}.webp`] ?? null

/** Quanto se corta da imagem (px), a largura nos painéis e quanto sai para fora, por causa das pontas irregulares. */
const CUT: Partial<Record<BorderKey, [slice: number, width: number, out: number]>> = {
  fanzine: [96, 34, 8], secretaria: [70, 22, 0], grimorio: [92, 32, 0],
  cassete: [92, 34, 2], eclipse: [92, 36, 6], caveiras: [88, 34, 5],
  espectro: [104, 38, 6], tarot: [118, 42, 0], novela: [104, 40, 0], aero: [84, 34, 0], morcegos: [142, 50, 0]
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
/** a Secretária antiga faz o Início de janelas: a borda vai na janela e o que está lá dentro leva só um traço */
const SHEET = '[data-skin=secretaria]'

/**
 * Cada raiz (.ag-root) só manda no que está dentro dela até à raiz seguinte: o perfil de um amigo, com o tema dele,
 * fica dentro da janela de quem o vê, com outro tema.
 * Bordas e disposição do tema Cassete; os que têm cenário estão em skinsScene.ts e os outros em temas/.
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

${S('cassete')} :is(h1,h2){font-weight:400!important;text-transform:uppercase;letter-spacing:0!important;font-size-adjust:none}
${S('cassete')}:not([data-screen=profile]) .ag-main h1{font-size:60px!important;line-height:.9!important}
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

${SCENE_CSS}${PAPER_CSS}${LIGHT_CSS}${PERIOD_CSS}${CLEAR_CSS}}
${LIGHT_PROPS}${PERIOD_KEYS}`
