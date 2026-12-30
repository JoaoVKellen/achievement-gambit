/** Fanzine e BD: os temas de papel e tinta. Entra no @scope de skins.ts, por isso a raiz é :scope. */
const S = (k: string): string => `:scope[data-skin=${k}]`
const OWN = ':not([data-screen=profile])'
const BURST = 'polygon(50% 0,58% 20%,74% 5%,74% 25%,95% 18%,82% 37%,100% 46%,83% 56%,97% 76%,76% 72%,78% 94%,60% 79%,50% 100%,41% 79%,23% 95%,25% 73%,3% 78%,18% 57%,0 47%,18% 37%,5% 18%,27% 25%,26% 5%,42% 20%)'

export const PAPER_CSS = `
${S('fanzine')} [data-testid=title-bar]{background:#0A0A0A!important;color:#fff!important}
${S('fanzine')} [data-testid=title-bar] button{color:#fff!important}
${S('fanzine')} :is(h1,h2){font-weight:400!important;letter-spacing:.01em!important;text-transform:uppercase}
${S('fanzine')}${OWN} .ag-main h1{font-size:60px!important;line-height:1!important;justify-self:start;align-self:flex-start;color:#fff;background:#000;padding:6px 34px 8px 20px;rotate:-2.4deg;clip-path:polygon(0 10%,97% 0,100% 84%,72% 90%,70% 100%,2% 94%)}
${S('fanzine')}${OWN} .ag-main h2:not(.ag-hero h2){font-size:30px!important;line-height:1.1!important;width:fit-content;color:#000;background:#fff;padding:5px 28px 6px 14px;rotate:-1.6deg;clip-path:polygon(0 0,100% 9%,95% 92%,1.5% 100%)}
${S('fanzine')} .ag-home .ag-piece:nth-of-type(even) h2{color:#fff!important;background:#000!important;rotate:1.2deg!important}
${S('fanzine')} .ag-home{gap:38px 34px!important}
${S('fanzine')} .ag-home .ag-hero{height:400px!important;border:5px solid #fff!important;border-radius:0!important;outline:7px solid #000;box-shadow:14px 16px 0 7px rgba(0,0,0,.55)!important;transform:skewX(-1.6deg) rotate(-.7deg);background:#000!important}
${S('fanzine')} .ag-hero-art{filter:grayscale(1) contrast(1.5) brightness(1.08);transform:scale(1.05)}
${S('fanzine')} .ag-hero-veil{mix-blend-mode:normal;background:linear-gradient(102deg,#000 0 41%,#fff 41.1% 41.9%,var(--ag-bg) 42% 45.4%,transparent 45.5%),linear-gradient(var(--ag-bg),var(--ag-bg))!important;-webkit-mask:linear-gradient(102deg,#000 45.4%,rgba(0,0,0,.42) 45.6%);mask:linear-gradient(102deg,#000 45.4%,rgba(0,0,0,.42) 45.6%)}
${S('fanzine')} .ag-hero-box{width:min(520px,39%)!important}
${S('fanzine')} .ag-hero-text>:is(p,[role=progressbar]),${S('fanzine')} .ag-hero-box>div:first-child>:is(p,[role=progressbar]){max-width:82%!important}
${S('fanzine')} .ag-hero-cover{rotate:4deg;border:5px solid #fff!important;border-radius:0!important;outline:4px solid #000;box-shadow:none!important}
.ag-ransom{display:flex!important;flex-wrap:wrap;gap:3px 18px;overflow:visible!important}
.ag-ransom>span{display:flex;gap:3px 4px}
.ag-ransom>span[data-long]{flex-wrap:wrap}
.ag-ransom i{display:inline-block;padding:2px 8px 3px;background:#fff;color:#000;font:normal 400 1.24em/1.05 Anton,Impact,sans-serif;rotate:-5deg;clip-path:polygon(4% 0,100% 6%,95% 100%,0 93%)}
.ag-ransom .r3{background:var(--ag-btn);color:#fff;font-size:1.4em;rotate:3deg;clip-path:polygon(0 8%,94% 0,100% 92%,6% 100%)}
.ag-ransom .r4{background:#000;color:#fff;box-shadow:inset 0 0 0 2px #fff;font-family:"Special Elite",monospace;rotate:4deg;clip-path:none}
.ag-ransom .r5{font-family:"Permanent Marker",cursive;font-size:1.1em;rotate:-8deg;translate:0 4px}
${S('fanzine')} .ag-art{filter:grayscale(1) contrast(1.35);transition:filter .2s}
${S('fanzine')} :is(.ag-card,.ag-lift):hover .ag-art{filter:none}
${S('fanzine')} .ag-home :is(.ag-card,.ag-tile){border:3px solid #fff!important;border-radius:0!important;background:#0B0B0B!important;box-shadow:7px 8px 0 rgba(0,0,0,.6)!important;transform:skewX(-2.6deg)}
${S('fanzine')} .ag-home :is(.ag-card,.ag-tile):nth-child(even){transform:skewX(2.2deg) translateY(8px)}
${S('fanzine')} .ag-home :is(.ag-card,.ag-tile):is(:hover,:focus-within){background:var(--ag-btn)!important;transform:skewX(-2.6deg) translate(-5px,-7px) scale(1.03)!important;z-index:2}
${S('fanzine')} .ag-main :is(.ag-pane,.ag-card){border-radius:0!important}
${S('fanzine')} .ag-piece section>div:first-child>:not(h2){color:#fff!important;font-size:15px!important;text-shadow:0 0 4px #000,0 0 4px #000}
${S('fanzine')} .ag-hero-box button:last-child:not(:first-child){border:3px solid #fff!important;border-radius:0!important;background:#000!important;font:400 17px/1 Anton,Impact,sans-serif!important;text-transform:uppercase}
${S('fanzine')} .ag-btn{border:0!important;border-radius:0!important;font:400 17px/1 Anton,Impact,sans-serif!important;letter-spacing:.03em;text-transform:uppercase;clip-path:polygon(9px 0,100% 7%,calc(100% - 9px) 100%,0 92%)}
${S('fanzine')} .ag-btn:hover:not(:disabled){background:#fff!important;color:#000!important}

${S('fanzine')}[data-screen=friends] section>ul{padding:4px 18px!important;background:#121212;border:3px solid #fff;box-shadow:7px 8px 0 rgba(0,0,0,.6)}
${S('bd')}[data-screen=friends] section>ul{padding:4px 18px!important;background:var(--ag-surface);border:3px solid var(--ag-tinta);box-shadow:6px 6px 0 var(--ag-tinta)}
${S('bd')}{--ag-tinta:#17130A}
${S('bd')}[data-o1=manga]{--ag-tinta:#111}
${S('bd')} .ag-main :is(h1,h2){letter-spacing:.02em!important;font-weight:400!important}
${S('bd')}${OWN} .ag-main h1{font-size:66px!important;line-height:1!important;color:#fff;-webkit-text-stroke:9px var(--ag-tinta);paint-order:stroke fill;filter:drop-shadow(5px 5px 0 var(--ag-duo));padding:4px 6px}
${S('bd')}${OWN} .ag-main h2:not(.ag-hero h2){width:fit-content;font-size:27px!important;line-height:1.1!important;padding:4px 16px 3px;color:var(--ag-tinta);background:#FFFDF4;border:3px solid var(--ag-tinta);box-shadow:4px 4px 0 var(--ag-tinta);rotate:-1deg}
${S('bd')} .ag-home{gap:32px 30px!important}
${S('bd')} .ag-home .ag-hero{height:410px!important;border:5px solid var(--ag-tinta)!important;border-radius:0!important;box-shadow:9px 10px 0 var(--ag-tinta)!important;overflow:visible!important}
${S('bd')} .ag-hero>:is(img:not(.ag-hero-cover),.ag-hero-veil){clip-path:inset(0)}
${S('bd')} .ag-hero-art{filter:saturate(1.5) contrast(1.28)}
${S('bd')}[data-o1=manga] :is(.ag-hero-art,.ag-art){filter:grayscale(1) contrast(1.6)}
${S('bd')} .ag-hero-veil{background:radial-gradient(circle,var(--ag-tinta) 0 34%,transparent 37%) 0 0/9px 9px!important;-webkit-mask:linear-gradient(90deg,#000 0,rgba(0,0,0,.75) 32%,transparent 62%);mask:linear-gradient(90deg,#000 0,rgba(0,0,0,.75) 32%,transparent 62%)}
${S('bd')} .ag-hero h2{font-size:58px!important;line-height:1!important;color:#FFFDF4;-webkit-text-stroke:9px var(--ag-tinta);paint-order:stroke fill;padding:2px 5px;overflow:visible!important;rotate:-2deg;transform-origin:0 100%}
${S('bd')} .ag-hero-text>span:first-child,${S('bd')} .ag-hero-box>div:first-child>span:first-child{align-self:flex-start;padding:4px 10px;color:var(--ag-tinta)!important;background:var(--ag-bright);border:2px solid var(--ag-tinta)}
${S('bd')} .ag-hero-box p{align-self:flex-start;padding:5px 11px;color:var(--ag-tinta)!important;background:#FFFDF4;border:2px solid var(--ag-tinta)}
${S('bd')} .ag-hero-box [role=progressbar]{height:10px!important;border:2px solid var(--ag-tinta);background:#FFFDF4!important}
${S('bd')} .ag-hero-box [role=progressbar]>div{height:10px!important;background:var(--ag-btn)!important}
${S('bd')} .ag-hero-box button:last-child:not(:first-child){color:var(--ag-tinta)!important;background:#FFFDF4!important;border:3px solid var(--ag-tinta)!important;border-radius:0!important;font:400 18px/1 var(--ag-title)!important;box-shadow:3px 3px 0 var(--ag-tinta)}
${S('bd')} :is(.ag-volta,.ag-piece section>div:first-child>:not(h2),.ag-main>p,.ag-main>header p,.ag-main>section:not(.ag-hero)>div>:is(span:not(:empty),button:not(.ag-btn)),.ag-main>div>section>div>[role=status]){box-sizing:border-box;width:fit-content;max-width:100%;padding:4px 10px!important;color:var(--ag-tinta)!important;background:#FFFDF4!important;border:2px solid var(--ag-tinta)!important;font-weight:700}
${S('bd')}:not([data-o1=amarelo],[data-o1=manga]) .ag-nav:not([aria-current]){color:#fff!important;-webkit-text-stroke:4px var(--ag-tinta);paint-order:stroke fill}
${S('bd')}:not([data-o1=amarelo],[data-o1=manga]) .ag-nav:not([aria-current]) svg{filter:drop-shadow(1.5px 0 0 var(--ag-tinta)) drop-shadow(-1.5px 0 0 var(--ag-tinta)) drop-shadow(0 1.5px 0 var(--ag-tinta)) drop-shadow(0 -1.5px 0 var(--ag-tinta))}
${S('bd')} .ag-hero-cover{border:4px solid var(--ag-tinta)!important;border-radius:0!important;box-shadow:6px 6px 0 var(--ag-tinta)!important;rotate:3deg}
${S('bd')} .ag-home .ag-hero::after{content:"BORA!";position:absolute;z-index:3;right:150px;bottom:-26px;width:158px;height:118px;display:grid;place-items:center;font:400 34px var(--ag-title);color:var(--ag-on);background:linear-gradient(var(--ag-btn),var(--ag-btn));clip-path:${BURST};rotate:-9deg;filter:none;pointer-events:none}
${S('bd')} .ag-home .ag-hero::before{content:"";position:absolute;z-index:2;right:139px;bottom:-36px;width:180px;height:138px;background:var(--ag-tinta);clip-path:${BURST};rotate:-9deg;pointer-events:none}
${S('bd')} .ag-main :is(.ag-card,.ag-tile,.ag-pane){border:3px solid var(--ag-tinta)!important;border-radius:0!important;box-shadow:6px 6px 0 var(--ag-tinta)!important}
${S('bd')} .ag-main :is(.ag-pane .ag-pane,.ag-pane .ag-tile){box-shadow:none!important}
${S('bd')} .ag-main :is(.ag-card,.ag-tile):hover{translate:-3px -4px;box-shadow:10px 11px 0 var(--ag-tinta)!important}
${S('bd')}[data-o3=tortos] .ag-home .ag-hero{rotate:-.6deg}
${S('bd')}[data-o3=tortos] .ag-home :is(.ag-card,.ag-tile):nth-child(odd){rotate:-1deg}
${S('bd')}[data-o3=tortos] .ag-home :is(.ag-card,.ag-tile):nth-child(even){rotate:1.1deg}
${S('bd')}[data-o3=cortados] .ag-home :is(.ag-hero,.ag-card,.ag-tile){border-radius:0 34px!important;corner-shape:bevel}
${S('bd')} .ag-btn{border:3px solid var(--ag-tinta)!important;border-radius:0!important;box-shadow:3px 3px 0 var(--ag-tinta);font:400 18px/1 var(--ag-title)!important;letter-spacing:.04em}
${S('bd')} .ag-btn:hover:not(:disabled){transform:translate(-2px,-2px);box-shadow:6px 6px 0 var(--ag-tinta)}
${S('bd')} .ag-chip{border:2px solid var(--ag-tinta)!important;border-radius:0!important}
${S('bd')} .ag-solto{color:var(--ag-tinta)!important;background:#FFFDF4!important;border:3px solid var(--ag-tinta)!important;border-radius:0!important;box-shadow:3px 3px 0 var(--ag-tinta);font:400 18px/1 var(--ag-title)!important;letter-spacing:.04em}
${S('bd')} .ag-chip[aria-pressed=true]{color:var(--ag-on)!important;background:var(--ag-btn)!important}
${S('bd')}[data-o1=manga] .ag-hero-box button:first-child{border-color:#fff!important}
${S('bd')}[data-o1=manga] .ag-hero-box [role=progressbar]>div{background:#8A8A8A!important}
${S('bd')} .ag-nav{border-radius:0!important;border:3px solid transparent!important;font:400 19px/1 var(--ag-title)!important;letter-spacing:.03em}
${S('bd')} .ag-nav[aria-current]{color:var(--ag-on)!important;background:var(--ag-btn)!important;border-color:var(--ag-tinta)!important;box-shadow:4px 4px 0 var(--ag-tinta);rotate:-1.4deg}
`

