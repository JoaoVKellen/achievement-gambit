import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { MediaKind, ProfileView } from '../../../shared/api'
import {
  ACCENT_SWATCHES, AVATAR_FRAMES, BANNER_EFFECTS, CARD_MATERIALS, DEFAULT_PROFILE_CUSTOM, ENTRANCES, HEADER_LAYOUTS, MAX_DISPLAY_NAME, MAX_PAGE_BLUR,
  MAX_STICKERS, NAME_FONTS, OPT_IN_SECTIONS, PAGE_BACKGROUNDS, PROFILE_SECTIONS,
  type AvatarFrame, type Entrance, type ProfileCustom, type SectionKey
} from '../../../shared/profileCustom'
import { BANNER_PRESETS, EMBLEMS, LEVEL_MILESTONES, MAX_CUSTOM_TITLE, MAX_TAGS, TAGS, TITLE_EFFECTS } from '../../../shared/profileLook'
import { EARNED_TAGS, TAG_GROUPS, isOpen, needText, type EarnedTag, type Unlockable } from '../../../shared/profileTags'
import { api } from '../data'
import { fmtNum } from '../format'
import { glass, rad } from '../glass'
import { Avatar, Tag, TitleText, bannerSrc, emblemSrc, medalSrc } from '../look'
import { useTheme, type Theme } from '../theme'
import { IconImage, IconLock } from './Icons'
import { Slider as SlidingPill } from './motion'
import { EFFECTS_CSS, FrameRing } from './ProfileEffects'
import { EntranceFx, NAME_STYLE } from './ProfileHead'
import { TITLE_BAR_HEIGHT } from './TitleBar'

/** Gradientes dos banners pré-definidos (o "montanhas" é uma imagem). */
export const BANNER_GRADIENTS: Record<string, string> = {
  ardosia: 'linear-gradient(135deg, #2B3242 0%, #1E222B 100%)',
  aurora: 'linear-gradient(120deg, #24304A 0%, #2E2747 50%, #1F3A3A 100%)',
  brasa: 'linear-gradient(120deg, #3A241E 0%, #2B2026 55%, #1E1D24 100%)'
}

/** Cores do metal de cada marco de nível (a moldura "Metal do nível"). */
const METALS: Record<string, [string, string]> = {
  Bronze: ['#E0A77A', '#6E4426'],
  'Bronze escuro': ['#B88358', '#4A2E1C'],
  Prata: ['#EEF1F6', '#858D9B'],
  'Prata azulada': ['#DCE7FF', '#5F77A3'],
  Ouro: ['#F7D774', '#94701F'],
  'Ouro rosa': ['#F8CDBF', '#AE6A61'],
  Esmeralda: ['#8EEBB6', '#1F7A4D'],
  Safira: ['#9CC1FF', '#2A4FA8'],
  Ametista: ['#DDB5FF', '#6E3FA8'],
  Obsidiana: ['#9DA1B6', '#1A1B24']
}

/** Material do último marco de nível atingido (null antes do nível 10). */
export function levelMetal(level: number): string | null {
  const m = [...LEVEL_MILESTONES].reverse().find((x) => x.medal !== null && x.level <= level)
  return m ? m.material : null
}

/** Moldura à volta da foto: fundo do anel e se gira. Molduras bloqueadas caem para "Cor do perfil". */
export function frameLook(frame: AvatarFrame, t: Theme, level: number): { background: string; spin: boolean; glow: string; seconds?: number } {
  const f = AVATAR_FRAMES.find((x) => x.key === frame)
  const k = f && f.level <= level ? frame : 'cor'
  if (k === 'nenhuma') return { background: 'transparent', spin: false, glow: 'none' }
  if (k === 'metal') {
    const [a, b] = METALS[levelMetal(level) ?? ''] ?? METALS.Prata
    return { background: `linear-gradient(140deg, ${a} 0%, ${b} 45%, ${a} 70%, ${b} 100%)`, spin: false, glow: '0 4px 14px rgba(0,0,0,0.35)' }
  }
  if (k === 'orbita') return { background: `${t.accentText}66`, spin: false, glow: 'none' }
  if (k === 'fogo') {
    return { background: 'conic-gradient(#FF6A2B,#FFD36B,#FF6A2B,#C22E10,#FFB443,#FF6A2B,#FFE6A8,#C22E10,#FF6A2B)', spin: true, seconds: 3, glow: '0 0 22px rgba(255,110,40,0.75)' }
  }
  if (k === 'gelo') {
    return { background: 'conic-gradient(#fff,#9BD3FF,#4F8FCB,#E8F6FF,#9BD3FF,#fff,#5FA3DA,#D5EEFF,#fff)', spin: true, seconds: 14, glow: '0 0 20px rgba(155,211,255,0.6)' }
  }
  if (k === 'chifres') {
    return { background: 'conic-gradient(#94701F,#FFEBB0,#C9962F,#94701F,#F7D774,#FFF7DA,#94701F)', spin: false, glow: '0 0 18px rgba(232,194,106,0.5)' }
  }
  if (k === 'aura') {
    return { background: `conic-gradient(from 0deg, ${t.accentText}, ${t.accentBtn}, rgba(255,255,255,0.85), ${t.accentText})`, spin: true, glow: `0 0 22px ${t.accentText}66` }
  }
  return { background: `linear-gradient(140deg, ${t.accentText}, rgba(255,255,255,0.15))`, spin: false, glow: 'none' }
}

