import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { PALETTES, isConsole, type ConsoleKey } from '../../../shared/appStyle'
import { FONT_STACKS } from '../appStyle'
import { calm } from '../components/motion'
import { greeting } from '../format'
import { Logo, art } from './art'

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

/** O arranque de cada tema de consola, sempre com o logótipo do Ourox. Um clique, uma tecla ou um botão do comando saltam-no. */
export function Boot({ kind, name, tint = null, onDone }: { kind: ConsoleKey; name: string | null; tint?: string | null; onDone: () => void }): JSX.Element {
  const [out, setOut] = useState(false)
  const done = useRef(onDone)
  done.current = onDone
  const still = calm()
  // com a cor de origem fica a arte como foi pintada
  const tone = tint && tint.toUpperCase() !== PALETTES[kind].duo ? <i className="bt-tom" /> : null
  useEffect(() => {
    let end = 0
    const leave = (): void => {
      if (end) return
      setOut(true)
      end = window.setTimeout(() => done.current(), still ? 0 : OUT_MS)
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
    <div className={`bt bt-${kind}`} data-testid="arranque" data-kind={kind} data-out={out ? '' : undefined} data-still={still ? '' : undefined} style={{ fontFamily: FONT_STACKS[kind].body, ...(tint && { '--bt': tint }) } as CSSProperties}>
      <style>{CSS}</style>
      {kind === 'torres' && <><div className="bt-voo" style={{ backgroundImage: `url("${art('fd-torres')}")` }} />{tone}<i className="bt-clarao" /><div className="bt-logo"><Logo size={190} color="#EAF3FF" glow="color-mix(in srgb,var(--bt) 78%,#fff)" /></div></>}
      {kind === 'onda' && <><div className="bt-fita" style={{ backgroundImage: `url("${art('fd-fita')}")` }} />{tone}<div className="bt-logo"><Logo size={120} color="#FFFFFF" glow="color-mix(in srgb,var(--bt) 38%,#fff)" /><b>Ourox</b><span>{greeting()}{name ? `, ${name}` : ''}</span></div></>}
      {kind === 'encaixe' && <><i className="bt-lado e" /><i className="bt-lado d" /><div className="bt-logo"><Logo size={170} color="#FFFFFF" /></div></>}
    </div>
  )
}

const CSS = `
.bt{position:fixed;inset:0;z-index:200;overflow:hidden;display:grid;place-items:center;color:#fff;cursor:default;user-select:none}
.bt[data-out]{opacity:0;transition:opacity ${OUT_MS}ms ease;pointer-events:none}
.bt>*{grid-area:1/1}
.bt h2{font-family:inherit}
.bt-logo{position:relative;display:grid;justify-items:center;text-align:center}
.bt-torres{--bt:#3F7BFF;background:#02040C}
/* a arte é azul: esta camada dá-lhe a cor do tema sem lhe mexer na luz */
.bt-tom{position:absolute;inset:0;background:var(--bt);mix-blend-mode:color}
.bt-voo{position:absolute;inset:-6%;background:center/cover;transform-origin:50% 62%;animation:btVoo 3s cubic-bezier(.35,0,.3,1) both}
@keyframes btVoo{from{transform:scale(1) translateY(-4%);opacity:0}18%{opacity:1}to{transform:scale(2.1) translateY(5%);opacity:.32}}
.bt-clarao{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--bt) 67%,transparent),transparent 46%);animation:btSurge 1.2s ease-out 1.2s both}
.bt-torres .bt-logo{animation:btAcende 1.1s cubic-bezier(.2,.8,.2,1) 1.25s both}
@keyframes btAcende{from{opacity:0;transform:scale(1.5);filter:blur(16px)}to{opacity:1;transform:none;filter:none}}
@keyframes btSurge{from{opacity:0}}
.bt-onda{--bt:#4E97E2;background:color-mix(in srgb,var(--bt) 30%,#02060F)}
.bt-fita{position:absolute;inset:-6%;background:center/cover;animation:btFita 3s ease-out both}
@keyframes btFita{from{opacity:0;transform:translateX(-5%) scale(1.1)}35%{opacity:1}to{opacity:1;transform:translateX(2%) scale(1.04)}}
.bt-onda .bt-logo{margin-bottom:16vh;text-shadow:0 0 14px color-mix(in srgb,var(--bt) 30%,#02060F);animation:btSurge 1s ease-out .7s both}
.bt-onda b{margin-top:16px;font-size:46px;line-height:1.1;font-weight:300;letter-spacing:.06em}
.bt-onda span{margin-top:18px;font-size:22px;font-weight:300;animation:btSurge .8s ease-out 1.4s both}
@keyframes btPisca{from{opacity:.45}}
.bt-encaixe{background:#17171A}
.bt-lado{position:absolute;top:0;bottom:0;width:56%}
.bt-lado.e{right:50%;background:linear-gradient(100deg,#1B1B1F,#3A3A42);animation:btEsq .55s cubic-bezier(.5,0,.2,1.25) .25s both}
.bt-lado.d{left:50%;background:linear-gradient(260deg,#1B1B1F,#3A3A42);animation:btDir .55s cubic-bezier(.5,0,.2,1.25) .25s both}
@keyframes btEsq{from{transform:translateX(-101%)}}
@keyframes btDir{from{transform:translateX(101%)}}
.bt-encaixe .bt-logo{animation:btSalta .5s cubic-bezier(.3,1.7,.5,1) .78s both}
@keyframes btSalta{from{opacity:0;transform:scale(.55)}}
.bt-encaixe[data-out]{opacity:1;transition:none;background:none}
.bt-encaixe[data-out] .bt-lado{animation:none;transition:transform ${OUT_MS}ms cubic-bezier(.6,0,.8,.4)}
.bt-encaixe[data-out] .e{transform:translateX(-101%)}
.bt-encaixe[data-out] .d{transform:translateX(101%)}
.bt-encaixe[data-out] .bt-logo{opacity:0;animation:none;transition:opacity .15s}
.bt[data-still] *{animation:none!important}
.bt[data-still] .bt-voo{opacity:.4}
`
