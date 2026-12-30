/**
 * Os painéis do overlay e dos widgets fixos à maneira dos temas de consola. Só mudam as cores, a letra e a forma: os widgets leem
 * --ink, --sub, --acc, --cta e --track, as mesmas do vidro que segue a luz do jogo (sceneLook.ts), que com estes temas fica desligado.
 */
export const PANEL_CSS = `
[data-tema=torres]{font-family:Jura,Inter,sans-serif!important}
[data-tema=onda]{font-family:"Titillium Web",Inter,sans-serif!important}
[data-tema=canais]{font-family:"M PLUS Rounded 1c",Inter,sans-serif!important}
[data-tema=encaixe]{font-family:Figtree,Inter,sans-serif!important}
[data-tema] .ov-w{color:var(--ink)}
[data-tema=torres] .ov-w{--ink:#DCE9FF;--sub:#A9C8FF;--acc:#7DB2FF;--ag-eq:#7DB2FF;--cta:#9CC4FF;--on-cta:#04102E;--line:#6E9BEA;--track:rgba(125,178,255,.2);background:linear-gradient(100deg,rgba(10,23,64,.93),rgba(18,40,103,.93));border:1px solid #6E9BEA;box-shadow:inset 0 0 30px rgba(63,123,255,.35),0 0 14px rgba(63,123,255,.45)}
[data-tema=torres] section.ov-w,[data-tema=torres] .ov-w.pn-card,[data-tema=torres] .ov-btn,[data-tema=torres] .ov-w.pn-bub{border-radius:4px!important}
[data-tema=onda] .ov-w{--ink:#fff;--sub:#C3D6F6;--acc:#9CCBFF;--ag-eq:#9CCBFF;--cta:#fff;--on-cta:#071A44;--line:rgba(255,255,255,.2);--track:rgba(255,255,255,.16);background:rgba(7,26,68,.92);border:1px solid rgba(255,255,255,.12);box-shadow:0 8px 18px rgba(0,10,40,.45)}
[data-tema=canais] .ov-w{--ink:#36424C;--sub:#566571;--acc:#0A7196;--ag-eq:#0A7196;--cta:#0A7196;--on-cta:#fff;--line:#B9D9E6;--track:rgba(20,60,80,.12);background:linear-gradient(#fff,#EEF4F7);border:3px solid #35BEEA;box-shadow:0 0 14px rgba(53,190,234,.8)}
[data-tema=canais] .ov-w .ov-input{background:#fff;border-color:#9FB4C0;color:#36424C}
[data-tema=encaixe] .ov-w{--ink:#F5F5F7;--sub:#C2C2CA;--acc:#5FDCF0;--ag-eq:#5FDCF0;--cta:#5FDCF0;--on-cta:#0E2A30;--line:rgba(255,255,255,.12);--track:rgba(255,255,255,.14);background:rgba(46,46,52,.96);border:0;box-shadow:0 8px 18px rgba(0,0,0,.4)}
[data-tema=encaixe] section.ov-w,[data-tema=encaixe] .ov-w.pn-card{border-radius:14px!important;box-shadow:inset 6px 0 #2BA8DB,inset -6px 0 #F2604C,0 8px 18px rgba(0,0,0,.4)}
`
