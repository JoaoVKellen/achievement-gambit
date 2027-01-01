const U = ':scope[data-skin=urso]'
/** contorno em píxeis: quatro sombras duras, sem cantos */
const BOX = '0 -4px 0 var(--ag-edge),0 4px 0 var(--ag-edge),-4px 0 0 var(--ag-edge),4px 0 0 var(--ag-edge)'

/** As cores dos peixes servem também no aviso, que abre fora da janela principal. */
export const PEIXE_CSS = `
.ur-peixe{display:inline-grid;place-items:center;flex:none}
.ur-peixe img{display:block;transform:rotate(62deg)}
.ur-peixe[data-r=incomum] img{filter:sepia(1) hue-rotate(60deg) saturate(2.2)}
.ur-peixe[data-r=rara] img{filter:sepia(1) hue-rotate(165deg) saturate(3.4) brightness(.95)}
.ur-peixe[data-r=epica] img{filter:sepia(1) hue-rotate(235deg) saturate(3)}
.ur-peixe[data-r=lendaria] img{filter:sepia(1) saturate(5) hue-rotate(-8deg) brightness(1.12)}
.ur-peixe[data-falta] img{filter:brightness(0);opacity:.3}
[data-theme=dark] .ur-peixe[data-falta] img{filter:brightness(0) invert(.8)}
`

/** O rio, que também se desenha no arranque e ao abrir um jogo. */
const RIO_CSS = `
.ur-rio{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none;background:#97b9cf}
.ur-palco{position:absolute;right:0;bottom:0;width:3734px;height:1112px;background:0 0/100% 100%;transform-origin:100% 100%;transition:transform .9s cubic-bezier(.3,.8,.3,1)}
.ur-palco video{position:absolute;right:0;top:150px;width:834px;height:962px;-webkit-mask:linear-gradient(90deg,transparent,#000 40px),linear-gradient(transparent,#000 40px);-webkit-mask-composite:source-in;mask:linear-gradient(90deg,transparent,#000 40px),linear-gradient(transparent,#000 40px);mask-composite:intersect}
.ur-palco .ur-puxa{opacity:0;transition:opacity .45s}
.ur-palco .ur-puxa.on{opacity:1;transition:opacity .08s}
.ur-luz{position:absolute;inset:0;mix-blend-mode:multiply;animation:urLuz 1.2s both}
@keyframes urLuz{from{opacity:0}}
[data-luz=manha]>.ur-luz{mix-blend-mode:soft-light;opacity:.55;background:linear-gradient(#dff4ff,#fff6d8 60%,#d9f3ff)}
[data-luz=por]>.ur-luz{opacity:.85;background:linear-gradient(#cbb2e8,#ffb190 46%,#ffb58c 60%,#c396bd)}
[data-luz=noite]>.ur-luz{background:linear-gradient(#25307a,#5a68b4 48%,#6674bd 64%,#37479a)}
`

