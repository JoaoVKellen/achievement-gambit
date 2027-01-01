import { memo, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type Ref } from 'react'
import { NO_SCENE, sceneOf, secretSet, type ArtColors, type CardFrameKey } from '../../../../shared/cosmetics'
import { CARD_H, CARD_W, SIGN_H, SIGN_W, isPrivate, type CardFace, type CardFacts, type CardFree, type CardPiece, type CardSide, type PieceAlign } from '../../../../shared/cardFree'
import type { ProfileCustom } from '../../../../shared/profileCustom'
import { sceneSrc, softSrc, useSecret } from '../../cosmeticArt'
import { fmtNum } from '../../format'
import { frameRoom } from '../../luz/molduras'
import { Avatar, Tag, TitleText } from '../../look'
import { CardFrame, PhotoFrame, photoShape } from '../../components/ArtFrame'
import { ArtOwner, NameText, tinted, useArtColors, useMotion } from '../../components/Cosmetics'
import { calm } from '../../components/motion'
import { Particles } from '../../components/Particles'
import { frameLook } from '../../components/ProfileEditor'
import { NAME_STYLE, frameGlow } from '../../components/ProfileHead'
import { useTheme } from '../../theme'
import { CardScene } from '../CardScene'
import { useCardImage } from './imagens'
import { Secret } from './Secret'

