/** As caixas, os discos e os cartuchos em 3D (GameCase, GameDisc). As medidas são em cqw: a peça cresce com o sítio onde está.
 * --s: a peça é desenhada maior e encolhida no fim, porque o Chromium desenha as faces inclinadas ao tamanho do ecrã e o texto da lombada ficava aos quadrados. */
const HOLE = 'radial-gradient(circle closest-side,transparent 12.4%,#000 13%)'

export const CASE_CSS = `
.cx-cena{--mx:0;--my:0;--s:2;--w:calc(68cqw*var(--s));--u:calc(1cqw*var(--s));--e:calc(1/var(--s));position:relative;container-type:inline-size;width:100%;aspect-ratio:1/1.24;perspective:760px;perspective-origin:50% 42%}
.cx-cena b{font-weight:700}
.cx-cena::before{content:"";position:absolute;left:10%;right:4%;bottom:1.5%;height:13%;background:radial-gradient(closest-side,rgba(0,0,0,.6),rgba(0,0,0,.22) 55%,transparent)}
.cx-cena:has(>.cx-pe)::before{left:16%;right:16%;bottom:9%;height:9%}
.cx-cena:has(>.cx-cartucho)::before{bottom:15%}
.cx-larga::before{left:12%;right:9%;bottom:6%;height:16%}
.cs-disco .cx-cena::before{bottom:-1%;left:-6%}
.cx,.cx-pe,.cx-cartucho{position:absolute;left:50%;top:50%;transform-style:preserve-3d;transition:transform .45s cubic-bezier(.2,.8,.2,1)}

.cx{--h:calc(var(--w)*1.56);--d:calc(var(--w)*.17);width:var(--w);height:var(--h);margin:calc(var(--h)*-.5) 0 0 calc(var(--w)*-.5);transform:translateX(3cqw) rotateX(calc(-7deg - var(--my)*6deg)) rotateY(calc(32deg + var(--mx)*14deg)) scale3d(var(--e),var(--e),var(--e))}
.cx>*{position:absolute}
.cx-tras{inset:0;border-radius:2.5% 3.5% 3.5% 2.5%/1.6% 2.2% 2.2% 1.6%;background:var(--cx-corpo);transform:translateZ(calc(var(--d)*-.5))}
.cx-topo{left:0;right:0;top:calc(var(--d)*-.5);height:var(--d);transform:rotateX(90deg);background:linear-gradient(transparent 47%,rgba(0,0,0,.55) 48% 52%,rgba(255,255,255,.22) 53% 55%,transparent 56%),linear-gradient(90deg,rgba(255,255,255,.1),rgba(255,255,255,.38) 40%,rgba(255,255,255,.12)),var(--cx-corpo)}
.cx-lombada{left:calc(var(--d)*-.5);top:0;width:var(--d);height:100%;transform:rotateY(-90deg);overflow:hidden;display:flex;flex-direction:column;align-items:center;color:#fff;background:linear-gradient(rgba(8,9,14,.5),rgba(8,9,14,.5)),var(--cx-arte) 12% 50%/900% 100%,var(--cx-cor)}
.cx-lombada::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.55),rgba(255,255,255,.3) 14%,rgba(255,255,255,.04) 30%,rgba(255,255,255,0) 66%,rgba(255,255,255,.34) 88%,rgba(0,0,0,.35))}
.cx-lombada i{flex:none;display:grid;place-items:center;width:100%;height:calc(var(--w)*.17);background:var(--cx-faixa)}
.cx-lombada svg{width:58%;height:auto}
.cx-lombada b{flex:1;min-height:0;margin:6% 0 10%;writing-mode:vertical-rl;font-size:calc(var(--w)*.082);line-height:calc(var(--d)*1);letter-spacing:.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

.cx-tampa{inset:0;transform-style:preserve-3d;transform-origin:0 50%;transform:translateZ(calc(var(--d)*.5));transition:transform .7s cubic-bezier(.3,.8,.25,1)}
.cx-tampa>*{position:absolute;inset:0;border-radius:2.5% 3.5% 3.5% 2.5%/1.6% 2.2% 2.2% 1.6%}
.cx-frente{overflow:hidden;backface-visibility:hidden;background:linear-gradient(90deg,rgba(0,0,0,.5) 0,rgba(255,255,255,.32) 1.4%,rgba(255,255,255,.05) 2.6%,rgba(0,0,0,.5) 4%,rgba(255,255,255,.26) 4.7%,transparent 6%),var(--cx-corpo);box-shadow:inset 0 0 0 calc(var(--w)*.006) rgba(255,255,255,.26),inset 0 calc(var(--w)*-.012) calc(var(--w)*.02) rgba(0,0,0,.5)}
.cx-frente>*{position:absolute}
.cx-faixa{left:6%;right:2.6%;top:1.7%;height:8.4%;display:flex;align-items:center;justify-content:center;gap:4%;color:#fff;background:linear-gradient(rgba(255,255,255,.24),rgba(255,255,255,0) 55%,rgba(0,0,0,.22)),var(--cx-faixa);border-radius:1.5% 1.5% 0 0/12% 12% 0 0}
.cx-faixa svg{width:calc(var(--w)*.075)!important;height:auto}
.cx-faixa b{font-size:calc(var(--w)*.068);letter-spacing:.05em;line-height:1;white-space:nowrap}
.cx-capa{left:6%;right:2.6%;top:10.1%;bottom:1.8%;overflow:hidden}
.cx-luz{inset:0;background:linear-gradient(100deg,rgba(255,255,255,0) 18%,rgba(255,255,255,.34) 30%,rgba(255,255,255,.1) 36%,rgba(255,255,255,0) 44%,rgba(255,255,255,0) 70%,rgba(255,255,255,.13) 78%,rgba(255,255,255,0) 84%);background-size:220% 100%;background-position:calc(40% - var(--mx)*42%) 0;box-shadow:inset calc(var(--w)*.07) 0 calc(var(--w)*.03) calc(var(--w)*-.05) rgba(255,255,255,.35)}
.cx-luz::after{content:"";position:absolute;right:0;top:44%;height:12%;width:2.4%;border-radius:100% 0 0 100%/50%;background:linear-gradient(90deg,rgba(0,0,0,.7),rgba(0,0,0,.25))}
.cx-forro{backface-visibility:hidden;transform:rotateY(180deg) translateZ(1px);background:linear-gradient(90deg,transparent 92%,rgba(0,0,0,.35)),linear-gradient(rgba(12,13,18,.42),rgba(12,13,18,.42)),var(--cx-arte) center/cover,var(--cx-cor);box-shadow:inset 0 0 0 calc(var(--w)*.035) var(--cx-corpo),inset 0 0 calc(var(--w)*.12) rgba(0,0,0,.6)}
.cx-tabuleiro{inset:0;display:grid;place-items:center;border-radius:inherit;transform:translateZ(calc(var(--d)*-.34));background:radial-gradient(circle calc(var(--w)*.485) at 50% 50%,rgba(0,0,0,.45) 0 95%,rgba(255,255,255,.26) 97.5%,transparent 100%),linear-gradient(rgba(255,255,255,.16),rgba(255,255,255,.05)) 50% 5%/22% 3.5% no-repeat,linear-gradient(rgba(255,255,255,.16),rgba(255,255,255,.05)) 50% 95%/22% 3.5% no-repeat,linear-gradient(120deg,rgba(255,255,255,.12),transparent 40%),#15171D;box-shadow:inset 0 0 0 calc(var(--w)*.035) var(--cx-corpo),inset 0 0 calc(var(--w)*.1) #000}
.cx-tabuleiro .cx-disco{width:88%;transform:translateZ(calc(var(--d)*.12))}
.cx[data-aberta]{transform:translateX(17cqw) scale(.86) rotateX(calc(-6deg - var(--my)*5deg)) rotateY(calc(14deg + var(--mx)*9deg)) scale3d(var(--e),var(--e),var(--e))}
.cx[data-aberta] .cx-tampa{transform:translateZ(calc(var(--d)*.5)) rotateY(-118deg)}
.cx[data-aberta] .cx-rotulo{animation:cxGira 5s linear infinite}

.cx[data-roda]{animation:cxVolta 9s linear infinite}
.cx-verso{inset:0;border-radius:3.5% 2.5% 2.5% 3.5%/2.2% 1.6% 1.6% 2.2%;transform:rotateY(180deg) translateZ(calc(var(--d)*.5));background:linear-gradient(rgba(255,255,255,.5),rgba(255,255,255,.5)) 12% 14%/54% 2% no-repeat,repeating-linear-gradient(rgba(255,255,255,.3) 0 1.2%,transparent 1.2% 3.4%) 14% 26%/62% 17% no-repeat,linear-gradient(#fff,#fff) 86% 93%/26% 8% no-repeat,linear-gradient(rgba(8,9,14,.9) 30%,rgba(8,9,14,.55) 62%,rgba(8,9,14,.8)),var(--cx-arte) 50% 92%/150% auto,var(--cx-cor);box-shadow:inset 0 0 0 calc(var(--w)*.03) var(--cx-corpo),inset 0 0 0 calc(var(--w)*.036) rgba(255,255,255,.28)}
.cx-lado{right:calc(var(--d)*-.5);top:0;width:var(--d);height:100%;transform:rotateY(90deg);background:linear-gradient(90deg,rgba(255,255,255,.3),rgba(255,255,255,.08) 44%,rgba(0,0,0,.55) 47% 53%,rgba(255,255,255,.12) 56%,rgba(0,0,0,.3)),var(--cx-corpo)}
@keyframes cxVolta{from{transform:rotateX(-7deg) rotateY(32deg) scale3d(var(--e),var(--e),var(--e))}to{transform:rotateX(-7deg) rotateY(392deg) scale3d(var(--e),var(--e),var(--e))}}

.cx[data-tipo=cartao] :is(.cx-frente,.cx-tras){border-radius:.6%}
.cx[data-tipo=cartao]{--d:calc(var(--w)*.22)}
.cx[data-tipo=cartao] .cx-frente{background:var(--cx-corpo);box-shadow:inset 0 0 0 calc(var(--w)*.008) rgba(255,255,255,.5)}
.cx[data-tipo=cartao] .cx-faixa{left:1.4%;right:1.4%;top:1%;border-radius:0}
.cx[data-tipo=cartao] .cx-capa{left:1.4%;right:1.4%;top:9.4%;bottom:1%}
.cx[data-tipo=cartao] .cx-luz{background:linear-gradient(100deg,rgba(255,255,255,.12),transparent 40%,rgba(0,0,0,.16));box-shadow:inset 0 0 calc(var(--w)*.04) rgba(255,244,220,.4)}
.cx[data-tipo=cartao] .cx-luz::after{display:none}
.cx[data-tipo=cartao] .cx-topo{background:linear-gradient(90deg,transparent 30%,rgba(0,0,0,.35) 30.6%,transparent 31.4% 68%,rgba(0,0,0,.35) 68.6%,transparent 69.4%),linear-gradient(rgba(0,0,0,.18),rgba(255,255,255,.3)),var(--cx-corpo)}
.cx[data-tipo=cartao] .cx-lombada::after{background:linear-gradient(90deg,rgba(255,244,220,.4),transparent 5% 94%,rgba(255,244,220,.5))}

.cx-disco{position:relative;display:block;width:100%;aspect-ratio:1;border-radius:50%;-webkit-mask:${HOLE};mask:${HOLE};background:radial-gradient(circle closest-side,rgba(225,232,245,.34) 0 27%,rgba(255,255,255,.85) 27.6% 28.6%,rgba(205,214,230,.42) 29.2% 33%,rgba(20,22,30,.7) 33.6%,transparent 34%),conic-gradient(from 20deg,#8d93a0,#f6f8fc 12%,#8a90a0 24%,#d6dbe6 38%,#777d8c 50%,#f6f8fc 62%,#8a90a0 74%,#dfe4ee 88%,#8d93a0)}
.cx-rotulo{position:absolute;inset:1.6%;border-radius:50%;background:linear-gradient(rgba(6,7,12,.72),rgba(6,7,12,.2) 34%,transparent 46%),var(--cx-arte) 50% 56%/142% auto,var(--cx-cor);-webkit-mask:radial-gradient(circle closest-side,transparent 39%,#000 39.8%);mask:radial-gradient(circle closest-side,transparent 39%,#000 39.8%)}
.cx-rotulo img{position:absolute;left:24%;top:7.5%;width:52%;height:18%;object-fit:contain;filter:drop-shadow(0 1px 3px rgba(0,0,0,.8))}
.cx-rotulo b{position:absolute;left:22%;right:22%;top:10%;height:15%;display:grid;place-items:center;text-align:center;color:#fff;font-size:calc(var(--w)*.075);line-height:1.05;overflow:hidden;text-shadow:0 1px 4px #000}
.cx-reflexo{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from calc(18deg + var(--mx)*62deg),transparent,rgba(255,120,160,.2) 3%,rgba(255,225,130,.3) 5.5%,rgba(255,255,255,.62) 8%,rgba(130,255,205,.3) 10.5%,rgba(120,170,255,.24) 13%,transparent 17% 50%,rgba(200,140,255,.16) 53%,rgba(120,200,255,.26) 55.5%,rgba(255,255,255,.5) 58%,rgba(255,235,150,.24) 60.5%,rgba(255,140,170,.18) 63%,transparent 67%);mix-blend-mode:screen;box-shadow:inset 0 0 0 calc(var(--w)*.008) rgba(255,255,255,.55),inset 0 0 calc(var(--w)*.05) rgba(0,0,0,.35)}

.cx-pe{--w:calc(80cqw*var(--s));top:46%;width:var(--w);height:var(--w);margin:calc(var(--w)*-.5) 0 0 calc(var(--w)*-.5);transform:rotateX(calc(10deg - var(--my)*9deg)) rotateY(calc(-27deg + var(--mx)*20deg)) scale3d(var(--e),var(--e),var(--e))}
.cx-pe>*{position:absolute;inset:0;width:auto}
.cx-pe .cx-aro{border-radius:50%;transform:translateZ(calc(var(--w)*-.016));background:linear-gradient(100deg,#eef2f8,#7c8291 30%,#dfe5ef 52%,#5d6270 78%,#c9d0dc);-webkit-mask:${HOLE};mask:${HOLE}}
:is(.cx-cena:hover,button:focus-visible) .cx-pe .cx-rotulo{animation:cxGira 3.4s linear infinite}
@keyframes cxGira{to{transform:rotate(1turn)}}

.cx-cartucho{--w:min(calc(82cqw*var(--s)),calc(92cqw*var(--s)*var(--r)));width:var(--w);height:calc(var(--w)/var(--r));margin:calc(var(--w)/var(--r)*-.5) 0 0 calc(var(--w)*-.5);transform:rotateX(calc(-5deg - var(--my)*7deg)) rotateY(calc(27deg + var(--mx)*16deg)) scale3d(var(--e),var(--e),var(--e))}
.cx-cartucho>*{position:absolute;inset:0;border-radius:calc(var(--ct)*var(--s)) calc(var(--ct)*var(--s)) calc(var(--cb)*var(--s)) calc(var(--cb)*var(--s))}
.cx-fatia{transform:translateZ(calc((var(--i)*2 - 9)*var(--u)));background:color-mix(in srgb,var(--cx-corpo) 62%,#000)}
.cx-casca{overflow:hidden;transform:translateZ(calc(1*var(--u)));background:linear-gradient(115deg,rgba(255,255,255,.4),rgba(255,255,255,0) 32%,rgba(0,0,0,.26)),var(--cx-corpo);box-shadow:inset 0 calc(.7*var(--u)) 0 rgba(255,255,255,.4),inset 0 -calc(1.4*var(--u)) calc(1.6*var(--u)) rgba(0,0,0,.35)}
.cx-casca>i{position:absolute;left:14%;right:14%;top:4%;height:9%;background:repeating-linear-gradient(90deg,rgba(0,0,0,.42) 0 calc(1.1*var(--u)),rgba(255,255,255,.2) calc(1.1*var(--u)) calc(1.5*var(--u)),transparent calc(1.5*var(--u)) calc(3*var(--u)))}
.cx-casca>span{position:absolute;left:11%;right:11%;top:19%;bottom:13%;display:grid;place-items:center;border-radius:calc(1.4*var(--u));color:#fff;text-align:center;font-size:calc(8*var(--u));line-height:1.1;background:var(--cx-arte) 50% 66%/cover,var(--cx-cor);box-shadow:inset 0 0 0 calc(.5*var(--u)) rgba(0,0,0,.4),0 calc(.6*var(--u)) 0 rgba(255,255,255,.35)}
.cx-casca::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.24) 42%,transparent 54%);background-size:220% 100%;background-position:calc(45% - var(--mx)*45%) 0}


.cx-cena.cx-larga{--s:1.5;aspect-ratio:auto;height:164px;perspective:680px}
.cx-placa{--w:calc(82cqw*var(--s));position:absolute;left:50%;top:50%;width:var(--w);height:calc(112px*var(--s));margin:calc(-56px*var(--s)) 0 0 calc(var(--w)*-.5);transform-style:preserve-3d;transition:transform .45s cubic-bezier(.2,.8,.2,1);transform:rotateX(calc(12deg - var(--my)*12deg)) rotateY(calc(-20deg + var(--mx)*20deg)) scale3d(var(--e),var(--e),var(--e))}
.cx-placa>*{position:absolute;inset:0;border-radius:calc(12px*var(--s))}
.cx-placa .cx-fatia{transform:translateZ(calc((var(--i)*4px - 8px)*var(--s)));background:linear-gradient(100deg,#5b606c,#c6cbd6 30%,#747a87 60%,#a9afbc)}
.cx-chapa{overflow:hidden;background:var(--cx-cor);box-shadow:0 0 0 calc(1px*var(--s)) #dfe3ea}
.cx-chapa>i{position:absolute;inset:-12%;background:var(--cx-larga) center/cover;filter:blur(calc(3px*var(--s))) brightness(.62) saturate(1.15);transform:translate(calc(var(--mx)*-4%),calc(var(--my)*-4%))}
.cx-chapa::after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(104deg,rgba(255,255,255,0) 24%,rgba(255,255,255,.3) 36%,rgba(255,255,255,.08) 42%,rgba(255,255,255,0) 50%);background-size:220% 100%;background-position:calc(46% - var(--mx)*44%) 0;box-shadow:inset 0 0 0 calc(4px*var(--s)) rgba(190,197,210,.55),inset 0 0 0 calc(5px*var(--s)) rgba(0,0,0,.45),inset 0 calc(6px*var(--s)) calc(9px*var(--s)) calc(-2px*var(--s)) rgba(0,0,0,.7)}
.cx-placa .cx-relevo{display:grid;place-items:center;padding:calc(17px*var(--s)) calc(20px*var(--s));box-sizing:border-box;transform:translateZ(calc(20px*var(--s)))}
.cx-relevo>*{max-width:100%;max-height:100%;min-height:0;filter:drop-shadow(0 calc(2px*var(--s)) 0 rgba(0,0,0,.6)) drop-shadow(0 calc(6px*var(--s)) calc(5px*var(--s)) rgba(0,0,0,.6))}
.cx-relevo img{width:100%;height:100%;object-fit:contain}
.cx-relevo b{color:#fff;font-size:calc(23px*var(--s));font-weight:900;line-height:1.08;text-align:center;overflow:hidden}
@media (min-resolution:1.5dppx){.cx-cena{--s:1.34}}
@media (prefers-reduced-motion:reduce){.cx-cena *{transition:none!important;animation:none!important}}
`
