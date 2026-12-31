import '@fontsource/cinzel/700.css'
import '@fontsource/cinzel/900.css'
import '@fontsource/permanent-marker/400.css'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { EMBLEMS, recentMedals } from '../../../shared/profileLook'
import {
  STICKER_EDGE, type CardMaterial, type Entrance, type HeaderLayout, type NameFont, type ProfileCustom, type Sticker,
  artFrameOf
} from '../../../shared/profileCustom'
import { fmtNum } from '../format'
import { pane, rad } from '../glass'
import { Avatar, Tag, TitleText, emblemName, emblemSrc, medalSrc } from '../look'
import { ThemeContext, themes, useTheme, type Theme } from '../theme'
import { ProgressBar } from './ProgressBar'
import { PhotoFrame, photoShape } from './ArtFrame'
import { frameLook } from './ProfileEditor'
import { COSMETICS_CSS, NameText, Outlined, colorVars, followMouse, useArtColors } from './Cosmetics'
import { openingOf } from '../../../shared/cosmetics'
import { playOpening } from '../openings'

/* ───────────── letra do nome ───────────── */

const FALLBACK = 'Inter, system-ui, sans-serif'
export const NAME_STYLE: Record<NameFont, CSSProperties & { fontFamily?: string; fontWeight: number }> = {
  atual: { fontWeight: 800, letterSpacing: '-0.02em' },
  brasao: { fontFamily: `Cinzel, ${FALLBACK}`, fontWeight: 900, letterSpacing: '0.01em' },
  marcador: { fontFamily: `"Permanent Marker", ${FALLBACK}`, fontWeight: 400, letterSpacing: '0' },
  pixel: { fontFamily: `"Pixelify Sans", ${FALLBACK}`, fontWeight: 700, letterSpacing: '0' },
  tecnica: { fontFamily: `"Chakra Petch", ${FALLBACK}`, fontWeight: 700, letterSpacing: '-0.01em' }
}

/* ───────────── material dos cartões ───────────── */

const HOLO = 'linear-gradient(115deg,rgba(255,120,190,.30),rgba(120,200,255,.26) 30%,rgba(150,255,200,.20) 55%,rgba(255,225,130,.22) 78%,rgba(200,140,255,.30)),#231E2C'
const METAL = 'repeating-linear-gradient(90deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px),linear-gradient(160deg,#464A53,#2C2F36 45%,#3D414A)'

/** As cores da página com o material escolhido; "Atual" devolve o tema como está. */
export function materialTheme(t: Theme, m: CardMaterial): Theme {
  if (m === 'atual') return t
  // solid: estes materiais são opacos, não precisam de desfocar o que está por trás
  const keep = { solid: true, flow: false, line: t.line, wall: t.wall, accentBtn: t.accentBtn, onAccent: t.onAccent, accentBright: t.accentBright }
  if (m === 'papel') {
    return {
      ...themes.claro, ...keep, text: '#2A2118', sub: '#5C4F3E', accentText: '#9A3D17', accentSoft: 'rgba(154,61,23,0.12)', ring: '#9A3D17',
      surface: '#EFE6D3', glass: '#EFE6D3', glassStrong: '#F7F0E1', edge: '#CDBF9F', hi: '0 6px 14px rgba(0,0,0,0.30)', sep: 'rgba(42,33,24,0.18)', fill: 'rgba(42,33,24,0.08)'
    }
  }
  const dark = { ...themes.escuro, ...keep, text: '#F6F7FA', accentText: t.accentBright, ring: t.accentBright }
  return m === 'metal'
    ? { ...dark, sub: '#D3D6DD', glass: METAL, glassStrong: METAL, edge: '#7C818C', hi: 'inset 0 1px 0 rgba(255,255,255,0.25), 0 10px 24px rgba(0,0,0,0.30)', fill: 'rgba(255,255,255,0.12)', sep: 'rgba(255,255,255,0.18)' }
    : { ...dark, sub: '#DCD5E6', glass: HOLO, glassStrong: HOLO, edge: 'rgba(255,255,255,0.28)', hi: '0 10px 26px rgba(0,0,0,0.30)', fill: 'rgba(255,255,255,0.13)', sep: 'rgba(255,255,255,0.18)' }
}

