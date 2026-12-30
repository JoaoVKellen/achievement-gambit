/** Novela 98, Grimório e Secretária antiga: os temas de outra época. Entra no @scope de skins.ts, por isso a raiz é :scope. */
const S = (k: string): string => `:scope[data-skin=${k}]`
const OWN = ':not([data-screen=profile])'
const V = S('novela'), G = S('grimorio'), W = S('secretaria')
const svg = (s: string): string => `url("data:image/svg+xml,${encodeURIComponent(s)}")`
/** canto de ouro das páginas do Grimório; os outros três são este rodado */
const CORNER = '<path fill="none" stroke="#A9772B" stroke-width="2.2" d="M4 78V22C4 10 10 4 22 4H78M12 60V26C12 17 17 12 26 12H60M12 26C24 26 26 24 26 12M22 40C22 28 28 22 40 22C34 30 30 34 22 40Z"/><circle cx="17" cy="17" r="4" fill="#C9963F"/><circle cx="4" cy="82" r="3" fill="#A9772B"/><circle cx="82" cy="4" r="3" fill="#A9772B"/>'
const corner = (deg: number): string => svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 86 86"><g transform="rotate(${deg} 43 43)">${CORNER}</g></svg>`)
const CORNERS = (size: number): string => `${corner(0)} 0 0/${size}px no-repeat,${corner(90)} 100% 0/${size}px no-repeat,${corner(180)} 100% 100%/${size}px no-repeat,${corner(270)} 0 100%/${size}px no-repeat`
/** os três botões de uma janela antiga */
const BUTTONS = svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 20"><g fill="#D4D2CC"><path d="M0 0h20v20H0zM21 0h20v20H21zM46 0h20v20H46z"/></g><g fill="none" stroke="#fff" stroke-width="2"><path d="M1 19V1h18M22 19V1h18M47 19V1h18"/></g><g fill="none" stroke="#4b4b4b" stroke-width="2"><path d="M1 19h18V1M22 19h18V1M47 19h18V1"/></g><path d="M5 14h7" stroke="#000" stroke-width="2.4"/><path fill="none" stroke="#000" stroke-width="1.6" d="M26 5h10v9H26zM26 6.5h10"/><path stroke="#000" stroke-width="2" d="M51 5l9 9M60 5l-9 9"/></svg>')
const BEVEL = 'inset 1px 1px #fff,inset -1px -1px #404040,inset 2px 2px #ECEAE5,inset -2px -2px #8A8A86'
const SUNK = 'inset 1px 1px #8A8A86,inset -1px -1px #fff,inset 2px 2px #404040,inset -2px -2px #ECEAE5'

