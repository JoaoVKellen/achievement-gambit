/** Medidas numa folha de 480×272. --k é quanto ela cresce para encher o ecrã. */
export const BOLSO_CSS = `
.bo{position:fixed;inset:0;z-index:50;overflow:hidden;background:#222;color:#fff;font-family:"M PLUS 1p","Hiragino Sans",system-ui,sans-serif;user-select:none}
.bo *{box-sizing:border-box}
.bo button{all:unset;box-sizing:border-box;cursor:pointer}
.bo-onda{position:absolute;left:0;top:0;width:960px;transform-origin:0 0}
.bo-arte{position:absolute;inset:0;transition:opacity .5s;opacity:0}.bo-arte.on{opacity:1}
.bo-arte::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.15),rgba(0,0,0,.46) 45%,rgba(0,0,0,.34))}
.bo-s{position:absolute;left:0;top:0;transform-origin:0 0;overflow:hidden}
.bo-s>*{position:absolute}
.bo-t{text-shadow:0 1px 1.5px rgba(0,0,0,.8),0 0 4px rgba(0,0,0,.45);white-space:nowrap}
.bo-menu{left:0;right:0;height:0;transition:opacity .15s}.bo-menu.off{opacity:0;pointer-events:none}
.bo-c,.bo-i{position:absolute!important;left:0;top:0;transition:transform .19s cubic-bezier(.25,.8,.35,1),opacity .19s}
.bo-c svg{display:block;width:64px;height:48px;margin:-24px 0 0 -32px;filter:drop-shadow(0 1.5px 1.5px rgba(0,0,0,.45))}
.bo-c span{position:absolute;top:19px;left:0;transform:translateX(-50%) scaleX(1.17);font-size:12px;line-height:18px;opacity:0;transition:opacity .15s}.bo-c.on span{opacity:1}
.bo-p{position:absolute;transform:translate(-50%,-50%) scale(.72);transition:transform .19s cubic-bezier(.25,.8,.35,1);filter:drop-shadow(0 1.5px 1.5px rgba(0,0,0,.45))}
.bo-p svg{display:block;width:64px;height:64px}
.bo-p.foto{width:144px;height:80px;overflow:hidden;filter:none;transform:translate(-50%,-50%) scale(.5);opacity:.6;box-shadow:0 1.5px 3px rgba(0,0,0,.45)}
.bo-p.icone{width:48px;height:48px;overflow:hidden}.bo-p.icone img{width:100%;height:100%;object-fit:cover;display:block}
.on>.bo-p{transform:translate(-50%,-50%) scale(.86);animation:boGl 1.6s ease-in-out infinite}
.on>.bo-p.foto{transform:translate(-50%,-50%);opacity:1;animation:none}
@keyframes boGl{0%,100%{filter:drop-shadow(0 0 2px rgba(255,255,255,.35)) drop-shadow(0 1px 1px rgba(0,0,0,.4))}50%{filter:drop-shadow(0 0 5px rgba(255,255,255,.95)) drop-shadow(0 1px 1px rgba(0,0,0,.4))}}
.bo-x{position:absolute;top:0;transform:translateY(-50%) scaleX(1.17);transform-origin:0 50%;font-size:14px;opacity:.42;transition:opacity .19s}
.bo-x b{display:block;font-weight:400;line-height:19px;overflow:hidden;text-overflow:ellipsis}
.bo-x small{display:none;font-size:12px;line-height:18px;border-top:1px solid #fff;padding-top:1px;overflow:hidden;text-overflow:ellipsis}
.on>.bo-x{opacity:1}.on>.bo-x small{display:block}
.bo-i.jogo:not(.on)>.bo-x{opacity:0}
.bo-seta{width:0;height:0;border:5px solid transparent;border-right:7px solid #fff;border-left:0;filter:drop-shadow(0 1px 1px rgba(0,0,0,.5))}
.bo-rel{right:5px;top:2px;font-size:14px;line-height:20px;display:flex;gap:9px;align-items:center}
.bo-rel span{display:block;transform:scaleX(1.17);transform-origin:100% 50%;white-space:pre;font-variant-numeric:tabular-nums}
.bo-rel svg{width:24px;height:12px;filter:drop-shadow(0 1px 1px rgba(0,0,0,.5))}
.bo-filtro{right:5px;top:24px;font-size:12px;line-height:18px;display:flex;gap:7px;align-items:center}
.bo-filtro button{font-size:10px;line-height:14px;border-radius:3px;background:rgba(0,0,0,.6);padding:0 6px}
.bo-op{right:0;top:0;bottom:0;width:160px;background:rgba(120,235,215,.13);backdrop-filter:brightness(1.22) hue-rotate(-20deg);transform:translateX(101%);transition:transform .17s ease-out;z-index:5}
.bo-op.arte{background:rgba(16,30,40,.74);backdrop-filter:none}
.bo-op.on{transform:none}
.bo-op button,.bo-op p{position:absolute;margin:0;left:5px;width:130px;height:20px;font-size:14px;line-height:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.66;transform:scaleX(1.17);transform-origin:0 50%;text-shadow:0 1px 2px rgba(0,0,0,.75)}
.bo-op button.on{opacity:1;animation:boPu 1.6s ease-in-out infinite}
.bo-op i{display:inline-block;width:12px;height:9px;margin-right:7px;border:1px solid rgba(255,255,255,.7)}
@keyframes boPu{50%{text-shadow:0 0 6px rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.75)}}
.bo-j{inset:0;background:rgba(84,84,102,.86);z-index:8;font-size:14px}
.bo-j h2{position:absolute;left:0;right:0;top:0;margin:0;height:22px;background:rgba(66,146,168,.8);font-size:14px;line-height:21px;font-weight:400;padding-left:30px}
.bo-j h2 span,.bo-j p span{display:inline-block;transform:scaleX(1.17);transform-origin:0 50%}.bo-j h2 svg{position:absolute;left:5px;top:1px;width:20px;height:20px}
.bo-j hr{position:absolute;left:60px;right:60px;margin:0;border:0;border-top:1px solid rgba(255,255,255,.75)}
.bo-j .txt{position:absolute;left:62px;right:62px;margin:0;transform:translateY(-50%);line-height:19px;text-align:center;white-space:pre-line;overflow-wrap:anywhere}
.bo-j nav{position:absolute;left:0;right:0;display:flex;gap:30px;justify-content:center}
.bo-j nav button{padding:1px 14px;border-radius:2px}
.bo-j button.on{background:rgba(255,255,255,.3);box-shadow:0 0 7px rgba(255,255,255,.55);opacity:1}
.bo-pr{position:absolute;left:50%;width:480px;margin-left:-240px;top:0;height:0}
.bo-pr hr{left:24px;right:24px}
.bo-q{position:absolute;left:24px;right:24px;top:25px;height:18px;line-height:18px;overflow:hidden}.bo-q em{font-style:normal;opacity:.8}
.bo-q u{display:inline-block;width:1px;height:13px;background:#fff;margin:0 2px;vertical-align:-2px;animation:boCa 1s steps(2) infinite}@keyframes boCa{50%{opacity:0}}
.bo-kb button{position:absolute;width:30px;height:24px;line-height:24px;text-align:center;font-size:14px;opacity:.9;border-radius:2px;text-shadow:0 1px 2px rgba(0,0,0,.75)}
.bo-kb button.w{width:62px;font-size:12px}
.bo-rs button{position:absolute;left:240px;width:216px;height:33px;display:flex;align-items:center;gap:7px;font-size:12px;padding:0 4px;border-radius:2px;text-shadow:0 1px 2px rgba(0,0,0,.75)}
.bo-rs .foto{position:relative;flex:none;width:50px;height:28px;overflow:hidden}.bo-rs span{min-width:0;line-height:14px}.bo-rs b{display:block;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bo-rs small{display:block;font-size:10px}
.bo-rs p{position:absolute;left:244px;top:56px;width:210px;margin:0;font-size:12px;line-height:18px}
.bo-leg{left:0;right:0;bottom:4px;font-size:12px;line-height:16px;display:flex;gap:16px;justify-content:center;z-index:9;transition:opacity .4s;pointer-events:none}
.bo-leg span{display:flex;gap:5px;align-items:center}.bo-leg.menu{left:auto;right:5px;bottom:5px;padding:2px 9px;border-radius:9px;background:rgba(10,12,18,.62);font-size:11px}
.bo-leg kbd{font:inherit;font-size:9px;line-height:12px;padding:0 4px;border:1px solid currentColor;border-radius:3px}
.bo-grande{position:fixed;inset:0;z-index:51;overflow:hidden;background:#0E0F13;color:#F2F3F7;font-family:Inter,system-ui,sans-serif}.bo-grande>div{position:absolute;left:0;top:0;width:1920px;transform-origin:0 0}
@media (prefers-reduced-motion:reduce){.bo *{animation:none!important;transition:none!important}}
`
