export const OUT_MS = 350

/** O estado de cada peça sem animação é o final: com movimento reduzido vê-se a cena já assente. */
export const BOOT_CSS = `
.bt{position:fixed;inset:0;z-index:200;overflow:hidden;display:grid;place-items:center;color:#fff;background:var(--bt-fundo);cursor:default;user-select:none}
.bt[data-out]{opacity:0;transition:opacity ${OUT_MS}ms ease;pointer-events:none}
.bt>*{grid-area:1/1;position:relative}
.bt :is(h2,p){margin:0;font-family:inherit}
.bt-logo{position:relative;display:grid;justify-items:center;text-align:center}
.bt-cena{position:absolute;inset:0}
@keyframes btSurge{from{opacity:0}}
@keyframes btSobe{from{opacity:0;transform:translateY(26px)}}

.bt-sempre{background:radial-gradient(90% 80% at 50% 50%,var(--bt-fundo),var(--bt-lado))}

/* Néon: o letreiro acende aos soluços */
.bt-neon{background:linear-gradient(var(--bt-lado),var(--bt-fundo))}
.bt-neon .bt-cena{animation:btLiga 1s linear both}
.bt-tubo path{filter:drop-shadow(0 0 5px var(--bt-cor)) drop-shadow(0 0 22px var(--bt-cor));animation:btLiga .9s linear .45s both}
.bt-tubo circle{filter:drop-shadow(0 0 5px var(--bt)) drop-shadow(0 0 22px var(--bt));animation:btLiga .8s linear .75s both}
.bt-neon .bt-logo{gap:3vmin;margin-bottom:6vmin}
.bt-neon b{font:700 7vmin/1 var(--bt-t);letter-spacing:.3em;margin-right:-.3em;color:#fff;text-shadow:0 0 6px var(--bt),0 0 26px var(--bt),0 0 60px var(--bt);animation:btLiga .8s linear 1.05s both}
@keyframes btLiga{0%,8%{opacity:0}9%,14%{opacity:.85}15%,30%{opacity:.06}31%,36%{opacity:1}37%,44%{opacity:.2}45%,60%{opacity:.9}61%,66%{opacity:.35}67%{opacity:1}}

/* Terminal: o monitor liga-se num risco */
.bt-terminal{background:#000}
.bt-terminal .bt-cena{background:radial-gradient(ellipse at 50% 42%,color-mix(in srgb,var(--bt-viva) 12%,var(--bt-fundo)),var(--bt-fundo) 65%);animation:btTubo .5s cubic-bezier(.3,0,.1,1) both}
@keyframes btTubo{from{transform:scale(0,.004);filter:brightness(9)}45%{transform:scale(1,.004);filter:brightness(9)}to{transform:none;filter:none}}
.bt-linhas{position:absolute;inset:0;background:repeating-linear-gradient(transparent 0 3px,rgba(0,0,0,.26) 3px 5px),radial-gradient(ellipse at 50% 50%,transparent 60%,rgba(0,0,0,.6))}
.bt-consola{position:absolute;left:50%;top:69%;transform:translateX(-50%);font-size:max(22px,3.6vmin);line-height:1.35;color:var(--bt-viva);text-shadow:0 0 12px var(--bt-viva)}
.bt-consola p{width:max-content;clip-path:inset(0);animation:btEscreve .6s steps(18) .55s both}
.bt-consola p+p{animation:btEscreve .55s steps(18) 1.45s both}
.bt-consola p+p::after{content:"";display:inline-block;width:.5em;height:.78em;margin-left:.2em;background:currentColor;animation:btPisca .5s steps(1) infinite}
@keyframes btEscreve{from{clip-path:inset(0 100% 0 0)}}
@keyframes btPisca{50%{opacity:0}}

/* Dia de pesca: o rio abre-se aos quadrados e o logótipo cai do céu */
.bt-urso .bt-logo{justify-self:start;align-self:start;margin:11vh 0 0 24vw;gap:2vmin;animation:btCai 1.5s cubic-bezier(.3,.7,.4,1) .35s both}
.bt-urso b{font:400 13vmin/1 var(--bt-t);color:#FFF3D6;text-shadow:0 5px 0 #3B2212,5px 0 0 #3B2212,-5px 0 0 #3B2212,0 -5px 0 #3B2212,0 11px 0 #3B2212}
@keyframes btCai{from{transform:translateY(-75vh)}55%{transform:none}72%{transform:translateY(-3.5vh)}}

/* BD */
.bt-bd .bt-logo{gap:1.4vmin;filter:drop-shadow(9px 11px 0 var(--bt-tinta));animation:btPum .34s cubic-bezier(.2,1.6,.4,1) .5s both}
.bt-bd b{font:400 8.5vmin/1 var(--bt-t);letter-spacing:.04em;color:#fff;-webkit-text-stroke:1.5vmin var(--bt-tinta);paint-order:stroke fill;transform:rotate(-4deg)}
@keyframes btPum{from{opacity:0;transform:scale(3.4) rotate(9deg)}30%{opacity:1}}

/* Cartucho */
.bt-tecla{position:absolute;top:74%;font:700 max(20px,3.6vmin)/1 var(--bt-t);letter-spacing:.06em;color:var(--bt-tinta);animation:btSurge .01s linear 1.6s both,btPisca .7s steps(1) 1.6s infinite}

/* Fanzine: duas faixas varrem o ecrã e os recortes entram um a um */
.bt-faixa{position:absolute;inset:-20% -60%;background:#0A0A0A;transform:translateX(130%) skewX(-24deg);animation:btFaixa .62s cubic-bezier(.7,0,.25,1) both}
.bt-faixa.b{background:#fff;animation-duration:.55s;animation-delay:.14s}
@keyframes btFaixa{from{transform:translateX(-20%) skewX(-24deg)}}
.bt-fanzine .bt-logo{animation:btCarimbo .3s cubic-bezier(.2,1.4,.4,1) .5s both}
.bt-fanzine .bt-logo svg{transform:rotate(-7deg)}
@keyframes btCarimbo{from{opacity:0;transform:scale(2.6) rotate(-22deg)}40%{opacity:1}}
.bt-letras{display:flex;gap:.8vmin;margin-top:-3vmin}
.bt-letras b{display:grid;place-items:center;height:12.5vmin;padding:0 2vmin;font:400 10vmin/1 var(--bt-t);background:#fff;color:#0A0A0A;outline:.5vmin solid #0A0A0A;transform:rotate(-5deg);animation:btRecorte .22s cubic-bezier(.2,1.5,.4,1) calc(.82s + var(--i)*.11s) both}
.bt-letras b:nth-child(2){background:#0A0A0A;color:#fff;outline-color:#fff;transform:rotate(4deg) translateY(1.4vmin)}
.bt-letras b:nth-child(3){background:var(--bt-luz);color:#fff;transform:rotate(-2deg) translateY(-1vmin) scale(1.1);z-index:1}
.bt-letras b:nth-child(4){transform:rotate(6deg) translateY(1vmin)}
.bt-letras b:nth-child(5){background:#0A0A0A;color:#fff;outline-color:#fff;transform:rotate(-6deg)}
@keyframes btRecorte{from{opacity:0;transform:translateY(-12vmin) rotate(38deg) scale(1.7)}}

/* Secretária antiga: a janela acorda a proteção de ecrã */
.bt-secretaria{background:#000}
.bt-janela{width:min(460px,86vw);padding:3px;background:#D4D0C8;color:#111;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:0 0 0 1px #000,0 14px 40px rgba(0,0,0,.7);animation:btJanela .01s linear 1.18s both}
@keyframes btJanela{from{visibility:hidden}}
.bt-fantasma{width:min(466px,87vw);height:250px;box-sizing:border-box;border:2px dotted #fff;opacity:0;animation:btFantasma .12s linear calc(.86s + var(--i)*.055s)}
@keyframes btFantasma{0%,99%{opacity:1;transform:scale(calc(.12 + var(--i)*.16))}to{opacity:0;transform:scale(calc(.12 + var(--i)*.16))}}
.bt-janela .t{display:flex;gap:3px;align-items:center;padding:4px 5px;background:linear-gradient(90deg,var(--bt-luz),color-mix(in srgb,var(--bt-luz) 45%,#A9C6FF));color:#fff;font-weight:700;font-size:14px}
.bt-janela .t span{flex:1;text-align:left}
.bt-janela .t i{width:16px;height:14px;font:700 11px/13px Arimo,Arial;text-align:center;color:#111;background:#D4D0C8;border:1px solid;border-color:#fff #404040 #404040 #fff}
.bt-janela .c{display:flex;gap:28px;align-items:center;padding:28px 30px 20px}
.bt-janela .c div{display:grid;gap:8px;text-align:left}
.bt-janela .c b{font-size:34px;line-height:1}
.bt-janela .c span{font-size:14px}
.bt-janela .p{margin:0 30px 26px;height:20px;padding:2px;background:#fff;border:2px solid;border-color:#808080 #fff #fff #808080}
.bt-janela .p i{display:block;height:100%;background:repeating-linear-gradient(90deg,var(--bt-luz) 0 12px,transparent 12px 15px);animation:btBlocos 1.15s steps(13) 1.3s both}
@keyframes btBlocos{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}

/* Grimório: o livro acaba nas medidas do livro do fundo (Backdrop) */
.bt-estante{position:absolute;inset:62px 26px 12px;perspective:2400px}
.bt-livro{position:absolute;inset:0;transform-style:preserve-3d;animation:btLivro 1.35s cubic-bezier(.5,0,.2,1) .95s both}
@keyframes btLivro{from{transform:translateX(-25%) scale(.72)}}
.bt-livro>*{position:absolute;left:50%;right:0;top:0;bottom:0}
.bt-livro .pag{display:grid;place-items:center;background:linear-gradient(90deg,#C9A162 0,#E3C98F 7%,#EDD9AC 20%,#EDD9AC 90%,#D8BC83 100%);border-radius:0 6px 6px 0;box-shadow:0 0 0 8px #4A2115,0 10px 30px rgba(0,0,0,.6);color:var(--bt-tinta)}
.bt-livro .pag.d svg{opacity:.9;animation:btSurge .7s ease-out 1.75s both}
.capa{transform-style:preserve-3d;transform-origin:0 50%;transform:rotateY(-180deg);animation:btCapa 1.35s cubic-bezier(.5,0,.2,1) .95s both}
@keyframes btCapa{from{transform:none}}
.capa>*{position:absolute;inset:0;backface-visibility:hidden}
.capa .pag.e{transform:rotateY(180deg);background:linear-gradient(270deg,#C9A162 0,#E3C98F 7%,#EDD9AC 20%,#EDD9AC 90%,#D8BC83 100%);border-radius:6px 0 0 6px}
.capa h2{font:400 7vmin/1.1 var(--bt-t);animation:btEscreve .8s linear 1.95s both}
.capa .fora{display:grid;place-items:center;border-radius:4px 10px 10px 4px;background:linear-gradient(90deg,rgba(0,0,0,.55),transparent 7% 9%,rgba(255,210,150,.12) 10%,transparent 13%),radial-gradient(circle at 50% 46%,#7A3322,#4A1C12 62%,#2C0F0A);box-shadow:inset 0 0 0 10px #35130C,inset 0 0 0 13px #A8762E,inset 0 0 0 26px #4A1C12,inset 0 0 0 28px #A8762E,0 20px 60px rgba(0,0,0,.8)}
.capa .fora>*{grid-area:1/1}
.capa .fora svg:first-child{width:62vmin;height:62vmin;filter:drop-shadow(0 0 7px #FFB24A);animation:btRoda 6s linear both}
@keyframes btRoda{from{transform:rotate(-40deg)}to{transform:rotate(50deg)}}
.capa .fora circle{fill:none;stroke:#F2C65A;stroke-width:1.1;stroke-dasharray:1;animation:btTraca .85s ease-out .05s both}
@keyframes btTraca{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.capa .fora svg:first-child text{fill:#FFD98A;font-size:15px;text-anchor:middle;animation:btSurge .25s ease-out calc(.15s + var(--i)*.04s) both}
.capa .fora svg:last-child{filter:drop-shadow(0 0 16px #FFB24A);animation:btSurge .6s ease-out .1s both}

/* Cassete */
.bt-osd{position:absolute;inset:7vmin 8vmin;display:flex;justify-content:space-between;font-size:max(28px,6vmin);line-height:1;text-shadow:3px 3px 0 #0C1489}
.bt-osd span:first-child{animation:btPisca .8s steps(1) .5s 2}

.bt-eclipse{background:var(--bt-lado)}

/* Tarot: a carta vira-se */
.bt-mesa{perspective:1500px}
.bt-carta{position:relative;width:41vmin;height:66vmin;transform-style:preserve-3d;animation:btVira 1.25s cubic-bezier(.45,0,.15,1) .55s both}
@keyframes btVira{from{transform:rotateY(-540deg) scale(.62)}}
.bt-carta>div{position:absolute;inset:0;box-sizing:border-box;border-radius:2vmin;backface-visibility:hidden;background:#101A40;border:.35vmin solid var(--bt-viva);box-shadow:inset 0 0 0 1.1vmin #101A40,inset 0 0 0 1.35vmin var(--bt-viva),0 3vmin 8vmin rgba(0,0,0,.65),0 0 9vmin color-mix(in srgb,var(--bt-viva) 34%,transparent)}
.bt-carta .tras{transform:rotateY(180deg)}
.bt-carta .tras i{position:absolute;inset:3vmin;border:1px solid var(--bt-viva);background:repeating-linear-gradient(45deg,color-mix(in srgb,var(--bt-viva) 70%,transparent) 0 1px,transparent 1px 2.4vmin),repeating-linear-gradient(-45deg,color-mix(in srgb,var(--bt-viva) 70%,transparent) 0 1px,transparent 1px 2.4vmin)}
.bt-carta .frente{display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:5vmin 3vmin 4.6vmin;color:var(--bt-viva)}
.bt-carta svg{filter:drop-shadow(0 0 3vmin color-mix(in srgb,var(--bt-viva) 55%,transparent))}
.bt-carta :is(b,span){font:700 3.9vmin/1 var(--bt-t)}

/* Novela 98 */
.bt-fala{position:absolute;left:50%;bottom:5vmin;width:min(980px,88vw);box-sizing:border-box;transform:translateX(-50%);padding:24px 30px 26px;background:rgba(15,11,42,.94);box-shadow:0 0 0 3px #7FE0E8,0 0 0 7px #0F0B2A,0 0 0 9px #7FE0E8;font-size:max(18px,2.8vmin);animation:btSobe .3s steps(5) .55s both}
.bt-fala b{position:absolute;left:26px;top:-19px;padding:3px 14px;font:700 20px/1.3 var(--bt-t);color:#17123A;background:#FFE08A;box-shadow:0 0 0 2px #17123A}
.bt-fala p{width:max-content;animation:btEscreve .9s steps(20) .95s both}
.bt-fala i{position:absolute;right:20px;bottom:10px;font-style:normal;font-size:16px;color:#FF7FA8;animation:btPisca .6s steps(1) infinite}

/* Aero */
.bt-aero{background:linear-gradient(#6EC4F2,#BFE8FB 55%,#E6F8FF)}
.bt-bolha{position:relative;display:grid;place-items:center;width:52vmin;height:52vmin;border-radius:50%;background:radial-gradient(circle at 34% 26%,rgba(255,255,255,.95),rgba(255,255,255,.2) 21%,transparent 34%),radial-gradient(circle at 50% 50%,rgba(255,255,255,.34) 48%,rgba(180,232,255,.3) 63%,rgba(255,255,255,.92) 70%);box-shadow:0 2vmin 7vmin rgba(20,110,170,.35),inset 0 -3vmin 6vmin rgba(150,240,150,.35);animation:btIncha 1.25s cubic-bezier(.2,1.3,.4,1) .3s both,btTreme 1.4s ease-in-out 1.2s infinite alternate}
@keyframes btIncha{from{opacity:0;transform:translateY(34vh) scale(.12)}}
@keyframes btTreme{from{scale:1.012 .988}to{scale:.988 1.012}}
.bt-bolha svg{filter:drop-shadow(0 .4vmin 0 rgba(255,255,255,.9))}

.bt-torres{background:radial-gradient(60% 70% at 38% 42%,color-mix(in srgb,var(--bt-luz) 47%,transparent),transparent 70%),radial-gradient(50% 60% at 88% 88%,color-mix(in srgb,var(--bt) 20%,transparent),transparent 70%),var(--bt-fundo)}
.bt-torres .bt-cena{animation:btSurge .5s ease-out both}
.bt-clarao{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--bt) 92%,transparent),color-mix(in srgb,var(--bt) 34%,transparent) 24%,transparent 52%);animation:btClarao 1.7s ease-out .95s both}
@keyframes btClarao{from{opacity:0;transform:scale(.3)}35%{opacity:1}to{opacity:.8;transform:none}}
.bt-torres .bt-logo{animation:btAcende 1s cubic-bezier(.2,.8,.2,1) 1.05s both}
@keyframes btAcende{from{opacity:0;transform:scale(.5) translateY(9vh);filter:blur(16px)}to{opacity:1;transform:none;filter:none}}

.bt-onda{background:radial-gradient(120% 90% at 74% 4%,var(--bt),color-mix(in srgb,var(--bt) 40%,var(--bt-fundo)) 38%,var(--bt-fundo) 74%,var(--bt-lado))}
/* um fio de luz atravessa o ecrã e abre-se na seda */
.bt-onda .bt-cena{transform-origin:50% 63%;animation:btAbre 1.5s cubic-bezier(.3,0,.1,1) .32s both}
@keyframes btAbre{from{transform:scaleY(.004);opacity:0}12%{opacity:1}to{transform:none}}
.bt-fio{position:absolute;left:0;right:0;top:63%;height:3px;margin-top:-1px;border-radius:3px;background:#fff;box-shadow:0 0 18px 3px color-mix(in srgb,var(--bt) 40%,#fff);transform-origin:0 50%;animation:btFio 1.15s cubic-bezier(.4,0,.2,1) both}
@keyframes btFio{from{transform:scaleX(0)}42%{transform:none;opacity:1}to{transform:scaleY(.3);opacity:0}}
.bt-onda .bt-logo{margin-bottom:16vh;text-shadow:0 0 14px var(--bt-fundo);animation:btSobe 1s cubic-bezier(.2,.8,.2,1) .85s both}
.bt-onda b{margin-top:16px;font-size:46px;line-height:1.1;font-weight:300;letter-spacing:.06em}
.bt-onda span{margin-top:18px;font-size:22px;font-weight:300;animation:btSurge .8s ease-out 1.5s both}

.bt-encaixe{background:#17171A}
.bt-lado{position:absolute;top:0;bottom:0;width:50.1%;overflow:hidden}
.bt-lado.e{right:50%;background:linear-gradient(100deg,#1B1B1F,#34343B);animation:btEsq .56s cubic-bezier(.6,0,.9,.6) .16s both}
.bt-lado.d{left:50%;background:linear-gradient(260deg,#1B1B1F,#34343B);animation:btDir .56s cubic-bezier(.6,0,.9,.6) .16s both}
@keyframes btEsq{from{transform:translateX(-101%)}}
@keyframes btDir{from{transform:translateX(101%)}}
.bt-encaixe .bt-logo{animation:btSalta .5s cubic-bezier(.3,1.7,.5,1) .72s both}
.bt-anel{position:absolute;left:50%;top:50%;width:260px;height:260px;margin:-130px;box-sizing:border-box;border:5px solid #6FE3F2;border-radius:62px;animation:btAnel .9s cubic-bezier(.1,.7,.3,1) .74s both}
@keyframes btAnel{from{opacity:.95;transform:scale(.6)}to{opacity:0;transform:scale(2.3)}}
@keyframes btSalta{from{opacity:0;transform:scale(.55)}}
.bt-encaixe[data-out]{opacity:1;transition:none;background:none}
.bt-encaixe[data-out] .bt-lado{animation:none;transition:transform ${OUT_MS}ms cubic-bezier(.6,0,.8,.4)}
.bt-encaixe[data-out] .e{transform:translateX(-101%)}
.bt-encaixe[data-out] .d{transform:translateX(101%)}
.bt-encaixe[data-out] .bt-logo{opacity:0;animation:none;transition:opacity .15s}

/* Cristal */
.bt-prisma>.bt-cena:not(.cv){animation:btLuzes 1.5s ease-out both}
@keyframes btLuzes{from{opacity:0;transform:scale(1.35) rotate(-8deg)}}
.bt-vidro{display:grid;place-items:center;width:46vmin;height:46vmin;border-radius:50%;background:radial-gradient(circle at 34% 24%,rgba(255,255,255,.85),rgba(255,255,255,.12) 26%,transparent 42%),radial-gradient(circle at 50% 50%,rgba(255,255,255,.08) 40%,rgba(255,255,255,.22) 62%,rgba(255,255,255,.75) 70%);box-shadow:0 0 9vmin rgba(255,255,255,.4),inset 0 -2vmin 5vmin rgba(255,255,255,.3);animation:btAcende .7s cubic-bezier(.2,.8,.2,1) .95s both}

/* Cinema: foca-se e as barras fecham em panorâmico */
.bt-cinema{background:#050608}
.bt-cinema .bt-logo{animation:btFoca 1.1s cubic-bezier(.2,.7,.2,1) .99s both}
.bt-cinema .bt-logo svg{filter:drop-shadow(0 0 5vmin color-mix(in srgb,var(--bt) 70%,transparent))}
@keyframes btFoca{from{opacity:0;filter:blur(34px);transform:scale(1.5)}55%{opacity:1;filter:blur(3px)}70%{filter:blur(6px)}to{filter:blur(0)}}
.bt-barra{position:absolute;left:0;right:0;height:11vh;background:#000;animation:btCorta .7s cubic-bezier(.4,0,.2,1) .99s both}
.bt-barra.a{top:0;transform-origin:50% 0}
.bt-barra.b{bottom:0;transform-origin:50% 100%}
@keyframes btCorta{from{transform:scaleY(0)}}

.bt-conves{background:linear-gradient(var(--bt-lado),var(--bt-fundo) 60%,var(--bt-lado))}
.bt[data-still] *{animation:none!important}
.bt[data-still] :is(.bt-fio,.bt-anel,.bt-fantasma){display:none}
`
