/** Aero, Encaixe e Ourox: vidro, luz e pouca coisa à volta. Entra no @scope de skins.ts, por isso a raiz é :scope. */
const A = ':scope[data-skin=aero]'
const O = ':scope[data-palette=sempre]'
const GLOSS = 'linear-gradient(rgba(255,255,255,.9),rgba(255,255,255,.32) 49%,rgba(255,255,255,.08) 51%,rgba(255,255,255,.3))'

export const CLEAR_CSS = `
:scope input::placeholder{color:var(--ag-sub);opacity:1}
:scope[data-skin=neon] .ag-main h2~*{text-shadow:0 0 5px var(--ag-bg),0 0 10px var(--ag-bg)}
:scope[data-wall] .ag-main :is(h1,h2,h1+p,h2~*,h1~p,.ag-sub):not(.ag-hero *,.ag-pane *,.ag-card *,.ag-onimg){text-shadow:0 1px 2px var(--ag-bg),0 0 12px var(--ag-bg)}
:scope:is([data-skin=aero],[data-skin=fanzine],[data-skin=neon],[data-skin=secretaria]) .ag-chip[aria-pressed=true]{color:var(--ag-on)!important;background:var(--ag-btn)!important}
${A} .ag-home{padding-left:40px!important;gap:30px 26px!important}
${A} .ag-main :is(h1,h2):not(.ag-hero h2,.ag-onimg){color:#0B3F66;text-shadow:0 1px 0 rgba(255,255,255,.9),0 0 14px rgba(255,255,255,.9),0 0 26px #fff}
${A} .ag-home .ag-hero{height:410px!important;border:9px solid rgba(255,255,255,.42)!important;border-radius:30px!important;background-clip:padding-box!important;box-shadow:0 0 0 1px rgba(255,255,255,.95),0 0 0 2px rgba(40,130,185,.55),inset 0 0 0 1px rgba(20,90,140,.5),0 26px 50px rgba(8,70,115,.38)!important}
${A} .ag-hero-art{filter:saturate(1.25) brightness(1.06)}
${A} .ag-hero-veil{background:linear-gradient(transparent 60%,rgba(120,220,255,.34)),linear-gradient(90deg,rgba(6,52,86,.9) 0%,rgba(6,52,86,.6) 38%,transparent 70%)!important}
${A} .ag-hero::after{content:"";position:absolute;left:-4%;right:-4%;top:-30%;height:74%;border-radius:0 0 50% 50%/0 0 26% 26%;pointer-events:none;background:linear-gradient(rgba(255,255,255,.1),rgba(255,255,255,.34))}
${A} .ag-hero h2{font-size:42px!important;text-shadow:0 2px 12px rgba(4,40,70,.6)}
${A} .ag-hero-cover{border:3px solid rgba(255,255,255,.85)!important;border-radius:18px!important;-webkit-box-reflect:below 4px linear-gradient(transparent 84%,rgba(255,255,255,.4))}
${A} .ag-art{filter:saturate(1.18) brightness(1.05)}
${A} .ag-home [data-piece=continuar] section>div:last-child{grid-template-columns:repeat(auto-fill,minmax(270px,1fr))!important;gap:20px!important}
${A} .ag-main :is(.ag-card,.ag-tile,.ag-pane){border:1px solid rgba(255,255,255,.95)!important;border-radius:22px!important;background:linear-gradient(rgba(255,255,255,.88),rgba(236,249,255,.74) 48%,rgba(205,236,252,.76) 52%,rgba(240,251,255,.86))!important;box-shadow:0 0 0 1px rgba(70,160,210,.55),inset 0 1px 0 #fff,0 14px 26px rgba(10,80,130,.24)!important}
${A} .ag-main .ag-pane :is(.ag-pane,.ag-card,.ag-tile){box-shadow:0 0 0 1px rgba(70,160,210,.35)!important}
${A} .ag-main :is(.ag-card,.ag-tile):hover{box-shadow:0 0 0 2px #fff,0 0 0 3px #3FB4EE,0 0 34px #7FE0FF,0 20px 34px rgba(10,80,130,.3)!important}
${A} .ag-card>:first-child::after{content:"";position:absolute;left:0;right:0;top:0;height:46%;pointer-events:none;background:linear-gradient(rgba(255,255,255,.5),rgba(255,255,255,.08));border-radius:20px 20px 60% 60%/20px 20px 22px 22px}
${A} .ag-btn{border:0!important;border-radius:99px!important;color:#fff!important;background:${GLOSS},linear-gradient(#1474B6,#07528C)!important;background-blend-mode:soft-light!important;text-shadow:0 1px 2px rgba(4,40,70,.6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.55),0 0 0 1px #0A5F98,0 4px 9px rgba(6,52,86,.36)!important}
${A} .ag-btn:hover:not(:disabled){box-shadow:inset 0 0 0 1px #fff,0 0 0 1px #0A5F98,0 0 22px #6FD4FF!important}
${A} [role=progressbar]{height:9px!important;min-height:9px!important;max-height:none!important;background:rgba(10,70,115,.2)!important;box-shadow:inset 0 1px 2px rgba(6,52,86,.4)}
${A} [role=progressbar]>div{height:9px!important;background:linear-gradient(#E4FFB8,#8FE03F 48%,#5CBF17 52%,#A6F05A)!important}

:scope[data-skin=encaixe] .pf-headbox{border:0!important}
.cs-home.cs-encaixe{--q:clamp(190px,calc(var(--cs-h) - 250px),420px);padding:4px 8px 0;justify-content:space-between}
.cs-home.cs-encaixe h2{min-height:0;margin:0 0 -8px 10px;font-size:30px;font-weight:700}
.cs-home.cs-encaixe .cs-fila{gap:22px;padding:18px}
.cs-home.cs-encaixe .cs-fila button{border-radius:22px;box-shadow:0 10px 26px rgba(0,0,0,.24)}
.cs-home.cs-encaixe .cs-fila button:not([aria-current]){scale:.94;opacity:.9}
.cs-home.cs-encaixe .cs-fila button:hover{scale:.98;opacity:1}
.cs-home.cs-encaixe .cs-fila button[aria-current]{scale:1}

${O} .ag-hero{transition:height .3s}
${O}[data-o1=cinema] .ag-home .ag-hero{height:min(560px,62vh)!important}
${O}[data-o1=cinema] .ag-hero h2{font-size:54px!important}
${O}[data-o1=cinema] .ag-hero-cover{width:190px!important;height:285px!important}
${O}[data-o1=compacto] .ag-home .ag-hero{height:232px!important}
${O}[data-o1=compacto] .ag-hero-cover{width:120px!important;height:180px!important}
${O}[data-o2=fino] .ag-main :is(.ag-hero,.ag-card,.ag-tile,.ag-pane){border-color:color-mix(in srgb,var(--ag-acc) 62%,transparent)!important}
${O}[data-o2=brilho] .ag-main :is(.ag-hero,.ag-card,.ag-tile,.ag-pane){border-color:color-mix(in srgb,var(--ag-acc) 70%,transparent)!important;box-shadow:0 0 26px color-mix(in srgb,var(--ag-acc) 26%,transparent),inset 0 1px 0 rgba(255,255,255,.14)!important}
${O}[data-o2=brilho] .ag-main .ag-pane :is(.ag-pane,.ag-card,.ag-tile){box-shadow:none!important}
`
