import type { CSSProperties } from 'react'
import { ACCENTS, tinted, type BootLook, type FontKey, type Palette, type PaletteKey } from '../../../shared/appStyle'
import { embers } from '../cenas/agua'
import { astrolabe } from '../cenas/astros'
import { pipes } from '../cenas/canos'
import { rgb, smooth } from '../cenas/cor'
import { crows } from '../cenas/corvos'
import { decode } from '../cenas/decifra'
import { LiveCanvas, sceneClock, type Draw } from '../cenas/LiveCanvas'
import { tiles } from '../cenas/encaixe'
import { burst } from '../cenas/explosao'
import { tape } from '../cenas/fita'
import { phosphor } from '../cenas/fosforo'
import { deep } from '../cenas/fundura'
import { BALL, HORNS } from '../cenas/marca'
import { swell } from '../cenas/mar'
import { NEON_EYE, POWER, neon, type NeonScene } from '../cenas/neon'
import { silk } from '../cenas/onda'
import { forge } from '../cenas/ouro'
import { COMIC_TONE, comic, zine, type ComicPattern } from '../cenas/papel'
import { blocks } from '../cenas/pixeis'
import { meadow } from '../cenas/prado'
import { abrir } from '../urso/agua'
import { UrsoBoot } from '../urso/UrsoBoot'
import { projector } from '../cenas/projetor'
import { swirl } from '../cenas/remoinho'
import { rooftop } from '../cenas/telhado'
import { totality } from '../cenas/totalidade'
import { towers } from '../cenas/torres'
import { Logo } from '../consolas/art'
import { greeting } from '../format'
import { PalcoBackdrop, palcoLights, palcoVars } from '../palcos/parts'

/** O que cada arranque recebe: o tema com as escolhas do jogador e as cores já resolvidas. */
export interface BootCtx {
  look: BootLook
  p: Palette
  /** a cor da app como texto e em cima do escuro: a que o jogador escolheu ou a do tema */
  text: string
  bright: string
  duo: string
}
interface BootDef {
  /** a letra do arranque */
  font: FontKey
  /** A cena, sempre desenhada em direto (nunca uma imagem parada). O Encaixe tem duas, uma em cada lado (Under). */
  scene?: (x: BootCtx) => Draw
  /** por cima da cena: o logótipo, quando não é ela que o desenha, e o texto */
  body?: (x: BootCtx, name: string | null) => JSX.Element
  /** a cena fica por cima do resto */
  over?: boolean
  /** quando a cena já desenha o logótipo */
  drawn?: boolean
  /** duração em ms, se for mais curto do que BOOT_MS */
  ms?: number
}

/** As cores do Ourox, que não tem paleta própria. */
const OUROX: Record<BootLook['mode'], Palette> = {
  escuro: { mode: 'escuro', bg: '#121317', side: '#0B0C0F', surface: '#22252C', field: '#2A2D35', text: '#E6E8EE', sub: '#A3A8B5', edge: 'transparent', line: 1 },
  claro: { mode: 'claro', bg: '#DDE1E7', side: '#C3C8D1', surface: '#D8DCE2', field: '#E0E3E8', text: '#1B1E25', sub: '#474C58', edge: 'transparent', line: 1 }
}
const GOLD = { dark: '#F4C452', light: '#B98312' }

export function bootCtx(look: BootLook): BootCtx {
  const k = look.palette
  const p = k === 'sempre' ? OUROX[look.mode] : tinted(k, look.opts[0] ?? '')
  const own = look.accent === 'sempre' ? null : ACCENTS[look.accent]
  const side = p.mode === 'claro' ? 'light' : 'dark'
  return { look, p, text: own?.[side] ?? p.accent?.text ?? GOLD[side], bright: own?.dark ?? p.accent?.bright ?? GOLD.dark, duo: p.duo ?? own?.[side] ?? p.accent?.bright ?? GOLD[side] }
}

/** O logótipo com contorno, para os temas que o desenham a traço ou recortado. */
function Mark({ size, fill, ball = fill, line, ballLine = line, width = 0, className }: { size: string; fill: string; ball?: string; line?: string; ballLine?: string; width?: number; className?: string }): JSX.Element {
  return (
    <svg className={className} style={{ height: size, width: 'auto', display: 'block' }} viewBox="130 -30 764 930" role="img" aria-label="Ourox">
      <path d={HORNS} fill={fill} stroke={line} strokeWidth={width} strokeLinejoin="round" paintOrder="stroke" />
      <circle cx={BALL.x} cy={BALL.y} r={BALL.r} fill={ball} stroke={ballLine} strokeWidth={width} paintOrder="stroke" />
    </svg>
  )
}
const hello = (name: string | null): string => `${greeting()}${name ? `, ${name}` : ''}`