export const EDITOR_CSS = `
.pf-spin{animation:pf-spin 6s linear infinite}
@keyframes pf-spin{to{transform:rotate(360deg)}}
.pf-range{width:100%;accent-color:var(--pf-acc)}
.pf-sec[data-drag="1"]{opacity:.55}
@media (prefers-reduced-motion: reduce){.pf-spin{animation:none}}
${EFFECTS_CSS}`

export function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => {
      const s = String(r.result ?? '')
      resolve(s.slice(s.indexOf(',') + 1))
    }
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}

function selected(t: Theme, on: boolean): CSSProperties {
  return { border: `1px solid ${on ? t.ring : t.sep}`, background: on ? t.accentSoft : 'transparent' }
}

/** O que abre esta escolha (nível ou etiqueta), com cadeado enquanto está fechada. */
function Need({ x, locked, text }: { x: Unlockable; locked: boolean; text?: string }): JSX.Element {
  const t = useTheme()
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: t.sub }}>
      {locked && <IconLock size={11} />}{!locked && text ? text : x.tag || x.level > 1 ? needText(x) : 'Sempre'}
    </span>
  )
}

/** Escolha única em botões, duas por linha. */
function Choices<T extends string>({ label, value, options, onPick }: {
  label: string; value: T; options: { key: T; name: string; how?: string; style?: CSSProperties }[]; onPick: (v: T) => void
}): JSX.Element {
  const t = useTheme()
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={value === o.key} aria-label={o.name} onClick={() => onPick(o.key)}
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, minHeight: 40, padding: '6px 12px', borderRadius: rad(12), ...selected(t, value === o.key), color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
          <span style={{ fontSize: 13, fontWeight: 600, ...o.style }}>{o.name}</span>
          {o.how && <span style={{ fontSize: 11, color: t.sub }}>{o.how}</span>}
        </button>
      ))}
    </div>
  )
}

/** Emblemas já ganhos, para colar no banner: carregar cola ou tira. */
function StickerPicker({ data, custom, onCustom }: Pick<EditorProps, 'data' | 'custom' | 'onCustom'>): JSX.Element {
  const t = useTheme()
  const full = custom.stickers.length >= MAX_STICKERS
  const toggle = (key: string, i: number): void => onCustom({
    ...custom,
    stickers: custom.stickers.some((s) => s.key === key)
      ? custom.stickers.filter((s) => s.key !== key)
      // cada um nasce num sítio diferente, à direita, longe do nome
      : [...custom.stickers, { key, x: 40 + ((i * 13) % 48), y: i % 2 ? 34 : 60 }]
  })
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
      {EMBLEMS.map((e, i) => {
        const locked = e.level > data.level
        const on = custom.stickers.some((s) => s.key === e.key)
        const off = locked || (full && !on)
        return (
          <button key={e.key} type="button" aria-pressed={on} disabled={off} onClick={() => toggle(e.key, i)}
            aria-label={locked ? `Autocolante ${e.name}: abre no nível ${e.level}` : `Autocolante ${e.name}`} title={locked ? `${e.name} · nível ${e.level}` : e.name}
            style={{ aspectRatio: '1', padding: 0, border: 0, borderRadius: rad(12), background: 'none', cursor: off ? 'not-allowed' : 'pointer', boxShadow: on ? `0 0 0 3px ${t.ring}` : 'none' }}>
            <img src={emblemSrc(e.key)} alt="" style={{ width: '100%', height: '100%', borderRadius: rad(12), display: 'block', opacity: off ? 0.35 : 1, filter: locked ? 'grayscale(1)' : undefined }} />
          </button>
        )
      })}
    </div>
  )
}

function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <h3 style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: t.sub }}>{title}</h3>
        {hint && <span style={{ fontSize: 12, color: t.sub }}>{hint}</span>}
      </div>
      {children}
    </div>
  )
}

