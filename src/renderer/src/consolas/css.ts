import type { ConsoleKey } from '../../../shared/appStyle'
import { ACHIEVEMENTS_CSS, GAME_CSS, LIBRARY_CSS, SCREENS_CSS } from './cssEcras'

const S = (k: ConsoleKey): string => `:scope[data-skin=${k}]`

/** O Início (ConsoleHome): serve a janela, a miniatura das Definições e o Big Picture. */
const HOME = `
:scope:is([data-skin=torres],[data-skin=onda],[data-skin=encaixe]) .ag-home{padding:0 32px 48px!important;gap:28px!important}
:scope[data-skin] .ag-home>.cs-home{grid-column:1/-1}
.cs-home{position:relative;box-sizing:border-box;min-width:0;display:flex;flex-direction:column;color:var(--ag-text)}
.cs-home button{font:inherit;color:inherit}
.cs-home button:focus-visible,.cs-foco:focus-visible{outline:3px solid var(--ag-acc);outline-offset:3px}
.cs-home h2{margin:0;font-family:var(--ag-title);line-height:1.12;text-wrap:balance;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.cs-home p{margin:0;color:var(--ag-sub);font-size:16px}
.cs-acoes{display:flex;align-items:center;gap:12px;flex-shrink:0}
.cs-det{box-sizing:border-box;height:46px;padding:0 22px;border:1px solid var(--ag-edge);border-radius:var(--ag-pill);background:none;color:var(--ag-text);font-weight:600!important;font-size:16px!important;white-space:nowrap;cursor:pointer}
.cs-det:hover{background:var(--ag-field)}
.cs-obj{display:block;max-width:100%;max-height:100%;object-fit:contain}
.cs-caixa{position:relative;height:100%;aspect-ratio:2/3;transform-style:preserve-3d}
.cs-caixa>*{width:100%;height:100%;aspect-ratio:auto!important;border-radius:3px!important;box-shadow:-5px 0 0 #0A0F1F,0 18px 34px rgba(0,0,0,.6)}

.cs-anel{flex:1;min-height:0;position:relative;container-type:size;--d:min(74cqh,46cqw)}
.cs-anel>button{position:absolute;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center;perspective:1100px}
.cs-centro{--w:calc(var(--d)*.4);width:calc(var(--d)*.62);height:calc(var(--d)*.62);left:calc(50% - var(--d)*.31);top:calc(50% - var(--d)*.32);animation:csChega .45s cubic-bezier(.2,.9,.3,1.1)}
.cs-vizinho{--w:calc(var(--d)*.17);width:calc(var(--d)*.3);height:calc(var(--d)*.3);top:calc(50% - var(--d)*.16);opacity:.5;transition:opacity .2s,transform .2s}
.cs-vizinho:is(:hover,:focus-visible){opacity:1;transform:scale(1.08)}
.cs-vizinho.e{left:calc(50% - var(--d)*1.06)}
.cs-vizinho.d{left:calc(50% + var(--d)*.76)}
.cs-cubo{display:block;width:var(--w);height:var(--w);transform-style:preserve-3d;transform:rotateX(-20deg)}
.cs-cubo>span{position:absolute;inset:0;transform-style:preserve-3d;transform:rotateY(-34deg)}
.cs-cubo[data-spin]>span{animation:csCubo 15s linear infinite}
.cs-cubo>span>*{position:absolute!important;inset:0;width:100%;height:100%;backface-visibility:hidden;box-shadow:inset 0 0 0 1px #ffffff66}
.cs-cubo>span>:nth-child(1){transform:translateZ(calc(var(--w)/2))}
.cs-cubo>span>:nth-child(2){transform:rotateY(90deg) translateZ(calc(var(--w)/2))}
.cs-cubo>span>:nth-child(3){transform:rotateY(180deg) translateZ(calc(var(--w)/2))}
.cs-cubo>span>:nth-child(4){transform:rotateY(-90deg) translateZ(calc(var(--w)/2))}
.cs-cubo>span>:nth-child(5){transform:rotateX(90deg) translateZ(calc(var(--w)/2));background:linear-gradient(135deg,#FAFAFD,color-mix(in srgb,var(--ag-bright) 82%,#C8CCD8))}
.cs-cubo>span>:nth-child(6){transform:rotateX(-90deg) translateZ(calc(var(--w)/2));background:var(--ag-field)}
@keyframes csCubo{from{transform:rotateY(-34deg)}to{transform:rotateY(326deg)}}
.cs-pe{display:flex;align-items:center;gap:12px;min-width:0}
.cs-pe>:first-child{flex:1;min-width:0}
.cs-torres .cs-pe{padding:18px 24px;border:1px solid var(--ag-edge);background:color-mix(in srgb,var(--ag-surface) 82%,transparent);box-shadow:inset 0 0 40px color-mix(in srgb,var(--ag-duo) 20%,transparent)}
.cs-torres h2{font-size:30px;font-weight:600;margin-bottom:6px}

.cs-home.cs-onda{display:grid;grid-template-columns:minmax(280px,420px) minmax(0,1fr);gap:0 44px;padding:14px 0 6px}
.cs-lista{display:flex;flex-direction:column;gap:6px;min-width:0;min-height:0;overflow:hidden}
.cs-lista button{display:flex;align-items:center;gap:16px;min-width:0;padding:6px;border:0;background:none;text-align:left;cursor:pointer;opacity:.72;transition:opacity .2s}
.cs-lista button:is(:hover,[aria-current]){opacity:1}
.cs-lista span{min-width:0;flex:1}
.cs-lista strong{display:block;font-size:19px;line-height:1.2;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-lista small{display:none;margin-top:4px;font-size:14px;line-height:1.35;color:var(--ag-sub)}
.cs-mini{position:relative;flex:none;width:112px;aspect-ratio:460/215;overflow:hidden;transition:width .3s cubic-bezier(.2,.8,.2,1)}
.cs-mini img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cs-lista button[aria-current]{padding:10px 6px}
.cs-lista button[aria-current] .cs-mini{width:168px;box-shadow:0 0 0 2px #fff,0 0 24px var(--ag-bright)}
.cs-lista button[aria-current] strong{font-size:25px;font-weight:600;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.cs-lista button[aria-current] small{display:block}
.cs-grande{position:relative;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;gap:16px;padding:0 0 10px}
.cs-grande-img{position:absolute;inset:0 0 110px;overflow:hidden;-webkit-mask:linear-gradient(#000 45%,transparent 98%),linear-gradient(90deg,transparent,#000 26% 90%,transparent);-webkit-mask-composite:source-in;mask:linear-gradient(#000 45%,transparent 98%),linear-gradient(90deg,transparent,#000 26% 90%,transparent);mask-composite:intersect;animation:csSurge .5s ease-out}
.cs-grande-img img{width:100%;height:100%;object-fit:cover}
.cs-grande>:not(.cs-grande-img){position:relative}
.cs-onda h2{font-size:42px;font-weight:300;text-shadow:0 2px 18px rgba(4,20,58,.8)}
.cs-pct{display:flex;align-items:center;gap:14px;width:min(420px,100%);font-size:16px;font-variant-numeric:tabular-nums}


.bp-inicio .cs-home.cs-encaixe{justify-content:center;gap:26px}
.cs-encaixe header{display:flex;justify-content:space-between;align-items:center}
.cs-encaixe header button{display:flex;align-items:center;gap:12px;padding:0;border:0;background:none;font-size:16px;font-weight:600;cursor:pointer}
.cs-encaixe time{font-size:18px;font-weight:600;font-variant-numeric:tabular-nums}
.cs-encaixe h2{color:var(--ag-acc);font-size:26px;font-weight:600;-webkit-line-clamp:1}
.cs-fila{display:flex;gap:20px;margin:0 -8px;padding:16px;overflow-x:auto;scrollbar-width:none;scroll-behavior:smooth}
.cs-fila::-webkit-scrollbar{display:none}
.cs-fila button{flex:0 0 var(--q);width:var(--q);height:var(--q);padding:0;border:0;border-radius:10px;overflow:hidden;background:var(--ag-surface);cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.16);transition:transform .18s}
.cs-fila button>*{width:100%;height:100%;border-radius:0!important}
.cs-fila button:hover{transform:translateY(-3px)}
.cs-fila button[aria-current]{animation:csAnel 1.3s ease-in-out infinite alternate}
.cs-fila .todos{flex-basis:calc(var(--q)*.62);display:grid;place-content:center;justify-items:center;gap:14px;background:none;box-shadow:none;font-weight:600}
.cs-fila .todos>*{width:auto;height:auto}
.cs-fila .todos i{width:74px;height:74px;border-radius:50%!important;background:conic-gradient(from 0deg,#2BA8DB 0 25%,#F2604C 0 50%,#6CC04A 0 75%,#F4B942 0);-webkit-mask:radial-gradient(circle at 34% 34%,#000 9px,transparent 10px),radial-gradient(circle at 66% 34%,#000 9px,transparent 10px),radial-gradient(circle at 34% 66%,#000 9px,transparent 10px),radial-gradient(circle at 66% 66%,#000 9px,transparent 10px);mask:radial-gradient(circle at 34% 34%,#000 9px,transparent 10px),radial-gradient(circle at 66% 34%,#000 9px,transparent 10px),radial-gradient(circle at 34% 66%,#000 9px,transparent 10px),radial-gradient(circle at 66% 66%,#000 9px,transparent 10px)}
`

