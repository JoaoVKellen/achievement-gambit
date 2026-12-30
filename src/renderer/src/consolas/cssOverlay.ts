import type { CSSProperties } from 'react'

/** A cor do tema (OverlayView.tint) para os painéis; sem ela fica a de origem de cada tema. */
export const tintVar = (tint?: string): CSSProperties => (tint ? { '--tema-cor': tint } as CSSProperties : {})

/**
 * Os painéis do overlay e dos widgets fixos à maneira dos temas de consola. Só mudam as cores, a letra e a forma: os widgets leem
 * --ink, --sub, --acc, --cta e --track, as mesmas do vidro que segue a luz do jogo (sceneLook.ts), que com estes temas fica desligado.
 */
export const PANEL_CSS = `
[data-tema=torres]{font-family:Jura,Inter,sans-serif!important}
[data-tema=onda]{font-family:"Titillium Web",Inter,sans-serif!important}
[data-tema=encaixe]{font-family:Figtree,Inter,sans-serif!important}
[data-tema] .ov-w{color:var(--ink)}
[data-tema=torres] .ov-w{--c:var(--tema-cor,#3F7BFF);--ink:color-mix(in srgb,var(--c) 16%,#fff);--sub:color-mix(in srgb,var(--c) 42%,#fff);--acc:color-mix(in srgb,var(--c) 64%,#fff);--ag-eq:var(--acc);--cta:color-mix(in srgb,var(--c) 50%,#fff);--on-cta:#04060E;--line:color-mix(in srgb,var(--c) 72%,#fff);--track:color-mix(in srgb,var(--acc) 20%,transparent);background:linear-gradient(100deg,color-mix(in srgb,color-mix(in srgb,var(--c) 16%,#02040C) 93%,transparent),color-mix(in srgb,color-mix(in srgb,var(--c) 34%,#02040C) 93%,transparent));border:1px solid var(--line);box-shadow:inset 0 0 30px color-mix(in srgb,var(--c) 35%,transparent),0 0 14px color-mix(in srgb,var(--c) 45%,transparent)}
[data-tema=torres] section.ov-w,[data-tema=torres] .ov-w.pn-card,[data-tema=torres] .ov-btn,[data-tema=torres] .ov-w.pn-bub{border-radius:4px!important}
[data-tema=onda] .ov-w{--c:var(--tema-cor,#4E97E2);--ink:#fff;--sub:color-mix(in srgb,var(--c) 34%,#fff);--acc:color-mix(in srgb,var(--c) 56%,#fff);--ag-eq:var(--acc);--cta:#fff;--on-cta:color-mix(in srgb,var(--c) 25%,#02060F);--line:rgba(255,255,255,.2);--track:rgba(255,255,255,.16);background:color-mix(in srgb,color-mix(in srgb,var(--c) 25%,#02060F) 92%,transparent);border:1px solid rgba(255,255,255,.12);box-shadow:0 8px 18px rgba(0,10,40,.45)}
[data-tema=encaixe] .ov-w{--ink:#F5F5F7;--sub:#C2C2CA;--acc:#5FDCF0;--ag-eq:#5FDCF0;--cta:#5FDCF0;--on-cta:#0E2A30;--line:rgba(255,255,255,.12);--track:rgba(255,255,255,.14);background:rgba(46,46,52,.96);border:0;box-shadow:0 8px 18px rgba(0,0,0,.4)}
[data-tema=encaixe] section.ov-w,[data-tema=encaixe] .ov-w.pn-card{border-radius:14px!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
`
