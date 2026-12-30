/** Terminal e Néon: os temas de ecrã e de luz. Entra no @scope de skins.ts, por isso a raiz é :scope. */
const S = (k: string): string => `:scope[data-skin=${k}]`
const OWN = ':not([data-screen=profile])'
const T = S('terminal'), N = S('neon')

/** as horas da fita contam em CSS; as propriedades têm de ficar fora do @scope */
export const LIGHT_PROPS = `
@property --tc-s{syntax:"<integer>";inherits:true;initial-value:0}
@property --tc-m{syntax:"<integer>";inherits:true;initial-value:0}
@keyframes tcS{to{--tc-s:60}}
@keyframes tcM{to{--tc-m:60}}
@keyframes tcCursor{50%{opacity:0}}
@keyframes tcFalha{0%,91%,100%{clip-path:inset(0);translate:0;filter:none}92%{clip-path:inset(18% 0 46% 0);translate:-9px 0}93.5%{clip-path:inset(62% 0 8% 0);translate:11px 0}95%{clip-path:inset(0);translate:-3px 0;filter:brightness(1.7)}}
@keyframes neTreme{0%,18%,22%,25%,53%,57%,100%{opacity:1}20%,24%,55%{opacity:.35}}
`
export const LIGHT_CSS = `
${N}:not([data-screen=home])>.bd{opacity:.36}
${N}[data-screen=home]:is([data-o2=cidade],[data-o2=chuva])>.bd{opacity:.72}
${T} .ag-main,${T} nav{text-shadow:0 0 7px color-mix(in srgb,var(--ag-acc) 45%,transparent)}
${T}[data-o1=calmo] :is(.ag-main,nav){text-shadow:none}
${T} :is(h1,h2){font-weight:400!important;letter-spacing:0!important;text-transform:uppercase;font-size-adjust:none;color:var(--ag-acc)}
${T}${OWN} .ag-main h1{font-size:62px!important;line-height:.9!important}
${T}${OWN} .ag-main h1::before{content:"> "}
${T}${OWN} .ag-main h1::after{content:"";display:inline-block;width:.42em;height:.72em;margin-left:.14em;background:currentColor;animation:tcCursor 1.1s steps(1) infinite}
${T} .ag-main h2:not(.ag-hero h2){font-size:29px!important;line-height:1!important;display:flex;align-items:center;gap:10px;flex:1;min-width:0}
${T} .ag-main h2:not(.ag-hero h2)::before{content:"┌──"}
${T} .ag-main h2:not(.ag-hero h2)::after{content:"";flex:1;min-width:20px;margin-right:14px;border-top:1px dashed color-mix(in srgb,var(--ag-acc) 55%,transparent)}
${T} .ag-home{gap:30px 26px!important}
${T} .ag-home .ag-hero{height:410px!important;border:1px solid var(--ag-acc)!important;border-radius:0!important;box-shadow:0 0 0 5px var(--ag-bg),0 0 0 6px color-mix(in srgb,var(--ag-acc) 45%,transparent),0 0 46px color-mix(in srgb,var(--ag-acc) 22%,transparent)!important;background:var(--ag-bg)!important;animation:tcS 60s linear infinite,tcM 3600s linear infinite;counter-reset:s var(--tc-s) m var(--tc-m)}
${T} .ag-hero-art{filter:grayscale(1) contrast(1.35) brightness(.95);animation:tcFalha 11s linear infinite}
${T}[data-o1=calmo] .ag-hero-art{animation:none}
${T}[data-o1=forte] .ag-hero-art{animation-duration:4.5s}
${T} .ag-hero-veil{mix-blend-mode:multiply;background:repeating-linear-gradient(transparent 0 2px,rgba(0,0,0,.5) 2px 4px),linear-gradient(90deg,#010401 0,#053011 34%,var(--ag-btn) 74%)!important}
${T} .ag-hero::after{content:"PLAY ▶  00:" counter(m,decimal-leading-zero) ":" counter(s,decimal-leading-zero) "  SP";position:absolute;right:112px;top:18px;z-index:3;font:400 25px/1 VT323,monospace;color:var(--ag-bright);text-shadow:0 0 9px var(--ag-acc);white-space:pre}
${T} .ag-hero h2{font-size:78px!important;line-height:.84!important;color:var(--ag-bright)!important;text-shadow:0 0 16px var(--ag-acc),3px 0 rgba(0,255,190,.45),-3px 0 rgba(190,255,60,.35)}
${T} .ag-hero h2::after{content:"";display:inline-block;width:.38em;height:.64em;margin-left:.12em;background:currentColor;animation:tcCursor 1.1s steps(1) infinite}
${T} .ag-hero-box p{color:#C9FFD6!important;font-size:21px!important}
${T} .ag-hero-box>div:first-child>span:first-child{font-size:20px!important;letter-spacing:.04em!important}
${T} .ag-hero-box [role=progressbar]{height:14px!important;border-radius:0!important;background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--ag-acc) 26%,transparent) 0 8px,transparent 8px 11px)!important}
${T} .ag-hero-box [role=progressbar]>div{height:14px!important;border-radius:0!important;background:repeating-linear-gradient(90deg,var(--ag-acc) 0 8px,transparent 8px 11px)!important}
${T} :is(.ag-hero-cover,.ag-art){filter:grayscale(1) contrast(1.15) sepia(1) hue-rotate(72deg) saturate(2.6) brightness(.86);transition:filter .3s}
${T} :is(.ag-card,.ag-lift,.ag-tile):is(:hover,:focus-within) .ag-art{filter:none}
${T} .ag-main :is(.ag-card,.ag-tile,.ag-pane){border:1px solid color-mix(in srgb,var(--ag-acc) 42%,transparent)!important;border-radius:0!important;box-shadow:none!important;background-color:color-mix(in srgb,var(--ag-surface) 88%,transparent)!important}
${T} .ag-main :is(.ag-card,.ag-tile):is(:hover,:focus-within){border-color:var(--ag-acc)!important;box-shadow:0 0 24px color-mix(in srgb,var(--ag-acc) 34%,transparent),inset 0 0 26px color-mix(in srgb,var(--ag-acc) 14%,transparent)!important;transform:none}
${T} .ag-btn{border:1px solid var(--ag-acc)!important;border-radius:0!important;text-transform:uppercase;font-weight:400!important;font-size:20px!important;text-shadow:none}
${T} .ag-btn:hover:not(:disabled){transform:none;box-shadow:0 0 20px var(--ag-acc)}

${N}{--k:1;--tubo:0 0 calc(5px*var(--k)) var(--ag-acc),0 0 calc(16px*var(--k)) var(--ag-acc),0 0 calc(38px*var(--k)) var(--ag-acc);--tubo2:0 0 calc(5px*var(--k)) var(--ag-duo),0 0 calc(16px*var(--k)) var(--ag-duo),0 0 calc(38px*var(--k)) var(--ag-duo)}
${N}[data-o3=suave]{--k:.45}
${N}[data-o3=forte]{--k:1.6}
${N}${OWN} .ag-main h1{font-size:46px!important;color:#fff;text-shadow:var(--tubo)}
${N}${OWN} .ag-main h2:not(.ag-hero h2){font-size:25px!important;color:#fff;text-shadow:var(--tubo)}
${N} .ag-home .ag-piece:nth-of-type(even) h2{text-shadow:var(--tubo2)!important}
${N} .ag-home{gap:32px 26px!important}
${N} .ag-home .ag-hero{height:410px!important;border:0!important;box-shadow:0 0 calc(30px*var(--k)) color-mix(in srgb,var(--ag-acc) 48%,transparent),0 0 calc(80px*var(--k)) color-mix(in srgb,var(--ag-duo) 26%,transparent)!important}
${N} .ag-home .ag-hero::after{content:"";position:absolute;inset:0;z-index:3;border-radius:inherit;padding:3px;background:linear-gradient(115deg,var(--ag-acc),#fff 28%,var(--ag-acc) 42%,var(--ag-duo) 62%,#fff 78%,var(--ag-duo));-webkit-mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);pointer-events:none}
${N} .ag-hero-art{filter:saturate(1.3) contrast(1.08)}
${N} .ag-hero-veil{background:linear-gradient(90deg,var(--ag-bg) 0,color-mix(in srgb,var(--ag-bg) 78%,transparent) 34%,transparent 70%),linear-gradient(0deg,color-mix(in srgb,var(--ag-duo) 34%,transparent),transparent 46%)!important}
${N} .ag-hero h2{font-size:50px!important;font-weight:700!important;color:#fff;text-shadow:var(--tubo);padding:4px 0;overflow:visible!important}
${N} .ag-main :is(.ag-card,.ag-tile,.ag-pane){background:color-mix(in srgb,var(--ag-surface) 74%,transparent)!important;border:1.5px solid color-mix(in srgb,var(--ag-acc) 72%,transparent)!important;box-shadow:0 0 calc(14px*var(--k)) color-mix(in srgb,var(--ag-acc) 34%,transparent),inset 0 0 calc(18px*var(--k)) color-mix(in srgb,var(--ag-acc) 12%,transparent)!important}
${N} .ag-home :is(.ag-card,.ag-tile):nth-child(even){border-color:color-mix(in srgb,var(--ag-duo) 72%,transparent)!important;box-shadow:0 0 calc(14px*var(--k)) color-mix(in srgb,var(--ag-duo) 34%,transparent),inset 0 0 calc(18px*var(--k)) color-mix(in srgb,var(--ag-duo) 12%,transparent)!important}
${N} .ag-main .ag-pane :is(.ag-pane,.ag-card){box-shadow:none!important}
${N} .ag-btn{box-shadow:0 0 calc(14px*var(--k)) color-mix(in srgb,var(--ag-btn) 60%,transparent)}
${N} .ag-nav[aria-current]{color:#fff!important;background:color-mix(in srgb,var(--ag-acc) 24%,transparent)!important;box-shadow:inset 0 0 0 1.5px var(--ag-acc),0 0 calc(18px*var(--k)) color-mix(in srgb,var(--ag-acc) 60%,transparent)!important}
${N}[data-o3=treme] :is(.ag-main h1,.ag-hero h2,.ag-piece:nth-of-type(3n) h2){animation:neTreme 5s linear infinite}
`
/** O menu de vídeo dentro do Terminal: uma linha de comandos. */
export const LIGHT_MENU_CSS = `
:where([data-skin=terminal]) .sm-gravador{border:0;border-right:1px dashed color-mix(in srgb,var(--sm-text) 34%,transparent);background:none;margin:18px 0 18px 14px;align-self:stretch;gap:6px}
:where([data-skin=terminal]) .sm-gravador p{font-size:19px;margin-bottom:12px}
:where([data-skin=terminal]) .sm-gravador p::before{content:"C:\\\\OUROX\\\\"}
:where([data-skin=terminal]) .sm-gravador button{font-size:26px;text-transform:lowercase;color:var(--sm-sub)}
:where([data-skin=terminal]) .sm-gravador button::before{content:">";width:auto;height:auto;border:0;opacity:.45}
:where([data-skin=terminal]) .sm-gravador button[aria-current]{background:var(--sm-btn);color:var(--sm-on);text-shadow:none}
:where([data-skin=terminal]) .sm-gravador button[aria-current] b::after{content:"_";animation:tcCursor 1.1s steps(1) infinite}
@media (prefers-reduced-motion:reduce){[data-skin=terminal] *,[data-skin=neon] *{animation:none!important}}
`
