import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { type BootLook } from '../../../shared/appStyle'
import { FONT_STACKS } from '../appStyle'
import { LiveCanvas } from '../cenas/LiveCanvas'
import { calm } from '../components/motion'
import { BOOT_CSS, OUT_MS } from './css'
import { BOOTS, Under, bootCtx } from './temas'

/** o arranque nunca passa disto, a contar com a saída */
export const BOOT_MS = 3000
/** com movimento reduzido fica só a cena já assente, parada */
const CALM_MS = 1100

/** Botões do comando com o arranque aberto: qualquer um salta-o. Null sem ele. */
export const bootPad: { current: (() => void) | null } = { current: null }

/**
 * O arranque de cada tema (temas.tsx), sempre com o logótipo do Ourox. Um clique, uma tecla ou um botão do comando
 * saltam-no. O processo principal diz no endereço da janela qual é (readBoot), para ele ser logo a primeira coisa que se vê.
 */
export function Boot({ look, name, onLeave, onDone }: {
  look: BootLook
  name: string | null
  /** começou a desaparecer: a app já se vê por baixo */
  onLeave?: () => void
  onDone: () => void
}): JSX.Element {
  const [out, setOut] = useState(false)
  const done = useRef({ onLeave, onDone })
  done.current = { onLeave, onDone }
  const still = calm()
  const kind = look.palette
  const def = BOOTS[kind]
  // o aspeto é o de quando a janela abriu: os dados que chegam entretanto não recomeçam a cena
  const x = useMemo(() => bootCtx(look), [kind, look.opts.join(), look.accent, look.mode])
  const scene = useMemo(() => def.scene?.(x), [def, x])
  // com movimento reduzido desenha-se só um fotograma, já com a cena assente
  const start = still ? 2.4 : 0
  const ms = def.ms ?? BOOT_MS
  useEffect(() => {
    let end = 0
    const leave = (): void => {
      if (end) return
      setOut(true)
      done.current.onLeave?.()
      end = window.setTimeout(() => done.current.onDone(), still ? 0 : OUT_MS)
    }
    const h = window.setTimeout(leave, still ? CALM_MS : ms - OUT_MS)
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
  }, [still, ms])
  const font = FONT_STACKS[def.font]
  const live = scene && <div className="bt-cena cv"><LiveCanvas draw={scene} fps={60} start={start} /></div>
  return (
    <div
      className={`bt bt-${kind}`} data-testid="arranque" data-kind={kind} data-out={out ? '' : undefined} data-still={still ? '' : undefined}
      style={{ fontFamily: font.body, '--bt-t': font.title, '--bt': x.duo, '--bt-cor': x.text, '--bt-viva': x.bright, '--bt-fundo': x.p.wall ?? x.p.bg, '--bt-lado': x.p.side, '--bt-luz': x.p.accent?.btn, '--bt-tinta': x.p.text } as CSSProperties}
    >
      <style>{BOOT_CSS}</style>
      <Under x={x} start={start} />
      {!def.over && live}
      {def.drawn && <span role="img" aria-label="Ourox" />}
      {def.body?.(x, name)}
      {def.over && live}
    </div>
  )
}
