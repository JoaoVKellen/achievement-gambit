/**
 * Os temas com cenário (Eclipse, Espectro, Tarot, Novela 98 e Aero): bordas, disposição do Início e menus.
 * SCENE_CSS entra no @scope de skins.ts, por isso a raiz é :scope.
 */
const S = (k: string): string => `:scope[data-skin=${k}]`
const C = '[data-piece=continuar]'
const GRID = `${C} section>div:last-child`
const plain = (k: string): string => `${S(k)}[data-border][data-border]:not([data-layout=continuo]) ${C} .ag-card.ag-card`

const bordered = (...k: string[]): string => `:scope:is(${k.map((x) => `[data-border=${x}]`).join(',')})`
/** molduras largas: no destaque vão por cima da arte, em vez de a encolher */
const ALL = bordered('espectro', 'tarot', 'novela', 'aero', 'morcegos')
/** sem a Novela 98, que põe o texto do destaque numa caixa de diálogo */
const INSET = bordered('espectro', 'tarot', 'aero', 'morcegos')
/** com o contorno recortado: a arte acaba antes, para não se ver por fora */
const OPEN = bordered('espectro', 'novela', 'aero', 'morcegos')

export const SCENE_CSS = `
${OPEN} .ag-hero.ag-hero.ag-hero{background:none!important;box-shadow:none!important}
${OPEN} .ag-hero>:is(img:not(.ag-hero-cover),.ag-hero-veil){clip-path:inset(12px round 6px)}
${ALL}:not([data-layout=continuo]) .ag-hero.ag-hero{border:0!important;border-image:none!important;height:372px!important}
${ALL} .ag-hero::after{content:"";position:absolute;inset:0;z-index:4;pointer-events:none;border:var(--bd-w) solid transparent;border-image:var(--bd) var(--bd-s) / var(--bd-w) round}
${INSET} .ag-hero-box{left:58px!important;bottom:48px!important}
${INSET} .ag-hero-cover{right:62px!important;bottom:52px!important}
${ALL} .ag-hero>div:has(>button):not(.ag-hero-box){margin:22px 28px}
${INSET} .ag-hero-box>div:has(>button){margin:4px 0 0}
:scope:is([data-skin=eclipse],[data-skin=tarot]) [data-piece=continuar] .ag-card::after{display:none!important}
${S('tarot')}:not([data-screen=profile]) .ag-main :is(h1,h2):not(.ag-hero h2){color:#F6DC94}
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
