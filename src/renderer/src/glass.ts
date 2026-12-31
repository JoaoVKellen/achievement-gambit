import type { CSSProperties } from 'react'
import type { Theme } from './theme'

/** Raio dos cantos: segue Definições › Aparência › Cantos (nas janelas do overlay e dos avisos fica o de sempre). */
export const rad = (px: number): string => (px >= 999 ? 'var(--ag-pill, 999px)' : `calc(${px}px * var(--ag-r, 1))`)

/**
 * Material dos controlos: vidro fosco, ou sólido com a Aparência "Sólido".
 * frosted=false tira o desfoque (o mesmo tom, sem o custo): para elementos que se repetem às centenas,
 * como os cartões da Biblioteca, onde cada desfoque era uma camada a mais para a placa gráfica.
 */
export function glass(t: Theme, strong = false, frosted = true): CSSProperties {
  const blur = t.solid || !frosted ? {} : { WebkitBackdropFilter: 'blur(30px) saturate(175%)', backdropFilter: 'blur(30px) saturate(175%)' }
  return {
    background: strong ? t.glassStrong : t.glass,
    ...blur,
    border: `${t.line}px solid ${t.edge}`,
    boxShadow: t.hi
  }
}

/**
 * Material dos painéis de conteúdo. Em "Contínuo" o painel deixa de ter caixa própria:
 * fica sem fundo nem cantos e é separado do anterior por uma linha fina.
 */
export function pane(t: Theme): CSSProperties {
  if (!t.flow) return glass(t)
  return { background: 'transparent', border: 0, borderTop: `1px solid ${t.sep}`, borderRadius: 0, boxShadow: 'none' }
}

/**
 * Interações ao passar o cursor: cartões sobem e brilham, ícones fazem "pop" com mola,
 * linhas deslizam, botões e filtros crescem. Com "reduzir movimento" ficam estáticos.
 */
