import '@fontsource/cinzel/700.css'
import '@fontsource/cinzel/900.css'
import '@fontsource/permanent-marker/400.css'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { recentMedals, stickerName } from '../../../shared/profileLook'
import type { SheetBar } from '../../../shared/profileSheet'
import {
  STICKER_EDGE, type CardCorner, type CardMaterial, type Entrance, type NameFont, type ProfileCustom, type Sticker,
  artFrameOf
} from '../../../shared/profileCustom'
import { fmtNum } from '../format'
import { pane, rad } from '../glass'
import { stickerSrc } from '../cosmeticArt'
import { Avatar, Tag, TitleText, medalSrc } from '../look'
import { ThemeContext, themes, useTheme, type Theme } from '../theme'
import { ProgressBar } from './ProgressBar'
import { PhotoFrame, photoShape } from './ArtFrame'
import { frameLook } from './ProfileEditor'
import { COSMETICS_CSS, NameText, Outlined, ParticleLayer, colorVars, followMouse, useArtColors } from './Cosmetics'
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
  if (m === 'marmore') {
    return {
      ...themes.claro, ...keep, text: '#22242B', sub: '#50535E', accentText: '#7A4B12', accentSoft: 'rgba(122,75,18,0.12)', ring: '#7A4B12',
      surface: '#E4E5E9', glass: MARBLE, glassStrong: MARBLE, edge: '#FFFFFF', hi: '0 10px 24px rgba(0,0,0,0.30)', sep: 'rgba(34,36,43,0.16)', fill: 'rgba(34,36,43,0.08)'
    }
  }
  const dark = { ...themes.escuro, ...keep, text: '#F6F7FA', accentText: t.accentBright, ring: t.accentBright, fill: 'rgba(255,255,255,0.12)', sep: 'rgba(255,255,255,0.18)' }
  const x = DARK_MATERIALS[m](t.accentBright)
  return { ...dark, sub: x.sub, glass: x.fill, glassStrong: x.fill, edge: x.edge, hi: x.hi ?? '0 10px 24px rgba(0,0,0,0.30)' }
}

const MARBLE = 'radial-gradient(120% 60% at 20% 10%,#FFFFFF,transparent 60%),repeating-linear-gradient(127deg,transparent 0 42px,rgba(139,143,154,.27) 43px 44px,transparent 47px 90px),#DDDEE3'
const DARK_MATERIALS: Record<Exclude<CardMaterial, 'atual' | 'papel' | 'marmore'>, (acc: string) => { fill: string; sub: string; edge: string; hi?: string }> = {
  metal: () => ({ fill: METAL, sub: '#D3D6DD', edge: '#7C818C', hi: 'inset 0 1px 0 rgba(255,255,255,0.25), 0 10px 24px rgba(0,0,0,0.30)' }),
  holo: () => ({ fill: HOLO, sub: '#DCD5E6', edge: 'rgba(255,255,255,0.28)', hi: '0 10px 26px rgba(0,0,0,0.30)' }),
  vidro: () => ({ fill: 'linear-gradient(150deg,rgba(255,255,255,.16),rgba(255,255,255,.04) 45%,rgba(255,255,255,.10)),rgba(18,20,30,.70)', sub: '#DDE0E8', edge: 'rgba(255,255,255,0.34)', hi: 'inset 0 1px 0 rgba(255,255,255,.40), 0 12px 28px rgba(0,0,0,.35)' }),
  neon: (acc) => ({ fill: '#0B0914', sub: '#D0CCDC', edge: acc, hi: `0 0 16px color-mix(in srgb,${acc} 50%,transparent), inset 0 0 18px color-mix(in srgb,${acc} 22%,transparent)` }),
  carbono: () => ({ fill: 'repeating-linear-gradient(45deg,rgba(255,255,255,.06) 0 3px,transparent 3px 6px),repeating-linear-gradient(-45deg,rgba(0,0,0,.40) 0 3px,transparent 3px 6px),#23252B', sub: '#CDD0D8', edge: '#5A5E69' }),
  obsidiana: () => ({ fill: 'linear-gradient(140deg,#29222F,#0C0A10 40%,#1D1724 60%,#08070B)', sub: '#D2CBDC', edge: '#6A5C78' }),
  madeira: () => ({ fill: 'repeating-linear-gradient(91deg,rgba(0,0,0,.13) 0 2px,transparent 2px 9px,rgba(255,255,255,.05) 9px 10px,transparent 10px 17px),linear-gradient(100deg,#50321D,#664125 40%,#4A2E1A 70%,#5E3B20)', sub: '#EADBCB', edge: '#A47448', hi: 'inset 0 1px 0 rgba(255,255,255,.20), 0 8px 18px rgba(0,0,0,.40)' }),
  circuito: (acc) => ({ fill: `linear-gradient(rgba(13,28,23,.86),rgba(13,28,23,.86)),repeating-linear-gradient(90deg,${acc} 0 1px,transparent 1px 26px),repeating-linear-gradient(0deg,${acc} 0 1px,transparent 1px 26px),#0D1C17`, sub: '#CFE0D8', edge: `color-mix(in srgb,${acc} 60%,transparent)` }),
  aurora: () => ({ fill: 'linear-gradient(115deg,#0D2A3B,#11504F,#3A2A6B,#0D2A3B)', sub: '#D2E4E8', edge: 'rgba(142,240,213,.40)' })
}