/** Tudo o que está dentro usa o material escolhido para os cartões do perfil. */
export function Material({ kind, children }: { kind: CardMaterial; children: ReactNode }): JSX.Element {
  const t = useTheme()
  if (kind === 'atual') return <>{children}</>
  const m = materialTheme(t, kind)
  return (
    <ThemeContext.Provider value={m}>
      <div data-material={kind} className={`pf-mat pf-mat-${kind}`} style={{ color: m.text, display: 'flex', flexDirection: 'column', gap: 18, ...(kind === 'papel' ? { '--ag-r': '0.2' } as CSSProperties : {}) }}>{children}</div>
    </ThemeContext.Provider>
  )
}

/* ───────────── estilos ───────────── */

export const HEAD_CSS = `
.pf-headbox{container-type:inline-size;container-name:pfhead}
.pf-ban{position:relative}
.pf-head[data-h=cartaz]{display:grid}
.pf-head[data-h=cartaz]>*{grid-area:1/1;min-width:0}
.pf-head[data-h=cartaz]>.pf-id{align-self:end;position:relative;pointer-events:none;padding-top:120px;color:#fff}
.pf-head[data-h=cartaz]>.pf-id :is(button,input,label,.ag-tip,[role=progressbar]){pointer-events:auto}
.pf-head[data-h=dividido]{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.pf-head[data-h=dividido]>.pf-ban{order:2}
.pf-head[data-h=dividido]>.pf-id{align-self:center;padding-top:22px}
@container pfhead (max-width:760px){.pf-head[data-h=dividido]{grid-template-columns:minmax(0,1fr)}.pf-head[data-h=dividido]>.pf-ban{order:0}}
.pf-name{font-synthesis:none;margin:0;line-height:1.1;font-size:24px;overflow-wrap:anywhere}
.pf-head[data-h=cartaz] .pf-name{font-size:clamp(34px,7cqw,72px);line-height:1}
.pf-head[data-h=dividido] .pf-name{font-size:clamp(28px,4.4cqw,46px)}
.pf-stk{position:absolute;display:block;padding:0;border:0;background:none;filter:drop-shadow(0 5px 6px rgba(0,0,0,.45));transform:translate(-50%,-50%) rotate(var(--rot))}
.pf-stk img{display:block;width:100%;height:100%;box-sizing:border-box;border-radius:24%;border:4px solid #fff;pointer-events:none}
button.pf-stk{pointer-events:auto;cursor:grab;touch-action:none}
button.pf-stk:active{cursor:grabbing}
.pf-mat-holo>*{position:relative}
.pf-mat-holo>*::after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:calc(20px * var(--ag-r,1));background:linear-gradient(115deg,rgba(150,255,200,.16),rgba(255,225,130,.14) 35%,rgba(200,140,255,.16) 65%,rgba(120,200,255,.18));animation:pfHolo 5s ease-in-out infinite alternate}
@keyframes pfHolo{from{opacity:0}to{opacity:1}}
.pf-ent{position:fixed;inset:0;z-index:900;pointer-events:none;overflow:hidden}
.pf-ent i{position:absolute;top:0;bottom:0;width:51%;background:repeating-linear-gradient(90deg,#7C1F2B 0,#B23344 5.5%,#7C1F2B 11%);animation:1.3s cubic-bezier(.7,0,.3,1) .1s both}
.pf-ent i:first-child{left:0;animation-name:pfCurtL}
.pf-ent i:last-child{right:0;animation-name:pfCurtR}
@keyframes pfCurtL{to{transform:translateX(-102%)}}
@keyframes pfCurtR{to{transform:translateX(102%)}}
.pf-ent-clarao{background:radial-gradient(circle at 50% 40%,#fff,#FFD79A 35%,#FF8A4A);animation:pfFlash 1.1s ease-out both}
@keyframes pfFlash{to{opacity:0}}
@property --pf-hole{syntax:"<percentage>";inherits:false;initial-value:0%}
.pf-ent-portal{background:#0B090E;-webkit-mask-image:radial-gradient(circle,transparent var(--pf-hole),#000 calc(var(--pf-hole) + 1%));mask-image:radial-gradient(circle,transparent var(--pf-hole),#000 calc(var(--pf-hole) + 1%));animation:pfPortal 1.3s cubic-bezier(.6,0,.4,1) both}
@keyframes pfPortal{to{--pf-hole:100%}}
@media (prefers-reduced-motion: reduce){.pf-ent{display:none}.pf-mat-holo>*::after{animation:none;opacity:.5}}
${COSMETICS_CSS}`

/* ───────────── entrada ───────────── */

