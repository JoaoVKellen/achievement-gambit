import type { ConsoleKey } from '../../../shared/appStyle'

const S = (k: ConsoleKey): string => `:scope[data-skin=${k}]`
/** Canais e Encaixe: a imagem em cima e o texto por baixo, na cor do tema */
const CLEAR = ':scope:is([data-skin=canais],[data-skin=encaixe])'

/** A Biblioteca (ConsoleLibrary). */
export const LIBRARY_CSS = `
.cs-bib{min-width:0}
:is(.cs-bib,.cs-conq) button{font:inherit;color:inherit}
.cs-bib [data-out]>:first-child{filter:saturate(.35);opacity:.7}
.cs-barra{position:sticky;bottom:14px;z-index:3;display:flex;align-items:center;gap:12px;margin-top:20px;padding:14px 20px;border:1px solid var(--ag-edge);border-radius:calc(var(--ag-r,1)*14px);background:var(--ag-surface);box-shadow:0 12px 30px rgba(0,0,0,.32)}
.cs-barra>div{flex:1;min-width:0}
.cs-barra strong{display:block;font-size:21px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--ag-title)}
.cs-barra span{font-size:14px;color:var(--ag-sub)}
.cs-barra .ag-btn{height:46px!important}
.cs-estante{display:flex;flex-direction:column;gap:22px}
.cs-estante>div{display:flex;align-items:flex-end;height:262px;padding:0 20px;box-sizing:border-box;border-bottom:12px solid #26345C;background:linear-gradient(transparent 60%,#3F7BFF1F);box-shadow:0 14px 18px -8px rgba(0,0,0,.6);content-visibility:auto;contain-intrinsic-size:auto 262px}
.cs-estante button{position:relative;box-sizing:border-box;flex:0 0 46px;width:46px;height:228px;margin-right:4px;padding:0;border:1px solid #05070F;cursor:pointer;overflow:hidden;background:linear-gradient(90deg,#05070F,#2A3148 18%,#141A2B 60%,#04060D);transition:transform .18s}
.cs-estante button:is(:hover,:focus-visible){transform:translateY(-8px);border-color:#BBD6FF}
.cs-estante button:focus-visible{outline:3px solid var(--ag-acc)}
.cs-estante button i{position:absolute;left:6px;right:6px;top:8px;height:26px;border-radius:2px}
.cs-estante button span{position:absolute;left:0;right:0;top:44px;bottom:8px;writing-mode:vertical-rl;line-height:46px;font-size:15px;font-weight:600;color:#DCE9FF;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-estante button[aria-pressed=true]{flex-basis:164px;width:164px;height:242px;margin:0 6px 0 2px;border-color:#BBD6FF;box-shadow:0 0 26px #3F7BFF}
.cs-tira{display:flex;align-items:flex-start;gap:12px;height:304px;margin:0 -8px;padding:8px;overflow-x:auto;scrollbar-width:thin;box-sizing:border-box}
.cs-tira button{flex:0 0 160px;width:160px;height:160px;padding:0;border:0;border-radius:4px;overflow:hidden;cursor:pointer;transition:flex-basis .28s cubic-bezier(.2,.8,.2,1),width .28s,height .28s}
.cs-tira button[aria-pressed=true]{flex-basis:268px;width:268px;height:268px;box-shadow:0 0 0 3px #fff,0 10px 26px rgba(0,16,50,.5)}
.cs-tira button>*{width:100%!important;border-radius:0!important}
.cs-resumo{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(0,1fr) minmax(0,1.2fr);gap:14px}
.cs-resumo>*{margin:0;padding:20px 22px;border:1px solid var(--ag-edge);background:color-mix(in srgb,var(--ag-surface) 72%,transparent)}
.cs-resumo h2{margin:0;font-size:32px;line-height:1.15}
.cs-resumo p{margin:6px 0 18px;color:var(--ag-sub);font-size:15px}
.cs-resumo dt{font-size:15px;color:var(--ag-sub)}
.cs-resumo dd{margin:10px 0 0;font-size:24px}
.cs-resumo dd.cs-pct{font-size:15px;width:auto}
@media (max-width:1000px){.cs-resumo{grid-template-columns:1fr 1fr}.cs-resumo>div{grid-column:1/-1}}
.cs-quadros{display:grid;grid-template-columns:repeat(auto-fill,minmax(164px,1fr));gap:22px 20px}
.cs-quadros button{min-width:0;padding:0;border:0;background:none;text-align:left;cursor:pointer}
.cs-quadros button>:first-child{border-radius:10px!important;transition:transform .16s}
.cs-quadros button span{display:block;margin-top:14px;font-size:15px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-quadros button:hover>:first-child{transform:translateY(-3px)}
.cs-quadros button[aria-pressed=true]>:first-child{animation:csAnel 1.3s ease-in-out infinite alternate}
.cs-quadros button[aria-pressed=true] span{color:var(--ag-acc)}
.cs-cartoes{display:grid;grid-template-columns:repeat(auto-fill,minmax(172px,1fr));gap:20px}
.cs-cartoes article{min-width:0;box-sizing:border-box;display:flex;flex-direction:column;padding:10px 10px 12px;border:4px solid #C7D0D7;border-radius:24px;background:var(--ag-surface);box-shadow:0 3px 8px rgba(60,80,95,.14);transition:transform .16s,border-color .16s;content-visibility:auto;contain-intrinsic-size:auto 310px}
.cs-cartoes article:is(:hover,:focus-within){transform:translateY(-3px);border-color:#35BEEA}
.cs-cartoes button.cs-foco{padding:0;border:0;background:none;border-radius:14px;overflow:hidden;cursor:pointer}
.cs-cartoes button.cs-foco>*{border-radius:14px!important}
.cs-cartoes strong{margin:10px 4px 0;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-cartoes small{margin:2px 4px 10px;min-height:18px;font-size:13px;color:var(--ag-sub)}
`