export const GLASS_CSS = `
.ag-root h1,.ag-root h2{font-family:var(--ag-title,inherit)}
.ag-full-moldura::after{content:"";position:absolute;inset:0;pointer-events:none;border:7px solid;border-image:linear-gradient(140deg,#FFEBB0,#C9962F 30%,#8A641A 50%,#F7D774 70%,#A87A22) 1}
.ag-full-folha>button{filter:grayscale(1) sepia(1) saturate(2.6) hue-rotate(-8deg) brightness(1.05)!important}
.ag-full-brilho{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.ag-full-brilho::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 38%,rgba(255,250,220,.6) 50%,transparent 62%);transform:translateX(-120%);animation:agFolha 6s ease-in-out infinite}
@keyframes agFolha{0%,40%{transform:translateX(-120%)}80%,100%{transform:translateX(120%)}}
@media (prefers-reduced-motion: reduce){.ag-full-brilho::after{animation:none}}
.ag-rows>*+*{border-top:1px solid var(--ag-sep)}
.ag-chevron{transition:transform .2s ease}
[data-setting]:focus{outline:none}
.ag-found{animation:agFound 2.2s ease;border-radius:calc(8px * var(--ag-r,1))}
@keyframes agFound{0%,65%{box-shadow:inset 0 0 0 2px var(--ag-found,currentColor)}100%{box-shadow:inset 0 0 0 2px transparent}}
.ag-fold:hover,.ag-drop:hover:not(:disabled){box-shadow:inset 0 0 0 999px rgba(127,127,150,.08)}
.ag-fold:focus-visible{outline:2px solid currentColor;outline-offset:-4px}
.ag-switch{appearance:none;flex:none;position:relative;width:42px;height:24px;margin:0;box-sizing:border-box;border:1px solid var(--sw-edge);border-radius:var(--ag-pill,999px);background:var(--sw-off);cursor:pointer;transition:background-color .2s ease,border-color .2s ease}
.ag-switch::before{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:var(--ag-pill,999px);background:var(--sw-knob-off);transition:transform .2s cubic-bezier(.2,.8,.2,1),background-color .2s ease}
.ag-switch:checked{background:var(--sw-on);border-color:var(--sw-on)}
.ag-switch:checked::before{transform:translateX(18px);background:var(--sw-knob-on)}
.ag-switch:focus-visible{outline:2px solid var(--sw-ring);outline-offset:2px}
@media (prefers-reduced-motion: reduce){.ag-chevron,.ag-switch,.ag-switch::before{transition:none}}
.ag-ambient{transition:opacity .8s ease;will-change:opacity}
.ag-hero-art{transition:opacity .7s ease}
.ag-hero-text{animation:agHeroText .35s cubic-bezier(.2,.8,.2,1) both}
@keyframes agHeroText{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.ag-stage-fade{animation:agFade .3s ease both}
.ag-stage-out{opacity:0;transition:opacity .4s ease;pointer-events:none;animation:none}
.ag-stage-art{animation:agStageArt 9s cubic-bezier(.2,.6,.3,1) both}
@keyframes agStageArt{from{transform:scale(1.07)}to{transform:none}}
.ag-stage-text{animation:agHeroText .5s cubic-bezier(.2,.8,.2,1) .18s both}
.ag-stage-line{position:relative;overflow:hidden;background:rgba(255,255,255,.22)}
.ag-stage-line::after{content:"";position:absolute;inset:0 auto 0 0;width:35%;border-radius:4px;background:#FFFFFF;animation:agIndet 1.4s ease-in-out infinite}
@keyframes agFade{from{opacity:0}to{opacity:1}}
.ag-recap{animation:agRecap .5s cubic-bezier(.3,1.25,.5,1) both}
@keyframes agRecap{from{opacity:0;transform:translateY(40px) scale(.96)}to{opacity:1;transform:none}}
.ag-recap-item{animation:agHeroText .35s cubic-bezier(.2,.8,.2,1) both}
.ag-slider{transition:transform .2s cubic-bezier(.2,.8,.2,1),width .2s cubic-bezier(.2,.8,.2,1),height .2s cubic-bezier(.2,.8,.2,1),opacity .15s ease,background-color .2s ease}
@media (prefers-reduced-motion: reduce){.ag-ambient,.ag-hero-art,.ag-slider{transition:none}.ag-hero-text,.ag-scrim,.ag-bubble,.ag-live-dot,.ag-spin,.ag-island-news,.ag-stage-fade,.ag-stage-art,.ag-stage-text,.ag-stage-line::after,.ag-recap,.ag-recap-item{animation:none}.ag-stage-out{transition:none}}

::view-transition{pointer-events:none}
::view-transition-old(root),::view-transition-new(root){animation-duration:.2s}
::view-transition-group(game-art){animation-duration:.36s;animation-timing-function:cubic-bezier(.22,.8,.24,1);overflow:clip;border-radius:20px}
::view-transition-image-pair(game-art){position:absolute;inset:0}
::view-transition-old(game-art),::view-transition-new(game-art){width:100%;height:100%;object-fit:cover;animation-duration:.24s}

.ag-scroll{scrollbar-gutter:stable}
.ag-scroll::-webkit-scrollbar{width:10px;height:10px}
.ag-scroll::-webkit-scrollbar-track{background:transparent}
.ag-scroll::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.14);border-radius:999px;border:3px solid transparent;background-clip:padding-box}
.ag-scroll::-webkit-scrollbar-thumb:hover{background-color:rgba(255,255,255,0.26)}
[data-theme=light] .ag-scroll::-webkit-scrollbar-thumb{background-color:rgba(20,26,40,0.20)}
[data-theme=light] .ag-scroll::-webkit-scrollbar-thumb:hover{background-color:rgba(20,26,40,0.34)}
.ag-search{transition:border-color .15s ease,box-shadow .15s ease,background-color .15s ease}
.ag-search input::placeholder{color:inherit;opacity:.85}
.ag-search input::-webkit-search-cancel-button{display:none}

.ag-flow .ag-lift:hover,.ag-flow .ag-lift:focus-within{transform:none;box-shadow:none!important}
.ag-lift{transition:transform .4s cubic-bezier(.34,1.56,.64,1),box-shadow .3s ease}
.ag-lift:hover,.ag-lift:focus-within{transform:translateY(-6px) scale(1.025);box-shadow:0 26px 54px rgba(10,14,40,.32),inset 0 1px 0 rgba(255,255,255,.55)!important}
.ag-shine{position:relative;overflow:hidden}
.ag-shine::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,rgba(255,255,255,0) 32%,rgba(255,255,255,.30) 48%,rgba(255,255,255,0) 64%);transform:translateX(-130%);transition:transform .9s ease}
.ag-shine:hover::after{transform:translateX(130%)}
.ag-pop{transition:transform .45s cubic-bezier(.34,1.56,.64,1),filter .3s ease}
.ag-pop:hover,.ag-pop:focus-visible,.ag-row:hover .ag-pop,.ag-lift:hover .ag-pop{transform:scale(1.12) rotate(-3deg);filter:drop-shadow(0 10px 18px rgba(0,0,0,.35)) brightness(1.07)}
.ag-row{transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .2s ease}
.ag-row:hover{transform:translateX(4px);box-shadow:inset 0 0 0 999px rgba(127,127,150,.10)}
.ag-chip{transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .2s ease,background .2s ease}
.ag-chip:hover{transform:translateY(-2px) scale(1.06);box-shadow:0 8px 18px rgba(10,14,40,.18)}
.ag-nav{transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .2s ease,background .2s ease}
.ag-nav:hover{transform:translateX(3px);box-shadow:inset 0 0 0 999px rgba(127,127,150,.14)}
.ag-btn{transition:transform .35s cubic-bezier(.34,1.56,.64,1),box-shadow .25s ease}
.ag-btn:hover:not(:disabled){transform:scale(1.05);box-shadow:0 10px 26px rgba(8,10,20,.34)}
.ag-bubble{animation:agBubble .4s cubic-bezier(.3,1.3,.5,1) both}
@keyframes agBubble{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:none}}
.ag-bubble:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.ag-live-dot{animation:agLiveDot 2.2s ease-in-out infinite}
@keyframes agLiveDot{50%{opacity:.35}}
.ag-spin{animation:agSpin 1.4s linear infinite}
@keyframes agSpin{to{transform:rotate(360deg)}}
.ag-island-news{transform-origin:50% 0;animation:agIslandNews .5s cubic-bezier(.3,1.25,.5,1) both}
@keyframes agIslandNews{from{opacity:.4;width:162px;height:26px;border-radius:13px}}
.ag-scrim{animation:agFade .2s ease backwards}
.ag-grow{transition:width .8s cubic-bezier(.2,.8,.2,1)}
.ag-lift:hover .ag-box,.ag-lift:focus-within .ag-box{transform:rotateY(-8deg)!important}
.ag-fx{display:inline-block}
.ag-fx-liso{color:inherit}
.ag-fx-metal{background:linear-gradient(180deg,#FFEBB0 0%,#E2B24E 55%,#B98A2E 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.ag-fx-brilho{background:linear-gradient(100deg,#D9A845 0%,#D9A845 38%,#FFF7DA 50%,#D9A845 62%,#D9A845 100%);background-size:260% 100%;background-position:30% 0;-webkit-background-clip:text;background-clip:text;color:transparent;animation:agShine 3.2s linear infinite}
@keyframes agShine{from{background-position:100% 0}to{background-position:-160% 0}}
.ag-fx-halo{color:#D6E2FF;text-shadow:0 0 10px rgba(110,149,255,.65);animation:agHalo 2.4s ease-in-out infinite alternate}
@keyframes agHalo{from{text-shadow:0 0 4px rgba(110,149,255,.35)}to{text-shadow:0 0 16px rgba(110,149,255,.85)}}
.ag-fx-prisma{background:linear-gradient(90deg,#8AB4FF,#C59BFF,#FF9EC7,#FFD38A,#8AF0C8,#8AB4FF);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:agPrisma 6s linear infinite}
@keyframes agPrisma{from{background-position:0 0}to{background-position:300% 0}}
.ag-fx-brasa{background:linear-gradient(0deg,#FF6A2B 0%,#FFB443 60%,#FFE6A8 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 6px rgba(255,120,40,.45));animation:agBrasa 1.4s ease-in-out infinite alternate}
@keyframes agBrasa{from{filter:drop-shadow(0 0 3px rgba(255,120,40,.30))}to{filter:drop-shadow(0 0 9px rgba(255,140,40,.65))}}
.ag-fx-neon{color:#fff;text-shadow:0 0 4px #FF5FC4,0 0 12px #FF3DB4,0 0 24px #FF3DB4;animation:agNeon 3s infinite}
@keyframes agNeon{0%,18%,22%,60%,64%,100%{opacity:1}20%,62%{opacity:.45}}
.ag-fx-gelo{background:linear-gradient(180deg,#fff,#BFE6FF 45%,#5FA9E6);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:0 0 14px rgba(155,211,255,.45)}
.ag-fx-falha{color:#fff;text-shadow:-1px 0 #FF2E63,1px 0 #1FE5FF;animation:agFalha 2.6s steps(1) infinite}
@keyframes agFalha{0%,100%{text-shadow:-1px 0 #FF2E63,1px 0 #1FE5FF}84%{text-shadow:-4px 0 #FF2E63,4px 1px #1FE5FF;transform:translateX(2px)}88%{text-shadow:3px 0 #FF2E63,-3px -1px #1FE5FF;transform:translateX(-2px)}92%{text-shadow:-1px 0 #FF2E63,1px 0 #1FE5FF;transform:none}}
.ag-fx-ouro{background:linear-gradient(100deg,#94701F,#FFEBB0,#D9A845,#FFF7DA,#94701F,#FFEBB0,#94701F);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:agOuro 5s linear infinite}
@keyframes agOuro{to{background-position:-300% 0}}
.ag-tag-hard{position:relative;overflow:hidden}
.ag-tag-hard::after{content:"";position:absolute;inset:0;width:40%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.5),transparent);transform:translateX(-120%);animation:agTagShine 3.6s infinite}
@keyframes agTagShine{0%{transform:translateX(-120%)}45%,100%{transform:translateX(320%)}}
/* etiquetas com efeito: --c é a cor de cada uma */
.ag-tag{position:relative;isolation:isolate;border:1px solid color-mix(in srgb,var(--c) 55%,transparent);background:color-mix(in srgb,var(--c) 16%,#0b0910);color:color-mix(in srgb,var(--c) 70%,#fff);text-shadow:none}
.ag-tag::before,.ag-tag::after{content:"";position:absolute;inset:0;border-radius:inherit;z-index:-1;pointer-events:none}
.ag-tag[data-e=brilho]::after{z-index:1;background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.75) 50%,transparent 60%) 140% 0/280% 100%;animation:agTgShine 2.8s ease-in-out infinite}
@keyframes agTgShine{from{background-position:140% 0}60%,to{background-position:-60% 0}}
.ag-tag[data-e=neon]{color:#fff;border-color:var(--c);text-shadow:0 0 6px var(--c),0 0 14px var(--c);box-shadow:0 0 10px color-mix(in srgb,var(--c) 70%,transparent),inset 0 0 10px color-mix(in srgb,var(--c) 45%,transparent);animation:agTgNeon 4s infinite}
@keyframes agTgNeon{0%,41%,45%,100%{opacity:1}42%,44%{opacity:.55}}
@property --ag-turn{syntax:"<angle>";inherits:false;initial-value:0deg}
.ag-tag[data-e=orbita]{border-color:transparent;background:#0d0a14}
.ag-tag[data-e=orbita]::before{inset:-1.5px;z-index:-2;background:conic-gradient(from var(--ag-turn),var(--c),transparent 28% 50%,var(--c) 52%,transparent 78%);animation:agTgTurn 2.6s linear infinite}
.ag-tag[data-e=orbita]::after{background:#120e1b}
@keyframes agTgTurn{to{--ag-turn:360deg}}
.ag-tag[data-e=holo]{border-color:transparent;color:#15101f;background:linear-gradient(110deg,#ff9ecb,#ffe39a,#a4ffd0,#9fd2ff,#d2b0ff,#ff9ecb) 0 0/300% 100%;animation:agTgFlow 7s linear infinite}
@keyframes agTgFlow{to{background-position:-300% 0}}
.ag-tag[data-e=fogo]{border-color:#ff7a1f;color:#FFE9B0;background:#2a0b05}
.ag-tag[data-e=fogo]::before{inset:-8px -3px -1px;border-radius:12px;background:radial-gradient(9px 20px at 12% 100%,#ffb43a,transparent),radial-gradient(11px 28px at 32% 100%,#ff6a1f,transparent),radial-gradient(9px 19px at 52% 100%,#ffc24a,transparent),radial-gradient(12px 29px at 72% 100%,#ff5a1a,transparent),radial-gradient(9px 21px at 90% 100%,#ffae35,transparent);filter:blur(1.5px);transform-origin:50% 100%;animation:agTgFlame .55s ease-in-out infinite alternate}
@keyframes agTgFlame{from{transform:scaleY(.82) skewX(-5deg)}to{transform:scaleY(1.12) skewX(5deg)}}
.ag-tag[data-e=gelo]{color:#F2FBFF;border-color:#BDE8FF;background:linear-gradient(180deg,#5b8fb4,#1f4f78 60%,#4a83a8);box-shadow:inset 0 1px 5px rgba(255,255,255,.6),0 0 9px rgba(143,211,255,.4)}
.ag-tag[data-e=gelo]::after{inset:100% 10px auto;height:8px;border-radius:0;background:linear-gradient(#d9f3ff,rgba(155,214,255,.5));clip-path:polygon(0 0,100% 0,96% 40%,92% 0,84% 100%,78% 0,64% 60%,58% 0,46% 90%,40% 0,28% 50%,22% 0,12% 80%,6% 0)}
.ag-tag[data-e=falha]{border-radius:3px!important;border-color:rgba(255,255,255,.4);color:#fff;background:#15131b;text-shadow:-1px 0 #FF2E63,1px 0 #1FE5FF;animation:agTgGlitch 2.4s steps(1) infinite}
@keyframes agTgGlitch{0%,100%{text-shadow:-1px 0 #FF2E63,1px 0 #1FE5FF}62%{text-shadow:-4px 0 #FF2E63,3px 0 #1FE5FF;transform:translateX(2px);clip-path:inset(0 0 45% 0)}65%{text-shadow:3px 0 #FF2E63,-4px 0 #1FE5FF;transform:translateX(-2px);clip-path:inset(38% 0 0 0)}68%{text-shadow:-1px 0 #FF2E63,1px 0 #1FE5FF;transform:none;clip-path:none}}
.ag-tag[data-e=liquido]{color:#241600;border-color:transparent;background:linear-gradient(100deg,#B98A2E,#FFEBB0,#D9A845,#FFF7DA,#B98A2E,#FFEBB0,#B98A2E) 0 0/300% 100%;box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 2px 6px rgba(0,0,0,.5);animation:agTgFlow 6s linear infinite}
.ag-tag[data-e=radar]::before{border:2px solid var(--c);animation:agTgRadar 1.9s ease-out infinite}
@keyframes agTgRadar{from{opacity:.9}to{opacity:0;inset:-8px -12px}}
.ag-tag[data-e=pixel]{border-radius:0!important;border-color:transparent;background:#0d0a14;clip-path:polygon(4px 0,calc(100% - 4px) 0,calc(100% - 4px) 4px,100% 4px,100% calc(100% - 4px),calc(100% - 4px) calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,4px calc(100% - 4px),0 calc(100% - 4px),0 4px,4px 4px);box-shadow:inset 0 0 0 2px var(--c)}
.ag-tag[data-e=pixel]::after{inset:-1px;z-index:1;background:repeating-linear-gradient(90deg,#fff 0 6px,transparent 6px 44px) 0 0/44px 2px repeat-x;animation:agTgMarch 1.2s steps(8) infinite}
@keyframes agTgMarch{to{background-position:44px 0}}
.ag-tag[data-e=galaxia]{border-color:#B49BFF;color:#fff;background:radial-gradient(circle at 20% 30%,#fff 0 .8px,transparent 1.4px) 0 0/23px 17px,radial-gradient(circle at 70% 60%,#ffd9f5 0 .8px,transparent 1.4px) 0 0/31px 21px,linear-gradient(110deg,#1a0f3c,#5b2a86,#1d4e89,#1a0f3c) 0 0/300% 100%;animation:agTgStars 9s linear infinite}
@keyframes agTgStars{to{background-position:-46px 0,31px 0,-300% 0}}
.ag-fx-neon[data-tone=claro]{color:#B0157A;text-shadow:0 0 10px rgba(255,61,180,.45)}
.ag-fx-gelo[data-tone=claro]{background-image:linear-gradient(180deg,#2F7DB8,#1D5C91);text-shadow:none}
.ag-fx-falha[data-tone=claro]{color:#1B1E25}
.ag-fx-ouro[data-tone=claro]{background-image:linear-gradient(100deg,#6E500F,#B07C1C,#6E500F,#C08A24,#6E500F,#B07C1C,#6E500F)}
.ag-fx-metal[data-tone=claro],.ag-fx-brilho[data-tone=claro]{background-image:linear-gradient(100deg,#8A6414 0%,#8A6414 38%,#D9A845 50%,#8A6414 62%,#8A6414 100%)}
.ag-fx-halo[data-tone=claro]{color:#2B50BE;text-shadow:0 0 10px rgba(61,99,214,.35)}
.ag-fx-prisma[data-tone=claro]{background-image:linear-gradient(90deg,#2B50BE,#7A3FC8,#C2306E,#A8650E,#147A5C,#2B50BE)}
.ag-fx-brasa[data-tone=claro]{background-image:linear-gradient(0deg,#B33A0A 0%,#D9661A 60%,#B8860B 100%)}
/* o tema de cada raiz não passa para a que estiver dentro dela (o perfil de um amigo) */
@scope ([data-theme]) to ([data-theme]){
:scope[data-font=cartaz] h1,:scope[data-font=cartaz] h2{font-synthesis:none;font-weight:400!important;letter-spacing:.03em!important}
}
.ag-rich h3{font-size:17px;font-weight:700;margin:20px 0 8px}
.ag-rich h3:first-child{margin-top:0}
.ag-rich h4{font-size:15px;font-weight:700;margin:16px 0 6px}
.ag-rich p{margin:0 0 10px}
.ag-rich ul,.ag-rich ol{margin:0 0 10px;padding-left:22px}
.ag-rich li{margin:2px 0}
.ag-indeterminate{position:relative;overflow:hidden;background:rgba(127,127,150,.18)}
.ag-indeterminate::after{content:"";position:absolute;top:0;bottom:0;left:0;width:35%;background:currentColor;animation:agIndet 1.4s ease-in-out infinite}
@keyframes agIndet{from{transform:translateX(-100%)}to{transform:translateX(300%)}}
@media (prefers-reduced-motion: reduce){
.ag-fx-brilho,.ag-fx-halo,.ag-fx-prisma,.ag-fx-brasa,.ag-fx-neon,.ag-fx-falha,.ag-fx-ouro,.ag-tag-hard::after,.ag-tag,.ag-tag::before,.ag-tag::after,.ag-indeterminate::after{animation:none!important}
.ag-tag[data-e=brilho]::after,.ag-tag[data-e=radar]::before{display:none}
.ag-lift,.ag-pop,.ag-row,.ag-chip,.ag-nav,.ag-btn,.ag-grow,.ag-shine::after{transition:none!important}
.ag-lift:hover,.ag-lift:focus-within,.ag-pop:hover,.ag-pop:focus-visible,.ag-row:hover,.ag-row:hover .ag-pop,.ag-lift:hover .ag-pop,.ag-chip:hover,.ag-nav:hover,.ag-btn:hover:not(:disabled){transform:none!important}
.ag-shine:hover::after{transform:translateX(-130%)}
}
`