/** As cores da página, antes do material: o cabeçalho Cinema não tem caixa e usa estas. */
const PageTheme = createContext<Theme | null>(null)
/** O tema da página por trás dos painéis, para o que não tem fundo. */
export const usePageTheme = (): Theme => { const t = useTheme(); return useContext(PageTheme) ?? t }
const CORNER_SCALE: Partial<Record<CardCorner, string>> = { redondo: '1.5', reto: '0' }

/** Tudo o que está dentro usa o material e os cantos escolhidos para os cartões do perfil. */
export function Material({ kind, corner = 'normal', children }: { kind: CardMaterial; corner?: CardCorner; children: ReactNode }): JSX.Element {
  const t = useTheme()
  if (kind === 'atual' && corner === 'normal') return <>{children}</>
  const m = materialTheme(t, kind)
  const scale = CORNER_SCALE[corner] ?? (kind === 'papel' && corner === 'normal' ? '0.2' : undefined)
  return (
    <PageTheme.Provider value={t}>
      <ThemeContext.Provider value={m}>
        <div data-material={kind === 'atual' ? undefined : kind} data-corner={corner} className={`pf-mat pf-mat-${kind}`}
          style={{ color: m.text, display: 'flex', flexDirection: 'column', gap: t.flow && kind === 'atual' ? 0 : 18, ['--pf-acc2' as string]: t.accentBright, ...(scale ? { '--ag-r': scale } as CSSProperties : {}) }}>{children}</div>
      </ThemeContext.Provider>
    </PageTheme.Provider>
  )
}

/* ───────────── estilos ───────────── */

/** Os cartões do perfil: o cabeçalho, as secções e, nos números, cada caixa. */
const CARDS = ':is(.pf-headbox:not([data-h=cinema]),.pf-cell>:not(.pf-tiles),.pf-tiles>div)'
const WAVE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'%3E%3Cpath d='M0 0H100V86C82 70 68 100 48 88S16 78 0 94Z'/%3E%3C/svg%3E") 0 0/100% 100%`

