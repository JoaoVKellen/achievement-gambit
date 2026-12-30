import { useEffect, useRef, useState } from 'react'
import { isConsole, type ConsoleKey } from '../../../shared/appStyle'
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

const TIPS = [
  'Faz uma pausa de vez em quando: bebe água, estica as pernas e olha para longe do ecrã.',
  'Joga com a sala iluminada. Os teus olhos agradecem.',
  'Guarda o jogo antes de fazer uma pausa. E faz mesmo a pausa.'
]

/** O arranque de cada tema de consola, sempre com o logótipo do Ourox. Um clique, uma tecla ou um botão do comando saltam-no. */
export function Boot({ kind, name, onDone }: { kind: ConsoleKey; name: string | null; onDone: () => void }): JSX.Element {
  const [out, setOut] = useState(false)
  const done = useRef(onDone)
  done.current = onDone
  const still = calm()
  const [tip] = useState(() => TIPS[new Date().getDate() % TIPS.length])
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
    <div className={`bt bt-${kind}`} data-testid="arranque" data-kind={kind} data-out={out ? '' : undefined} data-still={still ? '' : undefined} style={{ fontFamily: FONT_STACKS[kind].body }}>
      <style>{CSS}</style>
      {kind === 'torres' && <><div className="bt-voo" style={{ backgroundImage: `url("${art('fd-torres')}")` }} /><i className="bt-clarao" /><div className="bt-logo"><Logo size={190} color="#EAF3FF" glow="#6FA8FF" /></div></>}
      {kind === 'onda' && <><div className="bt-fita" style={{ backgroundImage: `url("${art('fd-fita')}")` }} /><div className="bt-logo"><Logo size={120} color="#FFFFFF" glow="#BFE4FF" /><b>Ourox</b><span>{greeting()}{name ? `, ${name}` : ''}</span></div></>}
      {kind === 'canais' && <div className="bt-logo"><h2>Antes de jogar</h2><p>{tip}</p><Logo size={92} color="#7FDDF8" /><span>Carrega em qualquer tecla para continuar</span></div>}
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
.bt-torres{background:#02040C}
.bt-voo{position:absolute;inset:-6%;background:center/cover;transform-origin:50% 62%;animation:btVoo 3s cubic-bezier(.35,0,.3,1) both}
@keyframes btVoo{from{transform:scale(1) translateY(-4%);opacity:0}18%{opacity:1}to{transform:scale(2.1) translateY(5%);opacity:.32}}
.bt-clarao{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,#3F7BFFAA,transparent 46%);animation:btSurge 1.2s ease-out 1.2s both}
.bt-torres .bt-logo{animation:btAcende 1.1s cubic-bezier(.2,.8,.2,1) 1.25s both}
@keyframes btAcende{from{opacity:0;transform:scale(1.5);filter:blur(16px)}to{opacity:1;transform:none;filter:none}}
@keyframes btSurge{from{opacity:0}}
.bt-onda{background:#0A2458}
.bt-fita{position:absolute;inset:-6%;background:center/cover;animation:btFita 3s ease-out both}
@keyframes btFita{from{opacity:0;transform:translateX(-5%) scale(1.1)}35%{opacity:1}to{opacity:1;transform:translateX(2%) scale(1.04)}}
.bt-onda .bt-logo{margin-bottom:16vh;text-shadow:0 0 14px #0A2458;animation:btSurge 1s ease-out .7s both}
.bt-onda b{margin-top:16px;font-size:46px;line-height:1.1;font-weight:300;letter-spacing:.06em}
.bt-onda span{margin-top:18px;font-size:22px;font-weight:300;animation:btSurge .8s ease-out 1.4s both}
.bt-canais{background:#000}
.bt-canais .bt-logo{width:min(720px,84vw);gap:26px;animation:btSurge .5s ease-out both}
.bt-canais h2{margin:0;font-size:36px;font-weight:800}
.bt-canais p{margin:0;font-size:22px;line-height:1.5;text-wrap:balance}
.bt-canais span{font-size:18px;color:#7FDDF8;animation:btPisca 1.1s ease-in-out .6s infinite alternate}
@keyframes btPisca{from{opacity:.45}}
.bt-encaixe{background:#17171A}
.bt-lado{position:absolute;top:0;bottom:0;width:56%}
.bt-lado.e{right:50%;background:linear-gradient(100deg,#0E3A50,#1C86B4);animation:btEsq .55s cubic-bezier(.5,0,.2,1.25) .25s both}
.bt-lado.d{left:50%;background:linear-gradient(260deg,#5C1A12,#B83C2B);animation:btDir .55s cubic-bezier(.5,0,.2,1.25) .25s both}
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
