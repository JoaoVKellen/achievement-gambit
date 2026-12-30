/** Abrir um jogo nos temas de consola (LaunchStage.tsx): o disco que entra e roda, o canal que se abre e o quadrado que salta. */
export const STAGE_CSS = `
.ag-stage[class*=st-]{font-family:var(--ag-body)}
.ag-stage.st-torres{background:#02040C!important}
.st-cidade{position:absolute;inset:0;background:center bottom/cover no-repeat;opacity:.55;-webkit-mask:linear-gradient(#000 45%,rgba(0,0,0,.18) 80%);mask:linear-gradient(#000 45%,rgba(0,0,0,.18) 80%)}
.st-torres .st-arte{position:absolute;left:50%;top:38%;width:min(46vh,34vw);height:min(46vh,34vw);margin:calc(min(46vh,34vw)/-2);border-radius:50%;object-fit:cover;box-sizing:border-box;border:4px solid #BCD4FF;-webkit-mask:radial-gradient(circle,transparent 11%,#000 11.6%);mask:radial-gradient(circle,transparent 11%,#000 11.6%);filter:drop-shadow(0 0 26px #3F7BFF);animation:stEntra .9s cubic-bezier(.3,1.25,.5,1) both,stRoda 2.6s linear .75s infinite}
@keyframes stEntra{from{opacity:0;translate:0 -90vh}}
@keyframes stRoda{to{transform:rotate(360deg)}}
.st-torres .ag-stage-text,.st-encaixe .ag-stage-text{align-items:center;text-align:center}
.st-torres .ag-stage-line::after{background:#7DB2FF!important}
.ag-stage.st-canais{background:#DDE6EB!important}
.st-canais .st-arte,.st-canais .st-veu{position:absolute!important;inset:3.2vh 2.4vw!important;width:calc(100% - 4.8vw);height:calc(100% - 6.4vh);border-radius:34px;object-fit:cover;box-sizing:border-box}
.st-canais .st-arte{border:6px solid #35BEEA;box-shadow:0 0 30px #35BEEA}
.st-canais .st-veu{border:6px solid transparent;background-clip:padding-box!important}
.st-canais .ag-stage-text{left:calc(2.4vw + 44px)!important;bottom:calc(3.2vh + 40px)!important}
.ag-stage.st-encaixe{background:#17171A!important}
.st-desfocado{position:absolute;inset:-8%;width:116%;height:116%;object-fit:cover;filter:blur(38px) brightness(.45)}
.st-encaixe .st-arte{position:absolute;left:50%;top:38%;width:min(48vh,36vw);height:min(48vh,36vw);margin:calc(min(48vh,36vw)/-2);object-fit:cover;border-radius:22px;outline:5px solid #5FDCF0;outline-offset:8px;animation:stSalta .6s cubic-bezier(.3,1.7,.5,1) both}
@keyframes stSalta{from{opacity:0;transform:scale(.4)}}
@media (prefers-reduced-motion:reduce){.st-arte{animation:none!important}}
`
