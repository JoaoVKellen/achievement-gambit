import type { PalcoKey } from '../../../shared/appStyle'

const S = (k: PalcoKey): string => `:scope[data-skin=${k}]`
const ALL = ':scope:is([data-skin=prisma],[data-skin=cinema],[data-skin=conves])'
/** letra: no Big Picture cresce com "Tamanho da letra" */
const L = (n: number): string => `calc(${n}px*var(--bp-t,1))`

/**
 * Cristal, Cinema e Convés. As medidas são as de um palco com 800 de altura (palco.ts), que se amplia por inteiro.
 * --f: a cor do que está escolhido; --ac e --on: o botão principal; --pn e --pn2: os painéis; --dk: o escuro do fundo.
 */
export const PALCO_CSS = `
.pc{--r1:6px;--r2:6px;--pn:#101216d1;--pn2:#101216e6;--bd:0;--dk:#0d0f12;--n:7;color:#fff;font-size:16px;line-height:1.35}
.pc-prisma{--r1:26px;--r2:24px;--pn:color-mix(in srgb,var(--c0) 66%,transparent);--pn2:color-mix(in srgb,var(--c0) 88%,transparent);--bd:1.5px solid #ffffff80;--dk:var(--c0);--n:6}
.pc-conves{--r2:24px;--pn:#0b1114db;--pn2:#0b1114eb;--dk:#0b1114}
.pc button{margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.pc h1,.pc h2,.pc h3,.pc p{margin:0}
.pc svg{display:block}
.pc-janela button:focus-visible{outline:3px solid var(--f);outline-offset:3px}
.pc-bp button:focus{outline:0}
.pc-bp{position:absolute;left:0;top:0;height:800px;pointer-events:none}
.pc-bp>*{pointer-events:auto}
.pc-home{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:flex-end;padding-bottom:66px}
.pc-bp.pc-prisma .pc-home{padding-bottom:128px}
.pc-janela{position:relative;box-sizing:border-box;min-width:0;overflow:hidden}
.pc-janela .pc-home{padding-bottom:18px}

.pc-fila{position:relative;flex:none}
.pc-fila>button{position:absolute;left:0;top:0;text-align:left;transition:transform .2s cubic-bezier(.2,.8,.2,1),width .2s cubic-bezier(.2,.8,.2,1),height .2s cubic-bezier(.2,.8,.2,1)}
.pc-sq{overflow:hidden;border-radius:5px;box-shadow:0 6px 18px #0007}
.pc-sq>div:first-child{width:100%;height:100%}
.pc-sq img{object-position:50% 0!important}
.pc-sq[data-foco],.pc-janela .pc-sq[aria-current]{border-radius:9px;box-shadow:0 0 0 4px var(--f),0 14px 40px #000a}
.pc-conves .pc-sq[data-foco],.pc-janela.pc-conves .pc-sq[aria-current]{box-shadow:0 0 0 4px var(--f),0 0 22px color-mix(in srgb,var(--f) 60%,transparent)}
.pc-sq.mais{display:grid;place-items:center;background:#1a1b1fe6;font-weight:600;font-size:${L(17)}}
.pc-sq .n{position:absolute;left:0;right:0;bottom:0;padding:9px 13px;background:#0b1114e0;font-size:${L(18)};font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0}
.pc-conves .pc-sq[aria-current] .n{opacity:1;transition:opacity .15s .12s}
.pc-cartao .c{position:absolute;inset:0;border-radius:38px;border:1.5px solid #ffffffd9;overflow:hidden;display:grid;place-items:center;background:linear-gradient(var(--a),var(--b))}
.pc-cartao .c>div:first-child{position:absolute!important;inset:0}
.pc-cartao .c>svg{width:146px;height:146px;overflow:visible;filter:drop-shadow(0 12px 12px #0004)}
.pc-cartao[data-foco] .c,.pc-janela .pc-cartao[aria-current] .c{border:7px solid #fff;box-shadow:0 18px 50px #0005}
.pc-cartao .t{position:absolute;left:-24px;right:-24px;top:386px;text-align:center;font-size:${L(18)};font-weight:600;text-shadow:0 1px 6px #0008;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc-janela .pc-cartao .t{left:-8px;right:-8px}
.pc-cartao[data-foco]::after,.pc-janela .pc-cartao[aria-current]::after{content:"";position:absolute;left:50%;top:418px;width:20px;height:4px;margin-left:-10px;border-radius:2px;background:#fff}
.pc-cartao .k{position:absolute;left:14px;bottom:16px;padding:4px 11px;border-radius:14px;background:#14081fe6;font-size:${L(14)};font-weight:600}
.pc-janela.pc-prisma .pc-fila{margin-bottom:54px}

.pc-info{display:flex;align-items:flex-end;gap:26px;padding:0 30px 16px;text-shadow:0 1px 8px #000b}
.pc-info h1{font-size:${L(34)};line-height:1.05;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc-info span{font-size:${L(18)};white-space:nowrap}
.pc-texto{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:16px;align-items:flex-start;max-width:600px;padding:0 24px 18px;text-shadow:0 1px 6px #000a;overflow:hidden}
.pc-cinema .pc-texto{padding-left:36px}
.pc-texto h1,.pc-dentro h1{font-size:${L(44)};line-height:1.05;font-weight:700;text-wrap:balance;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pc-texto p{font-size:17px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.pc-logo{display:block;max-width:400px;max-height:150px;object-fit:contain;object-position:0 100%;filter:drop-shadow(0 3px 10px #0008)}
.pc-linha{display:flex;gap:12px;flex:none}
.pc button.pc-go{height:56px;padding:0 34px;border-radius:var(--r2);background:var(--ac);color:var(--on);font-size:${L(20)};font-weight:700}
.pc button.pc-sec{height:56px;padding:0 24px;border-radius:var(--r2);background:var(--pn2);font-size:${L(18)};font-weight:600}
.pc-janela button.pc-go,.pc-janela button.pc-sec{height:48px;font-size:17px}
.pc :is(.pc-go,.pc-sec)[data-foco]{box-shadow:0 0 0 4px #000a,0 0 0 8px var(--f)}

.pc-nums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;flex:none;container-type:inline-size}
.pc-nums>div{box-sizing:border-box;min-height:116px;padding:14px 17px;border-radius:var(--r1);background:var(--pn2);border:var(--bd);font-size:${L(16)};color:#fff}
.pc-nums b{display:block;font-size:min(${L(22)},2.45cqw + 1.6px);line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc-nums span{display:block;opacity:.86;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc-pct{height:5px;margin-top:9px;border-radius:3px;background:#ffffff33;overflow:hidden}
.pc-pct i{display:block;height:100%;background:var(--f)}
.pc-prisma .pc-pct i{background:#fff}
.pc-home .pc-nums{margin:22px 68px 0}
.pc-janela .pc-nums{margin:20px 24px 0}
.pc-janela.pc-prisma .pc-nums{margin:0 8px}

.pc-barra{box-sizing:border-box;height:54px;border-radius:27px;border:1.5px solid #ffffffb3;background:linear-gradient(#ffffff38,#ffffff14),color-mix(in srgb,var(--c0) 40%,transparent);display:flex;align-items:center;gap:16px;padding:0 18px 0 28px;font-size:${L(16)};white-space:nowrap}
.pc-barra[data-escura]{background:linear-gradient(#ffffff1f,#ffffff0a),color-mix(in srgb,var(--c0) 76%,transparent)}
.pc-barra b{font-size:${L(24)};font-weight:600}
.pc-bp .pc-barra{position:absolute;left:76px;right:76px;top:40px;z-index:5}
.pc-janela .pc-barra{flex:none;margin:14px 8px auto}
.pc-fim{margin-left:auto;display:flex;gap:14px;align-items:center;min-width:0}
.pc-fim .m{max-width:200px;overflow:hidden;text-overflow:ellipsis}
.pc-av{flex:none;width:32px;height:32px;border-radius:50%;object-fit:cover;background:#3B4458;display:grid!important;place-items:center;font-weight:700;font-size:15px}
.pc button.pc-sair{height:36px;padding:0 14px;border-radius:18px;background:#0000004d;font-weight:600}
.pc-cab{display:flex;align-items:center;gap:28px;padding:20px 16px 12px}
.pc-cab h2{flex:none;font-size:24px;font-weight:600}
.pc :is(.pc-home,.pc-cab)>.ag-nota{padding:7px 14px 8px!important;border-radius:3px 10px 10px 3px;background:var(--pn2)}
.pc-bp .pc-home>.ag-nota{flex:none;align-self:flex-start;margin:0 30px 18px;max-width:900px!important}
.pc-bp:is(.pc-prisma,.pc-conves) .pc-home>.ag-nota{margin:0 76px 26px}
.pc-dentro .ag-nota{margin-bottom:18px;max-width:600px!important}
.pc-topo{position:absolute;left:28px;right:28px;top:14px;z-index:5;height:44px;display:flex;align-items:center;font-size:${L(18)};text-shadow:0 1px 5px #000a}
.pc-topo>div{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:12px;white-space:nowrap}
.pc-topo>div:last-child{justify-content:flex-end}
.pc-topo nav{display:flex;align-items:center;gap:22px}
.pc-topo nav button{height:38px;min-width:46px;display:grid;place-items:center;border-radius:4px}
.pc-topo nav button svg{width:23px;height:23px}
.pc-cinema .pc-topo nav button[aria-current]{padding:0 24px;border:1.5px solid #fffc;background:#0006;font-weight:700;font-size:${L(20)}}
.pc-conves .pc-topo{left:68px;right:68px;top:32px;height:52px}
.pc-conves .pc-topo nav{gap:10px}
.pc-conves .pc-topo nav button{width:50px;height:50px;border-radius:50%;background:#0b1114d6;text-shadow:none}
.pc-conves .pc-topo nav button[aria-current]{background:#fff;color:#0b1114}
.pc-topo nav button[data-foco]{box-shadow:0 0 0 4px var(--f)}

.pc-bib{position:absolute;left:62px;right:62px;top:110px;bottom:0;display:flex;flex-direction:column}
.pc-cinema .pc-bib{left:30px;right:30px;top:74px}
.pc-ferr{flex:none;display:flex;align-items:center;gap:10px;padding:6px}
.pc-ferr h2{margin-right:18px;font-size:${L(32)};line-height:1.05;font-weight:600}
.pc button.pc-chip,.pc-proc{box-sizing:border-box;height:46px;padding:0 20px;border-radius:var(--r2);background:var(--pn2);font-weight:600;font-size:${L(17)};display:flex;align-items:center;gap:9px;white-space:nowrap}
.pc button.pc-chip[aria-pressed=true]{background:#fff;color:#14141a}
.pc-proc{margin-left:auto;width:300px}
.pc-proc[data-aberto]{box-shadow:0 0 0 4px var(--f)}
.pc-proc svg{flex:none;width:20px;height:20px}
.pc-proc input{flex:1;min-width:0;height:100%;border:0;outline:0;background:none;color:inherit;font:inherit}
.pc-proc input::placeholder{color:inherit;opacity:.78}
.pc-grelha{flex:1;min-height:0;overflow-y:auto;scrollbar-width:none;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:20px;align-content:start;padding:14px 8px 84px}
.pc-grelha::-webkit-scrollbar{display:none}
.pc-capa{position:relative;border-radius:var(--r1);overflow:hidden;scroll-margin:20px 0 90px;transition:transform .16s}
.pc-prisma .pc-capa{box-shadow:0 0 0 1.5px #ffffffb3}
.pc-capa[data-foco]{transform:scale(1.03);box-shadow:0 0 0 5px var(--f),0 12px 30px #0009;z-index:1}
.pc-prisma .pc-capa[data-foco]{box-shadow:0 0 0 6px #fff,0 12px 30px #0006}
.pc-capa[data-fora] img{filter:saturate(.4) brightness(.62)}
.pc-capa em{position:absolute;left:8px;bottom:8px;padding:3px 9px;border-radius:8px;background:#101015f0;font-style:normal;font-size:${L(14)};font-weight:600}
.pc-nome{position:absolute;left:-200px;right:-200px;bottom:0;height:70px;display:flex;align-items:center;gap:14px;padding:14px 530px 0 208px;font-size:${L(18)};white-space:nowrap;background:linear-gradient(transparent,var(--dk) 45%);pointer-events:none}
.pc-vazio{grid-column:1/-1;padding:20px 0;font-size:${L(20)}}
.pc-teclas{position:absolute;right:6px;top:62px;z-index:4;padding:14px;border-radius:var(--r1);background:#15151bfa;box-shadow:0 20px 60px #000a;display:grid;grid-template-columns:repeat(10,46px);gap:6px}
.pc-teclas button{height:46px!important;border-radius:8px;background:#ffffff24;font-size:${L(18)};font-weight:600;text-align:center}
.pc-teclas button.l{grid-column:span 5}
.pc-teclas button[data-foco]{background:#fff;color:#14141a}

.pc-jogo{position:absolute;inset:0}
.pc-jogo::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#000b,#0007 45%,#0000 75%)}
.pc-dentro{position:absolute;left:68px;right:68px;bottom:72px}
.pc-dentro>:is(h1,.pc-logo){max-width:560px;margin-bottom:16px}
.pc-dentro>p{max-width:600px;margin-bottom:18px;font-size:${L(18)};display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.pc-dentro .pc-nums{margin-top:22px}
.pc-conq{position:absolute;right:68px;top:112px;bottom:226px;width:420px;box-sizing:border-box;display:flex;flex-direction:column;padding:16px 20px 0;border-radius:var(--r1);background:var(--pn2);border:var(--bd)}
.pc-conq h3{display:flex;justify-content:space-between;padding-bottom:8px;font-size:${L(18)}}
.pc-conq>div{flex:1;min-height:0;overflow-y:auto;scrollbar-width:none;padding-bottom:12px}
.pc-conq>div::-webkit-scrollbar{display:none}
.pc-conq>div>div{display:flex;align-items:center;gap:12px;padding:8px 0;font-size:${L(16)}}
.pc-conq :is(img,i){flex:none;width:40px;height:40px;border-radius:10px;background:#ffffff24}
.pc-conq [data-falta] img{filter:grayscale(1) brightness(.6)}
.pc-conq span{flex:1;min-width:0}
.pc-conq :is(strong,small){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pc-conq strong{font-weight:600}
.pc-conq small{font-size:${L(14)};opacity:.84}
.pc-conq b{font-size:${L(14)};font-weight:600;white-space:nowrap}
.pc-leg{pointer-events:none;position:absolute;right:34px;bottom:20px;z-index:4;display:flex;gap:18px;font-size:${L(16)};font-weight:600;text-shadow:0 1px 4px #000a}
.pc-leg span{display:flex;gap:7px;align-items:center}
.pc-leg kbd{min-width:24px;height:24px;box-sizing:border-box;padding:0 7px;border-radius:7px;border:1.5px solid #fff;display:grid;place-items:center;font:inherit;font-size:${L(13)};text-shadow:none}

.pc-fundo{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.pc-fundo>:is(i,div){position:absolute;inset:0}
.pc-luz{background:radial-gradient(90% 70% at 50% 118%,var(--c4),#0000 70%),linear-gradient(90deg,#0000 38%,var(--c3) 52%,var(--c3) 62%,#0000 76%),conic-gradient(from 80deg at 21% 21%,var(--c1),var(--c2) 28%,var(--c5) 38%,var(--c0) 50%,var(--c0) 82%,var(--c1) 100%)}
.pc-luz2{background:conic-gradient(from 268deg at 74% 24%,#0000 0 2%,var(--c0) 14%,var(--c0) 46%,var(--c4) 62%,#0000 82%);opacity:.85}
.pc-arte{transition:opacity .4s}
.pc-fundo[data-kind=prisma] .pc-arte{opacity:0}
.pc-fundo[data-kind=prisma][data-jogo] .pc-arte{opacity:1}
.pc-fundo[data-kind=prisma] .pc-veu{background:linear-gradient(#0000 35%,color-mix(in srgb,var(--c0) 52%,#0000) 78%,color-mix(in srgb,var(--c0) 80%,#0000))}
.pc-fundo[data-kind=cena] .pc-veu{background:linear-gradient(#000d,#0009 13%,#0003 28%,#0003 42%,#000b 72%,#000e)}
.pc-fundo[data-escuro] .pc-veu{background:#0a0c10c7!important}
.pc-fundo[data-kind=prisma][data-escuro] .pc-veu{background:color-mix(in srgb,var(--c0) 74%,#0000)!important}

[data-palco]{--bp-foco:var(--f)}
[data-palco] :is(.bp-glass,.bp-glass-dark){background:#101216e0;-webkit-backdrop-filter:none;backdrop-filter:none;border-color:#ffffff33;box-shadow:none}
[data-palco=prisma] :is(.bp-glass,.bp-glass-dark){background:color-mix(in srgb,var(--c0) 84%,transparent);border:1.5px solid #ffffff80}
[data-palco] aside.bp-glass-dark{background:#101216fa}
[data-palco=prisma] aside.bp-glass-dark{background:color-mix(in srgb,var(--c0) 97%,transparent)}

.pm{box-sizing:border-box;color:var(--ag-text);font-family:var(--ag-body);position:relative;z-index:5}
.pm button{margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer}
.pm button:focus-visible{outline:3px solid var(--ag-acc);outline-offset:3px}
.pm-coluna{width:100%;padding:18px 8px 18px 18px;display:flex}
.pm-coluna>div{flex:1;box-sizing:border-box;min-height:100%;display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px 0;border-radius:41px;border:1.5px solid #ffffff99;background:linear-gradient(#ffffff38,#ffffff12),color-mix(in srgb,var(--ag-bg) 45%,transparent)}
.pm-coluna button{flex:none;width:52px;height:52px;border-radius:26px;display:grid;place-items:center}
.pm-coluna button svg{width:23px;height:23px}
.pm-coluna button:hover{background:#ffffff2e}
.pm-coluna button[aria-current]{background:#fff;color:#1d0a38}
.pm-coluna b,.pm-topo b{font-weight:inherit}
.pm-coluna b,.pm-titulo button:not([aria-current]) b,.pm-botoes button:not([aria-current]) b{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.pm-coluna .eu{margin-top:auto}
.pm-topo{flex:0 0 60px;display:flex;align-items:center;padding:0 30px;font-size:16px;text-shadow:0 1px 5px #0008}
.pm-topo>div{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:12px;white-space:nowrap}
.pm-topo>div:last-child{justify-content:flex-end;font-variant-numeric:tabular-nums}
.pm-topo .eu{display:flex;align-items:center;gap:12px;min-width:0}
.pm-topo .eu span:last-child{overflow:hidden;text-overflow:ellipsis}
.pm-topo nav{display:flex;align-items:center;gap:20px}
.pm-topo nav button{height:38px;min-width:42px;display:flex;align-items:center;justify-content:center;gap:9px}
.pm-topo nav svg{width:21px;height:21px}
.pm-titulo nav button{opacity:.9;border-radius:4px}
.pm-titulo nav button:hover{opacity:1;background:#ffffff1f}
.pm-titulo nav button[aria-current]{padding:0 24px;border:1.5px solid var(--ag-text);background:color-mix(in srgb,var(--ag-bg) 45%,transparent);font-weight:700;font-size:18px;opacity:1}
.pm-titulo nav button[aria-current] svg{display:none}
.pm-botoes{flex-basis:76px}
.pm-botoes nav{gap:10px}
.pm-botoes nav button{height:46px;min-width:46px;border-radius:23px;background:color-mix(in srgb,var(--ag-bg) 80%,transparent);text-shadow:none}
.pm-botoes nav button:hover{box-shadow:0 0 0 2px var(--ag-acc)}
.pm-botoes nav button[aria-current]{padding:0 16px;background:var(--ag-text);color:var(--ag-bg);font-weight:600}

.pc-colecao{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:20px}
.pc-colecao .pc-capa .n{position:absolute;left:0;right:0;bottom:0;padding:30px 12px 11px;background:linear-gradient(transparent,#000d 55%);font-size:15px;font-weight:600;text-align:left;opacity:0;transition:opacity .15s}
.pc-colecao .pc-capa:is(:hover,:focus-visible){transform:scale(1.03);box-shadow:0 0 0 4px var(--f);z-index:1}
.pc-colecao .pc-capa:is(:hover,:focus-visible) .n{opacity:1}
.pc-colecao .pc-capa em{transition:opacity .15s}
.pc-colecao .pc-capa:is(:hover,:focus-visible) em{opacity:0}
@media (prefers-reduced-motion:reduce){.pc *,.pc-arte{transition:none!important;animation:none!important}}
@scope (.ag-root) to (.ag-root){
${ALL} .ag-home{padding:0 28px 48px!important;gap:26px!important}
${ALL} .ag-home>.pc-janela{grid-column:1/-1}
${ALL}:not([data-screen=home],[data-screen=game]) .pc-fundo[data-kind=cena] .pc-veu{background:color-mix(in srgb,var(--ag-bg) 82%,transparent)}
${ALL}:not([data-screen=home],[data-screen=game]) .pc-fundo[data-kind=prisma] .pc-veu{background:color-mix(in srgb,var(--c0) 46%,transparent)}
${ALL}[data-screen=game] .pc-fundo .pc-arte{opacity:1}
${ALL}[data-screen=game] .pc-fundo .pc-veu{background:linear-gradient(90deg,#000b,#0006 45%,#0000 75%),linear-gradient(#000d,#0009 13%,#0003 28%,color-mix(in srgb,var(--ag-bg) 88%,transparent) 72%)}
${ALL}[data-screen=home] .pc-fundo[data-kind=cena] .pc-veu{background:linear-gradient(90deg,#000a,#0008 48%,#0000 76%),linear-gradient(#000d,#0009 13%,#0003 28%,#0003 42%,#000b 72%,#000e)}
${S('prisma')} :is(.ag-pane,.ag-card){background:color-mix(in srgb,var(--ag-surface) 86%,transparent)!important;border:1.5px solid #ffffff73!important}
${S('prisma')} .ag-pane .ag-pane{border-width:1px!important}
${ALL} .ag-jogo[data-aberto]{overflow:visible!important;padding:0!important;min-height:max(330px,calc(var(--ag-h,100vh) - 470px))!important;border-radius:0!important}
}
`