/** As conquistas por jogo (ConsoleAchievements). */
export const ACHIEVEMENTS_CSS = `
.cs-conq h2{margin:0;font-size:24px;line-height:1.2}
.cs-conq strong{font-weight:600}
.cs-memoria{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(270px,1fr);min-height:400px;border:1px solid var(--ag-edge);overflow:hidden}
.cs-objetos{display:grid;grid-template-columns:repeat(auto-fill,minmax(126px,1fr));grid-auto-rows:146px;align-content:start;gap:8px;max-height:480px;overflow-y:auto;box-sizing:border-box;padding:20px;background:radial-gradient(95% 110% at 14% 0,#B4BFD3,#7C89A5 40%,#2A3249 92%)}
.cs-objetos button{position:relative;display:grid;place-items:center;padding:12px;border:2px solid transparent;background:none;cursor:pointer;content-visibility:auto}
.cs-objetos .cs-obj{position:relative;z-index:1;width:100%;height:102px;transition:transform .2s}
.cs-objetos .cs-caixa{width:auto}
.cs-objetos i{position:absolute;left:22%;right:22%;bottom:12px;height:14px;border-radius:50%;background:radial-gradient(#0B143099,transparent 70%)}
.cs-objetos button:is(:hover,:focus-visible) .cs-obj{transform:translateY(-6px)}
.cs-objetos button[aria-pressed=true]{border-color:#fff;background:#FFFFFF2E;box-shadow:0 0 22px #BBD6FF99}
.cs-objetos button:focus-visible{outline:3px solid #fff}
.cs-objetos button[aria-pressed=true] img.cs-obj{animation:csGira 6s ease-in-out infinite}
.cs-gravado{display:flex;flex-direction:column;gap:14px;padding:24px;background:color-mix(in srgb,var(--ag-surface) 88%,transparent);min-width:0}
.cs-gravado>[role=progressbar]{flex:none!important}
.cs-gravado p{margin:0;color:var(--ag-sub);font-size:15px}
.cs-gravado ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px;flex:1}
.cs-gravado li{display:flex;justify-content:space-between;gap:14px;font-size:15px}
.cs-gravado li span{color:var(--ag-sub);font-size:14px;white-space:nowrap}
.cs-gravado .cs-det{align-self:flex-start}
.cs-nivel{display:flex;align-items:center;gap:26px;flex-wrap:wrap;padding:18px 26px;border:1px solid var(--ag-edge);background:color-mix(in srgb,var(--ag-surface) 72%,transparent)}
.cs-nivel>div>span{font-size:15px;color:var(--ag-sub)}
.cs-nivel>div>strong{display:block;font-size:50px;font-weight:300;line-height:1}
.cs-xp{flex:1 1 220px;display:flex;flex-direction:column;gap:10px}
.cs-xp>[role=progressbar]{flex:none!important}
.cs-conq-onda ul{list-style:none;display:flex;gap:22px;margin:0;padding:0}
.cs-nivel li{display:grid;justify-items:center;gap:2px}
.cs-nivel li strong{font-size:22px}
.cs-nivel li span{font-size:13px;color:var(--ag-sub)}
.cs-porjogo{display:flex;flex-direction:column;margin-top:14px}
.cs-porjogo button{display:flex;align-items:center;gap:20px;width:100%;box-sizing:border-box;padding:10px 14px;border:0;border-bottom:1px solid var(--ag-edge);background:none;text-align:left;cursor:pointer}
.cs-porjogo button:hover{background:var(--ag-field)}
.cs-porjogo button>div{flex:1;min-width:0}
.cs-porjogo strong{display:block;font-size:19px;font-weight:400;margin-bottom:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-porjogo .cs-pct{font-size:14px}
.cs-porjogo li{display:flex;align-items:center;gap:7px;min-width:52px;font-size:16px;font-variant-numeric:tabular-nums}
.cs-porjogo li[data-zero]{opacity:.5}
.cs-conq-onda>.cs-det{margin-top:14px}
@media (max-width:1100px){.cs-porjogo ul{gap:8px}}
.cs-mural{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:22px 20px;padding:26px 24px 30px;border:4px solid #C7D0D7;border-radius:26px;background:#FBFCFD;box-shadow:inset 0 2px 10px rgba(60,80,95,.12)}
.cs-mural button{position:relative;min-width:0;padding:0;border:3px solid #35BEEA;border-radius:14px;overflow:hidden;background:#fff;color:#36424C;text-align:left;cursor:pointer;box-shadow:0 5px 12px rgba(60,80,95,.2);rotate:-1.6deg;transition:rotate .18s,transform .18s}
.cs-mural button:nth-child(3n+2){rotate:1.3deg}
.cs-mural button:nth-child(4n){rotate:-.6deg}
.cs-mural button:hover{rotate:0deg;transform:translateY(-4px)}
.cs-mural .cs-mini{width:100%;display:block}
.cs-mural button>:is(img,i:not(.cs-mini)){position:absolute;right:12px;bottom:52px;width:46px;height:46px;border-radius:12px;border:3px solid #fff;display:grid;place-items:center;box-shadow:0 2px 6px rgba(0,0,0,.2)}
.cs-mural button>span{display:block;height:76px;box-sizing:border-box;padding:14px}
.cs-mural strong{display:block;font-size:16px;padding-right:56px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-mural small{display:block;margin-top:3px;font-size:13px;color:#55626D;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-lado{display:grid;grid-template-columns:minmax(230px,320px) minmax(0,1fr);gap:28px}
.cs-lado>div:first-child{display:flex;flex-direction:column;gap:4px;max-height:560px;overflow-y:auto;padding:6px}
.cs-lado>div:first-child button{display:flex;align-items:center;gap:14px;padding:9px;border:0;border-radius:10px;background:none;text-align:left;cursor:pointer}
.cs-lado>div:first-child button:hover{background:var(--ag-field)}
.cs-lado>div:first-child button[aria-pressed=true]{background:var(--ag-surface);box-shadow:0 0 0 3px #12A9C9}
.cs-lado button>span{min-width:0}
.cs-lado>div:first-child strong{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-lado>div:first-child small{font-size:13px;color:var(--ag-sub)}
.cs-lado .cs-mini{width:84px;border-radius:6px}
.cs-lado header{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;padding:6px 4px 16px;border-bottom:1px solid var(--ag-edge)}
.cs-lado header>div{flex:1;min-width:0;display:grid;gap:10px}
.cs-linhas{max-height:480px;overflow-y:auto}
`

