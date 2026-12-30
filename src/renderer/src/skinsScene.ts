/**
 * Os temas com cenário (Eclipse, Cripta, Vitral, Horizonte, Espectro, Tarot, Novela 98 e Aero): bordas, disposição do Início e menus.
 * SCENE_CSS entra no @scope de skins.ts, por isso a raiz é :scope.
 */
const S = (k: string): string => `:scope[data-skin=${k}]`
const C = '[data-piece=continuar]'
const GRID = `${C} section>div:last-child`
const svg = (s: string): string => `url("data:image/svg+xml,${encodeURIComponent(s)}")`
const ARCH = svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 100V42C2 22 26 8 50 0C74 8 98 22 100 42V100Z"/></svg>')
const plain = (k: string): string => `${S(k)}[data-border][data-border]:not([data-layout=continuo]) ${C} .ag-card.ag-card`

const bordered = (...k: string[]): string => `:scope:is(${k.map((x) => `[data-border=${x}]`).join(',')})`
/** molduras largas: no destaque vão por cima da arte, em vez de a encolher */
const ALL = bordered('vitral', 'horizonte', 'espectro', 'tarot', 'novela', 'aero', 'morcegos')
/** sem a Novela 98, que põe o texto do destaque numa caixa de diálogo */
const INSET = bordered('vitral', 'horizonte', 'espectro', 'tarot', 'aero', 'morcegos')
/** com o contorno recortado: a arte acaba antes, para não se ver por fora */
const OPEN = bordered('horizonte', 'espectro', 'novela', 'aero', 'morcegos')

