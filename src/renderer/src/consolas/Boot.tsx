import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { OPTIONS, PALETTES, isConsole, tinted, type ConsoleKey, type Palette } from '../../../shared/appStyle'
import { FONT_STACKS } from '../appStyle'
import { LiveCanvas, sceneClock, type Draw } from '../cenas/LiveCanvas'
import { rgb } from '../cenas/cor'
import { tiles } from '../cenas/encaixe'
import { silk } from '../cenas/onda'
import { towers } from '../cenas/torres'
import { calm } from '../components/motion'
import { greeting } from '../format'
import { Logo } from './art'

/** o arranque nunca passa disto, a contar com a saída */
export const BOOT_MS = 3000
const OUT_MS = 350
/** com movimento reduzido fica só o logótipo, parado */
const CALM_MS = 1100

/** Botões do comando com o arranque aberto: qualquer um salta-o. Null sem ele. */
export const bootPad: { current: (() => void) | null } = { current: null }

/** O processo principal diz no endereço da janela qual é o arranque (main/index.ts), para ele ser logo a primeira coisa que se vê. */
export const bootOf = (search: string): ConsoleKey | null => {
  const k = new URLSearchParams(search).get('arranque')
  return isConsole(k) ? k : null
}

/** A cor do tema, também no endereço (os dados da app ainda não chegaram). Null = a do próprio tema. */
export const bootTint = (search: string): string | null => {
  const c = new URLSearchParams(search).get('cor')
  return c && /^[0-9a-f]{6}$/i.test(c) ? `#${c}` : null
}

/** As cores do tema com a cor que veio no endereço. */
const colorsOf = (kind: ConsoleKey, tint: string | null): Palette =>
  (OPTIONS[kind]?.[0].options ?? []).map((o) => tinted(kind, o.key)).find((p) => p.duo && p.duo === tint?.toUpperCase()) ?? PALETTES[kind]

/** o segundo em que os dois lados do Encaixe batem um no outro */
const HIT = 0.72

/**
 * A cena de cada arranque é a do fundo do tema, desenhada em direto (nunca uma imagem parada). Torres: um voo rente às
 * torres que sobe e abranda até à velocidade do fundo. Onda: a mesma seda do fundo. As duas deixam o segundo em que
 * vão em sceneClock, e o fundo da app pega aí: a passagem não se nota.
 */
export function sceneOf(kind: Exclude<ConsoleKey, 'encaixe'>, p: Palette): Draw {
  if (kind === 'torres') {
    let up = 0
    const city = towers(0.42, 1, rgb(p.duo!), () => up)
    return (c, w, h, t) => {
      const u = Math.min(1, Math.max(0, (t - 0.35) / 1.9))
      up = u * u * (3 - 2 * u)
      sceneClock.current = 6 + t + 44 * (1 - Math.exp(-1.7 * t))
      city(c, w, h, sceneClock.current)
    }
  }
  // mais acesa do que no fundo: ao sair, desce para a força dele
  const sea = silk(rgb(p.accent!.bright), 1.7)
  return (c, w, h, t) => { sceneClock.current = 6 + t; sea(c, w, h, sceneClock.current) }
}