/** A página do jogo: os botões são os de sempre; muda o cabeçalho (.ag-jogo). */
export const GAME_CSS = `
${S('torres')} .ag-jogo{min-height:400px!important;border:1px solid var(--ag-edge);padding-right:min(46%,470px)!important}
${S('torres')} .ag-jogo>.ag-faixa-veu{background:linear-gradient(90deg,rgba(5,8,22,.94),rgba(5,8,22,.7) 45%,rgba(5,8,22,.35))!important}
.cs-disco{position:absolute!important;right:36px;top:50%;width:min(40%,400px);aspect-ratio:1.42;transform:translateY(-50%);pointer-events:none}
.cs-disco>i{position:absolute;right:0;top:6%;height:88%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#0A0F1F 0 7%,#C9D6EE 7.5% 16%,transparent 16.5%),var(--cs-capa) center/cover;box-shadow:0 0 0 3px #C9D6EE99,0 10px 34px rgba(0,0,0,.7);animation:csRoda 14s linear infinite}
.cs-disco>span{position:absolute;left:0;top:0;height:100%;aspect-ratio:2/3;box-shadow:-9px 0 0 #0A0F1F,0 16px 34px rgba(0,0,0,.7)}
.cs-disco>span>*{width:100%;height:100%;aspect-ratio:auto!important;border-radius:2px!important}
${S('onda')} .ag-jogo{min-height:max(420px,calc(var(--ag-h,100vh) - 380px))!important}
${S('onda')} .ag-jogo h1{font-size:52px!important;font-weight:300!important}
${CLEAR} .ag-jogo{padding:352px 28px 24px!important;background:var(--ag-surface)}
${CLEAR} .ag-jogo>.ag-faixa{bottom:auto!important;height:328px!important}
${CLEAR} .ag-jogo>.ag-faixa-veu{display:none}
${CLEAR} .ag-jogo :is(h1,p,p button,a,button:not(.ag-btn),.ag-etiqueta){color:var(--ag-text)!important}
${CLEAR} .ag-jogo :is(a,button:not(.ag-btn)){border-color:var(--ag-edge)!important}
${CLEAR} .ag-jogo .ag-etiqueta{background:var(--ag-field)!important}
${S('canais')} .ag-jogo{border:5px solid #35BEEA;border-radius:34px!important}
${S('canais')} .ag-jogo .ag-btn{height:60px!important;padding:0 44px!important;font-size:21px!important}
${S('encaixe')} .ag-jogo{border-radius:18px!important}
`