export const SCENE_CSS = `
${OPEN} .ag-hero.ag-hero.ag-hero{background:none!important;box-shadow:none!important}
${OPEN} .ag-hero>:is(img:not(.ag-hero-cover),.ag-hero-veil){clip-path:inset(12px round 6px)}
${ALL}:not([data-layout=continuo]) .ag-hero.ag-hero{border:0!important;border-image:none!important;height:372px!important}
${ALL} .ag-hero::after{content:"";position:absolute;inset:0;z-index:4;pointer-events:none;border:var(--bd-w) solid transparent;border-image:var(--bd) var(--bd-s) / var(--bd-w) round}
${INSET} .ag-hero-box{left:58px!important;bottom:48px!important}
${INSET} .ag-hero-cover{right:62px!important;bottom:52px!important}
${ALL} .ag-hero>div:has(>button):not(.ag-hero-box){margin:22px 28px}
${INSET} .ag-hero-box>div:has(>button){margin:4px 0 0}
:scope:is([data-skin=eclipse],[data-skin=vitral],[data-skin=cripta],[data-skin=tarot]) [data-piece=continuar] .ag-card::after{display:none!important}
${[['cripta', '#EBD9A6'], ['vitral', '#FFD37A'], ['tarot', '#F6DC94'], ['novela', '#FFE08A']].map(([k, c]) => `${S(k)}:not([data-screen=profile],[data-screen=friends]) .ag-main :is(h1,h2):not(.ag-hero h2){color:${c}}`).join('\n')}
${S('eclipse')} .ag-hero-veil{background:linear-gradient(90deg,rgba(5,6,9,.94) 0%,rgba(5,6,9,.72) 38%,transparent 72%)!important}
${S('eclipse')} :is(h1,h2){letter-spacing:.04em!important;font-weight:600!important}
${S('eclipse')} ${GRID}{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))!important;gap:26px 22px!important}
${plain('eclipse')}{border:0!important;border-image:none!important;background:none!important;overflow:visible!important;content-visibility:visible!important;align-items:center;text-align:center}
${S('eclipse')} ${C} .ag-card>:first-child{width:188px;height:188px;border-radius:50%;box-shadow:0 0 0 3px #050609,0 0 0 5px #E9ECF4,0 0 26px 6px rgba(255,86,60,.55),0 0 70px 8px rgba(255,60,40,.25);transition:box-shadow .3s}
${S('eclipse')} ${C} .ag-card:hover>:first-child{box-shadow:0 0 0 3px #050609,0 0 0 6px #fff,0 0 40px 14px rgba(255,86,60,.75),0 0 90px 20px rgba(255,60,40,.35)}
${S('eclipse')} ${C} .ag-card button[data-game-art]{height:188px!important;border-radius:50%;overflow:hidden;justify-content:center;align-items:flex-end!important;padding-bottom:34px!important;text-align:center!important}
${S('eclipse')} ${C} .ag-card>:first-child>div{left:50%!important;translate:-50% 0;top:-8px!important}
${S('eclipse')} ${C} .ag-card>:last-child{align-self:stretch;padding:18px 6px 4px!important}
${S('eclipse')} ${C} .ag-card>:last-child>:first-child{flex-direction:column;gap:2px!important}

${S('cripta')} :is(h1,h2):not(.ag-hero h2){font-weight:400!important;font-size:30px!important}
${S('cripta')} .ag-hero h2{font-weight:400!important;font-size:46px!important}
${S('cripta')} :is(.ag-hero-art,.ag-art){filter:sepia(.35) saturate(.8) contrast(1.05)}
${S('cripta')} ${GRID}{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))!important;gap:22px!important}
${plain('cripta')}{border:0!important;border-image:none!important;border-radius:130px 130px 4px 4px!important;background:linear-gradient(#4b4537,#29251c 60%,#1b1812)!important;padding:12px 12px 6px;box-shadow:inset 0 0 0 2px #857758,inset 0 0 0 6px #1b1812,inset 0 0 0 7px #6E624A,0 14px 24px rgba(0,0,0,.6)!important}
${S('cripta')} ${C} .ag-card button[data-game-art]{height:200px!important;border-radius:118px 118px 0 0;overflow:hidden;justify-content:center;text-align:center!important}
${S('cripta')} ${C} .ag-card>:first-child>div{left:50%!important;translate:-50% 0;top:30px!important}
${S('cripta')} ${C} .ag-card>:last-child>:first-child{flex-direction:column;align-items:center;gap:0!important}

${S('vitral')} :is(h1,h2):not(.ag-hero h2){font-size:32px!important;font-weight:600!important;letter-spacing:0!important}
${S('vitral')} .ag-hero h2{font-size:52px!important;font-weight:600!important;letter-spacing:0!important}
${S('vitral')} ${GRID}{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))!important;gap:20px!important}
${plain('vitral')}{border:0!important;border-image:none!important;overflow:visible!important;background:none!important;content-visibility:visible!important}
${S('vitral')} ${C} .ag-card>:first-child{padding:7px 7px 0;background:linear-gradient(#8b91a8,#3a3f52);-webkit-mask:${ARCH} 0 0/100% 100%;mask:${ARCH} 0 0/100% 100%}
${S('vitral')} ${C} .ag-card button[data-game-art]{height:270px!important;-webkit-mask:${ARCH} 0 0/100% 100%;mask:${ARCH} 0 0/100% 100%;justify-content:center;text-align:center!important}
${S('vitral')} ${C} .ag-card button[data-game-art]::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,transparent calc(50% - 2px),#23273a calc(50% - 2px) calc(50% + 2px),transparent calc(50% + 2px)),linear-gradient(transparent 62px,#23273a 62px 66px,transparent 66px);opacity:.9;clip-path:inset(0 0 50% 0)}
${S('vitral')} ${C} .ag-card:nth-child(5n+1) button::before,${S('vitral')} ${C} .ag-card button[data-game-art]::before{content:"";position:absolute;inset:0;z-index:1;mix-blend-mode:color;opacity:.6;background:linear-gradient(160deg,#B3202A,#E8912B);pointer-events:none}
${S('vitral')} ${C} .ag-card:nth-child(5n+2) button[data-game-art]::before{background:linear-gradient(160deg,#1F4FA8,#36B0C9)}
${S('vitral')} ${C} .ag-card:nth-child(5n+3) button[data-game-art]::before{background:linear-gradient(160deg,#1E7A4A,#D7B33C)}
${S('vitral')} ${C} .ag-card:nth-child(5n+4) button[data-game-art]::before{background:linear-gradient(160deg,#6A2C91,#D0486B)}
${S('vitral')} ${C} .ag-card:hover button[data-game-art]::before{opacity:0}
${S('vitral')} ${C} .ag-card .ag-btn::before{display:none}
${S('vitral')} ${C} .ag-card>:first-child>div{left:50%!important;translate:-50% 0;top:auto!important;bottom:10px;z-index:3}
${S('vitral')} ${C} .ag-card button[data-game-art]{padding-bottom:44px!important}
${S('vitral')} ${C} .ag-card>:last-child{background:#171A26;box-shadow:inset 0 0 0 2px #555B72}
${S('vitral')} ${C} .ag-card>:last-child>:first-child{flex-direction:column;gap:0!important}

${S('horizonte')} :is(h1,h2){text-transform:uppercase;letter-spacing:.02em!important}
${S('horizonte')} .ag-main h2:not(.ag-hero h2){font-size:18px!important}
${S('horizonte')} .ag-hero h2{font-size:32px!important}
${S('horizonte')} .ag-hero-veil{background:linear-gradient(90deg,rgba(6,3,4,.95) 0%,rgba(6,3,4,.7) 40%,transparent 75%)!important}
${S('horizonte')} ${GRID}{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))!important;gap:16px!important;perspective:1100px;padding:10px 0 60px}
${plain('horizonte')}{border:1px solid rgba(255,120,70,.5)!important;border-image:none!important;border-radius:18px!important;content-visibility:visible!important;transform-origin:0 50%;transition:transform .5s cubic-bezier(.2,.8,.2,1);box-shadow:0 0 30px rgba(255,80,40,.18)!important}
${S('horizonte')} ${C} .ag-card.ag-card:nth-child(4n+1){transform:rotateY(18deg) translateY(0)}
${S('horizonte')} ${C} .ag-card.ag-card:nth-child(4n+2){transform:rotateY(8deg) translateY(12px) rotate(.8deg)}
${S('horizonte')} ${C} .ag-card.ag-card:nth-child(4n+3){transform:rotateY(-6deg) translateY(30px) rotate(2deg)}
${S('horizonte')} ${C} .ag-card.ag-card:nth-child(4n){transform:rotateY(-16deg) translateY(56px) rotate(3.6deg) scale(.95)}
${S('horizonte')} ${C} .ag-card.ag-card:hover{transform:none!important}
${S('horizonte')} ${C} .ag-card>:last-child>:first-child{flex-direction:column;gap:0!important}

${S('espectro')} :is(h1,h2):not(.ag-hero h2){font-size:42px!important;font-weight:700!important;letter-spacing:0!important}
${S('espectro')} .ag-hero h2{font-size:58px!important;letter-spacing:0!important;line-height:1!important}
${S('espectro')} :is(.ag-hero-art,.ag-art){filter:grayscale(1) contrast(1.6) brightness(1.05)}
${S('espectro')} .ag-hero-veil{background:radial-gradient(circle,transparent 1.1px,rgba(0,0,0,.82) 1.6px) 0 0/4px 4px,linear-gradient(90deg,rgba(0,0,0,.96) 0%,rgba(0,0,0,.6) 42%,transparent 75%)!important}
${S('espectro')} ${C} .ag-card button[data-game-art]>span[aria-hidden]{background:radial-gradient(circle,transparent 1px,rgba(0,0,0,.8) 1.5px) 0 0/4px 4px,linear-gradient(transparent 40%,#000)!important}
${S('espectro')} ${GRID}{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))!important;gap:14px!important}
${plain('espectro')}{border:2px solid #F4F4F4!important;border-image:none!important;background:#0d0d0d!important}
${S('espectro')} ${C} .ag-card.ag-card:first-child{grid-column:span 2;grid-row:span 2}
${S('espectro')} ${C} .ag-card.ag-card:first-child>:first-child{flex:1}
${S('espectro')} ${C} .ag-card.ag-card:first-child button[data-game-art]{height:100%!important;min-height:380px}
${S('espectro')} ${C} .ag-card.ag-card:first-child button[data-game-art]>span:last-child{font-family:var(--ag-title);font-size:52px!important}
${S('espectro')} ${C} .ag-card:hover{border-color:#D81E1E!important}
${S('espectro')} ${C} .ag-card>:last-child>:first-child{flex-direction:column;gap:0!important}

${S('tarot')} [data-testid=content]{padding-bottom:104px!important;box-sizing:border-box}
${S('tarot')} .ag-main{padding-left:44px!important}
${S('tarot')} :is(h1,h2){font-weight:700!important;letter-spacing:.02em!important}
${S('tarot')} .ag-main h2:not(.ag-hero h2){font-size:26px!important}
${S('tarot')} .ag-hero h2{font-size:42px!important}
${S('tarot')} :is(.ag-hero-art,.ag-art){filter:sepia(.45) saturate(.95) hue-rotate(-8deg)}
${S('tarot')} .ag-hero-veil{background:linear-gradient(90deg,rgba(8,13,34,.95) 0%,rgba(8,13,34,.72) 40%,transparent 75%)!important}
${S('tarot')} ${GRID}{grid-template-columns:repeat(auto-fill,minmax(215px,1fr))!important;gap:20px!important;counter-reset:arcano}
${plain('tarot')}{counter-increment:arcano;border:2px solid #B8923F!important;border-image:none!important;border-radius:14px!important;background:#F4E8C8!important;color:#22264A!important;padding:9px;position:relative;box-shadow:0 14px 26px rgba(0,0,0,.45)!important;transition:transform .35s cubic-bezier(.2,.8,.2,1)!important}
${S('tarot')} ${C} .ag-card::after{display:none!important}
${S('tarot')} ${C} .ag-card.ag-card:hover{transform:translateY(-10px) rotate(-1.4deg)!important}
${S('tarot')} ${C} .ag-card>:first-child::before{content:counter(arcano,upper-roman);display:block;text-align:center;font:700 17px/26px var(--ag-title);color:#6A4A12}
${S('tarot')} ${C} .ag-card button[data-game-art]{height:250px!important;box-shadow:inset 0 0 0 2px #B8923F;justify-content:center;text-align:center!important}
${S('tarot')} ${C} .ag-card button[data-game-art]>span:last-child{font-family:var(--ag-title);font-size:17px!important}
${S('tarot')} ${C} .ag-card>:first-child>div{top:38px!important;left:8px!important}
${S('tarot')} ${C} .ag-card>:last-child{padding:10px 4px 2px!important;color:#22264A}
${S('tarot')} ${C} .ag-card>:last-child>:first-child{color:#4A4636!important;flex-direction:column;align-items:center;gap:0!important}

${S('tarot')} ${C} .ag-card>:last-child>div:last-child>button,${S('tarot')} ${C} .ag-card>:last-child>button{color:#22264A!important;box-shadow:inset 0 0 0 1px #B8923F}
${S('novela')} [data-testid=content]{padding-bottom:86px!important;box-sizing:border-box}
${S('novela')} .ag-main{padding-left:40px!important}
${S('novela')} :is(h1,h2){font-weight:700!important;letter-spacing:.01em!important}
${S('novela')} .ag-main h2:not(.ag-hero h2){font-size:24px!important}
${S('novela')} .ag-home .ag-hero{height:430px!important}
${S('novela')} :is(.ag-hero-art,.ag-art){filter:saturate(1.35) contrast(1.15) hue-rotate(18deg)}
${S('novela')} .ag-hero-veil{background:conic-gradient(rgba(23,18,58,.42) 25%,transparent 0 50%,rgba(255,127,168,.16) 0 75%,transparent 0) 0 0/4px 4px!important}
${S('novela')} .ag-hero-box{left:44px!important;right:44px;bottom:42px!important;width:auto!important;box-sizing:border-box;padding:16px 22px 18px;background:rgba(23,18,58,.94);border:2px solid #7FE0E8;box-shadow:0 0 0 3px #17123A,0 0 0 5px #7FE0E8}
${S('novela')} .ag-hero-cover{bottom:210px!important;display:none}
${S('novela')} ${GRID}{grid-template-columns:repeat(auto-fill,minmax(280px,1fr))!important;gap:18px!important}
${plain('novela')}{border:2px solid #7FE0E8!important;border-image:none!important;background:#1F184C!important;padding-top:26px;position:relative;box-shadow:5px 5px 0 #0b0822!important}
${S('novela')} ${C} .ag-card::before{content:"\\25A0  \\25A1  \\2715";position:absolute;left:0;right:0;top:0;height:24px;padding-right:8px;text-align:right;font:12px/24px var(--ag-body);color:#17123A;background:repeating-linear-gradient(#7FE0E8 0 2px,#4FA6C4 2px 4px)}
${S('novela')} ${C} .ag-card:nth-child(even)::before{background:repeating-linear-gradient(#FF7FA8 0 2px,#C9588A 2px 4px)}
${S('novela')} ${C} .ag-card button[data-game-art]>span[aria-hidden]{background:conic-gradient(rgba(23,18,58,.5) 25%,transparent 0 50%,rgba(23,18,58,.3) 0 75%,transparent 0) 0 0/4px 4px,linear-gradient(transparent 40%,rgba(23,18,58,.9))!important}
${S('novela')} ${C} .ag-card>:last-child>:first-child{flex-direction:column;gap:0!important}

${S('aero')} .ag-home{padding-left:40px!important}
${S('aero')} .ag-hero-veil{background:linear-gradient(rgba(255,255,255,.5),rgba(255,255,255,.12) 42%,transparent 43%),linear-gradient(90deg,rgba(6,52,86,.92) 0%,rgba(6,52,86,.66) 40%,transparent 75%)!important}
${S('aero')} :is(.ag-hero-art,.ag-art){filter:saturate(1.25) brightness(1.08)}
${S('aero')} ${GRID}{grid-template-columns:repeat(auto-fill,minmax(280px,1fr))!important;gap:20px!important}
${plain('aero')},${S('aero')} .ag-tile,${S('aero')} .ag-home .ag-pane{border:1px solid #fff!important;border-image:none!important;border-radius:22px!important;background:linear-gradient(rgba(255,255,255,.95),rgba(232,247,255,.86) 48%,rgba(205,236,252,.9) 52%,rgba(240,251,255,.95))!important;box-shadow:0 0 0 1px #7FC4E8,0 12px 22px rgba(10,80,130,.28)!important}
${S('aero')} ${C} .ag-card>:first-child::after{content:"";position:absolute;left:0;right:0;top:0;height:46%;pointer-events:none;background:linear-gradient(rgba(255,255,255,.62),rgba(255,255,255,.1));border-radius:20px 20px 60% 60%/20px 20px 22px 22px}
${S('aero')} ${C} .ag-card .ag-btn,${S('aero')} .ag-hero-box button:first-child{background:linear-gradient(#3FA7E6,#0F76BC 50%,#0A66A6 51%,#1C8ACD)!important;color:#fff!important;border-radius:99px!important;box-shadow:inset 0 1px rgba(255,255,255,.8),0 2px 4px rgba(6,52,86,.4)!important}
${S('aero')} ${C} .ag-card>:last-child>:first-child{flex-direction:column;gap:0!important}
`