export const FREE_CARD_CSS = `
.fl{position:relative;width:${CARD_W}px;--mx:0;--my:0}
.fl-box{position:relative;width:${CARD_W}px;height:${CARD_H}px;perspective:1100px}
.fl-turn{position:absolute;inset:0;transform-style:preserve-3d}
.fl-face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:18px;color:#fff}
.fl-back{transform:rotateY(180deg)}
.fl-turn[data-flip=cima]>.fl-back{transform:rotateX(180deg)}
.fl-face[aria-hidden=true]{visibility:hidden;transition:visibility 0s .4s}
.fl-clip{position:absolute;inset:0;border-radius:18px;overflow:hidden;pointer-events:none}
.fl-base{background:var(--cd);box-shadow:0 22px 50px rgba(0,0,0,.6)}
.fl-move{translate:calc(var(--mx)*var(--d)*1px) calc(var(--my)*var(--d)*1px)}
.fl-art{position:absolute;overflow:hidden}
.fl-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;max-width:none}
.fl-face>.fc-mold{transform:none;z-index:1}
.fl-hero{position:absolute;inset:0;pointer-events:none;z-index:1;clip-path:inset(0 round 18px)}
.fl-hero[data-out="1"]{clip-path:inset(-140px -70px 0 -70px round 0 0 18px 18px)}
.fl-air{z-index:2}
.fl-pieces{position:absolute;inset:0;pointer-events:none;z-index:3}
.fl-front{z-index:4}
.fl-light{z-index:5;mix-blend-mode:screen;background:radial-gradient(240px at calc(50% + var(--mx)*100%) calc(50% + var(--my)*100%),rgba(255,255,255,.25),transparent)}
.fl-edge{z-index:7;box-sizing:border-box;border:1px solid rgba(255,255,255,.19)}
.fl-piece{position:absolute;pointer-events:auto;width:max-content;transform-origin:50% 50%}
.fl-piece img{max-width:none;-webkit-user-drag:none}
.fl-pic{display:block;pointer-events:none}
.fl[data-edit="1"] .fl-piece{cursor:grab;touch-action:none}
.fl[data-edit="1"] .fl-piece:active{cursor:grabbing}
.fl[data-edit="1"] .fl-light{display:none}
.fl-text{white-space:nowrap;line-height:1.2;text-shadow:0 1px 3px rgba(0,0,0,.8),0 0 14px rgba(0,0,0,.5)}
.fl-wrap{white-space:pre-wrap;overflow-wrap:anywhere;width:max-content;max-width:270px}
.fl-plate{padding:8px 12px;border-radius:12px;background:rgba(13,11,17,.72);border:1px solid rgba(255,255,255,.14)}
.fl-corners{position:absolute;inset:-36px}
.fl-corners i{position:absolute;width:52%;height:52%;background-size:640px auto;background-repeat:no-repeat}
${[['left', 'top', '0 0'], ['right', 'top', '100% 0'], ['left', 'bottom', '0 100%'], ['right', 'bottom', '100% 100%']].map(([x, y, at], i) =>
  `.fl-corners i:nth-child(${i + 1}){${x}:0;${y}:0;background-position:${at};-webkit-mask:radial-gradient(100% 100% at ${at},#000 62%,transparent);mask:radial-gradient(100% 100% at ${at},#000 62%,transparent)}`).join('\n')}
.fl-row{display:flex;gap:6px;flex-wrap:wrap;max-width:288px}
.fl-row[data-col="1"]{flex-direction:column;align-items:flex-start}
.fl-nums{gap:16px;flex-wrap:nowrap;max-width:none;font-size:12px;color:#DED8E4;white-space:nowrap;text-shadow:0 1px 4px rgba(0,0,0,.85)}
.fl-nums[data-col="1"]{gap:4px}
.fl-nums b{font-size:15px;color:#fff;font-variant-numeric:tabular-nums}
.fl-nums[data-big="1"] span{display:grid;justify-items:center;line-height:1.15}
.fl-nums[data-big="1"] b{font-size:24px;font-weight:800}
.fl-fact{display:flex;align-items:center;gap:12px;width:264px}
.fl-fact b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:15px;line-height:1.2;overflow-wrap:anywhere}
.fl-fact small{display:block;font-size:12px;line-height:1.35;color:#D7D0DE;margin-top:2px}
.fl-fact em{font-style:normal;font-weight:700;color:var(--acc)}
.fl-cover{width:64px;height:44px;flex:0 0 64px;object-fit:cover;border-radius:8px;background:rgba(255,255,255,.12)}
.fl-sign{display:block;overflow:visible}
.fl-sign path{fill:none;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1}
.fl-sign[data-draw="1"] path{animation:flSign 1.5s .45s ease-in-out both}
@keyframes flSign{from{stroke-dashoffset:1}}
@media (prefers-reduced-motion: reduce){.fl-sign[data-draw="1"] path{animation:none}}
`

/** de quem é o cartão: o que as peças mostram vem do perfil, nunca se escreve à mão */
export interface CardData {
  name: string
  title: string | null
  titleEffect: string
  level: number | null
  status: string
  dot: string
  avatarUrl: string | null
  emblem: string | null
  tags: string[]
  /** null: a pessoa escondeu-os, ou ainda não se sabe */
  stats: { games: number; hours: number; achievements: number } | null
  facts: CardFacts | null
  custom: ProfileCustom
}

const ANCHOR: Record<PieceAlign, number> = { l: 0, c: 0.5, r: 1 }
/** o centro de uma peça com w de largura (sem a escala), em px do cartão */
export const centerOf = (p: CardPiece, w: number): number => p.x + (0.5 - ANCHOR[p.al]) * w * p.s
/** muda o alinhamento sem a peça sair do sítio */
export const realign = (p: CardPiece, al: PieceAlign, w: number): CardPiece => ({ ...p, al, x: centerOf(p, w) - (0.5 - ANCHOR[al]) * w * p.s })
export const placeOf = (p: CardPiece, force = 100): CSSProperties => ({
  left: p.x, top: p.y, opacity: (p.o ?? 100) / 100, ['--d' as string]: (p.d * force) / 100,
  transform: `translate(${((0.5 - ANCHOR[p.al]) * p.s - 0.5) * 100}%,-50%) rotate(${p.r}deg) scale(${p.s})`
})

/** O risco da assinatura como uma curva suave. */
export function signPath(line: number[]): string {
  const at = (i: number): string => `${line[i * 2]} ${line[i * 2 + 1]}`
  const n = line.length / 2
  let d = `M${at(0)}`
  for (let i = 1; i < n - 1; i++) d += `Q${at(i)} ${(line[i * 2] + line[i * 2 + 2]) / 2} ${(line[i * 2 + 1] + line[i * 2 + 3]) / 2}`
  return `${d}L${at(n - 1)}`
}

/** Espaço de que o cartão precisa à volta: a moldura e uma personagem que saia por cima. */
export function freeRoom(free: CardFree): { x: number; top: number; bottom: number } {
  const { frame } = free
  const room = frame === 'nenhuma' ? { x: 0, top: 0, bottom: 0 } : frameRoom(frame, CARD_W, CARD_H)
  const hero = free.front.pieces.find((p) => p.t === 'per' && p.out && !p.hide)
  return { ...room, top: Math.max(room.top, hero ? Math.min(140, Math.max(0, Math.round(hero.s * 130 - hero.y))) : 0) }
}

/* ───────────── fundo ───────────── */

function FaceArt({ face, data, banner }: { face: CardFace; data: CardData; banner: string | null }): JSX.Element | null {
  const moves = useMotion()
  const own = useCardImage(face.img)
  const c = data.custom
  const key = face.scene === 'banner' ? c.scene : face.scene
  const secret = useSecret(key, useContext(ArtOwner))
  const painted = key !== NO_SCENE && face.scene !== 'imagem'
  const live = moves && (face.scene !== 'banner' || c.sceneMoves)
  const src = face.scene === 'imagem' ? own : !painted ? banner
    : secretSet(key) ? (live ? secret?.art.cena ?? secret?.art.parado : secret?.art.parado) ?? null : sceneSrc(key, live ? 'a' : 'b') ?? null
  if (!src) return null
  return <img src={src} alt="" draggable={false} style={{ objectPosition: `${face.at}% ${face.scene === 'banner' && !face.full ? c.bannerY : 50}%`, filter: face.scene === 'banner' ? tinted(c.tint) : undefined }} />
}
function shadeOf(face: CardFace, side: CardSide): string {
  const k = face.dark
  if (!face.full) return `linear-gradient(transparent 137px,var(--cd) 138px),linear-gradient(rgba(0,0,0,${k / 100}),rgba(0,0,0,${k / 100}))`
  if (side === 'back') return `color-mix(in srgb,var(--cd) ${k}%,transparent)`
  return `linear-gradient(transparent 28%,color-mix(in srgb,var(--cd) ${Math.round(k * 0.88)}%,transparent) 68%,color-mix(in srgb,#060508 ${k}%,transparent))`
}

/* ───────────── peças ───────────── */

const TROPHY = (
  <svg viewBox="0 0 54 54" width="54" height="54" aria-hidden="true" style={{ flex: '0 0 54px' }}>
    <defs><linearGradient id="fl-pl" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#F4FBFF" /><stop offset=".5" stopColor="#A9C6DA" /><stop offset="1" stopColor="#6D8FB0" /></linearGradient></defs>
    <path d="M15 6h24v5h8c0 11-4 17-11 18-2 4-4 5-6 6v6h7v7H17v-7h7v-6c-2-1-4-2-6-6C11 28 7 22 7 11h8zm-3 10c1 4 2 6 4 7l-1-7zm30 0h-3l-1 7c2-1 3-3 4-7z" fill="url(#fl-pl)" />
    <path d="M20 10h4v14c-3-3-4-8-4-14z" fill="#fff" opacity=".75" />
  </svg>
)
const FADE: CSSProperties = { WebkitMask: 'radial-gradient(closest-side,#000 62%,transparent)', mask: 'radial-gradient(closest-side,#000 62%,transparent)' }

function Picture({ piece: p }: { piece: CardPiece }): JSX.Element {
  const src = useCardImage(p.img)
  const width = p.t === 'st' ? 84 : p.img?.startsWith('cav-') ? 190 : 220
  const look: CSSProperties = { width, ...(p.t === 'st' ? { filter: 'drop-shadow(0 5px 6px rgba(0,0,0,.5))' } : p.fade ? FADE : {}) }
  // enquanto não chega, guarda o lugar
  return src ? <img className="fl-pic" src={src} alt="" draggable={false} style={look} /> : <span className="fl-pic" style={{ ...look, filter: undefined, height: width }} />
}

function Photo({ data: d, shape }: { data: CardData; shape: CardPiece['shape'] }): JSX.Element {
  const t = useTheme()
  if (shape === 'quadrado') {
    return (
      <span style={{ display: 'block', width: 78, height: 78, padding: 3, boxSizing: 'border-box', borderRadius: 16, background: 'var(--acc)', boxShadow: '0 6px 18px rgba(0,0,0,.6)' }}>
        {d.avatarUrl
          ? <img className="fl-pic" src={d.avatarUrl} alt="" draggable={false} style={{ width: '100%', height: '100%', borderRadius: 13, objectFit: 'cover' }} />
          : <span style={{ display: 'grid', placeItems: 'center', height: '100%', borderRadius: 13, background: '#3B4A5E', fontSize: 30, fontWeight: 600 }}>{(d.name.trim().charAt(0) || '?').toUpperCase()}</span>}
      </span>
    )
  }
  const own = shape ?? photoShape(d.custom)
  const look = frameLook(d.custom.frame, t, d.level ?? 0)
  return (
    <span style={{ position: 'relative', display: 'block', width: 78, height: 78, padding: 3, boxSizing: 'border-box', ...(shape ? { borderRadius: '50%' } : frameGlow(own, look.glow)) }}>
      {!shape && <PhotoFrame frame={d.custom.frame} look={look} size={78} shape={own} />}
      <span style={{ position: 'relative', display: 'block', pointerEvents: 'none' }}><Avatar url={d.avatarUrl} name={d.name} emblem={d.emblem} size={72} shape={own} /></span>
    </span>
  )
}

/** O que uma peça mostra; null quando não há o que mostrar (um perfil sem título, números escondidos…). */
function content(p: CardPiece, d: CardData, drawn: number, play: boolean): ReactNode {
  const text = (size: number, children: ReactNode, more: CSSProperties = {}, wrap = false): JSX.Element =>
    <div className={wrap ? 'fl-text fl-wrap' : 'fl-text'} style={{ fontSize: size, color: p.color ?? '#FFFFFF', ...more }}>{children}</div>
  const accent = p.color ?? 'var(--acc)'
  switch (p.t) {
    case 'per': case 'st': return <Picture piece={p} />
    case 'foto': return <Photo data={d} shape={p.shape} />
    case 'nome': return text(24, <NameText fx={p.color ? 'simples' : d.custom.nameFx}>{d.name}</NameText>, { ...NAME_STYLE[p.font ?? d.custom.nameFont], fontSynthesis: 'none' })
    case 'titulo': return d.title ? (p.color ? text(15, d.title, { fontWeight: 700 }) : <div className="fl-text"><TitleText text={d.title} effect={d.titleEffect} size={15} /></div>) : null
    case 'nivel': return d.level === null ? null : text(15, `Nível ${d.level}`, { fontWeight: 700, color: accent })
    case 'estado': return text(13, <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><i aria-hidden="true" style={{ width: 8, height: 8, flex: '0 0 8px', borderRadius: '50%', background: d.dot }} /><span style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.status}</span></span>)
    case 'tags': return d.tags.length ? <div className="fl-row" data-col={p.col ? '1' : undefined}>{d.tags.map((k) => <Tag key={k} k={k} fx={d.custom.tagFx[k]} />)}</div> : null
    case 'nums': return d.stats && (
      <div className="fl-row fl-nums" data-col={p.col ? '1' : undefined} data-big={p.big ? '1' : undefined}>
        {([['jogos', d.stats.games], ['horas', Math.round(d.stats.hours)], ['conquistas', d.stats.achievements]] as const).map(([label, n]) => <span key={label}><b>{fmtNum(n)}</b> {label}</span>)}
      </div>
    )
    case 'texto': return p.text ? text(16, p.text, { textAlign: p.al === 'l' ? 'left' : p.al === 'r' ? 'right' : 'center', ...(p.font ? NAME_STYLE[p.font] : { fontWeight: 600 }) }, true) : null
    case 'platina': {
      const x = d.facts?.platinum
      return x ? (
        <div className="fl-fact">{TROPHY}<div style={{ minWidth: 0 }}><b>{x.achievement || x.name}</b><small>{x.achievement ? x.name : 'A 100%'}{x.rarityPct !== null && <><br /><em>Só {x.rarityPct.toLocaleString('pt-PT', { maximumFractionDigits: 1 })}% a têm</em></>}</small></div></div>
      ) : null
    }
    case 'jogo': {
      const x = d.facts?.game
      return x ? (
        <div className="fl-fact">{x.cover ? <img className="fl-pic fl-cover" src={x.cover} alt="" draggable={false} /> : <span className="fl-cover" />}<div style={{ minWidth: 0 }}><b>{x.name}</b><small>{fmtNum(Math.round(x.hours))} {Math.round(x.hours) === 1 ? 'hora' : 'horas'}</small></div></div>
      ) : null
    }
    case 'segredo': return p.text ? <Secret key={drawn} text={p.text} covered={play} /> : null
    case 'assin': return p.strokes?.length ? (
      <svg key={drawn} className="fl-sign" data-draw={play ? '1' : undefined} width={SIGN_W} height={SIGN_H} viewBox={`0 0 ${SIGN_W} ${SIGN_H}`} role="img" aria-label="Assinatura">
        {p.strokes.map((l, i) => <path key={i} pathLength={1} d={signPath(l)} stroke={p.color ?? '#FFFFFF'} />)}
      </svg>
    ) : null
  }
}
const EMPTY: Partial<Record<CardPiece['t'], string>> = {
  titulo: 'Ainda não escolheste um título', tags: 'Sem etiquetas', nums: 'Números', platina: 'Ainda sem jogos a 100%', jogo: 'Ainda sem jogos', texto: 'Texto vazio', segredo: 'Escreve o segredo', assin: 'Desenha a assinatura'
}

interface PieceProps { piece: CardPiece; data: CardData; force: number; drawn: number; editing: boolean }
const Piece = memo(function Piece({ piece: p, data, force, drawn, editing }: PieceProps): JSX.Element | null {
  const hidden = isPrivate(p.t, data.custom.hidden)
  let inside = hidden ? null : content(p, data, drawn, !editing)
  if (!inside) {
    if (!editing) return null
    inside = <div style={{ padding: '6px 12px', borderRadius: 10, border: '1px dashed rgba(255,255,255,.5)', background: 'rgba(0,0,0,.5)', fontSize: 12 }}>{hidden ? 'Está escondido no teu perfil' : EMPTY[p.t] ?? '…'}</div>
  }
  const plate = p.plate && !['per', 'st', 'foto', 'segredo', 'assin'].includes(p.t)
  return <div className="fl-piece fl-move" data-piece={p.id} data-kind={p.t} style={placeOf(p, force)}>{plate ? <div className="fl-plate">{inside}</div> : inside}</div>
})

/* ───────────── faces ───────────── */

interface FaceProps { side: CardSide; free: CardFree; data: CardData; banner: string | null; drawn: number; shown: boolean; editing: boolean; scene: boolean }
function Face({ side, free, data, banner, drawn, shown, editing, scene }: FaceProps): JSX.Element {
  const face = free[side]
  const c = data.custom
  const base = useArtColors(c)
  const colors: ArtColors = sceneOf(face.scene)?.colors ?? base
  const moves = useMotion()
  const k = free.force / 100
  const visible = face.pieces.filter((p) => !p.hide)
  const heroes = visible.filter((p) => p.t === 'per')
  const out = heroes.some((p) => p.out)
  const draw = (p: CardPiece): JSX.Element => <Piece key={p.id} piece={p} data={data} force={free.force} drawn={drawn} editing={editing} />
  // com a arte inteira sobra à volta, para nunca se ver a borda ao mexer
  const spare = Math.max(24, Math.ceil((face.depth * k) / 2))
  const art: CSSProperties = face.full ? { inset: -spare } : { top: -20, left: -spare, right: -spare, height: 178 }
  const soft = softSrc(face.front)
  const border = free.frame !== 'nenhuma' && <CardFrame frame={free.frame} />
  return (
    <div className={side === 'back' ? 'fl-face fl-back' : 'fl-face'} data-side={side} aria-hidden={!shown}
      style={{ ['--acc' as string]: colors.acc, ['--ac2' as string]: colors.ac2, ['--cd' as string]: colors.cd, ['--nm' as string]: '#FFFFFF', pointerEvents: shown ? undefined : 'none' }}>
      <div className="fl-clip fl-base">
        <div className="fl-art fl-move" style={{ ...art, ['--d' as string]: -face.depth * k }}><FaceArt face={face} data={data} banner={banner} /></div>
        <div style={{ position: 'absolute', inset: 0, background: shadeOf(face, side) }} />
      </div>
      {out && border}
      <div className="fl-hero" data-out={out ? '1' : undefined}>{heroes.map(draw)}</div>
      {!out && border}
      {face.air !== 'nenhuma' && moves && <div className="fl-clip fl-air"><Particles key={face.air} kind={face.air} where="cartao" color={null} amount={100} speed={100} /></div>}
      <div className="fl-pieces">{visible.filter((p) => p.t !== 'per').map(draw)}</div>
      {soft && <div className="fl-clip fl-front"><div className="fl-corners fl-move" style={{ ['--d' as string]: face.frontDepth * k }}>{[0, 1, 2, 3].map((i) => <i key={i} style={{ backgroundImage: `url(${JSON.stringify(soft)})` }} />)}</div></div>}
      {scene && side === 'front' && <CardScene scene={c.cardScene} />}
      {c.cardShine !== 'nenhum' && !editing && <div className="fl-clip" style={{ zIndex: 5 }}><span className={`fc-shine fc-${c.cardShine}`} /></div>}
      <div className="fl-clip fl-light" /><div className="fl-clip fl-edge" />
    </div>
  )
}

/* ───────────── o cartão ───────────── */

/**
 * O cartão Novo: duas faces com as peças onde a pessoa as pôs, em camadas que se mexem separadas.
 * `side` é de quem o mostra. No editor (`editing`) fica plano, para as peças estarem onde se vê o rato;
 * `shake` muda para o abanar um instante e se ver a profundidade.
 */
export function FreeCard({ free, data, banner, side, editing = false, shake = 0, boxRef, overlay, bar }: {
  free: CardFree; data: CardData; /** a imagem parada do banner do perfil */ banner: string | null; side: CardSide
  editing?: boolean; shake?: number; boxRef?: Ref<HTMLDivElement>; overlay?: ReactNode; /** reações e virar, por baixo do cartão */ bar?: ReactNode
}): JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  const turn = useRef<HTMLDivElement>(null)
  const pointer = useRef<[number, number] | null>(null)
  const moves = useMotion()
  const now = useRef({ free, side, editing, moves })
  now.current = { free, side, editing, moves }
  const shakeUntil = useRef(0)
  /** o verso só se monta quando se vira, para não gastar nada até lá */
  const [turns, setTurns] = useState(side === 'back' ? 1 : 0)
  const before = useRef(side)
  const angle = useRef(side === 'back' ? 180 : 0)
  if (before.current !== side) {
    before.current = side
    angle.current += 180
    setTurns((n) => n + 1)
  }
  useEffect(() => { if (shake > 0) shakeUntil.current = performance.now() + 1400 }, [shake])

  useLayoutEffect(() => {
    let raf = 0, last = 0, clock = 0, mx = 0, my = 0, spin = angle.current
    const still = calm()
    const paint = (t: number): void => {
      raf = requestAnimationFrame(paint)
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0)
      last = t
      const { free: f, editing: edit, moves: may } = now.current
      const el = root.current, card = turn.current
      if (!el || !card) return
      clock += dt
      let to: [number, number] = [0, 0]
      if (!still) {
        if (t < shakeUntil.current) to = [0.45 * Math.sin(clock * 4), 0.3 * Math.sin(clock * 3)]
        else if (edit) to = [0, 0]
        else if (pointer.current) to = pointer.current
        else if (f.sway && may) to = [0.34 * Math.sin(clock * 0.8), 0.24 * Math.sin(clock * 1.1 + 1)]
      }
      const ease = (k: number): number => (still ? 1 : 1 - Math.exp(-dt * k))
      mx += (to[0] - mx) * ease(9)
      my += (to[1] - my) * ease(9)
      spin += (angle.current - spin) * ease(6.5)
      if (Math.abs(angle.current - spin) < 0.05) spin = angle.current
      if (Math.abs(mx) + Math.abs(my) < 0.0005) mx = my = 0
      el.style.setProperty('--mx', mx.toFixed(4))
      el.style.setProperty('--my', my.toFixed(4))
      const axis = f.flip === 'cima' ? 'X' : 'Y'
      const flat = mx === 0 && my === 0 && spin === angle.current
      // parado fica mesmo plano: as peças estão onde se veem e o texto fica nítido
      card.style.transform = flat ? (spin % 360 ? `rotate${axis}(180deg)` : 'none') : `rotateX(${(-my * 15).toFixed(3)}deg) rotateY(${(mx * 19).toFixed(3)}deg) rotate${axis}(${spin.toFixed(2)}deg)`
    }
    raf = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(raf)
  }, [])

  /** por cima do segredo o cartão fica quieto, para não fugir de baixo do rato */
  const onMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.pointerType === 'touch' || (e.target as Element).closest?.('[data-secret]')) { pointer.current = e.pointerType === 'touch' ? null : [0, 0]; return }
    const b = e.currentTarget.getBoundingClientRect()
    if (!b.width || !b.height) return
    const at = (v: number): number => Math.max(-0.5, Math.min(0.5, v))
    pointer.current = [at((e.clientX - b.left) / b.width - 0.5), at((e.clientY - b.top) / b.height - 0.5)]
  }
  const face = (x: CardSide): JSX.Element => (
    <Face side={x} free={free} data={data} banner={banner} drawn={turns} shown={side === x} editing={editing} scene={!editing} />
  )
  return (
    <div ref={root} className="fl" data-testid="cartao-novo" data-shown={side} data-edit={editing ? '1' : undefined}>
      <div ref={boxRef} className="fl-box" onPointerMove={editing ? undefined : onMove} onPointerLeave={() => { pointer.current = null }}>
        <div ref={turn} className="fl-turn" data-flip={free.flip}>{face('front')}{(turns > 0 || editing) && face('back')}</div>
        {overlay}
      </div>
      {bar && <div style={{ position: 'relative', zIndex: 8, marginTop: 12 + (free.frame === 'nenhuma' ? 0 : frameRoom(free.frame, CARD_W, CARD_H).bottom) }}>{bar}</div>}
    </div>
  )
}
