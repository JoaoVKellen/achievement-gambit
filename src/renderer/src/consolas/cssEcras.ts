import type { ConsoleKey } from '../../../shared/appStyle'

const S = (k: ConsoleKey): string => `:scope[data-skin=${k}]`
/** Encaixe: a imagem em cima e o texto por baixo, na cor do tema */
const CLEAR = ':scope[data-skin=encaixe]'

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
.cs-modo{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:14px}
.cs-modo>span{font-size:15px;color:var(--ag-sub);font-variant-numeric:tabular-nums}
.cs-tira{position:relative;height:312px;margin:0 -28px;overflow:clip;touch-action:pan-y;user-select:none;cursor:grab;transition:--esq .3s;-webkit-mask:linear-gradient(90deg,transparent,#000 var(--esq) calc(100% - 130px),transparent);mask:linear-gradient(90deg,transparent,#000 var(--esq) calc(100% - 130px),transparent)}
.cs-carril{position:absolute;left:28px;top:12px;transition:transform .42s cubic-bezier(.22,.8,.24,1);will-change:transform}
.cs-carril button{position:absolute;left:0;top:0;width:148px;height:148px;padding:0;border:0;border-radius:4px;overflow:hidden;cursor:pointer;transform-origin:0 0;transition:transform .42s cubic-bezier(.22,.8,.24,1),width .42s cubic-bezier(.22,.8,.24,1),height .42s cubic-bezier(.22,.8,.24,1),box-shadow .3s}
.cs-carril button[aria-pressed=true]{width:284px;height:284px;box-shadow:0 0 0 3px #fff,0 10px 26px rgba(0,16,50,.5)}
.cs-carril button:hover:not([aria-pressed=true]){box-shadow:0 0 0 2px rgba(255,255,255,.7)}
.cs-carril button:focus-visible{outline-offset:5px}
.cs-carril button>*{width:100%!important;border-radius:0!important}
.cs-tira[data-puxa]{cursor:grabbing}
.cs-tira[data-puxa] .cs-carril{transition:none}
.cs-tira[data-puxa] .cs-carril button{pointer-events:none}
.cs-passa{position:absolute;top:12px;width:78px;height:148px;display:grid;place-items:center;padding:0;border:0;background:none;color:#fff!important;cursor:pointer;opacity:0;transition:opacity .2s;filter:drop-shadow(0 1px 5px rgba(0,10,40,.9))}
.cs-passa.e{left:14px}
.cs-passa.e svg{rotate:180deg}
.cs-passa.d{right:8px}
.cs-tira:hover .cs-passa{opacity:.85}
.cs-passa:hover{opacity:1!important}
.cs-legenda{position:relative;height:136px;margin:-140px 0 18px;padding-left:312px;display:flex;flex-direction:column;justify-content:space-between;pointer-events:none;transform:translateX(var(--lead));width:calc(100% - var(--lead));box-sizing:border-box;transition:transform .42s cubic-bezier(.22,.8,.24,1)}
.cs-legenda>*{min-width:0;pointer-events:auto;width:fit-content;max-width:100%}
.cs-legenda>div:first-child{animation:csSurge .4s ease-out}
.cs-legenda h2{margin:0;font-size:36px;line-height:1.15;font-weight:300!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-legenda p{margin:4px 0 0;color:var(--ag-sub);font-size:15px}

.cs-cartao{position:relative;overflow:clip;border:1px solid color-mix(in srgb,var(--ag-duo) 22%,#6F7482);background:#3B3E48;color:#fff;text-shadow:-1px 0 #14161C,1px 0 #14161C,0 -1px #14161C,0 1px #14161C,0 2px 4px rgba(0,0,0,.5)}
.cs-cartao::before{content:"";position:sticky;top:0;display:block;height:100vh;margin-bottom:-100vh;background:radial-gradient(62% 58% at 36% 40%,color-mix(in srgb,var(--ag-duo) 2%,#DCDDDF),color-mix(in srgb,var(--ag-duo) 5%,#ABADB2) 48%,color-mix(in srgb,var(--ag-duo) 9%,#6C6F77) 80%,color-mix(in srgb,var(--ag-duo) 12%,#4A4D55))}
.cs-cartao>header{position:sticky;top:0;z-index:2;display:flex;justify-content:space-between;gap:28px;padding:18px 28px 26px;background:linear-gradient(color-mix(in srgb,var(--ag-duo) 9%,#5C5F67) 74%,transparent)}
.cs-cartao>header>div{position:relative;min-width:0;display:grid;align-content:start}
.cs-cartao>header>div:first-child{flex:none;padding-left:34px}
.cs-cartao>header>div:last-child{justify-items:end;text-align:right;animation:csSurge .3s ease-out}
.cs-cartao>header i{position:absolute;left:0;top:3px;width:19px;height:23px;border-radius:2px;background:linear-gradient(#E9EBF0,#E9EBF0) 50% 78%/9px 4px no-repeat,linear-gradient(135deg,#4A4F5C,#15171D);box-shadow:0 0 0 1px #0B0C10,inset 0 1px 0 #8D93A2}
.cs-cartao strong{font-size:20px;line-height:1.3;font-weight:600}
.cs-cartao h2{margin:0;font-size:24px;line-height:1.2;color:#FFF04D;font-weight:600!important;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-cartao>header span{font-size:15px;line-height:1.4}
.cs-pecas{position:relative;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px 8px;padding:6px 22px 20px}
.cs-pecas button{position:relative;min-width:0;height:218px;padding:0 6px;border:0;background:none;text-shadow:inherit;cursor:pointer;content-visibility:auto;contain-intrinsic-size:auto 218px;scroll-margin:110px 0 110px}
.cs-pecas button::before{content:"";position:absolute;left:50%;top:84px;width:220px;height:220px;margin:-110px;border-radius:50%;background:radial-gradient(closest-side,#fff,rgba(255,255,255,.86) 26%,rgba(255,255,255,.34) 58%,transparent);opacity:0;scale:.7;transition:opacity .3s,scale .3s;pointer-events:none}
.cs-pecas button[aria-pressed=true]{content-visibility:visible;z-index:1}
.cs-pecas button[aria-pressed=true]::before{opacity:1;scale:1}
.cs-pecas .cx-cena{height:168px;aspect-ratio:auto;--w:calc(94px*var(--s));transition:translate .2s,scale .25s cubic-bezier(.2,.8,.2,1)}
.cs-pecas .cx-cena::before{left:22%;right:20%;bottom:4px;height:15px}
.cs-pecas .cx{top:49%}
.cs-pecas button:is(:hover,:focus-visible) .cx-cena{translate:0 -5px}
.cs-pecas button[aria-pressed=true] .cx-cena{scale:1.12}
.cs-pecas button>span{position:relative;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;padding:2px 2px 0;font-size:15px;line-height:1.25;font-weight:600;text-align:center}
.cs-pecas button[aria-pressed=true]>span{color:#FFF04D}
.cs-pecas button:focus-visible{outline:2px solid #fff;outline-offset:-2px}
.cs-cartao>footer{position:sticky;bottom:0;z-index:2;display:flex;justify-content:flex-end;align-items:center;gap:12px;padding:26px 28px 18px;text-shadow:none;background:linear-gradient(transparent,color-mix(in srgb,var(--ag-duo) 11%,#3F424B) 45%)}
.cs-cartao .cs-det{border-color:rgba(255,255,255,.55);background:rgba(12,14,20,.55);color:#fff}
.cs-cartao .ag-btn{height:46px!important}
.cs-resumo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr) minmax(0,1fr);gap:14px}
.cs-resumo>*{margin:0;padding:20px 22px;border:1px solid var(--ag-edge);background:color-mix(in srgb,var(--ag-surface) 72%,transparent)}
.cs-resumo dt{font-size:15px;color:var(--ag-sub)}
.cs-resumo dd{margin:10px 0 0;font-size:24px}
.cs-resumo dd.cs-pct{font-size:15px;width:auto}
.cs-quadros{display:grid;grid-template-columns:repeat(auto-fill,minmax(164px,1fr));gap:22px 20px}
.cs-quadros button{min-width:0;padding:0;border:0;background:none;text-align:left;cursor:pointer}
.cs-quadros button>:first-child{border-radius:10px!important;transition:transform .16s}
.cs-quadros button span{display:block;margin-top:14px;font-size:15px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-quadros button:hover>:first-child{transform:translateY(-3px)}
.cs-quadros button[aria-pressed=true]>:first-child{animation:csAnel 1.3s ease-in-out infinite alternate}
.cs-quadros button[aria-pressed=true] span{color:var(--ag-acc)}
`

/** As conquistas por jogo (ConsoleAchievements). */
export const ACHIEVEMENTS_CSS = `
.cs-conq h2{margin:0;font-size:24px;line-height:1.2}
.cs-conq strong{font-weight:600}
.cs-memoria{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(270px,1fr);min-height:400px;border:1px solid var(--ag-edge);overflow:hidden}
.cs-objetos{display:grid;grid-template-columns:repeat(auto-fill,minmax(126px,1fr));grid-auto-rows:146px;align-content:start;gap:8px;max-height:480px;overflow-y:auto;box-sizing:border-box;padding:20px;background:radial-gradient(78% 80% at 40% 40%,color-mix(in srgb,var(--ag-duo) 2%,#DCDDDF),color-mix(in srgb,var(--ag-duo) 5%,#ABADB2) 48%,color-mix(in srgb,var(--ag-duo) 9%,#6C6F77) 82%,color-mix(in srgb,var(--ag-duo) 12%,#4A4D55))}
.cs-objetos button{position:relative;display:grid;place-items:center;padding:12px;border:2px solid transparent;background:none;cursor:pointer;content-visibility:auto}
.cs-objetos .cs-obj{position:relative;z-index:1;width:100%;height:102px;transition:transform .2s}
.cs-objetos .cs-caixa{--w:calc(60px*var(--s));aspect-ratio:auto}
.cs-objetos i{position:absolute;left:22%;right:22%;bottom:12px;height:14px;border-radius:50%;background:radial-gradient(rgba(6,8,16,.6),transparent 70%)}
.cs-objetos button:is(:hover,:focus-visible) .cs-obj{transform:translateY(-6px)}
.cs-objetos button[aria-pressed=true]{background:radial-gradient(closest-side,#fff,rgba(255,255,255,.86) 28%,rgba(255,255,255,.3) 62%,transparent)}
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
${S('torres')} .ag-jogo>.ag-faixa-veu{background:linear-gradient(90deg,color-mix(in srgb,var(--ag-side) 94%,transparent),color-mix(in srgb,var(--ag-side) 70%,transparent) 45%,color-mix(in srgb,var(--ag-side) 35%,transparent))!important}
.cs-disco{position:absolute!important;right:30px;top:50%;width:min(42%,440px);transform:translateY(-50%)}
.cs-disco .cx-cena{--s:1.34;--w:calc(42cqw*var(--s));aspect-ratio:1.42;perspective:1300px}
.cs-disco .cx[data-aberta]{transform:translate(20cqw,-3cqw) rotateX(calc(-7deg - var(--my)*6deg)) rotateY(calc(12deg + var(--mx)*12deg)) scale3d(var(--e),var(--e),var(--e))}
.cs-disco .cx[data-aberta] .cx-tampa{transform:translateZ(calc(var(--d)*.5)) rotateY(-142deg)}
.cs-disco .cx[data-aberta] .cx-rotulo{animation-duration:14s}
${S('onda')} .ag-jogo{min-height:max(420px,calc(var(--ag-h,100vh) - 380px))!important}
${S('onda')} .ag-jogo h1{font-size:52px!important;font-weight:300!important}
${CLEAR} .ag-jogo{padding:352px 28px 24px!important;background:var(--ag-surface)}
${CLEAR} .ag-jogo>.ag-faixa{bottom:auto!important;height:328px!important}
${CLEAR} .ag-jogo>.ag-faixa-veu{display:none}
${CLEAR} .ag-jogo :is(h1,p,p button,a,button:not(.ag-btn),.ag-etiqueta){color:var(--ag-text)!important}
${CLEAR} .ag-jogo :is(a,button:not(.ag-btn)){border-color:var(--ag-edge)!important}
${CLEAR} .ag-jogo .ag-etiqueta{background:var(--ag-field)!important}
${S('encaixe')} .ag-jogo{border-radius:18px!important}
`

/** Loja, Amigos, Perfil e Definições: o conteúdo é o de sempre, só a disposição muda. */
const SIDE = ':scope:is([data-skin=torres],[data-skin=onda],[data-skin=encaixe])[data-screen=settings]'
const PROMO = ':is([data-testid=promo-card],[data-testid=explore-card])'
export const SCREENS_CSS = `
${S('torres')} .ag-main :is(div:has(>${PROMO})){gap:30px 0!important}
${S('torres')} ${PROMO}{border-radius:0!important;border:1px solid var(--ag-side)!important;box-shadow:0 11px 0 var(--ag-field),0 22px 18px -6px rgba(0,0,0,.6)!important}
${S('torres')} ${PROMO}:is(:hover,:focus-within){border-color:var(--ag-bright)!important;z-index:1}
${S('onda')} .ag-main :is(div:has(>${PROMO})){grid-template-columns:repeat(auto-fill,minmax(184px,1fr))!important;gap:12px!important}
${S('onda')} ${PROMO}{border-radius:4px!important}
${S('onda')} ${PROMO}>button:first-child{aspect-ratio:1.18!important}
${S('onda')} ${PROMO}:is(:hover,:focus-within){outline:3px solid #fff}
${S('encaixe')} ${PROMO}{border-radius:10px!important}
${S('encaixe')} ${PROMO}:is(:hover,:focus-within){animation:csAnel 1.3s ease-in-out infinite alternate;z-index:1}

:scope[data-screen=friends] [data-friend-who]{zoom:1.25}
${S('torres')}[data-screen=friends] li:has([data-friend-who]){margin:4px 0;padding:12px 16px!important;border:1px solid transparent!important;border-left:3px solid var(--ag-acc)!important;background:linear-gradient(90deg,color-mix(in srgb,var(--ag-surface) 88%,transparent),color-mix(in srgb,var(--ag-surface) 62%,transparent))}
${S('torres')}[data-screen=friends] [data-friend-who]>span::before{content:"";position:absolute;inset:-9px;border-radius:50%;background:radial-gradient(circle at 36% 30%,color-mix(in srgb,var(--ag-bright) 60%,transparent),color-mix(in srgb,var(--ag-acc) 33%,transparent) 34%,color-mix(in srgb,var(--ag-duo) 13%,transparent) 58%,transparent 70%);box-shadow:0 0 18px color-mix(in srgb,var(--ag-acc) 40%,transparent)}
${S('torres')}[data-screen=friends] [data-friend-who]{gap:18px!important;padding-left:8px}
${S('onda')}[data-screen=friends] li:has([data-friend-who]){max-width:860px;box-sizing:border-box;padding:14px 18px!important}
${S('onda')}[data-screen=friends] li:has([data-friend-who]):hover{background:var(--ag-field)}
${CLEAR}[data-screen=friends] ul:has([data-friend-who]){display:grid;gap:20px;margin-top:10px!important}
${S('encaixe')}[data-screen=friends] ul:has([data-friend-who]){grid-template-columns:repeat(auto-fill,minmax(252px,1fr))}
${S('encaixe')}[data-screen=friends] li:has([data-friend-who]){flex-direction:column;gap:16px!important;padding:24px 14px 18px!important;border:0!important;border-radius:14px;background:var(--ag-surface);overflow:hidden;text-align:center}
${S('encaixe')}[data-screen=friends] li:has([data-friend-who])>div:has([data-friend-who]){flex:none!important}
${S('encaixe')}[data-screen=friends] [data-friend-who]{flex-direction:column;width:auto!important}
${S('encaixe')}[data-screen=friends] [data-friend-who]>span:first-child{zoom:1.9}
${CLEAR}[data-screen=friends] [data-friend-actions]{justify-content:center;gap:8px!important;flex-wrap:wrap}

${S('torres')} .pf-headbox{border:1px solid color-mix(in srgb,var(--ag-duo) 60%,var(--ag-sub))!important;box-shadow:0 0 34px color-mix(in srgb,var(--ag-duo) 33%,transparent)!important;clip-path:polygon(26px 0,100% 0,100% 100%,0 100%,0 26px)}
${S('onda')} :is(.pf-headbox,.pf-cell>*){border-radius:0!important}
${S('onda')} .pf-headbox{border-top:3px solid #fff!important}

:scope:is([data-skin=torres],[data-skin=onda],[data-skin=encaixe]) .ag-partes>[role=tablist]{display:flex!important;width:auto!important;box-sizing:border-box;background:none!important;border:0!important;box-shadow:none!important;backdrop-filter:none!important}
:scope:is([data-skin=torres],[data-skin=onda],[data-skin=encaixe]) .ag-partes>[role=tablist]>span:first-child{display:none!important}
@media (min-width:1180px){
${SIDE} .ag-main{display:grid!important;grid-template-columns:230px minmax(0,1fr);column-gap:34px!important;align-items:start}
${SIDE} .ag-main>:is(:first-child,.ag-partes~.ag-partes){grid-column:1/-1}
${SIDE} .ag-partes{position:sticky;top:12px}
${SIDE} .ag-partes>[role=tablist]{flex-direction:column;padding:0!important}
${SIDE} .ag-partes [role=tab]{justify-content:flex-start;height:46px!important}
}
@media (max-width:1179px){${SIDE} .ag-partes>[role=tablist]{flex-wrap:wrap;padding:0!important}}
${S('torres')} .ag-partes [role=tab]{border-radius:0!important;font-size:18px!important;font-weight:500!important;color:var(--ag-sub)!important}
${S('torres')} .ag-partes [aria-selected=true]{color:#fff!important;text-shadow:0 0 14px var(--ag-acc),0 0 26px var(--ag-duo);background:linear-gradient(90deg,color-mix(in srgb,var(--ag-duo) 33%,transparent),transparent)!important}
${S('onda')} .ag-partes [role=tab]{border-radius:0!important;font-size:19px!important;font-weight:400!important;color:var(--ag-sub)!important}
${S('onda')} .ag-partes [aria-selected=true]{color:#fff!important;font-weight:600!important;background:linear-gradient(90deg,#ffffff38,transparent)!important;box-shadow:inset 3px 0 #fff}
${S('encaixe')} .ag-partes [role=tab]{border-radius:6px!important;font-size:16px!important;color:var(--ag-text)!important}
${S('encaixe')} .ag-partes [aria-selected=true]{color:var(--ag-acc)!important;background:var(--ag-field)!important;box-shadow:inset 4px 0 #12A9C9}
`