/** O arranque de cada tema de consola, sempre com o logótipo do Ourox. Um clique, uma tecla ou um botão do comando saltam-no. */
export function Boot({ kind, name, tint = null, onLeave, onDone }: {
  kind: ConsoleKey
  name: string | null
  tint?: string | null
  /** começou a desaparecer: a app já se vê por baixo */
  onLeave?: () => void
  onDone: () => void
}): JSX.Element {
  const [out, setOut] = useState(false)
  const done = useRef({ onLeave, onDone })
  done.current = { onLeave, onDone }
  const still = calm()
  const p = useMemo(() => colorsOf(kind, tint), [kind, tint])
  const scene = useMemo(() => (kind === 'encaixe' ? null : sceneOf(kind, p)), [kind, p])
  const sides = useMemo(() => (['e', 'd'] as const).map((s) => ({ s, draw: tiles(s, HIT, '111,227,242') })), [])
  // com movimento reduzido desenha-se só um fotograma, já com a cena assente
  const start = still ? 2.4 : 0
  useEffect(() => {
    let end = 0
    const leave = (): void => {
      if (end) return
      setOut(true)
      done.current.onLeave?.()
      end = window.setTimeout(() => done.current.onDone(), still ? 0 : OUT_MS)
    }
    const h = window.setTimeout(leave, still ? CALM_MS : BOOT_MS - OUT_MS)
    const onKey = (e: KeyboardEvent): void => { e.preventDefault(); e.stopImmediatePropagation(); leave() }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', leave, true)
    bootPad.current = leave
    return () => {
      window.clearTimeout(h)
      window.clearTimeout(end)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', leave, true)
      bootPad.current = null
    }
  }, [still])
  return (
    <div className={`bt bt-${kind}`} data-testid="arranque" data-kind={kind} data-out={out ? '' : undefined} data-still={still ? '' : undefined} style={{ fontFamily: FONT_STACKS[kind].body, '--bt': p.duo, '--bt-fundo': p.bg, '--bt-lado': p.side, '--bt-luz': p.accent?.btn } as CSSProperties}>
      <style>{CSS}</style>
      {scene && <div className="bt-cena"><LiveCanvas draw={scene} fps={60} start={start} /></div>}
      {kind === 'torres' && <><i className="bt-clarao" /><div className="bt-logo"><Logo size={190} color="#EAF3FF" glow="color-mix(in srgb,var(--bt) 78%,#fff)" /></div></>}
      {kind === 'onda' && <><i className="bt-fio" /><div className="bt-logo"><Logo size={120} color="#FFFFFF" glow="color-mix(in srgb,var(--bt) 38%,#fff)" /><b>Ourox</b><span>{greeting()}{name ? `, ${name}` : ''}</span></div></>}
      {kind === 'encaixe' && <>{sides.map(({ s, draw }) => <div key={s} className={`bt-lado ${s}`}><LiveCanvas draw={draw} fps={60} start={start} /></div>)}<div className="bt-logo"><i className="bt-anel" /><Logo size={170} color="#FFFFFF" /></div></>}
    </div>
  )
}

const CSS = `
.bt{position:fixed;inset:0;z-index:200;overflow:hidden;display:grid;place-items:center;color:#fff;cursor:default;user-select:none}
.bt[data-out]{opacity:0;transition:opacity ${OUT_MS}ms ease;pointer-events:none}
.bt>*{grid-area:1/1}
.bt h2{font-family:inherit}
.bt-logo{position:relative;display:grid;justify-items:center;text-align:center}
.bt-cena{position:absolute;inset:0}
.bt-torres{background:radial-gradient(60% 70% at 38% 42%,color-mix(in srgb,var(--bt-luz) 47%,transparent),transparent 70%),radial-gradient(50% 60% at 88% 88%,color-mix(in srgb,var(--bt) 20%,transparent),transparent 70%),var(--bt-fundo)}
.bt-torres .bt-cena{animation:btSurge .5s ease-out both}
.bt-clarao{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--bt) 92%,transparent),color-mix(in srgb,var(--bt) 34%,transparent) 24%,transparent 52%);animation:btClarao 1.7s ease-out .95s both}
@keyframes btClarao{from{opacity:0;transform:scale(.3)}35%{opacity:1}to{opacity:.8;transform:none}}
.bt-torres .bt-logo{animation:btAcende 1s cubic-bezier(.2,.8,.2,1) 1.05s both}
@keyframes btAcende{from{opacity:0;transform:scale(.5) translateY(9vh);filter:blur(16px)}to{opacity:1;transform:none;filter:none}}
@keyframes btSurge{from{opacity:0}}
.bt-onda{background:radial-gradient(120% 90% at 74% 4%,var(--bt),color-mix(in srgb,var(--bt) 40%,var(--bt-fundo)) 38%,var(--bt-fundo) 74%,var(--bt-lado))}
/* um fio de luz atravessa o ecrã e abre-se na seda */
.bt-onda .bt-cena{transform-origin:50% 63%;animation:btAbre 1.5s cubic-bezier(.3,0,.1,1) .32s both}
@keyframes btAbre{from{transform:scaleY(.004);opacity:0}12%{opacity:1}to{transform:none}}
.bt-fio{position:absolute;left:0;right:0;top:63%;height:3px;margin-top:-1px;border-radius:3px;background:#fff;box-shadow:0 0 18px 3px color-mix(in srgb,var(--bt) 40%,#fff);transform-origin:0 50%;animation:btFio 1.15s cubic-bezier(.4,0,.2,1) both}
@keyframes btFio{from{transform:scaleX(0)}42%{transform:none;opacity:1}to{transform:scaleY(.3);opacity:0}}
.bt-onda .bt-logo{margin-bottom:16vh;text-shadow:0 0 14px var(--bt-fundo);animation:btSobe 1s cubic-bezier(.2,.8,.2,1) .85s both}
@keyframes btSobe{from{opacity:0;transform:translateY(26px)}}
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
.bt[data-still] *{animation:none!important}
.bt[data-still] :is(.bt-fio,.bt-anel){display:none}
`