/** O menu do Fanzine: letras grandes a deslizar, com a escolhida num estilhaço branco. */
export const PAPER_MENU_CSS = `
.sm-recortes{flex-direction:column;align-items:flex-start;gap:4px;padding:40px 4px 30px 0;width:100%;color:#fff}
.sm-recortes button{position:relative;min-height:56px;padding:0 26px 0 20px;font:400 34px/1 Anton,Impact,sans-serif;text-transform:uppercase;letter-spacing:.01em;transform:skewX(-8deg) rotate(-4deg);transition:translate .18s,color .18s;isolation:isolate;text-shadow:0 0 6px #000,0 0 2px #000}
.sm-recortes button{background:linear-gradient(#000,#000) 0 50%/100% 74% no-repeat}
.sm-recortes button:nth-child(even){margin-left:26px;font-size:29px;transform:skewX(-8deg) rotate(3deg)}
.sm-recortes button:nth-child(3n){font-family:"Special Elite",monospace;font-size:26px;margin-left:10px}
.sm-recortes button::before,.sm-recortes button::after{content:"";position:absolute;inset:-6px -14px -8px -10px;z-index:-1;scale:0 1;transform-origin:0 50%;transition:scale .18s cubic-bezier(.2,1.4,.4,1);clip-path:polygon(0 24%,90% 0,100% 56%,84% 64%,88% 100%,4% 88%)}
.sm-recortes button::before{background:var(--sm-btn);translate:7px 7px}
.sm-recortes button::after{background:#fff;translate:0 0}
.sm-recortes button:is(:hover,[aria-current]){color:#000;text-shadow:none;translate:-10px 0}
.sm-recortes button:is(:hover,[aria-current])::before,.sm-recortes button:is(:hover,[aria-current])::after{scale:1 1}
.sm-recortes svg{display:none}
`