export const SCENE_MENU_CSS = `
.sm-fases{flex-direction:column;gap:10px;padding:26px 12px 20px 24px;width:100%;position:relative}
.sm-fases::before{content:"";position:absolute;left:47px;top:50px;height:368px;width:1px;background:linear-gradient(transparent,#8a90a4 12% 88%,transparent)}
.sm-fases svg{display:none}
.sm-fases button{gap:16px;padding:0;font:600 15px var(--ag-title);letter-spacing:.04em;min-height:48px;position:relative}
.sm-fases button::before{content:"";flex:0 0 46px;height:46px;border-radius:50%;background:#0c0d12;box-shadow:inset 15px 0 0 -1px #D9DDE8,0 0 0 1px #5b6070;scale:.72;transition:scale .3s,box-shadow .3s}
.sm-fases button:nth-of-type(2)::before{box-shadow:inset 26px 0 0 -1px #D9DDE8,0 0 0 1px #5b6070}
.sm-fases button:nth-of-type(3)::before{box-shadow:inset 38px 0 0 -1px #D9DDE8,0 0 0 1px #5b6070}
.sm-fases button:nth-of-type(4)::before{box-shadow:inset 0 0 0 30px #D9DDE8,0 0 0 1px #5b6070}
.sm-fases button:nth-of-type(5)::before{box-shadow:inset -38px 0 0 -1px #D9DDE8,0 0 0 1px #5b6070}
.sm-fases button:nth-of-type(6)::before{box-shadow:inset -26px 0 0 -1px #D9DDE8,0 0 0 1px #5b6070}
.sm-fases button:nth-of-type(7)::before{box-shadow:inset -15px 0 0 -1px #D9DDE8,0 0 0 1px #5b6070}
.sm-fases button:hover::before{scale:.9}
.sm-fases button[aria-current]::before{scale:1;background:#030305;box-shadow:0 0 0 2px #fff,0 0 14px 5px #FF5A44,0 0 34px 10px rgba(255,70,45,.55)}
.sm-fases button[aria-current]{color:#FF8A70}
.sm-lapides{display:grid;grid-template-columns:1fr 1fr;gap:14px 12px;align-content:start;padding:24px 10px 20px 22px;width:100%}
.sm-lapides button{flex-direction:column;justify-content:flex-end;gap:8px;height:112px;padding:0 4px 12px;font:400 15px var(--ag-title);color:#D8CBA6;border-radius:52px 52px 3px 3px;background:linear-gradient(100deg,#544d3d,#393427 55%,#26221a);box-shadow:inset 0 0 0 2px #7b6e52,inset 0 0 0 6px #2b271d,0 8px 0 -4px #0b0a07,0 12px 16px rgba(0,0,0,.6);text-shadow:0 -1px #000;transition:translate .25s}
.sm-lapides button:hover{translate:0 -5px}
.sm-lapides button:last-of-type:nth-of-type(odd){grid-column:span 2;border-radius:40px 40px 3px 3px;height:84px}
.sm-lapides button[aria-current]{background:linear-gradient(100deg,#a02222,#6d1414 60%,#470c0c);color:#FFF3D6;box-shadow:inset 0 0 0 2px #EBD9A6,inset 0 0 0 6px #4a0d0d,0 0 26px rgba(200,40,30,.5)}
.sm-ogivas{flex:0 0 auto;justify-content:center;align-items:flex-end;gap:10px;padding:4px 28px 0;height:128px;position:relative;z-index:5}
.sm-ogivas button{flex:0 1 132px;height:120px;flex-direction:column;justify-content:flex-end;gap:7px;padding:0 6px 14px;font:600 17px var(--ag-title);color:#fff;background:linear-gradient(90deg,transparent calc(50% - 1.5px),#12141d 0 calc(50% + 1.5px),transparent 0) 0 0/100% 46px no-repeat,linear-gradient(transparent 46px,#12141d 0 49px,transparent 0),linear-gradient(160deg,var(--a),var(--b));-webkit-mask:${ARCH} 0 0/100% 100%;mask:${ARCH} 0 0/100% 100%;filter:brightness(.5) saturate(.85);transition:filter .3s;text-shadow:0 1px 4px #000,0 0 2px #000;--a:#B3202A;--b:#7a1220}
.sm-ogivas button:nth-of-type(2){--a:#1F4FA8;--b:#173a7a}.sm-ogivas button:nth-of-type(3){--a:#C98A1E;--b:#84520d}.sm-ogivas button:nth-of-type(4){--a:#1E7A4A;--b:#14532f}.sm-ogivas button:nth-of-type(5){--a:#6A2C91;--b:#451c63}.sm-ogivas button:nth-of-type(6){--a:#2188A0;--b:#135465}.sm-ogivas button:nth-of-type(7){--a:#A33A5E;--b:#6b213c}
.sm-ogivas button:hover{filter:brightness(.8)}
.sm-ogivas button[aria-current]{filter:brightness(1.18) saturate(1.2)}
.sm-ogivas button:focus-visible{outline-offset:-12px}
.sm-orbita{flex-direction:column;gap:0;padding:0 0 0 16px;align-self:safe center;margin-bottom:234px;width:100%}
.sm-orbita svg{display:none}
.sm-orbita button{position:relative;font-size:16px;font-weight:600;padding:0 8px;min-height:42px;align-self:flex-start;text-shadow:0 0 6px #000,0 1px 2px #000;transition:translate .3s,color .2s}
.sm-orbita button::before{content:"";width:8px;height:8px;flex:0 0 auto;border-radius:50%;background:#FF8A5A;box-shadow:0 0 12px #FF6A33}
.sm-orbita button:nth-of-type(2){margin-left:22px}.sm-orbita button:nth-of-type(3){margin-left:42px}.sm-orbita button:nth-of-type(4){margin-left:58px}.sm-orbita button:nth-of-type(5){margin-left:70px}.sm-orbita button:nth-of-type(6){margin-left:80px}.sm-orbita button:nth-of-type(7){margin-left:86px}
.sm-orbita button:hover{translate:6px 0;color:#FFC08A}
.sm-orbita button[aria-current]{color:#FFE0C2;font-size:19px;font-weight:700}
.sm-orbita button[aria-current]::before{width:20px;height:20px;margin:0 -5px;background:#000;box-shadow:0 0 0 2px #FFD9B8,0 0 18px 5px #FF6A33}
.sm-letreiro{flex-direction:column;gap:0;padding:22px 10px 20px 22px;width:100%}
.sm-letreiro svg{display:none}
.sm-letreiro button{font:700 36px/1 var(--ag-title);min-height:62px;padding:0 14px;border-bottom:2px solid #3a3a3a;text-align:left;transition:padding .25s,color .2s}
.sm-letreiro button:hover{padding-left:26px;color:#FF5A5A}
.sm-letreiro button[aria-current]{background:radial-gradient(circle,#0a0a0a 1px,transparent 1.6px) 100% 0/6px 6px no-repeat,#F4F4F4;color:#0A0A0A;border-color:#D81E1E;border-bottom-width:6px}
.sm-cartas{position:absolute;left:0;right:0;bottom:-80px;z-index:15;justify-content:center;align-items:flex-end;gap:0;pointer-events:none;counter-reset:m}
.sm-cartas button{counter-increment:m;pointer-events:auto;position:relative;flex-direction:column;justify-content:flex-start;gap:5px;width:122px;height:156px;margin:0 -7px;padding:10px 4px;border:2px solid #B8923F;border-radius:12px;background:#17214D;box-shadow:inset 0 0 0 4px #17214D,inset 0 0 0 5px #B8923F,0 -4px 18px rgba(0,0,0,.5);color:#F6DC94;font:700 13px var(--ag-title);transition:translate .3s cubic-bezier(.2,.8,.2,1);--r:0deg;rotate:var(--r);transform-origin:50% 100%}
.sm-cartas button:nth-of-type(1){--r:-10deg;translate:0 20px}.sm-cartas button:nth-of-type(2){--r:-6.5deg;translate:0 8px}.sm-cartas button:nth-of-type(3){--r:-3deg;translate:0 2px}.sm-cartas button:nth-of-type(5){--r:3deg;translate:0 2px}.sm-cartas button:nth-of-type(6){--r:6.5deg;translate:0 8px}.sm-cartas button:nth-of-type(7){--r:10deg;translate:0 20px}
.sm-cartas button:hover{translate:0 -18px;z-index:2}
.sm-cartas button[aria-current]{translate:0 -26px;z-index:1;background:#F4E8C8;color:#4A3208;box-shadow:inset 0 0 0 4px #F4E8C8,inset 0 0 0 5px #B8923F,0 0 30px rgba(246,220,148,.45)}
.sm-comandos{position:absolute;left:40px;right:40px;bottom:14px;z-index:15;display:grid;grid-template-columns:repeat(7,auto);gap:0 6px;padding:7px 12px;background:rgba(23,18,58,.97);border:2px solid #7FE0E8;box-shadow:0 0 0 3px #17123A,0 0 0 5px #7FE0E8}
.sm-comandos svg{display:none}
.sm-comandos button{font:700 17px var(--ag-title);min-height:44px;padding:0 10px}
.sm-comandos button::before{content:"\\25B6";font-size:12px;opacity:0}
.sm-comandos button:hover{color:#FFE08A}
.sm-comandos button[aria-current]{background:#FF7FA8;color:#17123A}
.sm-comandos button[aria-current]::before{opacity:1}
.sm-bolhas{flex:0 0 auto;justify-content:center;gap:16px;padding:6px 28px 4px;position:relative;z-index:5;color:#08395B}
.sm-bolhas button{flex-direction:column;gap:5px;min-width:88px;padding:0;font-size:14px}
.sm-bolhas svg{box-sizing:content-box;width:26px;height:26px;padding:16px;border-radius:50%;color:#0B5C92;background:radial-gradient(ellipse 70% 42% at 50% 20%,rgba(255,255,255,.98),rgba(255,255,255,.15) 95%,transparent),radial-gradient(circle at 50% 100%,#fff,#BDE6FA 45%,#7CC6EE);box-shadow:inset 0 0 0 1px #fff,0 0 0 1px #5FB2DD,0 6px 12px rgba(8,57,91,.35);transition:scale .25s cubic-bezier(.2,1.6,.4,1)}
.sm-bolhas button:hover svg{scale:1.1}
.sm-bolhas button[aria-current] svg{color:#123F05;background:radial-gradient(ellipse 70% 42% at 50% 20%,rgba(255,255,255,.98),rgba(255,255,255,.15) 95%,transparent),radial-gradient(circle at 50% 100%,#F3FFD9,#9FE85A 50%,#4FB81E)}
.sm-bolhas button[aria-current]{font-weight:700}
`
