import { PetPicker } from './PetPicker'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { MediaKind, ProfilePageView, ProfileView } from '../../../shared/api'
import {
  ACCENT_SWATCHES, AVATAR_FRAMES, artFrameOf, BANNER_EDGES, CARD_CORNERS, CARD_MATERIALS, DEFAULT_PROFILE_CUSTOM, HEADER_LAYOUTS, MAX_BANNER_HEIGHT, MAX_DISPLAY_NAME, MAX_PAGE_BLUR,
  MAX_STICKER, MAX_STICKERS, MIN_BANNER_HEIGHT, MIN_STICKER, NAME_FONTS, STICKER_SIZE, OPT_IN_SECTIONS, PAGE_BACKGROUNDS, PROFILE_SECTIONS,
  type AvatarFrame, type ProfileCustom, type SectionKey
} from '../../../shared/profileCustom'
import { NO_SCENE } from '../../../shared/cosmetics'
import { BANNER_PRESETS, EMBLEMS, LEVEL_MILESTONES, MAX_CUSTOM_TITLE, MAX_TAGS, STICKER_ART, TAGS, TITLE_EFFECTS, TITLE_IDEAS, stickerName } from '../../../shared/profileLook'
import { EARNED_TAGS, TAG_FX, TAG_GROUPS, isOpen, needText, type EarnedTag, type Unlockable } from '../../../shared/profileTags'
import { stickerSrc } from '../cosmeticArt'
import { api } from '../data'
import { fmtNum } from '../format'
import { glass, rad } from '../glass'
import { Avatar, Tag, TitleText, bannerSrc, emblemSrc, medalSrc, tagName } from '../look'
import { BANNER_GRADIENTS, frameLook, levelMetal } from '../profileFrames'
import { useTheme, type Theme } from '../theme'
import { FrameSample } from './ArtFrame'
import { IconImage, IconLock } from './Icons'
import { Slider as SlidingPill } from './motion'
import { EFFECTS_CSS, FrameRing } from './ProfileEffects'
import type { BlockEditing } from '../blocos/editing'
import { LayoutMenu } from './editor/LayoutMenu'
import { ArtTab, CardTab, Sample, Toggle } from './ProfileArtEditor'
import { NAME_STYLE, materialTheme } from './ProfileHead'
import { TITLE_BAR_HEIGHT } from './TitleBar'

export { BANNER_GRADIENTS, frameLook, levelMetal } from '../profileFrames'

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