export function FileButton({ label, onFile, onImage = false, ariaLabel }: { label: string; onFile: (f: File) => void; onImage?: boolean; ariaLabel?: string }): JSX.Element {
  const t = useTheme()
  const look: CSSProperties = onImage
    ? { height: 30, padding: '0 12px', borderRadius: rad(999), border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(8,9,12,0.55)', color: '#FFFFFF', fontSize: 12 }
    : { height: 34, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, color: t.text, fontSize: 13 }
  return (
    <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600, cursor: 'pointer', ...look }}>
      <IconImage size={15} />{label}
      <input
        type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label={ariaLabel ?? label}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }}
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}
      />
    </label>
  )
}

function Slider({ label, value, min, max, unit, disabled = false, onChange }: {
  label: string; value: number; min: number; max: number; unit: string; disabled?: boolean; onChange: (v: number) => void
}): JSX.Element {
  const t = useTheme()
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: disabled ? t.sub : t.text, opacity: disabled ? 0.6 : 1 }}>
      <span style={{ display: 'flex', justifyContent: 'space-between' }}><span>{label}</span><span style={{ color: t.sub, fontVariantNumeric: 'tabular-nums' }}>{value}{unit}</span></span>
      <input type="range" className="pf-range" min={min} max={max} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

const TABS = [
  { key: 'aspeto', name: 'Aspeto' },
  { key: 'titulo', name: 'Título' },
  { key: 'etiquetas', name: 'Etiquetas' },
  { key: 'seccoes', name: 'Secções' }
] as const
export type EditorTab = (typeof TABS)[number]['key']

export interface EditorProps {
  data: ProfileView
  custom: ProfileCustom
  onCustom: (c: ProfileCustom) => void
  emblem: string | null
  tags: string[]
  onLook: (emblem: string | null, tags: string[]) => void
  /** guarda e mostra a mensagem de erro com o nome do que falhou */
  run: (p: Promise<void>, what: string) => void
  upload: (kind: MediaKind, f: File) => void
  /** tira a imagem própria (o fundo volta a "Arte do jogo") */
  removeMedia: (kind: MediaKind) => void
  /** arte do jogo favorito, para a amostra "Do jogo" */
  gameArt: string | null
  /** separador com que abre */
  startTab?: EditorTab
  onDone: () => void
}

