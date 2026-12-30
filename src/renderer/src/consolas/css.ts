import type { ConsoleKey } from '../../../shared/appStyle'
import { ACHIEVEMENTS_CSS, GAME_CSS, LIBRARY_CSS, SCREENS_CSS } from './cssEcras'

const S = (k: ConsoleKey): string => `:scope[data-skin=${k}]`

/** O Início (ConsoleHome): serve a janela, a miniatura das Definições e o Big Picture. */
const HOME = `
:scope:is([data-skin=torres],[data-skin=onda],[data-skin=canais],[data-skin=encaixe]) .ag-home{padding:0 32px 48px!important;gap:28px!important}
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
.cs-anel>*{position:absolute}
.cs-anel-img{width:calc(var(--d)*3.123);height:calc(var(--d)*1.758);left:calc(50% - var(--d)*.814);top:calc(50% - var(--d)*.895);background:center/100% 100% no-repeat;-webkit-mask:radial-gradient(circle at 26.06% 50.9%,#000 calc(var(--d)*.56),transparent calc(var(--d)*.68));mask:radial-gradient(circle at 26.06% 50.9%,#000 calc(var(--d)*.56),transparent calc(var(--d)*.68));pointer-events:none}
.cs-anel-pulso,.cs-anel-luz{width:var(--d);height:var(--d);left:calc(50% - var(--d)/2);top:calc(50% - var(--d)/2);border-radius:50%;pointer-events:none}
.cs-anel-pulso{background:radial-gradient(circle,transparent 58%,#5C9CFF55 68%,transparent 72%);animation:csPulso 3.6s ease-in-out infinite alternate}
.cs-anel-luz{background:conic-gradient(from 0deg,transparent 0 78%,#DDEEFF 88%,transparent 92%);-webkit-mask:radial-gradient(circle,transparent 61%,#000 62% 66%,transparent 67%);mask:radial-gradient(circle,transparent 61%,#000 62% 66%,transparent 67%);animation:csRoda 9s linear infinite}
.cs-centro,.cs-vizinho{padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center;perspective:900px}
.cs-centro{width:calc(var(--d)*.6);height:calc(var(--d)*.54);left:calc(50% - var(--d)*.3);top:calc(50% - var(--d)*.3);animation:csChega .45s cubic-bezier(.2,.9,.3,1.1)}
.cs-centro .cs-obj{width:100%;height:100%;filter:drop-shadow(0 18px 26px rgba(0,0,0,.7)) drop-shadow(0 0 26px #3F7BFF66);animation:csGira 7s ease-in-out infinite}
.cs-centro .cs-caixa{width:auto;height:100%}
.cs-vizinho{width:calc(var(--d)*.27);height:calc(var(--d)*.27);top:calc(50% - var(--d)*.1);opacity:.6;transition:opacity .2s,transform .2s}
.cs-vizinho:is(:hover,:focus-visible){opacity:1;transform:scale(1.08)}
.cs-vizinho .cs-obj{width:100%;height:100%;filter:drop-shadow(0 10px 14px rgba(0,0,0,.6))}
.cs-vizinho .cs-caixa{width:auto}
.cs-vizinho.e{left:calc(50% - var(--d)*.98)}
.cs-vizinho.d{left:calc(50% + var(--d)*.71)}
.cs-pe{display:flex;align-items:center;gap:12px;min-width:0}
.cs-pe>:first-child{flex:1;min-width:0}
.cs-torres .cs-pe{padding:18px 24px;border:1px solid var(--ag-edge);background:color-mix(in srgb,var(--ag-surface) 82%,transparent);box-shadow:inset 0 0 40px #3F7BFF33}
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

.cs-canais-grelha{flex:1;min-height:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr));gap:16px 18px;padding:18px 0 4px}
.cs-canais-grelha>*{position:relative;box-sizing:border-box;min-width:0;padding:0;border:4px solid #B4BDC5;border-radius:26px;overflow:hidden}
.cs-canais-grelha>i{background:repeating-linear-gradient(#E1E6EA 0 3px,#EDF1F4 3px 6px)}
.cs-canais-grelha button{cursor:pointer;background-color:#fff;box-shadow:0 3px 8px rgba(60,80,95,.16);transition:transform .18s,border-color .18s,box-shadow .18s}
.cs-canais-grelha button:is(:hover,:focus-visible,[data-on]){transform:scale(1.035);border-color:#35BEEA;box-shadow:0 0 0 4px #35BEEA44,0 8px 18px rgba(60,80,95,.22);z-index:1}
.cs-canais-grelha img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cs-canais-grelha b{position:absolute;left:0;right:0;bottom:0;padding:5px 12px 6px;background:#FFFFFFEB;color:#36424C;font-size:15px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media (max-width:1060px){.cs-canais-grelha{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr))}}

.cs-home.cs-encaixe{--q:clamp(170px,calc(var(--cs-h) - 318px),300px);padding:12px 8px 0;justify-content:space-between}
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
${S('torres')} .ag-btn{border:1px solid #9FC6FF!important;background:linear-gradient(#3C6FD6,#173A8C)!important;color:#fff!important}
${S('torres')} .ag-main :is(h1,h2){font-weight:600!important;letter-spacing:0!important}
${S('torres')} :is(.ag-pane,.ag-card){box-shadow:inset 0 0 34px #3F7BFF26!important}
${S('onda')} .ag-main h1{font-weight:300!important;font-size:40px!important;letter-spacing:0!important}
${S('onda')} .ag-main h2{font-weight:400!important;letter-spacing:0!important}
${S('canais')} .ag-btn{border:3px solid #35BEEA!important;background:linear-gradient(#fff,#E4F3F9)!important;color:#0A5F80!important}
${S('canais')}:not([data-screen=profile],[data-screen=friends]) .ag-main :is(h1,h2):not(.cs-home *,.ag-jogo *,[data-testid=discover-featured] *,.ag-hero *){color:var(--ag-acc)}
${S('canais')}[data-screen=friends] .ag-main>:is(h1,section h2){color:var(--ag-acc)}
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