export const PERIOD_CSS = `
${V} [data-testid=content]{padding-bottom:0!important;margin-bottom:84px}
${V} .ag-main{padding-left:40px!important}
${V} :is(h1,h2){font-weight:700!important;letter-spacing:.01em!important}
${V} .ag-main h2:not(.ag-hero h2){font-size:24px!important;color:#FFE08A}
${V} .ag-main h2:not(.ag-hero h2)::before{content:"\\2665  ";color:#FF7FA8;font-size:.8em}
${V} .ag-home{gap:30px 26px!important}
${V} .ag-home .ag-hero{height:470px!important;border:2px solid #7FE0E8!important;border-radius:0!important;box-shadow:0 0 0 4px #17123A,0 0 0 6px #7FE0E8,0 24px 50px rgba(8,5,30,.55)!important;background:#17123A!important}
${V} .ag-hero-art{filter:saturate(1.35) contrast(1.12);object-position:center 22%!important;transform-origin:60% 40%;animation:nvRespira 16s ease-in-out infinite alternate}
${V} .ag-art{filter:saturate(1.3) contrast(1.1)}
${V} .ag-hero-veil{background:conic-gradient(rgba(23,18,58,.34) 25%,transparent 0 50%,rgba(255,127,168,.12) 0 75%,transparent 0) 0 0/4px 4px,linear-gradient(transparent 46%,rgba(23,18,58,.75))!important}
${V} .ag-hero-box{left:26px!important;right:26px;bottom:22px!important;width:auto!important;box-sizing:border-box;flex-direction:row!important;align-items:flex-end;justify-content:space-between;gap:26px!important;min-height:136px;padding:34px 26px 20px 220px;background:linear-gradient(rgba(35,26,86,.93),rgba(23,18,58,.95));border:2px solid #7FE0E8;box-shadow:0 0 0 3px #17123A,0 0 0 5px #7FE0E8}
${V} .ag-hero-box>div:first-child{flex:1;min-width:0}
${V} .ag-hero-box>div:first-child>span:first-child{color:#FF9DBD!important;font-size:12px!important}
${V} .ag-hero h2{position:absolute;left:220px;top:-24px;max-width:calc(100% - 250px);padding:5px 20px 6px;font-size:25px!important;line-height:1.2!important;-webkit-line-clamp:1!important;color:#17123A!important;background:#FFE08A;border:2px solid #17123A;box-shadow:0 0 0 2px #FFE08A}
${V} .ag-hero-box p{font-size:17px!important;color:#fff!important;white-space:nowrap;width:fit-content;max-width:100%;display:block!important;border-right:10px solid #7FE0E8;animation:nvEscreve 1.8s steps(46) both,nvCursor .9s steps(1) infinite}
${V} .ag-hero-box>div:last-child{flex-direction:column;gap:2px!important;margin:0!important;min-width:200px}
${V} .ag-hero-box>div:last-child button{display:flex!important;align-items:center;justify-content:flex-start!important;gap:0!important;width:100%;height:38px!important;padding:0 14px!important;color:#fff!important;background:none!important;border:0!important;border-radius:0!important;font:700 18px var(--ag-title)!important;box-shadow:none}
${V} .ag-hero-box>div:last-child button svg{display:none}
${V} .ag-hero-box>div:last-child button::before{content:"\\25B6";margin-right:10px;font-size:12px;color:#7FE0E8}
${V} .ag-hero-box>div:last-child button:is(:hover,:focus-visible){background:#FF7FA8!important;color:#17123A!important;transform:none}
${V} .ag-hero-cover{left:44px;right:auto!important;bottom:40px!important;z-index:2;width:152px!important;height:214px!important;border:2px solid #7FE0E8!important;border-radius:0!important;box-shadow:0 0 0 3px #17123A,0 0 0 5px #FF7FA8!important}
${V} .ag-home :is(.ag-card,.ag-tile){position:relative;padding-top:24px!important;border:2px solid #7FE0E8!important;border-radius:0!important;background:#1F184C!important;box-shadow:5px 5px 0 #0b0822!important}
${V} .ag-home .ag-tile{padding:36px 14px 14px!important}
${V} .ag-home :is(.ag-card,.ag-tile)::before{content:"\\25A0  \\25A1  \\2715";position:absolute;left:0;right:0;top:0;height:22px;padding-right:8px;box-sizing:border-box;text-align:right;font:12px/22px var(--ag-body);color:#17123A;background:repeating-linear-gradient(#7FE0E8 0 2px,#68C9DC 2px 4px)}
${V} .ag-home :is(.ag-card,.ag-tile):nth-child(even){border-color:#FF9DBD!important}
${V} .ag-home :is(.ag-card,.ag-tile):nth-child(even)::before{background:repeating-linear-gradient(#FF9DBD 0 2px,#EE82A8 2px 4px)}
${V} .ag-home [data-piece=continuar] .ag-card>:last-child>:first-child{flex-direction:column;gap:0!important}

${G} [data-testid=title-bar]{background:#1C0D09!important;color:#E9D3A2!important}
${G} [data-testid=title-bar] button{color:#E9D3A2!important}
${G} [data-testid=content]{margin:0 40px 26px}
${G} .ag-main{padding:38px 46px 60px!important}
${G} .ag-home{gap:30px 104px!important;grid-auto-flow:dense}
${G}${OWN} .ag-main :is(h1,h2):not(.ag-hero h2,.ag-onimg){color:var(--ag-acc);font-weight:400!important;letter-spacing:.01em!important;font-size:34px!important;font-size-adjust:none}
${G}${OWN} .ag-main h1{font-size:56px!important}
${G}${OWN} .ag-main :is(h1,h2):not(.ag-hero h2,.ag-onimg)::first-letter{font-size:1.45em;color:#9A6A1C}
${G}${OWN} .ag-main section>div:has(>h2){padding-bottom:8px;background:linear-gradient(90deg,#A9772B,#A9772B66 60%,transparent) 0 100%/100% 1px no-repeat,linear-gradient(90deg,#A9772B,transparent 45%) 0 calc(100% - 3px)/100% 1px no-repeat}
@media (min-width:1081px){${G} .ag-home>:is(.ag-hero,.ag-pane,[data-piece=desafios],[data-piece=continuar]){grid-column:auto}
${G} .ag-home>.ag-piece:is([data-piece=desafios],[data-piece=continuar]){grid-row:span 3}
${G} .ag-hero-cover{display:none}}
${G} .ag-home .ag-hero{height:500px!important;overflow:visible!important;color:#2C190C!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:none!important}
${G} .ag-home .ag-hero::after{content:"";position:absolute;inset:-10px;pointer-events:none;background:${CORNERS(64)}}
${G} .ag-hero-art{height:58%!important;mix-blend-mode:multiply;filter:grayscale(1) contrast(.72) brightness(1.75) sepia(.85);-webkit-mask:radial-gradient(52% 50% at 50% 50%,#000 58%,transparent);mask:radial-gradient(52% 50% at 50% 50%,#000 58%,transparent)}
${G} .ag-hero-veil{display:none}
${G} .ag-hero-box{left:34px!important;right:34px;bottom:20px!important;width:auto!important}
${G} .ag-hero-box>div:first-child>span:first-child{color:#7A4A12!important}
${G} .ag-hero-box p{color:#4B3019!important;font-size:17px!important}
${G} .ag-hero h2{display:block!important;overflow:visible!important;font-size:52px!important;line-height:1!important;font-weight:400!important;font-size-adjust:none;color:#2C190C}
${G} .ag-hero h2::first-letter{float:left;margin:2px 12px 0 0;padding:6px 14px 10px;font-size:1.36em;line-height:.86;color:#F6D582;background:radial-gradient(circle at 30% 24%,color-mix(in srgb,var(--ag-acc) 76%,#fff),var(--ag-acc) 62%);box-shadow:0 0 0 2px #EDD9AC,0 0 0 4px #A9772B}
${G} .ag-hero [role=progressbar]{background:#2C190C2E!important}
${G} .ag-hero [role=progressbar]>div{background:var(--ag-acc)!important}
${G} .ag-hero-box button:last-child:not(:first-child){color:#2C190C!important;background:none!important;border:1px solid #8A5A2C!important}
${G} .ag-hero>div:has(>button[aria-current]) button{background:#8A5A2C66!important}
${G} .ag-hero>div:has(>button[aria-current]) button[aria-current]{background:var(--ag-acc)!important}
${G} .ag-art{filter:sepia(.55) contrast(1.02)}
${G} .ag-home :is(.ag-card,.ag-tile){border:1px solid #A9772B!important;border-radius:2px!important;background:#F7EACB!important;box-shadow:inset 0 0 0 3px #F7EACB,inset 0 0 0 4px #A9772B77,0 3px 8px rgba(60,30,10,.22)!important}
${G} .ag-main .ag-pane{border:1px solid #A9772B!important;box-shadow:inset 0 0 0 3px #F5E7C6,inset 0 0 0 4px #A9772B77!important}

${W} [data-testid=title-bar]{background:#D4D2CC!important;color:#111!important;box-shadow:inset 0 1px #fff,inset 0 -1px #6B6B6B}
${W} .ag-main:not(.ag-home){background:#D4D2CC;margin:20px 26px 28px 8px;padding:54px 26px 32px!important;box-shadow:${BEVEL},5px 6px 0 rgba(0,0,0,.28)}
${W} .ag-main:not(.ag-home)::before{content:var(--ag-screen);position:absolute;left:4px;right:4px;top:4px;height:30px;box-sizing:border-box;padding:0 10px;font:700 15px/30px var(--ag-body);color:#fff;background:${BUTTONS} calc(100% - 5px) 50%/66px 20px no-repeat,linear-gradient(90deg,var(--ag-btn),color-mix(in srgb,var(--ag-btn) 45%,#9CC4F0))}
${W} .ag-home{padding:20px 26px 30px 8px!important;gap:22px!important}
${W} .ag-home>.ag-piece{background:#D4D2CC;padding:4px 4px 34px;box-shadow:${BEVEL},5px 6px 0 rgba(0,0,0,.28);position:relative}
${W} .ag-home>.ag-piece::after{content:"Pronto";position:absolute;left:6px;right:6px;bottom:6px;height:21px;padding:0 8px;font:13px/21px var(--ag-body);color:#222;box-shadow:inset 1px 1px #8A8A86,inset -1px -1px #fff}
${W} .ag-home>.ag-piece>section>:not(:first-child){margin-left:10px;margin-right:10px}
${W} .ag-home>.ag-piece>section>:first-child{box-sizing:border-box;align-items:center!important;min-height:30px;padding:4px 80px 4px 10px;background:${BUTTONS} calc(100% - 5px) 50%/66px 20px no-repeat,linear-gradient(90deg,var(--ag-btn),color-mix(in srgb,var(--ag-btn) 45%,#9CC4F0))}
${W} .ag-home>.ag-piece>section>:first-child,${W} .ag-home>.ag-piece>section>:first-child *{color:#fff!important}
${W} .ag-home>.ag-piece h2{font-size:15px!important}
${W} .ag-home .ag-hero{height:430px!important;border:0!important;border-radius:0!important;background:#D4D2CC!important;box-shadow:${BEVEL},5px 6px 0 rgba(0,0,0,.28)!important}
${W} .ag-hero>:is(.ag-hero-art,.ag-hero-veil){inset:64px 8px 8px!important;width:calc(100% - 16px)!important;height:calc(100% - 72px)!important}
${W} .ag-hero::before{content:"Ourox - Último jogado";position:absolute;z-index:3;left:4px;right:4px;top:4px;height:30px;box-sizing:border-box;padding:0 10px;font:700 15px/30px var(--ag-body);color:#fff;background:${BUTTONS} calc(100% - 5px) 50%/66px 20px no-repeat,linear-gradient(90deg,var(--ag-btn),color-mix(in srgb,var(--ag-btn) 45%,#9CC4F0))}
${W} .ag-hero::after{content:"Ficheiro    Editar    Ver    Favoritos    Ajuda";white-space:pre;position:absolute;z-index:3;left:14px;top:38px;font:14px/22px var(--ag-body);color:#111;text-decoration-line:none}
${W} .ag-hero>div:has(>button[aria-label="Destaque anterior"]){top:76px!important}
${W} .ag-hero>div:has(>button[aria-current]){top:80px!important}
${W} .ag-hero>div:has(>button[aria-label="Destaque anterior"]) button{border:0!important;border-radius:0!important;background:#D4D2CC!important;color:#111!important;box-shadow:${BEVEL}}
${W} .ag-hero-cover{border-radius:0!important;border:3px solid #D4D2CC!important;box-shadow:${BEVEL}!important;bottom:32px!important}
${W} .ag-hero-box{bottom:32px!important}
${W} :is(.ag-tile,.ag-piece .ag-card,.ag-piece .ag-pane){border:0!important;border-radius:0!important;box-shadow:${BEVEL}!important}
${W} .ag-card>:first-child{margin:4px 4px 0}
${W} [role=progressbar]{height:14px!important;min-height:14px!important;max-height:none!important;border-radius:0!important;background:#fff!important;box-shadow:${SUNK}!important;padding:3px;box-sizing:border-box;overflow:hidden}
${W} [role=progressbar]>div{height:8px!important;border-radius:0!important;background:repeating-linear-gradient(90deg,var(--ag-btn) 0 8px,transparent 8px 10px)!important}
${W} .ag-btn{border:0!important;border-radius:0!important;color:#111!important;background:#D4D2CC!important;font-weight:400!important;box-shadow:${BEVEL}!important}
${W} .ag-btn:hover:not(:disabled){transform:none;outline:1px dotted #111;outline-offset:-6px}
${W} .ag-btn:active:not(:disabled){box-shadow:${SUNK}!important;transform:translate(1px,1px)}
${W} :is(.ag-card,.ag-tile):hover{transform:none;outline:2px dotted var(--ag-btn);outline-offset:-5px}
${W} .ag-chip{border-radius:0!important;box-shadow:${BEVEL}!important}
@media (min-width:1080px){${W} .ag-home>.ag-piece:nth-of-type(even):not([data-piece=continuar],[data-piece=desafios]){margin-top:26px;margin-left:-8px;margin-right:8px}}
`
export const PERIOD_KEYS = `
@keyframes nvEscreve{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}
@keyframes nvCursor{50%{border-color:transparent}}
@keyframes nvRespira{from{transform:scale(1.02)}to{transform:scale(1.08) translateX(-1%)}}
`