/** Editor do perfil (v14): painel à direita, com o perfil à vista ao lado. */
export function ProfileEditor(p: EditorProps): JSX.Element {
  const t = useTheme()
  const [tab, setTab] = useState<EditorTab>(p.startTab ?? 'aspeto')
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const onTabKey = (e: React.KeyboardEvent, i: number): void => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const n = (i + d + TABS.length) % TABS.length
    setTab(TABS[n].key)
    tabs.current[n]?.focus()
  }
  return (
    <aside
      aria-label="Editor do perfil"
      style={{ flex: '0 0 360px', position: 'sticky', top: 0, alignSelf: 'flex-start', height: `calc(100vh - ${TITLE_BAR_HEIGHT}px)`, boxSizing: 'border-box', padding: '16px 16px 16px 0', display: 'flex' }}
    >
      <style>{EDITOR_CSS}</style>
      <section id="personalizar" aria-labelledby="pers-h" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', borderRadius: rad(20), overflow: 'hidden', ...glass(t), ['--pf-acc' as string]: t.accentText }}>
        <div style={{ padding: '18px 18px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h2 id="pers-h" style={{ margin: 0, fontSize: 16, fontWeight: 700, letterSpacing: '-0.01em' }}>Personalizar perfil</h2>
          <span style={{ fontSize: 12, color: t.sub }}>Vês cada mudança logo no perfil. O que estiver bloqueado abre com o nível ou com uma etiqueta.</span>
        </div>
        <div role="tablist" aria-label="Partes do perfil" style={{ position: 'relative', display: 'flex', gap: 4, margin: '0 18px', padding: 3, borderRadius: rad(12), background: t.dark ? 'rgba(0,0,0,0.25)' : 'rgba(20,26,40,0.07)' }}>
          <SlidingPill style={{ borderRadius: rad(8), background: t.accentBtn }} />
          {TABS.map((x, i) => {
            const on = tab === x.key
            return (
              <button
                key={x.key} ref={(el) => { tabs.current[i] = el }} type="button" role="tab" id={`pf-tab-${x.key}`} aria-selected={on} aria-controls="pf-tabpanel"
                tabIndex={on ? 0 : -1} onClick={() => setTab(x.key)} onKeyDown={(e) => onTabKey(e, i)}
                style={{ position: 'relative', flex: 1, height: 30, border: 0, borderRadius: rad(8), font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', background: 'transparent', color: on ? t.onAccent : t.sub }}
              >
                {x.name}
              </button>
            )
          })}
        </div>
        <div id="pf-tabpanel" role="tabpanel" aria-labelledby={`pf-tab-${tab}`} className="ag-scroll"
          style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 22 }}>
          {tab === 'aspeto' && <LookTab {...p} />}
          {tab === 'titulo' && <TitleTab {...p} />}
          {tab === 'etiquetas' && <TagsTab {...p} />}
          {tab === 'seccoes' && <SectionsTab {...p} />}
        </div>
        <div style={{ display: 'flex', gap: 8, padding: '12px 18px 16px', borderTop: `1px solid ${t.sep}` }}>
          <button type="button" onClick={() => p.onCustom({ ...DEFAULT_PROFILE_CUSTOM, song: p.custom.song, topFive: p.custom.topFive, shelf: p.custom.shelf })}
            title="Volta tudo o que está neste painel, menos o título e as etiquetas, ao de origem. A música, os meus cinco e a ordem da estante ficam"
            style={{ height: 36, padding: '0 14px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            Repor tudo
          </button>
          <button type="button" onClick={p.onDone}
            style={{ marginLeft: 'auto', height: 36, padding: '0 18px', borderRadius: rad(12), border: 0, background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
            Concluir
          </button>
        </div>
      </section>
    </aside>
  )
}

/* ───────────── Aspeto: cor, fundo, banner, foto, moldura ───────────── */

function LookTab({ data, custom, onCustom, run, upload, removeMedia, gameArt }: EditorProps): JSX.Element {
  const t = useTheme()
  const set = (patch: Partial<ProfileCustom>): void => onCustom({ ...custom, ...patch })
  const isHex = custom.accent.startsWith('#')
  const [preview, setPreview] = useState<{ kind: Entrance; n: number }>({ kind: 'nenhuma', n: 0 })
  const swatch = (on: boolean): CSSProperties => ({
    width: 34, height: 34, padding: 0, borderRadius: '50%', cursor: 'pointer', border: 0,
    boxShadow: on ? `0 0 0 2px ${t.bg}, 0 0 0 4px ${t.ring}` : `inset 0 0 0 1px ${t.edge}`
  })
  return (
    <>
      <Block title="Cor do perfil" hint="Botões, realces e a moldura da foto.">
        <div role="radiogroup" aria-label="Cor do perfil" style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" role="radio" aria-checked={custom.accent === 'jogo'} aria-label="Do jogo favorito" title="Do jogo favorito" onClick={() => set({ accent: 'jogo' })}
            style={{ ...swatch(custom.accent === 'jogo'), background: gameArt ? `center / cover no-repeat url(${JSON.stringify(gameArt)})` : 'conic-gradient(#8CA9FF, #F2A7D8, #E8C26A, #7EE0A8, #8CA9FF)' }} />
          {ACCENT_SWATCHES.map((s) => (
            <button key={s.key} type="button" role="radio" aria-checked={custom.accent === s.key} aria-label={s.name} title={s.name} onClick={() => set({ accent: s.key })}
              style={{ ...swatch(custom.accent === s.key), background: `linear-gradient(135deg, ${s.text} 0%, ${s.text} 50%, ${s.button} 50%, ${s.button} 100%)` }} />
          ))}
          <label title="Outra cor" style={{ ...swatch(isHex), position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: isHex ? custom.accent : 'transparent', color: t.sub, fontSize: 20, boxSizing: 'border-box', outline: isHex ? undefined : `1px dashed ${t.sep}` }}>
            {!isHex && <span aria-hidden="true">+</span>}
            <input type="color" aria-label="Outra cor" value={isHex ? custom.accent.toLowerCase() : '#8ca9ff'} onChange={(e) => set({ accent: e.target.value.toUpperCase() })}
              style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%', height: '100%' }} />
          </label>
        </div>
      </Block>

      <Block title="Cabeçalho">
        <Choices label="Cabeçalho" value={custom.header} options={HEADER_LAYOUTS} onPick={(header) => set({ header })} />
      </Block>

      <Block title="Cartões" hint="O material do cabeçalho e das secções.">
        <Choices label="Material dos cartões" value={custom.material} options={CARD_MATERIALS} onPick={(material) => set({ material })} />
      </Block>

      <Block title="Fundo da página" hint="A imagem por trás do perfil, desfocada.">
        <div role="radiogroup" aria-label="Fundo da página" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {PAGE_BACKGROUNDS.map((b) => {
            const on = custom.background === b.key
            const st: CSSProperties = { display: 'flex', alignItems: 'center', minHeight: 40, padding: '0 12px', borderRadius: rad(12), ...selected(t, on), color: t.text, font: 'inherit', fontSize: 13, textAlign: 'left', cursor: 'pointer', boxSizing: 'border-box' }
            if (b.key === 'imagem' && !data.backgroundUrl) {
              // ainda sem imagem: a opção abre logo a escolha do ficheiro
              return (
                <label key={b.key} style={{ ...st, position: 'relative', gap: 6 }}>
                  <IconImage size={14} />{b.name}
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label="Fundo da página: carregar imagem ou GIF"
                    onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload('fundo', f) }}
                    style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }} />
                </label>
              )
            }
            return <button key={b.key} type="button" role="radio" aria-checked={on} onClick={() => set({ background: b.key })} style={st}>{b.name}</button>
          })}
        </div>
        <Slider label="Desfoque" value={custom.blur} min={0} max={MAX_PAGE_BLUR} unit=" px" disabled={custom.background === 'liso'} onChange={(v) => set({ blur: v })} />
        {data.backgroundUrl && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <FileButton label="Trocar a minha imagem" ariaLabel="Fundo da página: trocar a imagem" onFile={(f) => upload('fundo', f)} />
            <button type="button" onClick={() => removeMedia('fundo')}
              style={{ height: 34, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>
              Remover a minha imagem
            </button>
          </div>
        )}
      </Block>

      <Block title="Banner" hint="PNG, JPG, WebP ou GIF animado, até 8 MB. Arrasta o banner para o enquadrar.">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {BANNER_PRESETS.map((b) => {
            const on = data.banner.kind === 'preset' && data.banner.key === b.key
            const src = bannerSrc(b.key)
            return (
              <button key={b.key} type="button" aria-pressed={on} onClick={() => run(api().setBannerPreset(b.key), 'o banner')}
                style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 5, borderRadius: rad(12), ...selected(t, on), color: t.text, font: 'inherit', cursor: 'pointer' }}>
                <span aria-hidden="true" style={{ display: 'block', width: '100%', height: 44, borderRadius: rad(8), background: src ? `center / cover no-repeat url(${src})` : BANNER_GRADIENTS[b.key] }} />
                <span style={{ fontSize: 12, padding: '0 2px 2px', textAlign: 'left' }}>{b.name}</span>
              </button>
            )
          })}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <FileButton label="Carregar imagem ou GIF" ariaLabel="Banner: carregar imagem ou GIF" onFile={(f) => upload('banner', f)} />
          {data.banner.kind === 'file' && (
            <button type="button" onClick={() => removeMedia('banner')}
              style={{ height: 34, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>
              Remover o meu banner
            </button>
          )}
        </div>
        <Slider label="Enquadrar" value={custom.bannerY} min={0} max={100} unit="%" onChange={(v) => set({ bannerY: v })} />
        <Slider label="Escurecer" value={custom.bannerDark} min={0} max={70} unit="%" onChange={(v) => set({ bannerDark: v })} />
      </Block>

      <Block title="Efeito do banner">
        <div role="radiogroup" aria-label="Efeito do banner" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {BANNER_EFFECTS.map((f) => {
            const locked = !isOpen(f, data.level, data.earnedTags)
            const on = custom.bannerFx === f.key
            return (
              <button key={f.key} type="button" role="radio" aria-checked={on} disabled={locked} aria-label={locked ? `${f.name}: abre com ${needText(f)}` : f.name} onClick={() => set({ bannerFx: f.key })}
                style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '8px 12px', borderRadius: rad(12), ...selected(t, on), color: locked ? t.sub : t.text, font: 'inherit', textAlign: 'left', cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.6 : 1 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{f.name}</span>
                <Need x={f} locked={locked} />
              </button>
            )
          })}
        </div>
      </Block>

      <Block title="Autocolantes" hint={`Os emblemas que já ganhaste, até ${MAX_STICKERS}. Depois arrasta-os no banner, ou usa as setas.`}>
        <StickerPicker data={data} custom={custom} onCustom={onCustom} />
      </Block>

      <Block title="Entrada" hint="O que os amigos veem ao abrir o teu perfil. Carrega outra vez para repetir.">
        <Choices label="Entrada" value={custom.entrance} options={ENTRANCES} onPick={(entrance) => { set({ entrance }); setPreview((p) => ({ kind: entrance, n: p.n + 1 })) }} />
        <EntranceFx key={preview.n} kind={preview.kind} />
      </Block>

      <Block title="Foto">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" aria-pressed={!data.customAvatarUrl} onClick={() => removeMedia('avatar')}
            style={{ height: 34, padding: '0 12px', borderRadius: rad(12), ...selected(t, !data.customAvatarUrl), color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>
            Foto da Steam
          </button>
          <FileButton label="Carregar imagem ou GIF" ariaLabel="Foto: carregar imagem ou GIF" onFile={(f) => upload('avatar', f)} />
        </div>
      </Block>

      <Block title="Moldura da foto">
        <div role="radiogroup" aria-label="Moldura da foto" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {AVATAR_FRAMES.map((f) => {
            const locked = !isOpen(f, data.level, data.earnedTags)
            const on = custom.frame === f.key
            const look = frameLook(f.key, t, Math.max(data.level, f.level))
            const metal = f.key === 'metal' ? levelMetal(data.level) : null
            return (
              <button
                key={f.key} type="button" role="radio" aria-checked={on} disabled={locked}
                aria-label={locked ? (f.tag ? `${f.name}: abre com ${needText(f)}` : `${f.name}: abre no nível ${f.level}`) : f.name}
                onClick={() => set({ frame: f.key })}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: rad(12), ...selected(t, on), color: locked ? t.sub : t.text, font: 'inherit', textAlign: 'left', cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.55 : 1 }}
              >
                <span aria-hidden="true" style={{ position: 'relative', width: 34, height: 34, flex: '0 0 34px', borderRadius: '50%', boxShadow: look.glow, border: f.key === 'nenhuma' ? `1px dashed ${t.sep}` : 0, boxSizing: 'border-box' }}>
                  <FrameRing frame={f.key} look={look} size={34} />
                  <span style={{ position: 'absolute', inset: 4, borderRadius: '50%', background: t.dark ? '#2A2E38' : '#C9CED8' }} />
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{f.name}</span>
                  <Need x={f} locked={locked} text={metal ?? undefined} />
                </span>
              </button>
            )
          })}
        </div>
      </Block>
    </>
  )
}

/* ───────────── Título: nome, título, efeito, emblema ───────────── */

function TitleTab({ data, custom, onCustom, emblem, tags, onLook, run }: EditorProps): JSX.Element {
  const t = useTheme()
  const [name, setName] = useState(custom.displayName)
  useEffect(() => setName(custom.displayName), [custom.displayName])
  const [own, setOwn] = useState(data.titleCustom && data.title ? data.title : '')
  const shownTitle = data.title ?? ''
  const saveName = (): void => { if (name.trim() !== custom.displayName) onCustom({ ...custom, displayName: name.trim() }) }
  const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, padding: '0 10px', borderRadius: rad(12), font: 'inherit', fontSize: 13, textAlign: 'left' }
  return (
    <>
      <Block title="Nome a mostrar" hint={`Vazio: usa o nome da Steam${data.steamName ? ` (${data.steamName})` : ''}.`}>
        <input
          type="text" aria-label="Nome a mostrar" maxLength={MAX_DISPLAY_NAME} value={name} placeholder={data.steamName ?? 'Jogador'}
          onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => { if (e.key === 'Enter') saveName() }}
          style={{ height: 38, boxSizing: 'border-box', padding: '0 12px', borderRadius: rad(12), border: `1px solid ${custom.displayName ? t.ring : t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14 }}
        />
      </Block>

      <Block title="Letra do nome">
        <Choices label="Letra do nome" value={custom.nameFont} options={NAME_FONTS.map((f) => ({ ...f, style: { ...NAME_STYLE[f.key], fontSize: 16, fontSynthesis: 'none' } }))} onPick={(nameFont) => onCustom({ ...custom, nameFont })} />
      </Block>

      <Block title="Título" hint="Um título novo a cada 10 níveis, ou escreve o teu.">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button type="button" aria-pressed={shownTitle === ''} onClick={() => run(api().setTitle(null), 'o título')}
            style={{ ...row, ...selected(t, shownTitle === ''), color: t.text, cursor: 'pointer' }}>
            Sem título
          </button>
          {LEVEL_MILESTONES.map((m) => {
            const locked = m.level > data.level
            const on = !data.titleCustom && shownTitle === m.title
            return (
              <button
                key={m.level} type="button" disabled={locked} aria-pressed={on}
                aria-label={locked ? `${m.title}: abre no nível ${m.level}` : `Usar o título ${m.title}`}
                onClick={() => run(api().setTitle(m.title), 'o título')}
                style={{ ...row, ...selected(t, on), color: locked ? t.sub : t.text, cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.55 : 1 }}
              >
                {m.medal
                  ? <img src={medalSrc(m.medal)} alt="" width={24} height={24} style={{ display: 'block', filter: locked ? 'grayscale(1)' : undefined, opacity: locked ? 0.6 : 1 }} />
                  : <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: '50%', border: `1px dashed ${t.sep}`, boxSizing: 'border-box' }} />}
                <span style={{ flex: 1 }}>{m.title}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: t.sub }}>{locked && <IconLock size={11} />}Nível {m.level}</span>
              </button>
            )
          })}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (own.trim()) run(api().setTitle(own.trim(), true), 'o título') }} style={{ display: 'flex', gap: 8 }}>
          <input
            type="text" aria-label="O meu título" maxLength={MAX_CUSTOM_TITLE} value={own} onChange={(e) => setOwn(e.target.value)} placeholder="O meu título, ex.: Rei dos Souls"
            style={{ flex: 1, minWidth: 0, height: 38, boxSizing: 'border-box', padding: '0 12px', borderRadius: rad(12), border: `1px solid ${data.titleCustom ? t.ring : t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 }}
          />
          <button type="submit" disabled={!own.trim()}
            style={{ height: 38, padding: '0 14px', borderRadius: rad(12), border: 0, background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: own.trim() ? 'pointer' : 'not-allowed', opacity: own.trim() ? 1 : 0.6 }}>
            Usar este
          </button>
        </form>
      </Block>

      <Block title="Efeito do título">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {TITLE_EFFECTS.map((e) => {
            const locked = !isOpen(e, data.level, data.earnedTags)
            const on = data.titleEffect === e.key
            return (
              <button
                key={e.key} type="button" disabled={locked} aria-pressed={on}
                aria-label={locked ? (e.tag ? `Efeito ${e.name}: abre com ${needText(e)}` : `Efeito ${e.name}: abre no nível ${e.level}`) : `Usar o efeito ${e.name}`}
                onClick={() => run(api().setTitleEffect(e.key), 'o efeito')}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, padding: '10px 12px', borderRadius: rad(12), ...selected(t, on), color: t.text, font: 'inherit', textAlign: 'left', cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.6 : 1 }}
              >
                <TitleText text={e.name} effect={e.key} size={15} />
                <Need x={e} locked={locked} />
              </button>
            )
          })}
        </div>
      </Block>

      <Block title="Emblema" hint="Fica no canto da foto.">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
          {EMBLEMS.map((e) => {
            const locked = e.level > data.level
            const on = emblem === e.key
            return (
              <button
                key={e.key} type="button" className={locked ? undefined : 'ag-pop'} disabled={locked} aria-pressed={on}
                aria-label={locked ? `${e.name}: abre no nível ${e.level}` : `Usar ${e.name} como emblema`} title={locked ? `${e.name} · nível ${e.level}` : e.name}
                onClick={() => onLook(on ? null : e.key, tags)}
                style={{ position: 'relative', width: '100%', aspectRatio: '1', padding: 0, border: 0, borderRadius: rad(12), background: 'none', cursor: locked ? 'not-allowed' : 'pointer', boxShadow: on ? `0 0 0 3px ${t.ring}` : 'none' }}
              >
                <img src={emblemSrc(e.key)} alt="" style={{ width: '100%', height: '100%', borderRadius: rad(12), display: 'block', opacity: locked ? 0.4 : 1, filter: locked ? 'grayscale(1)' : undefined }} />
                {locked && <span aria-hidden="true" style={{ position: 'absolute', right: -3, bottom: -3, width: 18, height: 18, borderRadius: '50%', background: 'rgba(20,20,28,0.75)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconLock size={10} /></span>}
              </button>
            )
          })}
        </div>
      </Block>
    </>
  )
}

/* ───────────── Etiquetas: as do nível e as que se ganham a jogar ───────────── */

function TagsTab({ data, emblem, tags, onLook }: EditorProps): JSX.Element {
  const t = useTheme()
  const toggleTag = (k: string): void => {
    // com as três escolhidas, a nova entra e sai a mais antiga
    onLook(emblem, tags.includes(k) ? tags.filter((x) => x !== k) : [...tags, k].slice(-MAX_TAGS))
  }
  const row = (g: EarnedTag): JSX.Element => {
    const earned = data.earnedTags.includes(g.key)
    const hidden = !earned && g.group === 'secretas'
    const on = tags.includes(g.key)
    const now = data.tagProgress[g.key] ?? 0
    const left = `${fmtNum(now)} de ${fmtNum(g.target)}`
    return (
      <button
        key={g.key} type="button" role="checkbox" aria-checked={on} disabled={!earned}
        aria-label={hidden ? 'Etiqueta secreta, por descobrir' : earned ? g.name : `${g.name}: ${g.how}, ${left}`}
        onClick={() => toggleTag(g.key)}
        style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '8px 10px', borderRadius: rad(12), ...selected(t, on), color: t.text, font: 'inherit', textAlign: 'left', cursor: earned ? 'pointer' : 'not-allowed' }}
      >
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%' }}>
          {hidden
            ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 24, padding: '0 10px', borderRadius: rad(999), boxSizing: 'border-box', border: `1px dashed ${t.sep}`, fontSize: 12, fontWeight: 600, color: t.sub }}><IconLock size={11} />Secreta</span>
            : <span style={{ opacity: earned ? 1 : 0.55, filter: earned ? undefined : 'grayscale(0.7)' }}><Tag k={g.key} still={!earned} /></span>}
          {!hidden && <span style={{ fontSize: 11, color: earned ? t.green : t.sub, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{earned ? 'Ganha' : left}</span>}
        </span>
        <span style={{ fontSize: 12, lineHeight: 1.35, color: t.sub }}>{hidden ? 'Descobre-se a jogar.' : g.how}</span>
      </button>
    )
  }
  return (
    <>
      <p style={{ margin: 0, fontSize: 12, color: t.sub }}>{tags.length} de {MAX_TAGS} no perfil · {data.earnedTags.length} de {EARNED_TAGS.length} ganhas a jogar</p>
      {TAG_GROUPS.map((group) => (
        <Block key={group.key} title={group.name}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{EARNED_TAGS.filter((g) => g.group === group.key).map(row)}</div>
        </Block>
      ))}
      <Block title="Com o nível">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {TAGS.map((g) => {
            const locked = g.level > data.level
            const on = tags.includes(g.key)
            return (
              <button
                key={g.key} type="button" role="checkbox" aria-checked={on} disabled={locked}
                aria-label={locked ? `${g.name}: abre no nível ${g.level}` : g.name}
                onClick={() => toggleTag(g.key)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: 4, borderRadius: rad(999), border: 0, background: on ? t.accentSoft : 'transparent', boxShadow: on ? `inset 0 0 0 1px ${t.ring}` : 'none', cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.45 : 1, filter: locked ? 'grayscale(0.8)' : undefined, font: 'inherit', color: t.sub, fontSize: 11 }}
              >
                <Tag k={g.key} />{locked && <span style={{ paddingRight: 6 }}>Nv. {g.level}</span>}
              </button>
            )
          })}
        </div>
      </Block>
    </>
  )
}