/** O que muda em todos os ecrãs. */
const ALL = `
${S('torres')} .ag-btn{border:1px solid var(--ag-bright)!important;background:linear-gradient(color-mix(in srgb,var(--ag-btn) 84%,#fff),color-mix(in srgb,var(--ag-btn) 70%,#000))!important;color:#fff!important}
${S('torres')} .ag-main :is(h1,h2){font-weight:600!important;letter-spacing:0!important}
${S('torres')} :is(.ag-pane,.ag-card){box-shadow:inset 0 0 34px color-mix(in srgb,var(--ag-duo) 15%,transparent)!important}
${S('onda')} .ag-main h1{font-weight:300!important;font-size:40px!important;letter-spacing:0!important}
${S('onda')} .ag-main h2{font-weight:400!important;letter-spacing:0!important}
`

export const CONSOLE_CSS = `@scope (.ag-root) to (.ag-root){${HOME}${LIBRARY_CSS}${ACHIEVEMENTS_CSS}${GAME_CSS}${SCREENS_CSS}${ALL}}
@keyframes csPulso{from{opacity:.25}to{opacity:.95}}
@keyframes csRoda{to{transform:rotate(1turn)}}
@keyframes csGira{0%,100%{transform:translateY(4px) rotateY(-24deg)}50%{transform:translateY(-8px) rotateY(24deg)}}
@keyframes csChega{from{opacity:0;transform:scale(.6)}}
@keyframes csSurge{from{opacity:0}}
@keyframes csAnel{from{box-shadow:0 0 0 4px var(--ag-bg),0 0 0 9px #12A9C9}to{box-shadow:0 0 0 4px var(--ag-bg),0 0 0 9px #6FE3F2}}
@media (prefers-reduced-motion:reduce){:is(.cs-home,.cs-bib,.cs-conq,.cs-disco) *{animation:none!important;transition:none!important}:is(.cs-fila button[aria-current],.cs-quadros button[aria-pressed=true]>:first-child){box-shadow:0 0 0 4px var(--ag-bg),0 0 0 9px #12A9C9}}
:is(.cs-home,.bd)[data-parado] *{animation-play-state:paused!important}
`