/** O que se vê ao abrir o perfil de alguém: passa uma vez, sem tapar cliques. */
export function EntranceFx({ kind, banner = null }: { kind: Entrance; /** a imagem do banner, para as aberturas que a usam */ banner?: string | null }): JSX.Element | null {
  const [done, setDone] = useState(false)
  const drawn = openingOf(kind) !== null
  // antes de o ecrã se pintar, para o perfil não se ver um instante antes da abertura
  useLayoutEffect(() => {
    if (!drawn) return
    return playOpening({ kind, banner })
    // só uma vez por perfil aberto (quem o usa muda a key)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = window.setTimeout(() => setDone(true), 1450)
    return () => window.clearTimeout(id)
  }, [])
  if (done || drawn || kind === 'nenhuma') return null
  return createPortal(
    <div className={`pf-ent pf-ent-${kind}`} data-testid="entrada" data-kind={kind} aria-hidden="true">{kind === 'cortina' && <><i /><i /></>}</div>,
    document.body
  )
}

/* ───────────── autocolantes ───────────── */

/** Inclinação de cada autocolante: sempre a mesma, para não dançarem. */
const tilt = (key: string): number => ((EMBLEMS.findIndex((e) => e.key === key) * 37) % 25) - 12
const inside = (v: number): number => Math.round(Math.min(100 - STICKER_EDGE, Math.max(STICKER_EDGE, v)))
const STEPS: Record<string, [number, number]> = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }

export function Stickers({ items, size, onChange }: { items: Sticker[]; size: number; onChange?: (s: Sticker[]) => void }): JSX.Element | null {
  const [live, setLive] = useState<Sticker | null>(null)
  if (items.length === 0) return null
  const place = (s: Sticker): CSSProperties => ({ left: `${s.x}%`, top: `${s.y}%`, width: size, height: size, ['--rot' as string]: `${tilt(s.key)}deg` })
  const put = (next: Sticker): void => onChange?.(items.map((s) => (s.key === next.key ? next : s)))
  return (
    <>
      {items.map((s) => {
        const img = <img src={emblemSrc(s.key)} alt={onChange ? '' : `Autocolante ${emblemName(s.key)}`} draggable={false} />
        if (!onChange) return <span key={s.key} className="pf-stk" style={place(s)}>{img}</span>
        const at = live?.key === s.key ? live : s
        return (
          <button
            key={s.key} type="button" className="pf-stk" style={place(at)} title="Arrasta, ou usa as setas. Delete tira."
            aria-label={`Autocolante ${emblemName(s.key)}: arrasta ou usa as setas, Delete tira`}
            onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setLive(s) }}
            onPointerMove={(e) => {
              if (live?.key !== s.key) return
              e.stopPropagation()
              const box = e.currentTarget.parentElement!.getBoundingClientRect()
              if (box.width > 0 && box.height > 0) setLive({ key: s.key, x: inside(((e.clientX - box.left) / box.width) * 100), y: inside(((e.clientY - box.top) / box.height) * 100) })
            }}
            onPointerUp={() => { if (live && (live.x !== s.x || live.y !== s.y)) put(live); setLive(null) }}
            onPointerCancel={() => setLive(null)}
            onKeyDown={(e) => {
              const d = STEPS[e.key]
              if (d) { e.preventDefault(); put({ key: s.key, x: inside(s.x + d[0]), y: inside(s.y + d[1]) }) }
              else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); onChange(items.filter((x) => x.key !== s.key)) }
            }}
          >
            {img}
          </button>
        )
      })}
    </>
  )
}

/* ───────────── cabeçalho ───────────── */

/** Altura do banner em cada disposição, em px. */
export const BANNER_HEIGHT: Record<HeaderLayout, number> = { classico: 170, cartaz: 400, dividido: 340 }

export interface HeadProps {
  label: string
  custom: ProfileCustom
  /** o banner, com os autocolantes por cima */
  banner: ReactNode
  name: string
  title: string | null
  titleEffect: string
  level: number
  xpIntoLevel: number
  xpForNext: number
  avatarUrl: string | null
  emblem: string | null
  tags: string[]
  /** bio e estado */
  children: ReactNode
  /** botão e lojas, à direita */
  actions: ReactNode
}