export function selected(t: Theme, on: boolean): CSSProperties {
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
export function Choices<T extends string>({ label, caption, value, options, onPick }: {
  label: string; /** o nome da escolha à vista, quando está no meio de outras */ caption?: string; value: T; options: { key: T; name: string; how?: string; style?: CSSProperties }[]; onPick: (v: T) => void
}): JSX.Element {
  const t = useTheme()
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
      {caption && <span aria-hidden="true" style={{ gridColumn: '1 / -1', fontSize: 13, color: t.text }}>{caption}</span>}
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

/** Os desenhos e os emblemas já ganhos: carregar cola ou tira; o escolhido muda de tamanho e roda. */
function StickerPicker({ data, custom, onCustom, sticker, onSticker }: Pick<EditorProps, 'data' | 'custom' | 'onCustom' | 'sticker' | 'onSticker'>): JSX.Element {
  const t = useTheme()
  const full = custom.stickers.length >= MAX_STICKERS
  const now = custom.stickers.find((s) => s.key === sticker)
  const put = (stickers: ProfileCustom['stickers']): void => onCustom({ ...custom, stickers })
  const remove = (key: string): void => { if (sticker === key) onSticker(null); put(custom.stickers.filter((s) => s.key !== key)) }
  const toggle = (key: string): void => {
    if (custom.stickers.some((s) => s.key === key)) { remove(key); return }
    // cada um nasce num sítio diferente, à direita, longe do nome
    const n = custom.stickers.length
    onSticker(key)
    put([...custom.stickers, { key, x: 56 + ((n * 13) % 38), y: [28, 62, 44][n % 3], size: STICKER_SIZE, turn: 0 }])
  }
  const change = (patch: { size?: number; turn?: number }): void => put(custom.stickers.map((s) => (s.key === sticker ? { ...s, ...patch } : s)))
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
        {[...STICKER_ART.map((s) => ({ ...s, level: 1 })), ...EMBLEMS].map((e) => {
          const locked = e.level > data.level
          const on = custom.stickers.some((s) => s.key === e.key)
          const off = locked || (full && !on)
          return (
            <button key={e.key} type="button" aria-pressed={on} disabled={off} onClick={() => toggle(e.key)}
              aria-label={locked ? `Autocolante ${e.name}: abre no nível ${e.level}` : `Autocolante ${e.name}`} title={locked ? `${e.name} · nível ${e.level}` : e.name}
              style={{ aspectRatio: '1', padding: 3, boxSizing: 'border-box', borderRadius: rad(12), ...selected(t, on), cursor: off ? 'not-allowed' : 'pointer' }}>
              <img src={stickerSrc(e.key)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', opacity: off ? 0.35 : 1, filter: locked ? 'grayscale(1)' : undefined }} />
            </button>
          )
        })}
      </div>
      {now ? (
        <>
          <span style={{ fontSize: 13, fontWeight: 600 }}>{stickerName(now.key)}</span>
          <Slider label="Tamanho" value={now.size} min={MIN_STICKER} max={MAX_STICKER} unit=" px" onChange={(size) => change({ size })} />
          <Slider label="Rotação" value={now.turn} min={-180} max={180} unit="°" onChange={(turn) => change({ turn })} />
          <button type="button" onClick={() => remove(now.key)}
            style={{ alignSelf: 'flex-start', height: 34, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>Tirar este</button>
        </>
      ) : custom.stickers.length > 0 && <span style={{ fontSize: 12, color: t.sub }}>Toca num autocolante do cabeçalho para lhe mudar o tamanho e rodar.</span>}
    </>
  )
}

export function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }): JSX.Element {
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

export function Slider({ label, value, min, max, unit, disabled = false, onChange }: {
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
  { key: 'arte', name: 'Arte' },
  { key: 'cartao', name: 'Cartão' },
  { key: 'aspeto', name: 'Aspeto' },
  { key: 'titulo', name: 'Título' },
  { key: 'etiquetas', name: 'Etiquetas' },
  { key: 'seccoes', name: 'Disposição' }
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
  /** guarda o cartão Novo, primeiro as imagens dele; falha com a mensagem do que correu mal */
  saveCard: (images: { kind: MediaKind; base64: string }[], next: ProfileCustom) => Promise<void>
  /** as secções do perfil, para a amostra do cartão */
  page: ProfilePageView | null
  /** arte do jogo favorito, para a amostra "Do jogo" */
  gameArt: string | null
  /** separador com que abre */
  startTab?: EditorTab
  /** o autocolante escolhido, aqui ou no cabeçalho */
  sticker: string | null
  onSticker: (key: string | null) => void
  /** a montagem do perfil por blocos */
  blocks: BlockEditing
  onDone: () => void
}

/** Editor do perfil (v14): painel à direita, com o perfil à vista ao lado. */
export function ProfileEditor(p: EditorProps): JSX.Element {
  const t = useTheme()
  const [tab, setTab] = useState<EditorTab>(p.startTab ?? 'arte')
  // tocar num bloco do perfil abre o painel dele
  const block = p.blocks.selected
  useEffect(() => { if (block !== null) setTab('seccoes') }, [block])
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
                style={{ position: 'relative', flex: '1 1 auto', height: 30, padding: '0 4px', border: 0, borderRadius: rad(8), font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer', background: 'transparent', color: on ? t.onAccent : t.sub }}
              >
                {x.name}
              </button>
            )
          })}
        </div>
        <div id="pf-tabpanel" role="tabpanel" aria-labelledby={`pf-tab-${tab}`} className="ag-scroll"
          style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 22 }}>
          {tab === 'arte' && <ArtTab {...p} />}
          {tab === 'cartao' && <CardTab {...p} />}
          {tab === 'aspeto' && <LookTab {...p} />}
          {tab === 'titulo' && <TitleTab {...p} />}
          {tab === 'etiquetas' && <TagsTab {...p} />}
          {tab === 'seccoes' && <LayoutMenu {...p} sections={<SectionsTab {...p} />} />}
        </div>
        <div style={{ display: 'flex', gap: 8, padding: '12px 18px 16px', borderTop: `1px solid ${t.sep}` }}>
          <button type="button" onClick={() => p.onCustom({ ...DEFAULT_PROFILE_CUSTOM, cardFree: p.custom.cardFree, song: p.custom.song, topFive: p.custom.topFive, shelf: p.custom.shelf, blocks: p.custom.blocks })}
            title="Volta tudo o que está neste painel, menos o título e as etiquetas, ao de origem. A música, os meus cinco, a ordem da estante, o cartão Novo e os teus blocos (para quando os voltares a escolher) ficam"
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

function LookTab({ data, custom, onCustom, run, upload, removeMedia, gameArt, sticker, onSticker }: EditorProps): JSX.Element {
  const t = useTheme()
  const set = (patch: Partial<ProfileCustom>): void => onCustom({ ...custom, ...patch })
  const isHex = custom.accent.startsWith('#')
  const fades = custom.header === 'cinema' || custom.header === 'faixa'
  /** escolher um banner destes tira o desenhado, que ficava por cima */
  const pickPlain = (then: () => void): void => {
    if (custom.scene !== NO_SCENE) set({ scene: NO_SCENE })
    then()
  }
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

      <PetPicker pets={data.pets} custom={custom} onCustom={onCustom} />

      <Block title="Cabeçalho">
        <Choices label="Cabeçalho" value={custom.header} options={HEADER_LAYOUTS} onPick={(header) => set({ header })} />
        <Slider label="Altura do banner" value={custom.bannerHeight} min={MIN_BANNER_HEIGHT} max={MAX_BANNER_HEIGHT} unit=" px" onChange={(bannerHeight) => set({ bannerHeight })} />
        <Toggle label="Medalhas de nível" on={custom.medals} onChange={(medals) => set({ medals })} />
      </Block>

      <Block title="Como o banner acaba" hint={fades ? 'Neste cabeçalho o banner já se desfaz sozinho.' : undefined}>
        {!fades && <Choices label="Como o banner acaba" value={custom.bannerEdge} options={BANNER_EDGES} onPick={(bannerEdge) => set({ bannerEdge })} />}
      </Block>

      <Block title="Cartões" hint="O material do cabeçalho e das secções.">
        <div role="radiogroup" aria-label="Material dos cartões" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          {CARD_MATERIALS.map((m) => {
            const look = materialTheme(t, m.key)
            return (
              <Sample key={m.key} name={m.name} on={custom.material === m.key} height={48} onClick={() => set({ material: m.key })}>
                <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'inherit', background: look.glass, border: `1px solid ${look.edge}`, boxSizing: 'border-box', color: look.text, fontSize: 15, fontWeight: 700 }}>Aa</span>
              </Sample>
            )
          })}
        </div>
        <Choices label="Cantos dos cartões" caption="Cantos" value={custom.corner} options={CARD_CORNERS} onPick={(corner) => set({ corner })} />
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

      <Block title="Banner" hint={custom.scene === NO_SCENE ? 'PNG, JPG, WebP ou GIF animado, até 8 MB. Arrasta o banner para o enquadrar.' : 'Tens um banner desenhado (separador Arte). Escolher um destes tira-o.'}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {BANNER_PRESETS.map((b) => {
            const on = custom.scene === NO_SCENE && data.banner.kind === 'preset' && data.banner.key === b.key
            const src = bannerSrc(b.key)
            return (
              <button key={b.key} type="button" aria-pressed={on} onClick={() => pickPlain(() => run(api().setBannerPreset(b.key), 'o banner'))}
                style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 5, borderRadius: rad(12), ...selected(t, on), color: t.text, font: 'inherit', cursor: 'pointer' }}>
                <span aria-hidden="true" style={{ display: 'block', width: '100%', height: 44, borderRadius: rad(8), background: src ? `center / cover no-repeat url(${src})` : BANNER_GRADIENTS[b.key] }} />
                <span style={{ fontSize: 12, padding: '0 2px 2px', textAlign: 'left' }}>{b.name}</span>
              </button>
            )
          })}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <FileButton label="Carregar imagem ou GIF" ariaLabel="Banner: carregar imagem ou GIF" onFile={(f) => pickPlain(() => upload('banner', f))} />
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

      <Block title="Autocolantes" hint={`Cola até ${MAX_STICKERS}. Depois arrasta-os por todo o cabeçalho, ou usa as setas.`}>
        <StickerPicker data={data} custom={custom} onCustom={onCustom} sticker={sticker} onSticker={onSticker} />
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
            const art = artFrameOf(f.key)
            return (
              <button
                key={f.key} type="button" role="radio" aria-checked={on} disabled={locked}
                aria-label={locked ? (f.tag ? `${f.name}: abre com ${needText(f)}` : `${f.name}: abre no nível ${f.level}`) : f.name}
                onClick={() => set({ frame: f.key })}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: rad(12), ...selected(t, on), color: locked ? t.sub : t.text, font: 'inherit', textAlign: 'left', cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.55 : 1 }}
              >
                <span aria-hidden="true" style={{ position: 'relative', width: 34, height: 34, flex: '0 0 34px', borderRadius: '50%', boxShadow: look.glow, border: f.key === 'nenhuma' ? `1px dashed ${t.sep}` : 0, boxSizing: 'border-box' }}>
                  {art ? <FrameSample kind="foto" frame={art} height={34} /> : <FrameRing frame={f.key} look={look} size={34} />}
                  {!art && <span style={{ position: 'absolute', inset: 4, borderRadius: '50%', background: t.dark ? '#2A2E38' : '#C9CED8' }} />}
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
  const [ideas, setIdeas] = useState(0)
  const chip: CSSProperties = { height: 28, padding: '0 12px', borderRadius: rad(999), color: t.text, font: 'inherit', fontSize: 12, cursor: 'pointer' }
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

      <Block title="Sugestões" hint="Não pedem nível: um toque põe-no no perfil.">
        <div role="group" aria-label="Tipo de título" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {TITLE_IDEAS.map((g, i) => <button key={g.name} type="button" aria-pressed={ideas === i} onClick={() => setIdeas(i)} style={{ ...chip, ...selected(t, ideas === i), fontWeight: 600 }}>{g.name}</button>)}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {TITLE_IDEAS[ideas].titles.map((x) => {
            const on = data.titleCustom && shownTitle === x
            return <button key={x} type="button" aria-pressed={on} aria-label={`Usar o título ${x}`} onClick={() => { setOwn(x); run(api().setTitle(x, true), 'o título') }} style={{ ...chip, height: 32, ...selected(t, on), background: on ? t.accentSoft : t.fill }}>{x}</button>
          })}
        </div>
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
          {EMBLEMS.map((e) => {
            const locked = e.level > data.level
            const on = emblem === e.key
            return (
              <button
                key={e.key} type="button" className={locked ? undefined : 'ag-pop'} disabled={locked} aria-pressed={on}
                aria-label={locked ? `${e.name}: abre no nível ${e.level}` : `Usar ${e.name} como emblema`} title={locked ? `${e.name} · nível ${e.level}` : e.name}
                onClick={() => onLook(on ? null : e.key, tags)}
                style={{ position: 'relative', width: '100%', aspectRatio: '1', padding: 4, boxSizing: 'border-box', borderRadius: rad(12), ...selected(t, on), cursor: locked ? 'not-allowed' : 'pointer' }}
              >
                <img src={emblemSrc(e.key)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', opacity: locked ? 0.4 : 1, filter: locked ? 'grayscale(1)' : undefined }} />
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

/** O efeito de cada etiqueta que está no perfil, uma de cada vez. */
function TagEffects({ data, custom, onCustom, tags }: Pick<EditorProps, 'data' | 'custom' | 'onCustom' | 'tags'>): JSX.Element {
  const t = useTheme()
  const [picked, setPicked] = useState(tags[0])
  const k = tags.includes(picked) ? picked : tags[tags.length - 1]
  const now = custom.tagFx[k] ?? 'liso'
  const pick = (fx: (typeof TAG_FX)[number]['key']): void => {
    const { [k]: _old, ...others } = custom.tagFx
    onCustom({ ...custom, tagFx: fx === 'liso' ? others : { ...others, [k]: fx } })
  }
  return (
    <Block title="Efeito" hint="Cada etiqueta do teu perfil pode ter o seu.">
      {tags.length > 1 && (
        <div role="group" aria-label="Etiqueta a mudar" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {tags.map((x) => (
            <button key={x} type="button" aria-pressed={x === k} aria-label={`Mudar o efeito de ${tagName(x)}`} onClick={() => setPicked(x)}
              style={{ height: 28, padding: '0 12px', borderRadius: rad(999), ...selected(t, x === k), color: t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>{tagName(x)}</button>
          ))}
        </div>
      )}
      <div role="radiogroup" aria-label={`Efeito da etiqueta ${tagName(k)}`} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {TAG_FX.map((f) => {
          const locked = !isOpen(f, data.level, data.earnedTags)
          return (
            <button key={f.key} type="button" role="radio" aria-checked={now === f.key} disabled={locked} aria-label={locked ? `${f.name}: abre com ${needText(f)}` : f.name} onClick={() => pick(f.key)}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, minWidth: 0, padding: '12px 12px 8px', borderRadius: rad(12), ...selected(t, now === f.key), color: t.text, font: 'inherit', textAlign: 'left', cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.6 : 1 }}>
              <span aria-hidden="true" style={{ maxWidth: '100%' }}><Tag k={k} fx={f.key} still={locked} /></span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 12, fontWeight: 600 }}>{f.name}</span>
                {f.tag && <Need x={f} locked={locked} />}
              </span>
            </button>
          )
        })}
      </div>
    </Block>
  )
}

function TagsTab({ data, custom, onCustom, emblem, tags, onLook }: EditorProps): JSX.Element {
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
      {tags.length > 0 && <TagEffects data={data} custom={custom} onCustom={onCustom} tags={tags} />}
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