export const HEAD_CSS = `
.pf-headbox{container-type:inline-size;container-name:pfhead;position:relative;isolation:isolate}
.pf-ban{position:relative}
.pf-id{position:relative;z-index:4}
.pf-medals{position:absolute;z-index:4;right:16px;top:14px}
.pf-headbox[data-h=faixa] .pf-medals{top:auto;bottom:9px;transform:scale(.82);transform-origin:100% 100%}
.pf-head[data-h=cartaz],.pf-head[data-h=faixa]{display:grid}
.pf-head[data-h=cartaz]>*,.pf-head[data-h=faixa]>*{grid-area:1/1;min-width:0}
.pf-head:is([data-h=cartaz],[data-h=faixa],[data-h=cinema])>.pf-id{pointer-events:none}
.pf-head:is([data-h=cartaz],[data-h=faixa],[data-h=cinema])>.pf-id :is(button,input,label,a,.ag-tip,[role=progressbar]){pointer-events:auto}
.pf-head[data-h=cartaz]>.pf-id{align-self:end;padding-top:120px;color:#fff}
.pf-head[data-h=dividido]{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.pf-head[data-h=dividido]>.pf-ban{order:2}
.pf-head[data-h=dividido]>.pf-id{align-self:center;padding-top:22px}
.pf-head[data-h=faixa]>.pf-ban{-webkit-mask:linear-gradient(90deg,transparent 12%,#000 72%);mask:linear-gradient(90deg,transparent 12%,#000 72%)}
.pf-head[data-h=faixa]>.pf-id{align-self:center;padding-top:22px}
.pf-head[data-h=faixa] .pf-acts{padding:10px;border-radius:calc(14px * var(--ag-r,1));background:color-mix(in srgb,var(--pf-card) 82%,transparent)}
.pf-head[data-h=faixa] .pf-xp{max-width:560px}
.pf-head[data-h=cinema]>.pf-ban{border-radius:calc(20px * var(--ag-r,1));overflow:hidden;-webkit-mask:linear-gradient(#000 48%,transparent);mask:linear-gradient(#000 48%,transparent)}
[data-tone=claro]>.pf-head[data-h=cinema]>.pf-ban{-webkit-mask:linear-gradient(#000 22%,transparent 72%);mask:linear-gradient(#000 22%,transparent 72%)}
.pf-head[data-h=cinema]>.pf-id{margin-top:-190px;text-shadow:0 0 3px var(--pf-bg),0 1px 14px var(--pf-bg),0 0 26px var(--pf-bg)}
.pf-head[data-h=cinema] .pf-xp{max-width:600px;width:100%;margin:0 auto}
.pf-head[data-h=cinema] :is(.ag-fx:not(.ag-fx-liso),.cx-n,.ag-tag,button){text-shadow:none}
.pf-head[data-h=ficha][data-sheet="1"]{display:grid;grid-template-columns:minmax(0,1fr) 270px}
.pf-head[data-h=ficha]>.pf-ban{grid-column:1/-1}
.pf-head[data-b=dissolve]:not([data-h=cinema],[data-h=faixa])>.pf-ban{-webkit-mask:linear-gradient(#000 45%,transparent);mask:linear-gradient(#000 45%,transparent)}
.pf-head[data-b=diagonal]:not([data-h=cinema],[data-h=faixa])>.pf-ban{clip-path:polygon(0 0,100% 0,100% 72%,0 100%)}
.pf-head[data-b=onda]:not([data-h=cinema],[data-h=faixa])>.pf-ban{-webkit-mask:${WAVE};mask:${WAVE}}
.pf-head[data-b=rasgado]:not([data-h=cinema],[data-h=faixa])>.pf-ban{clip-path:polygon(0 0,100% 0,100% 90%,96% 94%,92% 88%,87% 95%,82% 90%,77% 97%,71% 89%,66% 94%,60% 90%,54% 98%,49% 91%,43% 95%,37% 88%,31% 96%,26% 91%,20% 95%,14% 89%,8% 97%,4% 91%,0 95%)}
.pf-sheet{position:relative;z-index:4;align-self:center;display:grid;gap:9px;margin:12px 22px 18px 0;padding:14px 16px;border-radius:calc(14px * var(--ag-r,1));font-size:12px}
.pf-sheet>div{display:grid;grid-template-columns:74px minmax(0,1fr) 22px;gap:8px;align-items:center}
.pf-sheet b{text-align:right;font-variant-numeric:tabular-nums}
.pf-sheet i{height:7px;border-radius:2px;background:repeating-linear-gradient(90deg,var(--acc) 0 9px,transparent 9px 11px) 0 0/var(--v) 100% no-repeat,var(--pf-off)}
@container pfhead (max-width:760px){.pf-head[data-h=dividido],.pf-head[data-h=ficha][data-sheet="1"]{grid-template-columns:minmax(0,1fr)}.pf-head[data-h=dividido]>.pf-ban{order:0}.pf-sheet{margin:0 22px 18px}}
.pf-name{font-synthesis:none;margin:0;line-height:1.1;font-size:24px;overflow-wrap:anywhere}
.pf-head[data-h=cartaz] .pf-name{font-size:clamp(34px,7cqw,72px);line-height:1}
.pf-head[data-h=dividido] .pf-name{font-size:clamp(28px,4.4cqw,46px)}
.pf-head[data-h=centrado] .pf-name,.pf-head[data-h=faixa] .pf-name,.pf-head[data-h=ficha] .pf-name{font-size:clamp(26px,3.6cqw,38px)}
.pf-head[data-h=cinema] .pf-name{font-size:clamp(38px,7.4cqw,82px);line-height:1.02}
.pf-stks{position:absolute;inset:0;z-index:5;pointer-events:none;container-type:inline-size}
.pf-stk{position:absolute;display:block;padding:0;border:0;background:none;aspect-ratio:1;filter:drop-shadow(0 4px 4px rgba(0,0,0,.45));transform:translate(-50%,-50%) rotate(var(--rot))}
.pf-stk img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none}
button.pf-stk{pointer-events:auto;cursor:grab;touch-action:none}
button.pf-stk:active{cursor:grabbing}
button.pf-stk[aria-pressed=true]{outline:2px dashed var(--pf-acc2,var(--acc));outline-offset:4px;border-radius:10px}
[data-corner=chanfro] ${CARDS}{corner-shape:bevel}
[data-corner=bilhete] ${CARDS}{corner-shape:scoop}
:is(.pf-mat-holo,.pf-mat-obsidiana,.pf-mat-circuito,.pf-mat-aurora) .pf-cell>*,:is(.pf-mat-holo,.pf-mat-obsidiana,.pf-mat-circuito,.pf-mat-aurora) .pf-tiles>div{position:relative}
:is(.pf-mat-holo,.pf-mat-obsidiana,.pf-mat-circuito,.pf-mat-aurora) ${CARDS}::after{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;border-radius:inherit;corner-shape:inherit;background:var(--pf-sheen) 0 0/200% 100%}
.pf-mat-holo{--pf-sheen:linear-gradient(115deg,rgba(150,255,200,.16),rgba(255,225,130,.14) 35%,rgba(200,140,255,.16) 65%,rgba(120,200,255,.18))}
.pf-mat-holo ${CARDS}::after{animation:pfHolo 5s ease-in-out infinite alternate}
@keyframes pfHolo{from{opacity:0}to{opacity:1}}
.pf-mat-obsidiana{--pf-sheen:linear-gradient(118deg,transparent 30%,rgba(255,255,255,.09) 31% 38%,transparent 39% 62%,rgba(255,255,255,.05) 63% 66%,transparent 67%)}
.pf-mat-obsidiana ${CARDS}::after{background-size:100% 100%}
.pf-mat-circuito{--pf-sheen:linear-gradient(90deg,transparent 45%,color-mix(in srgb,var(--pf-acc2) 26%,transparent) 50%,transparent 55%)}
.pf-mat-circuito ${CARDS}::after{animation:pfSheen 5s linear infinite}
.pf-mat-aurora{--pf-sheen:linear-gradient(115deg,transparent 20%,rgba(124,255,208,.18) 45%,rgba(179,140,255,.18) 60%,transparent 80%)}
.pf-mat-aurora ${CARDS}::after{animation:pfSheen 9s linear infinite}
@keyframes pfSheen{from{background-position:200% 0}to{background-position:-200% 0}}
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
@media (prefers-reduced-motion: reduce){.pf-ent{display:none}.pf-mat ${CARDS}::after{animation:none;opacity:.5}}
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

const inside = (v: number): number => Math.round(Math.min(100 - STICKER_EDGE, Math.max(STICKER_EDGE, v)))
const STEPS: Record<string, [number, number]> = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }

export interface StickerEditing { /** chave do que está escolhido */ selected: string | null; onSelect: (key: string | null) => void; onChange: (s: Sticker[]) => void }

/** Os autocolantes, por cima do cabeçalho todo; encolhem com ele. */
export function Stickers({ items, edit }: { items: Sticker[]; edit?: StickerEditing }): JSX.Element | null {
  const [live, setLive] = useState<Sticker | null>(null)
  if (items.length === 0) return null
  // o tamanho escolhe-se para um cabeçalho de 1000 px
  const place = (s: Sticker): CSSProperties => ({ left: `${s.x}%`, top: `${s.y}%`, width: `max(${Math.round(s.size * 0.55)}px, ${s.size / 10}cqw)`, ['--rot' as string]: `${s.turn}deg` })
  const put = (next: Sticker): void => edit?.onChange(items.map((s) => (s.key === next.key ? next : s)))
  return (
    <div className="pf-stks">
      {items.map((s) => {
        const img = <img src={stickerSrc(s.key)} alt={edit ? '' : `Autocolante ${stickerName(s.key)}`} draggable={false} />
        if (!edit) return <span key={s.key} className="pf-stk" style={place(s)}>{img}</span>
        const at = live?.key === s.key ? live : s
        return (
          <button
            key={s.key} type="button" className="pf-stk" style={place(at)} title="Arrasta, ou usa as setas. Delete tira." aria-pressed={edit.selected === s.key}
            aria-label={`Autocolante ${stickerName(s.key)}: arrasta ou usa as setas, Delete tira`}
            onFocus={() => edit.onSelect(s.key)}
            onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); edit.onSelect(s.key); setLive(s) }}
            onPointerMove={(e) => {
              if (live?.key !== s.key) return
              e.stopPropagation()
              const box = e.currentTarget.parentElement!.getBoundingClientRect()
              if (box.width > 0 && box.height > 0) setLive({ ...s, x: inside(((e.clientX - box.left) / box.width) * 100), y: inside(((e.clientY - box.top) / box.height) * 100) })
            }}
            onPointerUp={() => { if (live && (live.x !== s.x || live.y !== s.y)) put(live); setLive(null) }}
            onPointerCancel={() => setLive(null)}
            onKeyDown={(e) => {
              const d = STEPS[e.key]
              if (d) { e.preventDefault(); put({ ...s, x: inside(s.x + d[0]), y: inside(s.y + d[1]) }) }
              else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); edit.onSelect(null); edit.onChange(items.filter((x) => x.key !== s.key)) }
            }}
          >
            {img}
          </button>
        )
      })}
    </div>
  )
}

/* ───────────── cabeçalho ───────────── */

/** Altura do banner em px: a escolhida, mais o que cada disposição precisa. */
export function bannerSize({ header, bannerHeight: h }: Pick<ProfileCustom, 'header' | 'bannerHeight'>): number {
  switch (header) {
    case 'cartaz': return h + 230
    case 'dividido': return h + 170
    case 'cinema': return Math.round(h * 1.9)
    case 'faixa': return h + 40
    default: return h
  }
}

export interface HeadProps {
  label: string
  custom: ProfileCustom
  banner: ReactNode
  /** barras da Ficha de personagem; null: a pessoa escondeu os números */
  sheet?: SheetBar[] | null
  /** só no meu, a editar */
  stickers?: StickerEditing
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

/** Cabeçalho do perfil, igual no meu e no dos amigos, em sete disposições (HEADER_LAYOUTS). */
export function ProfileHead(p: HeadProps): JSX.Element {
  const card = useTheme()
  const page = useContext(PageTheme)
  const c = p.custom
  // o Cinema não tem caixa: escreve-se sobre a página, com as cores dela
  const t = c.header === 'cinema' ? page ?? card : card
  const medals = c.medals ? recentMedals(p.level) : []
  const colors = useArtColors(c)
  const onArt = c.header === 'cartaz'
  const sheet = c.header === 'ficha' && p.sheet && p.sheet.length > 0 ? p.sheet : null
  const box: CSSProperties = c.header === 'cinema' ? { background: 'transparent', border: 0 }
    // no Cartaz o texto é branco: por baixo do banner fica sempre escuro
    : { ...pane(t), ...(onArt ? { background: '#0E0C14' } : {}) }
  return (
    <Outlined outline={c.outline} tint={c.tint} force={c.outlineForce}>
    <section aria-label={p.label} className="pf-headbox" data-h={c.header} data-tone={t.dark || onArt ? 'escuro' : 'claro'} {...followMouse}
      style={{ ...colorVars(colors, onArt ? '#FFFFFF' : t.text, t.dark || onArt), ['--pf-bg' as string]: t.bg, ['--pf-card' as string]: t.surface, ['--pf-halo' as string]: t.dark || onArt ? 'rgba(6,5,10,0.85)' : t.surface, ['--pf-off' as string]: t.fill, borderRadius: rad(20), overflow: 'hidden', ...box }}>
      <div className="pf-head" data-h={c.header} data-b={c.bannerEdge} data-sheet={sheet ? '1' : undefined}>
        <div className="pf-ban">
          {p.banner}
        </div>
        {/* sobre o banner o texto é sempre claro, seja qual for o tema */}
        <ThemeContext.Provider value={onArt ? { ...themes.escuro, text: '#FFFFFF', sub: '#DAD6DE', accentText: t.accentBright, accentBtn: t.accentBtn, onAccent: t.onAccent, ring: t.accentBright, edge: 'rgba(255,255,255,0.22)', fill: 'rgba(255,255,255,0.16)' } : t}>
          <HeadText {...p} />
        </ThemeContext.Provider>
        {sheet && <Sheet bars={sheet} />}
      </div>
      {/* fora do banner, para não se apagarem com ele nem ficarem por baixo da moldura */}
      {medals.length > 0 && (
        <div role="group" aria-label="Medalhas de nível" className="pf-medals" style={{ display: 'flex', gap: 6, padding: '6px 10px', borderRadius: rad(999), background: 'rgba(8,9,12,0.45)', border: '1px solid rgba(255,255,255,0.12)', WebkitBackdropFilter: 'blur(12px)', backdropFilter: 'blur(12px)' }}>
          {medals.map((m) => (
            <img key={m.level} className="ag-pop" src={medalSrc(m.medal as string)} alt={`Medalha de nível ${m.level}, ${m.material}`} title={`${m.title} · nível ${m.level}`} width={30} height={30} style={{ display: 'block', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.35))' }} />
          ))}
        </div>
      )}
      <ParticleLayer custom={c} where="cabecalho" />
      <Stickers items={c.stickers} edit={p.stickers} />
    </section>
    </Outlined>
  )
}

function Sheet({ bars }: { bars: SheetBar[] }): JSX.Element {
  const t = useTheme()
  return (
    <div role="group" aria-label="Ficha de personagem" className="pf-sheet" style={{ background: t.fill, color: t.text }}>
      {bars.map((b) => (
        <div key={b.name} title={b.how}>
          <span aria-hidden="true">{b.name}</span>
          <i role="meter" aria-label={b.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={b.value} style={{ ['--v' as string]: `${b.value}%` }} />
          <b aria-hidden="true">{b.value}</b>
        </div>
      ))}
    </div>
  )
}

/** O brilho da moldura segue a forma da foto. */
export const frameGlow = (shape: ProfileCustom['shape'], glow: string): CSSProperties =>
  shape === 'circulo' ? { borderRadius: '50%', boxShadow: glow } : glow === 'none' ? {} : { filter: `drop-shadow(${glow})` }

function HeadText({ custom: c, name, title, titleEffect, level, xpIntoLevel, xpForNext, avatarUrl, emblem, tags, children, actions }: HeadProps): JSX.Element {
  const t = useTheme()
  const frame = frameLook(c.frame, t, level)
  const mid = c.header === 'centrado' || c.header === 'cinema'
  /** a foto entra pelo banner acima */
  const under = c.header === 'classico' || c.header === 'ficha'
  const row: CSSProperties = mid ? { justifyContent: 'center' } : {}
  return (
    <div className="pf-id" style={{ color: t.text }}>
      <div style={{ position: 'relative', padding: '0 22px 16px', display: 'flex', gap: mid ? 10 : 18, ...(mid ? { flexDirection: 'column', alignItems: 'center', textAlign: 'center' } : { flexWrap: 'wrap' }) }}>
        <div data-testid="avatar-frame" data-frame={c.frame} style={{ position: 'relative', marginTop: under ? -44 : c.header === 'centrado' ? -54 : 0, width: 102, height: 102, flex: '0 0 102px', padding: 3, boxSizing: 'border-box', ...(artFrameOf(c.frame) ? { marginLeft: 8, marginRight: 10 } : {}), ...frameGlow(photoShape(c), frame.glow) }}>
          <PhotoFrame frame={c.frame} look={frame} size={102} shape={photoShape(c)} />
          <div style={{ position: 'relative' }}><Avatar url={avatarUrl} name={name} emblem={emblem} size={96} shape={photoShape(c)} /></div>
        </div>
        <div style={{ ...(mid ? { width: '100%', alignItems: 'center' } : { flex: `1 1 ${c.header === 'dividido' ? 220 : 320}px` }), minWidth: 0, paddingTop: under ? 12 : 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {/* nome, título e nível na mesma linha de texto */}
          <div style={{ display: 'flex', alignItems: 'baseline', columnGap: 12, rowGap: 4, flexWrap: 'wrap', ...row }}>
            <h1 className="pf-name" data-font={c.nameFont} style={NAME_STYLE[c.nameFont]}><NameText fx={c.nameFx}>{name}</NameText></h1>
            {title && <span className="pf-titulo"><TitleText text={title} effect={titleEffect} size={15} align="baseline" /></span>}
            <span style={{ fontSize: 13, color: t.sub }}>Nível {level}</span>
          </div>
          {tags.length > 0 && <div className="pf-tags" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', ...(mid ? {} : { alignSelf: 'flex-start' }), ...row }}>{tags.map((k) => <Tag key={k} k={k} fx={c.tagFx[k]} />)}</div>}
          {children}
        </div>
        <div className="pf-acts" style={{ paddingTop: 14, display: 'flex', gap: 12, ...(mid ? { paddingTop: 4, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' } : { flexDirection: 'column', alignItems: 'flex-end', marginLeft: 'auto' }) }}>{actions}</div>
      </div>
      <div className="pf-xp" style={{ boxSizing: 'border-box', padding: '0 22px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <ProgressBar value={xpIntoLevel} max={xpForNext} height={6} />
        <span style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(xpIntoLevel)} / {fmtNum(xpForNext)} XP para o nível {level + 1}</span>
      </div>
    </div>
  )
}