/** Cabeçalho do perfil, igual no meu e no dos amigos: Clássico, Cartaz (nome sobre o banner) ou Dividido. */
export function ProfileHead(p: HeadProps): JSX.Element {
  const t = useTheme()
  const c = p.custom
  const medals = recentMedals(p.level)
  const colors = useArtColors(c)
  const id = <HeadText {...p} />
  return (
    <Outlined outline={c.outline} tint={c.tint}>
    <section aria-label={p.label} className="pf-headbox" {...followMouse} style={{ ...colorVars(colors, c.header === 'cartaz' ? '#FFFFFF' : t.text, t.dark || c.header === 'cartaz'), borderRadius: rad(20), overflow: 'hidden', ...pane(t) }}>
      <div className="pf-head" data-h={c.header}>
        <div className="pf-ban">
          {p.banner}
          {medals.length > 0 && (
            <div role="group" aria-label="Medalhas de nível" style={{ position: 'absolute', right: 16, top: 14, display: 'flex', gap: 6, padding: '6px 10px', borderRadius: rad(999), background: 'rgba(8,9,12,0.45)', border: '1px solid rgba(255,255,255,0.12)', WebkitBackdropFilter: 'blur(12px)', backdropFilter: 'blur(12px)' }}>
              {medals.map((m) => (
                <img key={m.level} className="ag-pop" src={medalSrc(m.medal as string)} alt={`Medalha de nível ${m.level}, ${m.material}`} title={`${m.title} · nível ${m.level}`} width={30} height={30} style={{ display: 'block', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.35))' }} />
              ))}
            </div>
          )}
        </div>
        {/* sobre o banner o texto é sempre claro, seja qual for o tema */}
        {c.header === 'cartaz'
          ? <ThemeContext.Provider value={{ ...themes.escuro, text: '#FFFFFF', sub: '#DAD6DE', accentText: t.accentBright, accentBtn: t.accentBtn, onAccent: t.onAccent, ring: t.accentBright, edge: 'rgba(255,255,255,0.22)', fill: 'rgba(255,255,255,0.16)' }}>{id}</ThemeContext.Provider>
          : id}
      </div>
    </section>
    </Outlined>
  )
}

/** O brilho da moldura segue a forma da foto. */
export const frameGlow = (shape: ProfileCustom['shape'], glow: string): CSSProperties =>
  shape === 'circulo' ? { borderRadius: '50%', boxShadow: glow } : glow === 'none' ? {} : { filter: `drop-shadow(${glow})` }

function HeadText({ custom: c, name, title, titleEffect, level, xpIntoLevel, xpForNext, avatarUrl, emblem, tags, children, actions }: HeadProps): JSX.Element {
  const t = useTheme()
  const frame = frameLook(c.frame, t, level)
  return (
    <div className="pf-id">
      <div style={{ position: 'relative', padding: '0 22px 16px', display: 'flex', gap: 18, flexWrap: 'wrap' }}>
        <div data-testid="avatar-frame" data-frame={c.frame} style={{ position: 'relative', marginTop: c.header === 'classico' ? -44 : 0, width: 102, height: 102, flex: '0 0 102px', padding: 3, boxSizing: 'border-box', ...(artFrameOf(c.frame) ? { marginLeft: 8, marginRight: 10 } : {}), ...frameGlow(photoShape(c), frame.glow) }}>
          <PhotoFrame frame={c.frame} look={frame} size={102} shape={photoShape(c)} />
          <div style={{ position: 'relative' }}><Avatar url={avatarUrl} name={name} emblem={emblem} size={96} shape={photoShape(c)} /></div>
        </div>
        <div style={{ flex: `1 1 ${c.header === 'dividido' ? 220 : 320}px`, minWidth: 0, paddingTop: c.header === 'classico' ? 12 : 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {/* nome, título e nível na mesma linha de texto */}
          <div style={{ display: 'flex', alignItems: 'baseline', columnGap: 12, rowGap: 4, flexWrap: 'wrap' }}>
            <h1 className="pf-name" data-font={c.nameFont} style={NAME_STYLE[c.nameFont]}><NameText fx={c.nameFx}>{name}</NameText></h1>
            {title && <TitleText text={title} effect={titleEffect} size={15} align="baseline" />}
            <span style={{ fontSize: 13, color: t.sub }}>Nível {level}</span>
          </div>
          {tags.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{tags.map((k) => <Tag key={k} k={k} />)}</div>}
          {children}
        </div>
        <div style={{ paddingTop: 14, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 12, marginLeft: 'auto' }}>{actions}</div>
      </div>
      <div style={{ padding: '0 22px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <ProgressBar value={xpIntoLevel} max={xpForNext} height={6} />
        <span style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(xpIntoLevel)} / {fmtNum(xpForNext)} XP para o nível {level + 1}</span>
      </div>
    </div>
  )
}