/* ───────────── Secções: mostrar, esconder e ordenar ───────────── */

function SectionsTab({ custom, onCustom }: EditorProps): JSX.Element {
  const t = useTheme()
  const [drag, setDrag] = useState<SectionKey | null>(null)
  const name = (k: SectionKey): string => PROFILE_SECTIONS.find((s) => s.key === k)?.name ?? k
  const move = (k: SectionKey, to: number): void => {
    const from = custom.order.indexOf(k)
    if (from < 0 || to < 0 || to >= custom.order.length || from === to) return
    const order = [...custom.order]
    order.splice(from, 1)
    order.splice(to, 0, k)
    onCustom({ ...custom, order })
  }
  const toggle = (k: SectionKey): void =>
    onCustom({ ...custom, hidden: custom.hidden.includes(k) ? custom.hidden.filter((x) => x !== k) : [...custom.hidden, k] })
  const small: CSSProperties = { width: 30, height: 30, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, border: `1px solid ${t.sep}`, borderRadius: rad(8), background: 'transparent', color: t.text, cursor: 'pointer', font: 'inherit' }
  return (
    <Block title="Secções do perfil" hint="Arrasta pela pega ou usa as setas. Duas secções pequenas seguidas ficam lado a lado. A música, os cinco e a ordem da estante escolhem-se na própria secção.">
      <ol aria-label="Ordem das secções" onPointerUp={() => setDrag(null)} onPointerLeave={() => setDrag(null)}
        style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6, userSelect: drag ? 'none' : undefined }}>
        {custom.order.map((k, i) => {
          const shown = !custom.hidden.includes(k)
          return (
            <li key={k} className="pf-sec" data-drag={drag === k ? '1' : undefined}
              onPointerEnter={() => { if (drag && drag !== k) move(drag, i) }}
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.fill, opacity: shown ? 1 : 0.6 }}>
              <span aria-hidden="true" title="Arrastar" onPointerDown={(e) => { e.preventDefault(); setDrag(k) }}
                style={{ cursor: drag === k ? 'grabbing' : 'grab', color: t.sub, padding: '0 4px', fontSize: 16, lineHeight: 1, touchAction: 'none' }}>⋮⋮</span>
              <span style={{ flex: 1, fontSize: 13, fontWeight: 600, textDecoration: shown ? 'none' : 'line-through' }}>{name(k)}</span>
              <button type="button" aria-label={`Subir ${name(k)}`} disabled={i === 0} onClick={() => move(k, i - 1)} style={{ ...small, opacity: i === 0 ? 0.35 : 1 }}>↑</button>
              <button type="button" aria-label={`Descer ${name(k)}`} disabled={i === custom.order.length - 1} onClick={() => move(k, i + 1)} style={{ ...small, opacity: i === custom.order.length - 1 ? 0.35 : 1 }}>↓</button>
              <button type="button" aria-pressed={shown} aria-label={`Mostrar ${name(k)}`} title={shown ? 'Esconder' : 'Mostrar'} onClick={() => toggle(k)}
                style={{ ...small, color: shown ? t.accentText : t.sub }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
                  {!shown && <path d="M3 3l18 18" />}
                </svg>
              </button>
            </li>
          )
        })}
      </ol>
      <button type="button" onClick={() => onCustom({ ...custom, order: [...DEFAULT_PROFILE_CUSTOM.order], hidden: OPT_IN_SECTIONS.filter((k) => custom.hidden.includes(k)) })}
        style={{ alignSelf: 'flex-start', height: 34, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>
        Repor a ordem original
      </button>
    </Block>
  )
}