/** Conta o tempo da cena para o fundo da app: avança `extra` segundos a mais, abranda e acaba à velocidade dele. */
const handing = (draw: Draw, extra = 0, rate = 1.7): Draw => (c, w, h, t) => { sceneClock.current = 6 + t + extra * (1 - Math.exp(-rate * t)); draw(c, w, h, sceneClock.current) }
const both = (...list: Draw[]): Draw => (c, w, h, t) => { for (const d of list) d(c, w, h, t) }

/** o segundo em que os dois lados do Encaixe batem um no outro */
const HIT = 0.72
/** o segundo em que a explosão da BD rebenta */
const BANG = 0.5

export const BOOTS: Record<PaletteKey, BootDef> = {
  sempre: {
    font: 'atual', ms: 2500, drawn: true,
    scene: ({ look, text, bright }) => forge(rgb(text), look.mode === 'claro' ? '255,226,150' : bright === GOLD.dark ? '255,240,190' : '255,255,255', look.mode === 'claro')
  },
  // acende aos soluços; a estrada abranda e desvia-se para onde o fundo da app a tem
  neon: {
    font: 'tecnica',
    scene: ({ look, text, duo }) => {
      const kind = look.opts[1] as NeonScene, eye = { x: 0.5 }, road = handing(neon(kind, rgb(text), rgb(duo), POWER[look.opts[2]] ?? 1, look.opts[2] === 'treme', eye), 9)
      return (c, w, h, t) => { eye.x = 0.5 + (NEON_EYE[kind] - 0.5) * smooth(t, 2, 2.9); road(c, w, h, t) }
    },
    body: ({ text, duo, p }) => <div className="bt-logo"><Mark size="38vmin" fill={`${p.wall ?? p.bg}D9`} line={text} ballLine={duo} width={26} className="bt-tubo" /><b className="bt-tubo b">OUROX</b></div>
  },
  terminal: {
    font: 'video', drawn: true,
    scene: ({ look, bright }) => both(handing(phosphor(rgb(bright), POWER[look.opts[0]] ?? 1)), decode(rgb(bright))),
    body: (_, name) => <><i className="bt-linhas" /><div className="bt-consola"><p>C:\OUROX&gt;arrancar</p><p>{hello(name)}</p></div></>
  },
  // linhas de velocidade, uma explosão, e a trama do tema fica atrás
  bd: {
    font: 'cartaz',
    scene: ({ look, p }) => {
      const ink = rgb(p.text), tone = rgb(COMIC_TONE[look.opts[0]] ?? COMIC_TONE.amarelo), rush = comic('velocidade', ink, tone), wall = handing(comic(look.opts[1] as ComicPattern, ink, tone)), pop = burst(BANG, p.duo!, p.text, '#FFFFFF')
      return (c, w, h, t) => { if (t < BANG) { sceneClock.current = 6 + t; c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); rush(c, w, h, t) } else { wall(c, w, h, t); pop(c, w, h, t) } }
    },
    body: ({ p }) => <div className="bt-logo"><Mark size="31vmin" fill={p.duo!} line={p.text} width={44} /><b>OUROX!</b></div>
  },
  cartucho: {
    font: 'pixel', drawn: true,
    scene: ({ p, bright }) => blocks(rgb(bright), rgb(p.surface)),
    body: () => <div className="bt-tecla">CARREGA NUM BOTÃO</div>
  },
  abismo: { font: 'redonda', drawn: true, scene: ({ bright, p }) => deep(rgb(bright), rgb(p.side)) },
  // recortes que entram às pancadas por cima dos estilhaços do fundo
  fanzine: {
    font: 'recorte',
    scene: ({ duo }) => handing(zine(rgb(duo)), 5),
    body: () => (
      <><i className="bt-faixa a" /><i className="bt-faixa b" />
        <div className="bt-logo"><Mark size="36vmin" fill="#0A0A0A" line="#FFFFFF" width={64} /><div className="bt-letras" aria-hidden="true">{[...'OUROX'].map((l, i) => <b key={i} style={{ '--i': i } as CSSProperties}>{l}</b>)}</div></div></>
    )
  },
  secretaria: {
    font: 'sistema',
    scene: ({ text, bright }) => pipes([rgb(bright), '47,150,150', '200,60,60', '220,170,40', rgb(text)]),
    body: ({ text }) => (
      <>{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} className="bt-fantasma" style={{ '--i': i } as CSSProperties} />)}
        <div className="bt-janela">
          <div className="t"><span>Ourox</span><i>_</i><i>□</i><i>×</i></div>
          <div className="c"><Mark size="120px" fill={text} /><div><b>Ourox</b><span>A abrir a tua biblioteca…</span></div></div>
          <div className="p"><i /></div>
        </div></>
    )
  },
  // o livro fechado abre-se e fica do tamanho do livro do fundo; as brasas são as mesmas
  grimorio: {
    font: 'gotica', over: true,
    scene: () => handing(embers('255,170,80'), 16, 1.2),
    body: ({ text }, name) => (
      <div className="bt-estante"><div className="bt-livro">
        <div className="pag d"><Mark size="40vmin" fill={text} /></div>
        <div className="capa">
          <div className="fora" aria-hidden="true"><svg viewBox="-110 -110 220 220" aria-hidden="true">{[100, 92, 70].map((r) => <circle key={r} r={r} pathLength={1} />)}{[...'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊ'].map((g, i) => <text key={g} transform={`rotate(${i * 22.5}) translate(0 -77)`} style={{ '--i': i } as CSSProperties}>{g}</text>)}</svg><Mark size="25vmin" fill="#F2C65A" /></div>
          <div className="pag e"><h2>{hello(name)}</h2></div>
        </div>
      </div></div>
    )
  },
  cassete: {
    font: 'video', drawn: true,
    scene: ({ p }) => tape(rgb(p.bg)),
    body: () => <><i className="bt-linhas" /><div className="bt-osd"><span>PLAY ▶</span><span>SP</span></div></>
  },
  eclipse: { font: 'eclipse', drawn: true, scene: ({ bright }) => totality(rgb(bright)) },
  espectro: { font: 'espectro', drawn: true, scene: () => crows },
  tarot: {
    font: 'tarot',
    scene: ({ bright }) => astrolabe(rgb(bright)),
    body: ({ bright }) => (
      <div className="bt-mesa"><div className="bt-carta">
        <div className="tras"><i /></div>
        <div className="frente"><span>XXI</span><Mark size="27vmin" fill={bright} /><b>O OUROX</b></div>
      </div></div>
    )
  },
  novela: {
    font: 'novela', drawn: true, scene: rooftop,
    body: (_, name) => <div className="bt-fala"><b>Ourox</b><p>{hello(name)}.</p><i>▼</i></div>
  },
  aero: {
    font: 'aero',
    scene: () => meadow((t) => { sceneClock.current = 6 + t + 14 * (1 - Math.exp(-1.6 * t)); return sceneClock.current }),
    body: ({ text }) => <div className="bt-bolha"><Mark size="25vmin" fill={text} /></div>
  },
  // um voo rente às torres, que sobe e abranda até à velocidade do fundo
  torres: {
    font: 'torres',
    scene: ({ duo }) => {
      let up = 0
      const city = handing(towers(0.42, 1, rgb(duo), () => up), 44)
      return (c, w, h, t) => { up = smooth(t, 0.35, 2.25); city(c, w, h, t) }
    },
    body: () => <><i className="bt-clarao" /><div className="bt-logo"><Logo size={190} color="#EAF3FF" glow="color-mix(in srgb,var(--bt) 78%,#fff)" /></div></>
  },
  // mais acesa do que no fundo: ao sair, desce para a força dele
  onda: {
    font: 'onda',
    scene: ({ bright }) => handing(silk(rgb(bright), 1.7)),
    body: (_, name) => <><i className="bt-fio" /><div className="bt-logo"><Logo size={120} color="#FFFFFF" glow="color-mix(in srgb,var(--bt) 38%,#fff)" /><b>Ourox</b><span>{hello(name)}</span></div></>
  },
  encaixe: { font: 'encaixe', body: () => <div className="bt-logo"><i className="bt-anel" /><Logo size={170} color="#FFFFFF" /></div> },
  // as luzes do fundo do tema, com fitas que se fecham à volta de uma esfera de vidro
  prisma: {
    font: 'prisma',
    scene: ({ look }) => swirl(palcoLights(look.opts[0]).slice(1).map(rgb)),
    body: () => <div className="bt-vidro"><Logo size={150} color="#FFFFFF" /></div>
  },
  cinema: {
    font: 'encaixe',
    scene: ({ duo }) => projector(rgb(duo)),
    body: () => <><div className="bt-logo"><Mark size="36vmin" fill="#FFFFFF" /></div><i className="bt-barra a" /><i className="bt-barra b" /></>
  },
  urso: {
    font: 'urso', over: true, scene: () => abrir,
    body: () => <div className="bt-logo"><Mark size="24vmin" fill="#F4C452" line="#3B2212" width={34} /><b>Ourox</b></div>
  },
  conves: { font: 'conves', drawn: true, scene: ({ duo }) => swell(rgb(duo)) }
}

/** O que fica por baixo da cena em direto. */
export function Under({ x, start }: { x: BootCtx; start: number }): JSX.Element | null {
  const k = x.look.palette
  if (k === 'urso') return <UrsoBoot opts={x.look.opts} />
  if (k === 'prisma') return <div className="bt-cena" style={palcoVars('prisma', x.look.opts[0])}><PalcoBackdrop kind="prisma" color={x.look.opts[0]} art={null} /></div>
  if (k === 'encaixe') return <>{SIDES.map(({ s, draw }) => <div key={s} className={`bt-lado ${s}`}><LiveCanvas draw={draw} fps={60} start={start} /></div>)}</>
  return null
}
const SIDES = (['e', 'd'] as const).map((s) => ({ s, draw: tiles(s, HIT, '111,227,242') }))
