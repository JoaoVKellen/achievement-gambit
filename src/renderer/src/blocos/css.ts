/** Tudo dentro de .bk mede-se pelo próprio bloco (cqw e cqh): a mesma forma lê-se de 2 por 1 a 6 por 6. */
export const BLOCK_CSS = `
.bk-grid{position:relative;transition:height .22s}
.bk-grid *{box-sizing:border-box;min-width:0}
.bk-grid :is(h2,h3,p,figure){margin:0}
.bk-grid[data-edit]{min-height:200px;user-select:none}
.bk-grid[data-edit]{margin-bottom:40px}
.bk-grid[data-guide]:not([data-narrow]){background-image:radial-gradient(circle at 0 0,color-mix(in srgb,var(--bk-mark) 60%,transparent) 2px,transparent 2.5px),radial-gradient(circle at 100% 0,color-mix(in srgb,var(--bk-mark) 60%,transparent) 2px,transparent 2.5px),radial-gradient(circle at 0 100%,color-mix(in srgb,var(--bk-mark) 60%,transparent) 2px,transparent 2.5px),radial-gradient(circle at 100% 100%,color-mix(in srgb,var(--bk-mark) 60%,transparent) 2px,transparent 2.5px);background-size:calc((100% + 14px)/6) 98px;background-position:-7px -7px}
.bk{position:absolute;border-radius:var(--bk-r);color:var(--tx);outline-offset:5px;transition:left .22s cubic-bezier(.2,.8,.3,1),top .22s cubic-bezier(.2,.8,.3,1),width .22s cubic-bezier(.2,.8,.3,1),height .22s cubic-bezier(.2,.8,.3,1)}
.bk-grid[data-still] .bk{transition:none}
.bk[data-held]{transition:none;z-index:30;filter:drop-shadow(0 20px 30px rgba(0,0,0,.65));cursor:grabbing!important}
.bk-shadow{position:absolute;border-radius:var(--bk-r);border:2px dashed var(--bk-mark);background:color-mix(in srgb,var(--bk-mark) 14%,transparent);transition:all .16s}
.bk-box{position:absolute;inset:0;border-radius:inherit;background:var(--f);border:1px solid var(--e);box-shadow:var(--hi);overflow:hidden;container-type:size;font-family:var(--ff);font-synthesis:none}
.bk-box.bare{overflow:visible;box-shadow:none;border-color:transparent;background:none}
.bk-in{position:absolute;inset:0;padding:14px 16px;display:flex;flex-direction:column;gap:6px}
.wide>.bk-in{padding:min(34px,15cqh) min(44px,9cqw)}
.bk-box>span>[data-testid=thumb-initial]{display:none}
.bk-tit{font:600 12px/1.3 Inter,system-ui,sans-serif;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:none}
.bk-body{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;position:relative}
.bk-hit{position:absolute;inset:0;z-index:2;border:0;padding:0;background:transparent;border-radius:inherit;cursor:pointer}
.bk-hit:hover{background:rgba(255,255,255,.05)}
.bk-note{position:absolute;left:12px;right:12px;bottom:10px;z-index:3;padding:6px 10px;border-radius:8px;background:#0B0C10;color:#E6E8EE;font:500 12px/1.3 Inter,system-ui,sans-serif}
.bk-grid[data-edit] .bk{cursor:grab}
.bk-grid[data-edit] .bk-box{pointer-events:none}
.bk-grid[data-edit] .bk:hover::after{content:"";position:absolute;inset:-3px;border-radius:calc(var(--bk-r) + 3px);border:2px solid color-mix(in srgb,var(--bk-mark) 50%,transparent);pointer-events:none}
.bk-grid[data-edit] .bk[data-on]::after{content:"";position:absolute;inset:-4px;border-radius:calc(var(--bk-r) + 4px);border:3px solid var(--bk-mark);pointer-events:none}
.bk-grid[data-edit]:not([data-narrow]) .bk[data-on]{touch-action:none;z-index:4}
.bk-pull{position:absolute;right:-14px;bottom:-14px;width:44px;height:44px;cursor:nwse-resize;touch-action:none;z-index:5;display:grid;place-items:center}
.bk-pull i{width:22px;height:22px;border-radius:50%;background:var(--bk-mark);border:4px solid #14161C}
.bk-grid[data-narrow] .bk-pull{display:none}
.bk-fr{position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:3}
.bk-fr.linha,.bk-fr.dupla{border:2px solid var(--a)}
.bk-fr.dupla::after{content:"";position:absolute;inset:4px;border:1px solid var(--a);border-radius:12px}
.bk-fr.brilho{border:2px solid var(--a);box-shadow:0 0 18px var(--a),inset 0 0 14px color-mix(in srgb,var(--a) 50%,transparent)}
.bk-fr.cantos{--c:linear-gradient(var(--a),var(--a));border-radius:0;inset:7px;background:var(--c) 0 0/22px 3px,var(--c) 0 0/3px 22px,var(--c) 100% 0/22px 3px,var(--c) 100% 0/3px 22px,var(--c) 0 100%/22px 3px,var(--c) 0 100%/3px 22px,var(--c) 100% 100%/22px 3px,var(--c) 100% 100%/3px 22px;background-repeat:no-repeat}
.bk-art{position:absolute;inset:0;container-type:inline-size;pointer-events:none;z-index:3}
.bk-art>span{position:absolute;inset:-9px}
.bk-art i{position:absolute;width:50%;height:50%;background-image:var(--m);background-size:clamp(300px,150cqw,520px) auto;background-repeat:no-repeat;background-position:var(--p);-webkit-mask:radial-gradient(100% 100% at var(--p),#000 45%,transparent 96%);mask:radial-gradient(100% 100% at var(--p),#000 45%,transparent 96%)}
.bk-art i:nth-child(1){left:0;top:0;--p:0 0}.bk-art i:nth-child(2){right:0;top:0;--p:100% 0}
.bk-art i:nth-child(3){left:0;bottom:0;--p:0 100%}.bk-art i:nth-child(4){right:0;bottom:0;--p:100% 100%}
.bk .num{display:flex;flex-direction:column;justify-content:center;line-height:1}
.bk .num b{font-size:min(56cqh,calc(126cqw/var(--n)));font-weight:var(--fw);letter-spacing:-.03em;white-space:nowrap;font-variant-numeric:tabular-nums}
.bk .num span{font:500 clamp(12px,7cqh,16px)/1.35 Inter,system-ui,sans-serif;color:var(--sub);margin-top:6px;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.bk .num.song b{font-size:min(30cqh,9cqw,36px);letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;line-height:1.15}
.bk .say{font-size:clamp(13px,min(calc(1100cqh/var(--n)),calc(420cqw/var(--n))),58px);line-height:1.2;font-weight:var(--fw);text-wrap:balance;overflow-wrap:anywhere}
.bk .say b{color:var(--a);font-weight:inherit}
.bk .bars{flex:1;display:flex;align-items:flex-end;gap:3%;min-height:0;padding-top:4px}
.bk .bars div{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;gap:5px;text-align:center;font:500 11px/1 Inter,system-ui,sans-serif;color:var(--sub);white-space:nowrap}
.bk .bars i{display:block;min-height:3px;border-radius:5px 5px 2px 2px;background:color-mix(in srgb,var(--a) 62%,transparent)}
.bk .bars .top i{background:var(--a)}.bk .bars .top{color:var(--tx)}
.bk .cal{display:grid;grid-template-rows:repeat(7,auto);grid-auto-flow:column;gap:3px;justify-content:space-between;align-self:stretch}
.bk .cal i{width:var(--q);height:var(--q);border-radius:24%;background:color-mix(in srgb,var(--a) var(--p),var(--vz))}
.bk .leg{font:500 12px/1.3 Inter,system-ui,sans-serif;color:var(--sub);flex:none;margin-top:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bk ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:clamp(6px,3cqh,12px);flex:1;justify-content:space-evenly;overflow:hidden}
.bk ul li{display:flex;align-items:center;gap:10px;font-size:14px;line-height:1.25}
.bk ul li>span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bk small{display:block;font:500 12px/1.35 Inter,system-ui,sans-serif;color:var(--sub);overflow:hidden;text-overflow:ellipsis;letter-spacing:0}
.bk ul li>b{font-variant-numeric:tabular-nums;white-space:nowrap}.bk ul li>span+b{min-width:46px;text-align:right}
.bk .bar{height:8px;border-radius:9px;background:var(--vz);overflow:hidden;margin-top:5px}.bk .bar i{display:block;height:100%;border-radius:9px;background:var(--a)}
.bk .row{flex:1;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:10px;min-height:0}
.bk .tile{position:relative;border-radius:10px;overflow:hidden;background:rgba(0,0,0,.25);min-height:0}
.bk .tile [data-testid=card-art]{object-position:50% 12%}
.bk .tile figcaption{position:absolute;inset:auto 0 0;padding:22px 9px 7px;background:linear-gradient(0deg,rgba(0,0,0,.86),transparent);color:#fff;font:700 12px/1.2 Inter,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bk .tile.won{background:var(--vz);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:8px;text-align:center;font-size:12px;font-weight:700;line-height:1.2}
.bk .tile.won img{width:min(56px,40cqh);border-radius:12px}.bk .tile.won span{max-width:100%;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.bk .mosaic{flex:1;min-height:0;display:grid;gap:8px;grid-template-columns:2fr 1fr 1fr;grid-template-rows:1fr 1fr}.bk .mosaic>:first-child{grid-row:1/3}
.bk .mosaic[data-n="1"]{grid-template-columns:1fr}.bk .mosaic[data-n="2"]{grid-template-columns:2fr 1fr;grid-template-rows:1fr}.bk .mosaic[data-n="2"]>:first-child{grid-row:auto}.bk .mosaic[data-n="3"]{grid-template-columns:2fr 1fr}.bk .mosaic[data-n="4"]>:nth-child(2){grid-column:2/4}
.bk .mosaic .won{container-type:size}
@container (max-height:80px){.tile.won>:first-child:not(:only-child){display:none}}
.bk .fan{flex:1;position:relative;min-height:0}
.bk .fan>*{position:absolute;left:50%;top:50%;height:min(84%,74cqw);aspect-ratio:2/3;border-radius:10px;box-shadow:0 8px 20px rgba(0,0,0,.55);translate:-50% -50%;transform:translateX(calc(var(--k)*min(15cqw,34cqh))) rotate(calc(var(--k)*7deg)) translateY(calc(var(--k)*var(--k)*5px))}
.bk .shelf{flex:1;min-height:0;display:flex;align-items:flex-end;justify-content:center;gap:2%;padding:0 2% 12px;border-bottom:12px solid color-mix(in srgb,var(--a) 45%,#2A1C10);border-radius:0 0 6px 6px;overflow:hidden}
.bk .shelf>*{height:100%;max-width:24%;border-radius:3px 6px 6px 3px;border-left:5px solid rgba(0,0,0,.45);box-shadow:5px 0 9px rgba(0,0,0,.4)}
.bk-full{position:absolute!important;inset:0;width:100%;height:100%;aspect-ratio:auto!important}
.bk-veil{position:absolute;inset:0;background:linear-gradient(0deg,rgba(7,6,10,.95),rgba(7,6,10,.56) 45%,rgba(7,6,10,.1))}
.bk-box.over .bk-tit{color:#fff;text-shadow:0 1px 4px #000,0 0 10px #000}
.bk .poster{height:100%;display:flex;flex-direction:column;justify-content:flex-end;gap:6px;color:#fff}
.bk .poster h3{font-size:clamp(18px,min(11cqw,24cqh),48px);line-height:1.05;font-weight:var(--fw);letter-spacing:-.02em;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow-wrap:anywhere}
.bk .poster p{font:500 13px/1.35 Inter,system-ui,sans-serif;color:#DED9CF}
.bk .ring{display:flex;align-items:center;justify-content:center;gap:16px;flex:1;min-height:0}
.bk .ring svg{height:min(100%,74cqw);max-width:100%;flex:0 1 auto;aspect-ratio:1;overflow:visible}
.bk .ring ul{flex:0 1 190px;gap:5px;justify-content:center}.bk .ring ul li{font-size:13px}.bk .ring ul li>i{width:9px;height:9px;border-radius:3px;flex:none}
.bk .ring li span b{display:block;overflow:hidden;text-overflow:ellipsis}
@container (max-width:290px){.bk .ring{flex-direction:column}.bk .ring svg{height:auto;width:min(100%,46cqh)}.bk .ring ul{flex:none;width:100%}}
@container (max-width:290px) and (max-height:240px){.bk .ring ul{display:none}.bk .ring svg{width:min(100%,62cqh)}}
.bk .ring svg.web{aspect-ratio:1.44;width:100%;height:100%}
.bk .prize{display:flex;gap:14px;align-items:center}
.bk .prize>:first-child{width:clamp(44px,26cqh,84px);aspect-ratio:1;flex:none;border-radius:22%;object-fit:cover;color:var(--a)}
.bk .prize b{font-size:clamp(15px,min(7cqw,15cqh),28px);line-height:1.1;font-weight:var(--fw);overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.bk .pct{font:800 clamp(26px,20cqh,54px)/1 Inter,system-ui,sans-serif;letter-spacing:-.03em;color:var(--a);margin-top:10px}.bk .pct small{font-size:13px;margin-top:4px}
@container (max-height:210px){.bk .pct{font-size:24px;margin-top:8px}.bk .pct small{display:inline;margin-left:8px}}
.bk .disc{display:flex;align-items:center;gap:16px;flex:1;min-height:0}.bk .disc svg{height:min(100%,42cqw);aspect-ratio:1;flex:none;animation:bkSpin 9s linear infinite}@keyframes bkSpin{to{rotate:1turn}}
.bk .disc b{font-size:clamp(15px,min(6cqw,16cqh),28px);line-height:1.15;font-weight:var(--fw);overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3}
@container (max-width:290px) and (min-height:240px){.bk .disc{flex-direction:column;justify-content:center;text-align:center}.bk .disc svg{height:auto;width:min(80%,50cqh)}}
.bk .podium{flex:1;display:flex;align-items:flex-end;gap:8px;min-height:0}.bk .podium>div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%;min-height:0;padding-top:var(--up)}
.bk .podium .tile{flex:1;border-radius:8px 8px 0 0}.bk .podium .word{display:grid;place-items:center;padding:6px;text-align:center;font-size:12px;font-weight:700;line-height:1.2;overflow-wrap:anywhere;background:var(--vz)}
.bk .podium>div>b{display:grid;place-items:center;background:var(--a);color:var(--ia);border-radius:0 0 6px 6px;flex:none;height:var(--y)}
.bk .life{flex:1;display:flex;align-items:center;min-height:0}.bk .life ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));width:100%;border-top:3px solid var(--a)}
.bk .life li{position:relative;padding:14px 8px 0 0;font-size:13px;line-height:1.25}.bk .life li::before{content:"";position:absolute;top:-9px;left:0;width:14px;height:14px;border-radius:50%;background:var(--a);border:3px solid #16120A}
.bk .life b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.bk .none{color:var(--sub);font:500 14px/1.4 Inter,system-ui,sans-serif}
.bk .pf-card{width:auto;height:100%;max-width:100%;margin:0 auto;display:flex;align-items:center;justify-content:center}.bk .pf-card canvas{width:auto;height:auto;max-width:100%;max-height:100%}.bk .pf-card-shine{display:none}
.bk .player{flex:1;min-height:0}
@container (max-height:100px){.bk-in{padding:10px 16px;gap:2px}.bk .num{flex-direction:row;align-items:baseline;justify-content:flex-start;gap:12px}.bk .num b{font-size:min(30px,calc(70cqw/var(--n)))}.bk .num span{margin:0;font-size:12px;line-height:1.2}.bk .num.song{flex-direction:column;gap:0;justify-content:center}.bk .num.song b{font-size:18px;max-width:100%}.bk .say{font-size:clamp(13px,calc(150cqw/var(--n)),24px)}.bk-tit+.bk-body .say{font-size:clamp(13px,calc(112cqw/var(--n)),22px);line-height:1.15}}
@media (prefers-reduced-motion:reduce){.bk,.bk-grid,.bk-shadow{transition:none}.bk .disc svg{animation:none}}
@container (max-height:100px) and (max-width:400px){.bk-tit:has(+.bk-body .say.long){display:none}.bk .say.long{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}}
`