/** O tema do urso. Entra no @scope da janela (App.tsx), por isso a raiz é :scope. */
export const URSO_CSS = `${RIO_CSS}@scope (.ag-root) to (.ag-root){${PEIXE_CSS}
${U}{--ur-mad:#a86f3d;--ur-mad2:#8a5529;--ur-mel:#e39a33;--ur-tinta:#3b2212;--ur-sombra:0 12px 0 #0003}
${U}[data-theme=dark]{--ur-mad:#6b4526;--ur-mad2:#543419;--ur-mel:#f0b04e}
${U} :is(h1,h2,h3){font-family:var(--ag-title)!important;font-weight:400!important;letter-spacing:.3px!important}
${U} .ag-main h2:not(.ur-caixa h2){font-size:30px!important;line-height:1.1}
${U} .ag-main h1{font-size:56px!important;line-height:1!important;font-weight:400!important}
${U} button:focus-visible,${U} input:focus-visible{outline:4px solid #fff!important;outline-offset:4px}
${U} .ur-ceu{margin:0;font-size:clamp(44px,4.4vw,64px)!important;text-shadow:0 2px 0 #fff4,0 0 14px #fff6}
${U}[data-theme=dark] .ur-ceu{text-shadow:0 2px 0 #0006}

/* caixas de pergaminho com contorno de madeira */
.ur-caixa,${U} .ag-main :is(.ag-pane,.ag-card,.ag-tile,.ag-jogo,.ag-hero):not(.ag-pane *,.ag-card *){border:0!important;border-radius:0!important;box-shadow:${BOX},var(--ur-sombra)!important}
.ur-caixa{background:var(--ag-surface);color:var(--ag-text);margin:4px;font-size:15px;line-height:1.4}
.ur-caixa p{margin:0}
${U} .ag-main :is(.ag-pane,.ag-card) :is(.ag-pane,.ag-card,.ag-tile){border:0!important;box-shadow:inset 0 0 0 3px var(--ag-field)!important}
${U} .ag-main .ag-btn{border:0!important;border-radius:0!important;box-shadow:0 0 0 3px var(--ag-edge),inset 0 -4px 0 #0002!important}
${U} .ag-main .ag-btn:active{transform:translateY(2px)}
${U} .ag-main .ag-solto{background:var(--ag-surface)!important;border:0!important;border-radius:0!important;box-shadow:0 0 0 3px var(--ag-edge),inset 0 -4px 0 #0002!important}
/* o filtro escolhido e as linhas soltas não podem ficar diretamente sobre o rio */
${U} .ag-main [role=group]:not([style*=padding])>.ag-chip[aria-pressed=true]{background:var(--ur-mel)!important;color:#3b2212!important}
${U} .ag-main>.ag-volta{padding:5px 14px 6px 9px!important;background:var(--ag-surface)!important;color:var(--ag-text)!important;box-shadow:0 0 0 3px var(--ag-edge);text-shadow:none!important}
${U} [role=progressbar]{height:16px!important;min-height:16px!important;max-height:16px!important;border-radius:0!important;background:var(--ag-field)!important;box-shadow:inset 0 0 0 3px var(--ag-edge);padding:3px;box-sizing:border-box}
${U} [role=progressbar]>div{height:10px!important;border-radius:0!important;background:linear-gradient(90deg,#0000 75%,#0002 0) 0 0/12px 100%,var(--ur-mel)!important}

/* o lugar do urso fica livre à direita; nos ecrãs com muito texto há uma folha por baixo */
${U} .ag-home{display:flex!important;gap:26px!important}
${U} .ag-main{z-index:1}
@media (min-width:1100px){
${U}[data-screen=home] .ag-main{flex:0 1 min(860px,57%)!important;padding-right:10px!important}
${U}:is([data-screen=library],[data-screen=achievements],[data-screen=game]) .ag-main{flex:0 1 calc(100% - 300px)!important;padding-right:18px!important}
}
${U}:is([data-screen=discover],[data-screen=friends],[data-screen=profile],[data-screen=settings]) .ag-main{background:color-mix(in srgb,var(--ag-bg) 95%,transparent);box-shadow:${BOX};margin:18px 24px 40px 14px;align-self:flex-start}
${U}:is([data-screen=library],[data-screen=achievements],[data-screen=game]) .ag-main>:is(header,p,section>h2,div>h2){text-shadow:0 1px 0 var(--ag-bg),0 0 10px var(--ag-bg),0 0 10px var(--ag-bg)}
${U}:is([data-screen=library],[data-screen=achievements],[data-screen=game],[data-screen=home]) .ag-main :is(h1,h2,p,header span,.ag-volta):not(.ur-caixa *,.ag-pane *,.ag-card *,.ag-jogo *,.ag-hero *){text-shadow:0 1px 0 var(--ag-bg),0 0 8px var(--ag-bg),0 0 14px var(--ag-bg)}

/* texto solto sobre o rio: a cor secundária perde-se ao pôr do sol */
${U}:is([data-screen=library],[data-screen=achievements],[data-screen=game],[data-screen=home]) .ag-main p:not(.ur-caixa *,.ag-pane *,.ag-card *,.ag-jogo *,.ag-hero *,[role=status]){color:var(--ag-text)!important}

/* Início */
${U} .ag-home>.ag-piece{width:100%}
${U} .ag-piece>section{align-items:stretch!important}
${U} .ag-main select{background-color:var(--ag-surface)!important;border:0!important;border-radius:0!important;box-shadow:0 0 0 3px var(--ag-edge)}
${U} .ag-piece>section>div:has(>.ag-tile){display:grid!important;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))!important;gap:22px 18px!important}
${U} .ag-main section>div>h2+:is(span,button):not(.ag-pane *){background:var(--ag-surface);color:var(--ag-text)!important;padding:2px 9px 3px!important;box-shadow:0 0 0 2px var(--ag-edge);border:0!important;border-radius:0!important;text-shadow:none!important}
.ur-inicio{display:flex;flex-direction:column;gap:22px;min-width:0}
.ur-destaque{display:grid;grid-template-columns:minmax(0,310fr) minmax(0,430fr);min-height:270px}
.ur-foto{position:relative;overflow:hidden;box-shadow:4px 0 0 var(--ag-edge);margin-right:4px}
.ur-logo{position:absolute;left:22px;bottom:20px;max-width:76%;max-height:96px;object-fit:contain;filter:drop-shadow(0 3px 0 #0009)}
.ur-destaque>div:last-child{padding:20px 22px 18px;display:flex;flex-direction:column;gap:10px;min-width:0}
.ur-destaque h2,.ur-abre h2{margin:0;font-size:40px;line-height:1;overflow-wrap:anywhere}
.ur-destaque p{color:var(--ag-sub);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.ur-acao{display:flex;flex-wrap:wrap;gap:16px;margin-top:auto;padding:4px}
.ur-bt{min-height:46px;padding:0 22px;border:0;font:400 24px var(--ag-title);color:var(--ag-text);background:var(--ag-field);box-shadow:${BOX},inset 0 -5px 0 #0002;cursor:pointer}
.ur-bt:hover{filter:brightness(1.07)}
.ur-bt:active{transform:translateY(3px)}
.ur-bt.sim{color:#fff3d6;background:#c2351c;box-shadow:${BOX},inset 0 -6px 0 #8f2412,inset 0 3px 0 #ffffff40}
.ur-capa{position:relative;display:block;width:100%;padding:0;border:0;background:var(--ur-mad);color:inherit;font:inherit;cursor:pointer;box-shadow:${BOX},var(--ur-sombra);transition:transform .18s steps(4)}
.ur-capa:is(:hover,:focus-visible,[aria-pressed=true]){transform:translateY(-10px)}
.ur-capa[aria-pressed=true]{box-shadow:0 -4px 0 var(--ur-mel),0 4px 0 var(--ur-mel),-4px 0 0 var(--ur-mel),4px 0 0 var(--ur-mel),0 20px 0 #0002}
.ur-capa[data-fora] img{filter:saturate(.25) brightness(.72)}
.ur-capa em{position:absolute;left:0;right:0;bottom:0;padding:5px;background:#3b2212;color:#ffe9c2;font-style:normal;font-size:13px;text-align:center}
.ur-fila{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:20px;padding:12px 4px 4px}
.ur-num{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.ur-num>div{display:grid;gap:2px;align-content:start;padding:11px 15px;min-width:0}
.ur-num>div+div,.ur-balde>div+div{box-shadow:-4px 0 0 var(--ag-edge)}
.ur-num b{font:400 25px/1.1 var(--ag-title)}
.ur-num span,.ur-balde span{font-size:13px;color:var(--ag-sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Biblioteca */
.ur-prateleiras{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:38px 0;padding:6px 4px 30px}
.ur-prateleiras>div{position:relative;padding:0 13px}
.ur-prateleiras>div::after{content:"";position:absolute;left:0;right:0;top:100%;height:20px;background:var(--ur-mad);box-shadow:inset 0 5px 0 #fff3,inset 0 -6px 0 var(--ur-mad2),0 -4px 0 var(--ag-edge),0 4px 0 var(--ag-edge),0 14px 0 #0003}
.ur-prateleiras .ur-capa{box-shadow:0 0 0 4px var(--ag-edge)}

/* Conquistas */
.ur-balde{display:grid;grid-template-columns:repeat(5,minmax(0,1fr))}
.ur-balde>div{display:flex;align-items:center;gap:8px;padding:10px 12px;min-width:0}
.ur-balde>div>div{display:grid;min-width:0}
.ur-balde b{font:400 34px/1 var(--ag-title)}

/* menu */
.ur-menu{display:flex;box-sizing:border-box;position:relative;z-index:6}
.ur-menu button{position:relative;border:0;padding:0;margin:0;color:inherit;font:inherit;cursor:pointer}
.ur-menu b{font-weight:400}
.ur-menu svg{display:block;width:20px;height:20px}
.ur-icones{flex-direction:column;align-self:flex-start;gap:4px;margin:22px 0 0 16px;padding:5px;color:var(--ic,var(--ag-text))}
.ur-icones button{width:44px;height:42px;display:grid;place-items:center;background:none}
.ur-icones button:hover:not([aria-current]){background:#fff3d640}
.ur-icones b{position:absolute;left:56px;top:5px;z-index:9;padding:5px 11px;white-space:nowrap;background:#3b2212;color:#ffe9c2;font:400 18px/22px var(--ag-title);opacity:0;pointer-events:none}
.ur-icones button:not([aria-current]):is(:hover,:focus-visible) b{opacity:1}
.ur-icones [aria-current]{background:var(--ur-mel);color:#3b2212;box-shadow:0 -3px 0 var(--ag-edge),0 3px 0 var(--ag-edge),-3px 0 0 var(--ag-edge),3px 0 0 var(--ag-edge)}
.ur-menu[data-cor=mel]{--ic:#f0b04e}.ur-menu[data-cor=creme]{--ic:#fff3d6}.ur-menu[data-cor=neon]{--ic:#ff7bd0}
.ur-icones:not([data-cor=madeira]){background:#3b2212;box-shadow:0 0 0 4px #150c07}
.ur-menu[data-cor=neon] svg{filter:drop-shadow(0 0 4px #ff4fbf)}
.ur-icones[data-cor=neon] [aria-current]{background:#ff4fbf}
.ur-placas{flex:0 0 74px;gap:12px;padding:0 36px;align-items:flex-start}
.ur-placas button{margin-top:22px;height:44px;padding:0 17px;display:flex;align-items:center;gap:8px;font:400 23px var(--ag-title);color:#fff3d6;background:var(--ur-mad);box-shadow:${BOX},inset 0 -6px 0 var(--ur-mad2),inset 0 3px 0 #ffffff3a;transform-origin:50% -22px;text-shadow:0 2px 0 #3b2212}
.ur-pequenas button{height:36px;padding:0 13px;font-size:19px}
.ur-placas svg{width:17px;height:17px;color:var(--ic,inherit)}
.ur-placas button::before,.ur-placas button::after{content:"";position:absolute;bottom:calc(100% + 4px);left:14px;width:4px;height:22px;background:var(--ag-edge)}
.ur-placas button::after{left:auto;right:14px}
.ur-placas button:hover{animation:urBaloica .7s ease-in-out}
.ur-placas [aria-current]{margin-top:28px;background:var(--ur-mel);color:#3b2212;text-shadow:none}
.ur-placas [aria-current] svg{color:inherit;filter:none}
.ur-placas [aria-current]::before,.ur-placas [aria-current]::after{height:28px}
@keyframes urBaloica{25%{transform:rotate(2.5deg)}60%{transform:rotate(-2deg)}}

/* o urso */
.ur-toque{position:absolute;z-index:2;padding:0;border:0;background:none;border-radius:200px;cursor:pointer}
.ur-fala{position:absolute;z-index:3;width:290px;box-sizing:border-box;margin:0;padding:14px 17px;font-size:16px;line-height:1.35;pointer-events:none;animation:urFala .35s both}
.ur-fala::after{content:"";position:absolute;right:120px;top:100%;border:12px solid transparent;border-top:16px solid var(--ag-surface);margin-top:-1px;filter:drop-shadow(0 4px 0 var(--ag-edge))}
@keyframes urFala{from{opacity:0;transform:translateY(10px)}}

/* abrir um jogo */
.ur-abre{position:absolute;left:clamp(24px,10vw,150px);top:50%;translate:0 -50%;display:flex;gap:30px;align-items:center;max-width:min(680px,52vw);padding:28px 40px 28px 28px;animation:urFala .4s .25s both}
.ur-abre img{flex:none;width:170px;height:255px;object-fit:cover;box-shadow:0 0 0 4px var(--ag-edge)}
.ur-abre>div{display:grid;gap:12px;min-width:0}
.ur-abre h2{font-size:52px;font-weight:400;font-family:var(--ag-title)}
.ur-sub{font-size:13px;color:var(--ag-sub)}
.ur-enche{height:16px;padding:3px;box-sizing:border-box;background:var(--ag-field);box-shadow:inset 0 0 0 3px var(--ag-edge)}
.ur-enche i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#0000 75%,#0002 0) 0 0/12px 100%,var(--ur-mel);transform-origin:0 50%;animation:urEnche 20s cubic-bezier(.1,.7,.3,1) both}
@keyframes urEnche{from{width:0}to{width:94%}}
@media (max-width:1000px){.ur-destaque{grid-template-columns:minmax(0,1fr)}.ur-foto{min-height:170px;margin:0 0 4px;box-shadow:0 4px 0 var(--ag-edge)}.ur-num{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (prefers-reduced-motion:reduce){:is(.ur-capa,.ur-fala,.ur-abre,.ur-enche i,.ur-placas button,.ur-luz){animation:none!important;transition:none!important}}
}`
