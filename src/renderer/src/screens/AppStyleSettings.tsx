import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Appearance, ColorsChoice, LayoutChoice, LookChoice, ModeChoice, PlatformLabelChoice } from '../../../shared/api'
import {
  ACCENTS, ACCENT_NAMES, APP_ICONS, BACKDROPS, BORDERS, COMPLETE_STYLES, CORNERS, DIMS, FONTS, HOME_PIECES, MENUS, MY_THEMES_MAX, MY_THEME_NAME_MAX, OPTIONS, PALETTE_NAMES, SOFTS, WALLPAPERS,
  activePalette, activeSkin, applyTheme, applyThemeCode, isConsole, isPalco, isScene, isWallpaper, optsOf, skinTint, styleOf, themeCode, type AppStyle, type HomePiece, type MenuKey, type MyTheme, type PaletteKey, type PalcoKey
} from '../../../shared/appStyle'
import { LIBRARY_VIEWS } from '../../../shared/libraryView'
import { DARK_TONES, LIGHT_TONES, darkTone, lightTone, type Tone } from '../../../shared/tones'
import { FONT_STACKS, appIconUrl } from '../appStyle'
import { Backdrop, sceneUrl } from '../components/Backdrop'
import { MiniApp } from '../components/MiniApp'
import { Boot } from '../consolas/Boot'
import { PlatformLabel, PlatformLabelContext } from '../components/PlatformLabel'
import { Dropdown, Row, Rows, Switch, rowButton } from '../components/SettingRows'
import { isLowMenu, isRightMenu, isTopMenu } from '../components/SkinMenu'
import { useWallpaper, wallpaperMini } from '../components/Wallpaper'
import { Chips, SectionTitle, Segmented } from '../components/ui'
import { GENERAL_ONLY, api, useData } from '../data'
import { pane, rad } from '../glass'
import { readLibraryView, saveLibraryView } from '../libraryViewPref'
import { borderUrl } from '../skins'
import { readPhoto, savePhoto, usePhoto } from '../photo'
import { colorIndex } from '../palcos/parts'
import { useTheme } from '../theme'

const opts = <K extends string>(list: readonly { key: K; name: string }[]): { value: K; label: string }[] => list.map((o) => ({ value: o.key, label: o.name }))
const nameOf = <K extends string>(list: readonly { key: K; name: string }[], key: K): string => list.find((o) => o.key === key)?.name ?? ''

const MODE_OPTIONS: { value: ModeChoice; label: string }[] = [{ value: 'escuro', label: 'Escuro' }, { value: 'claro', label: 'Claro' }]
const COLORS_OPTIONS: { value: ColorsChoice; label: string }[] = [{ value: 'jogo', label: 'Do jogo' }, { value: 'app', label: 'Da app' }, { value: 'fundo', label: 'Do fundo' }]
const LOOK_OPTIONS: { value: LookChoice; label: string }[] = [{ value: 'vidro', label: 'Vidro' }, { value: 'solido', label: 'Sólido' }]
const LAYOUT_OPTIONS: { value: LayoutChoice; label: string }[] = [{ value: 'blocos', label: 'Blocos' }, { value: 'continuo', label: 'Contínuo' }]
const PLATFORM_LABEL_OPTIONS: { value: PlatformLabelChoice; label: string }[] = [{ value: 'nome', label: 'Nome' }, { value: 'ambos', label: 'Ícone e nome' }, { value: 'icone', label: 'Só ícone' }]

/** O Início com cada tema, fotografado com jogos inventados (como se refazem: docs/especificacao-aparencia-temas-novos.md). */
const SHOTS = import.meta.glob<string>('../assets/temas/*.webp', { eager: true, import: 'default' })
const shotOf = (k: PaletteKey): string => SHOTS[`../assets/temas/${k}.webp`]

type Group = 'todos' | 'consolas' | 'sombrios' | 'retro' | 'claros' | 'calmos'
const GROUPS: { value: Group; label: string }[] = [
  { value: 'todos', label: 'Todos' }, { value: 'consolas', label: 'Consolas' }, { value: 'sombrios', label: 'Sombrios' }, { value: 'retro', label: 'Retro' }, { value: 'claros', label: 'Claros' }, { value: 'calmos', label: 'Só cor e fundo' }
]
const ABOUT: Record<PaletteKey, { groups: Group[]; text: string }> = {
  sempre: { groups: ['calmos'], text: 'A app de origem, em vidro, com a cor do jogo. Muda-se o destaque, o contorno, a cor e o tom.' },
  neon: { groups: ['retro'], text: 'Tubos de néon por cima de um sol, de uma cidade, de chuva ou de um túnel.' },
  terminal: { groups: ['retro'], text: 'Um ecrã de fósforo verde, com menu de gravador e varrimento.' },
  bd: { groups: ['claros'], text: 'Vinhetas de contorno grosso, com raios, pontos e balões.' },
  cartucho: { groups: ['calmos', 'retro'], text: 'Píxeis e menu em baixo, como numa consola.' },
  abismo: { groups: ['calmos'], text: 'O azul do fundo do mar, com ondas.' },
  fanzine: { groups: ['retro'], text: 'Faixas tortas, letras recortadas e tinta aos salpicos.' },
  secretaria: { groups: ['claros', 'retro'], text: 'Janelas cinzentas, ícones e barra de tarefas.' },
  grimorio: { groups: ['claros'], text: 'Um livro aberto à luz das brasas, com letras capitulares.' },
  cassete: { groups: ['retro'], text: 'O menu de um gravador de vídeo.' },
  eclipse: { groups: ['sombrios'], text: 'Os jogos são sóis tapados e o menu segue as fases da lua.' },
  espectro: { groups: ['sombrios'], text: 'Fotocópia a preto e branco, com espinhos e ossos.' },
  tarot: { groups: ['sombrios'], text: 'Os jogos são cartas numeradas e o menu é a tua mão.' },
  novela: { groups: ['retro'], text: 'Um computador japonês dos anos 90, com caixa de diálogo.' },
  aero: { groups: ['claros', 'retro'], text: 'Vidro brilhante, bolhas e erva, como em 2007.' },
  torres: { groups: ['consolas', 'retro'], text: 'Torres de vidro no escuro, um anel de luzes, os jogos de lombada na estante e as conquistas no cartão de memória.' },
  onda: { groups: ['consolas'], text: 'Uma fita de luz a ondular, ícones de vidro em linha e taças de bronze a platina.' },
  encaixe: { groups: ['consolas', 'claros'], text: 'Quadrados grandes e botões redondos, com a cor do jogo por trás. Tem claro e escuro.' },
  prisma: { groups: ['consolas'], text: 'Cartões altos de vidro com luz por trás, e quatro números de cada jogo.' },
  cinema: { groups: ['consolas', 'sombrios'], text: 'A arte do jogo enche a janela, com o logótipo dele e as capas em fila.' },
  conves: { groups: ['consolas', 'sombrios'], text: 'O jogo escolhido maior na fila, e quatro números por baixo.' }
}
/** o de origem primeiro, depois os que mudam mais ecrãs */
const age = (k: PaletteKey): number => (k === 'sempre' ? 0 : isConsole(k) || isPalco(k) ? 1 : ['cartucho', 'abismo'].includes(k) ? 3 : 2)
const GALLERY = [...PALETTE_NAMES].sort((a, b) => age(a.key) - age(b.key))

/** O tema já não é o de origem: a fotografia dele não chega para mostrar o que está em uso. */
function isTweaked(a: Appearance, palette: PaletteKey): boolean {
  const pure = applyTheme(a, palette)
  return JSON.stringify(styleOf(pure)) !== JSON.stringify(styleOf(a)) || pure.look !== a.look || pure.layout !== a.layout || pure.colors !== a.colors || pure.mode !== a.mode
    || String(styleOf(a).opts) !== String(optsOf({ palette, opts: [] })) || (palette === 'sempre' && a.mode === 'claro')
}

export type LookPart = 'temas' | 'medida' | 'inicio'
const PARTS: { value: LookPart; label: string }[] = [
  { value: 'temas', label: 'Temas' }, { value: 'medida', label: 'À tua medida' }, { value: 'inicio', label: 'Início e Biblioteca' }
]
/** a parte aberta, enquanto a app está aberta */
let lastPart: LookPart = 'temas'
/** a parte onde a Aparência abre a seguir */
export const openLookPart = (p: LookPart): void => { lastPart = p }

interface Props { appearance: Appearance; change: (a: Appearance) => void }
/** de onde vem a cor quando não é do fundo */
const ownColors = (k: PaletteKey): Appearance['colors'] => (k === 'sempre' ? 'jogo' : 'app')
const isImage = (k: AppStyle['backdrop']): boolean => isWallpaper(k) || k === 'foto'
const setter = ({ appearance, change }: Props) => (p: Partial<AppStyle>): void => {
  const custom = { ...styleOf(appearance), ...p }
  // sem uma imagem no fundo não há de onde tirar as cores
  change({ ...appearance, custom, ...(appearance.colors === 'fundo' && !isImage(custom.backdrop) && { colors: ownColors(custom.palette) }) })
}

const CSS = `
.ap-palco{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:24px}
.ap-medida{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,440px);gap:28px;align-items:start}
.ap-caixa{container-type:inline-size}
.ap-lado{position:sticky;top:12px}
@media (min-height:800px){.ap-palco{position:sticky;top:0;z-index:6}}
@container (max-width:860px){.ap-medida{grid-template-columns:minmax(0,1fr)}.ap-lado{order:-1;position:static;max-width:520px}}
@container (max-width:680px){.ap-palco{grid-template-columns:minmax(0,1fr);position:static}}
.ap-amostra .bd *{animation:none!important}
`

/** Definições › Aparência, em três partes: escolher um tema, mexer nas peças dele, e o Início com a Biblioteca. */
export function AppStyleSettings(props: Props): JSX.Element {
  const [part, setPart] = useState<LookPart>(lastPart)
  const go = (p: LookPart): void => { lastPart = p; setPart(p) }
  return (
    <div className="ap-caixa" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <style>{CSS}</style>
      <Segmented label="Partes da Aparência" value={part} onChange={go} options={PARTS} />
      {part === 'temas' && <Themes {...props} onCustomize={() => go('medida')} />}
      {part === 'medida' && <Customize {...props} />}
      {part === 'inicio' && <HomeAndLibrary {...props} />}
    </div>
  )
}

// ---- Temas ----

/** Cristal, Cinema e Convés também existem no Big Picture: pergunta uma vez por tema se se quer lá o mesmo. */
function BigPictureToo({ kind, color }: { kind: PalcoKey; color: string }): JSX.Element | null {
  const t = useTheme()
  const settings = useData((a) => a.getSettings(), [], 'settings', GENERAL_ONLY)
  const asked = `ourox:tema-no-big-picture:${kind}`
  const [state, setState] = useState<'pergunta' | 'feito' | 'erro' | 'nao'>(() => (localStorage.getItem(asked) ? 'nao' : 'pergunta'))
  const name = nameOf(PALETTE_NAMES, kind)
  if (state === 'nao' || (state === 'pergunta' && (!settings.data || settings.data.bigPicture.theme === kind))) return null
  const answer = async (yes: boolean): Promise<void> => {
    if (!yes) { localStorage.setItem(asked, '1'); setState('nao'); return }
    try {
      // a cor guarda-se por tema, por isso o tema vai primeiro
      await api().setBigPictureSettings({ theme: kind })
      await api().setBigPictureSettings({ color: colorIndex(kind, color) })
      localStorage.setItem(asked, '1')
      setState('feito')
    } catch { setState('erro') }
  }
  return (
    <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '10px 12px', flexWrap: 'wrap', padding: '14px 16px', borderRadius: rad(16), fontSize: 14, ...pane(t) }}>
      <span style={{ flex: '1 1 260px' }}>{state === 'feito' ? `O Big Picture também já está com o ${name}.` : state === 'erro' ? 'Não deu para mudar o Big Picture. Tenta outra vez.' : `O ${name} também existe no Big Picture. Queres usá-lo lá?`}</span>
      {state !== 'feito' && <>
        <button type="button" className="ag-btn" onClick={() => void answer(true)} style={rowButton(t)}>Usar também no Big Picture</button>
        <button type="button" className="ag-btn" onClick={() => void answer(false)} style={rowButton(t)}>Agora não</button>
      </>}
    </div>
  )
}

function Themes({ appearance, change, onCustomize }: Props & { onCustomize: () => void }): JSX.Element {
  const t = useTheme()
  const s = styleOf(appearance)
  const inTheme = activePalette(appearance) !== null
  const current: PaletteKey = inTheme ? s.palette : 'sempre'
  const [group, setGroup] = useState<Group>('todos')
  const [peek, setPeek] = useState<PaletteKey | MyTheme | null>(null)
  /** um tom traz a app de sempre: com um tema posto, sai dele por inteiro (letra, cantos e menu também) */
  const base = s.palette === 'sempre' ? appearance : applyTheme(appearance, 'sempre')
  const list = GALLERY.filter((p) => group === 'todos' || ABOUT[p.key].groups.includes(group))
  return (
    <>
      <Stage appearance={appearance} current={current} peek={peek} onCustomize={onCustomize} />
      {isPalco(current) && <BigPictureToo key={current} kind={current} color={optsOf(s)[0]} />}
      <div data-setting="Tons" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '20px 28px' }}>
          <ToneSwatches label="Tons do escuro" tones={DARK_TONES} value={inTheme ? '' : appearance.darkTone} active={t.dark} onChange={(darkTone) => change({ ...base, darkTone, mode: 'escuro' })} />
          <ToneSwatches label="Tons do claro" tones={LIGHT_TONES} value={inTheme ? '' : appearance.lightTone} active={!t.dark} onChange={(lightTone) => change({ ...base, lightTone, mode: 'claro' })} />
        </div>
        {inTheme && <span style={{ fontSize: 13, lineHeight: 1.45, color: t.sub }}>Escolher um tom sai do tema {nameOf(PALETTE_NAMES, current)} e volta à app de sempre nessa cor.</span>}
      </div>
      <MyThemes appearance={appearance} change={change} onPeek={setPeek} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px 16px', flexWrap: 'wrap' }}>
        <Chips label="Tipo de tema" value={group} onChange={setGroup} options={GROUPS} />
        <span style={{ fontSize: 13, color: t.sub }}>Passa o rato para espreitar, carrega para usar.</span>
      </div>
      <div role="radiogroup" aria-label="Tema completo" data-setting="Temas" onMouseLeave={() => setPeek(null)} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 220px), 1fr))', gap: '18px 16px' }}>
        {list.map((p) => {
          const on = p.key === current
          return (
            <button
              key={p.key} type="button" role="radio" aria-checked={on} aria-label={`Tema ${p.name}`} onClick={() => change(applyTheme(appearance, p.key))}
              onMouseEnter={() => setPeek(p.key)} onFocus={() => setPeek(p.key)} onBlur={() => setPeek(null)}
              style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, padding: 0, border: 0, background: 'none', color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
            >
              <img src={shotOf(p.key)} alt="" loading="lazy" decoding="async" className="ag-lift" style={{ display: 'block', width: '100%', aspectRatio: '16 / 10', objectFit: 'cover', objectPosition: 'top', background: t.fill, borderRadius: rad(12), outline: on ? `3px solid ${t.ring}` : `1px solid ${t.sep}`, outlineOffset: on ? 3 : 0 }} />
              <span style={{ alignSelf: 'stretch', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>{p.name}</span>
                {on && <span style={{ fontSize: 12, fontWeight: 600, color: t.accentText }}>Em uso</span>}
              </span>
            </button>
          )
        })}
      </div>
      <SectionTitle>Trocar temas com amigos</SectionTitle>
      <Rows><ThemeCode appearance={appearance} change={change} /></Rows>
    </>
  )
}

const backdropName = (k: AppStyle['backdrop']): string => (k === 'foto' ? 'A tua fotografia' : nameOf([...BACKDROPS, ...WALLPAPERS], k))

/** O tema em grande: o que está em uso, ou aquele onde o rato está. */
function Stage({ appearance, current, peek, onCustomize }: { appearance: Appearance; current: PaletteKey; peek: PaletteKey | MyTheme | null; onCustomize: () => void }): JSX.Element {
  const t = useTheme()
  const mine = peek !== null && typeof peek === 'object' ? peek : null
  const key = peek !== null && typeof peek !== 'object' ? peek : current
  const inUse = !mine && key === current
  const tweaked = inUse && isTweaked(appearance, current)
  const shown = mine ? applyThemeCode(appearance, mine.code, true) ?? appearance : inUse ? appearance : applyTheme(appearance, key)
  const parts = styleOf(shown)
  const facts = [['Bordas', nameOf(BORDERS, parts.border)], ['Fundo', backdropName(parts.backdrop)], ['Letra', nameOf(FONTS, parts.font)], ['Menu', nameOf(MENUS, parts.menu)]]
  const name = mine?.name ?? nameOf(PALETTE_NAMES, key)
  return (
    <section className="ag-pane fino ap-palco" aria-label="O tema em grande" style={{ padding: 16, borderRadius: rad(20), ...pane(t), background: t.surface }}>
      {mine || tweaked ? <MiniApp appearance={shown} /> : <img src={shotOf(key)} alt={`O Início com o tema ${name}`} style={{ display: 'block', width: '100%', aspectRatio: '16 / 10', objectFit: 'cover', objectPosition: 'top', borderRadius: rad(12) }} />}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, justifyContent: 'center', minWidth: 0 }}>
        <span style={{ fontSize: 13, color: t.sub }}>{inUse ? (tweaked ? 'Em uso, com escolhas tuas' : 'Em uso') : 'A espreitar'}</span>
        <span style={{ fontSize: 34, lineHeight: 1.1, fontFamily: FONT_STACKS[parts.font].title, fontWeight: 700, fontSynthesis: 'none', overflowWrap: 'anywhere' }}>{name}</span>
        <span style={{ fontSize: 14, lineHeight: 1.5, color: t.sub }}>{mine ? 'Uma mistura guardada por ti.' : ABOUT[key].text}</span>
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px 16px', margin: '4px 0' }}>
          {facts.map(([k, v]) => <div key={k}><dt style={{ fontSize: 12, color: t.sub }}>{k}</dt><dd style={{ margin: '2px 0 0', fontSize: 13, fontWeight: 600 }}>{v}</dd></div>)}
        </dl>
        <div><button type="button" className="ag-btn" onClick={onCustomize} style={rowButton(t)}>Mudar as peças</button></div>
      </div>
    </section>
  )
}

/** As misturas guardadas; sem nenhuma, não ocupa lugar. */
function MyThemes({ appearance, change, onPeek }: Props & { onPeek: (m: MyTheme | null) => void }): JSX.Element | null {
  const t = useTheme()
  const { data } = useData((a) => a.getMyThemes(), [], 'my-themes', GENERAL_ONLY)
  const [removed, setRemoved] = useState<{ list: MyTheme[]; name: string } | null>(null)
  const [error, setError] = useState(false)
  const list = data ?? []
  if (list.length === 0 && !removed) return null
  const now = themeCode(appearance, true)
  const save = (next: MyTheme[], after: typeof removed): void => {
    api().setMyThemes(next).then(() => { setRemoved(after); setError(false) }, () => setError(true))
  }
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Os meus temas</SectionTitle>
      {list.length > 0 && (
        <div role="group" aria-label="Os meus temas" onMouseLeave={() => onPeek(null)} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(148px, 1fr))', gap: 14 }}>
          {list.map((m) => {
            const look = applyThemeCode(appearance, m.code, true) ?? appearance
            return (
              <div key={m.name} onMouseEnter={() => onPeek(m)} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <ThemeTile name={m.name} on={m.code === now} appearance={look} onPick={() => change(look)} />
                <button type="button" aria-label={`Apagar o tema ${m.name}`} onClick={() => { onPeek(null); save(list.filter((x) => x.name !== m.name), { list, name: m.name }) }} style={{ alignSelf: 'flex-start', minHeight: 28, padding: 0, border: 0, background: 'none', color: t.sub, font: 'inherit', fontSize: 12, textDecoration: 'underline', cursor: 'pointer' }}>Apagar</button>
              </div>
            )
          })}
        </div>
      )}
      {error && <span role="status" style={{ fontSize: 13, color: t.warn }}>Não deu para guardar. Tenta outra vez.</span>}
      {removed && !error && (
        <span role="status" style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, color: t.sub }}>
          {removed.name} apagado.
          <button type="button" className="ag-btn" onClick={() => save(removed.list, null)} style={rowButton(t)}>Anular</button>
        </span>
      )}
    </section>
  )
}

// ---- À tua medida ----

function Group({ title, help, children }: { title: string; help?: string; children: ReactNode }): JSX.Element {
  const t = useTheme()
  return (
    <section data-setting={title} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h2>
        {help && <span style={{ fontSize: 13, lineHeight: 1.45, color: t.sub }}>{help}</span>}
      </div>
      {children}
    </section>
  )
}

/** Escolher pela imagem: cada opção mostra-se a si própria. */
function Samples<K extends string>({ label, list, value, onPick, draw }: { label: string; list: readonly { key: K; name: string }[]; value: K; onPick: (k: K) => void; draw: (k: K) => ReactNode }): JSX.Element {
  const t = useTheme()
  return (
    <div role="radiogroup" aria-label={label} className="ap-amostra" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))', gap: '14px 12px' }}>
      {list.map((o) => {
        const on = o.key === value
        return (
          <button key={o.key} type="button" role="radio" aria-checked={on} aria-label={`${label}: ${o.name}`} onClick={() => onPick(o.key)} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7, padding: 0, border: 0, background: 'none', color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
            <span aria-hidden="true" style={{ alignSelf: 'stretch', height: 72, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: rad(12), background: t.surface, outline: on ? `2px solid ${t.ring}` : `1px solid ${t.sep}`, outlineOffset: on ? 3 : 0 }}>{draw(o.key)}</span>
            <span style={{ fontSize: 12, fontWeight: on ? 700 : 500, lineHeight: 1.25 }}>{o.name}</span>
          </button>
        )
      })}
    </div>
  )
}

function BorderSample({ url }: { url: string | null }): JSX.Element {
  const t = useTheme()
  const frame: CSSProperties = url ? { border: '18px solid transparent', borderImage: `url("${url}") 25% / 24px round` } : { margin: 14, height: 44, border: `1px solid ${t.edge}`, borderRadius: rad(8) }
  return <span style={{ boxSizing: 'border-box', width: '100%', height: 72, ...frame }} />
}

/** fundos que só fazem sentido dentro do tema deles */
const THEME_ONLY: AppStyle['backdrop'][] = ['livro', 'fita', 'encaixe', 'colagem', 'prisma', 'cena']

/** Uma fotografia do jogador como fundo, e como ela (ou um fundo HD) se ajusta. */
function PhotoPicker({ appearance, change }: Props): JSX.Element {
  const t = useTheme()
  const s = styleOf(appearance)
  const set = setter({ appearance, change })
  const photo = usePhoto(true)
  const wall = useWallpaper(s.backdrop)
  const file = useRef<HTMLInputElement>(null)
  const [bad, setBad] = useState(false)
  const now = useRef(set)
  now.current = set
  const pick = (f: File | undefined): void => {
    if (!f) return
    readPhoto(f).then(savePhoto).then(() => { setBad(false); now.current({ backdrop: 'foto' }) }, () => setBad(true))
  }
  const remove = (): void => {
    if (s.backdrop === 'foto') set({ backdrop: styleOf(applyTheme(appearance, s.palette)).backdrop })
    void savePhoto(null).catch(() => setBad(true))
  }
  const on = s.backdrop === 'foto' && photo !== null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, padding: 12, borderRadius: rad(14), background: t.surface, outline: on ? `2px solid ${t.ring}` : `1px dashed ${t.edge}` }}>
        <span aria-hidden="true" style={{ flex: '0 0 128px', height: 72, borderRadius: rad(10), background: photo ? `center/cover url("${photo.url}")` : t.fill, display: 'grid', placeItems: 'center', color: t.sub }}>
          {!photo && <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="m4 18 5.5-5 3.5 3 3-2.5 4.5 4" /></svg>}
        </span>
        <div style={{ flex: '1 1 190px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>A tua fotografia</span>
          <span style={{ fontSize: 13, lineHeight: 1.45, color: bad ? t.warn : t.sub }}>{bad ? 'Não deu para abrir essa imagem. Experimenta uma JPG, PNG ou WebP.' : 'Escolhe uma imagem do teu PC ou larga-a aqui. Fica só no teu PC.'}</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {photo && !on && <button type="button" className="ag-btn" onClick={() => set({ backdrop: 'foto' })} style={rowButton(t)}>Usar</button>}
          <button type="button" className="ag-btn" onClick={() => file.current?.click()} style={rowButton(t, photo ? undefined : 'principal')}>{photo ? 'Trocar' : 'Escolher fotografia'}</button>
          {photo && <button type="button" className="ag-btn" onClick={remove} style={rowButton(t)}>Tirar</button>}
        </div>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      {wall && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 24px' }}>
          <Labeled name={t.dark ? 'Escurecer' : 'Clarear'}><Segmented label="Véu do fundo" value={s.dim} onChange={(dim) => set({ dim })} options={opts(DIMS)} /></Labeled>
          <Labeled name="Desfoque"><Segmented label="Desfoque do fundo" value={s.soft} onChange={(soft) => set({ soft })} options={opts(SOFTS)} /></Labeled>
          <Labeled name="Cor da app"><Switch label="Usar as cores do fundo na app" checked={appearance.colors === 'fundo'} onChange={() => change({ ...appearance, colors: appearance.colors === 'fundo' ? ownColors(s.palette) : 'fundo' })} /><span style={{ fontSize: 13, color: t.sub }}>Tirar do fundo</span></Labeled>
        </div>
      )}
    </div>
  )
}
const Labeled = ({ name, children }: { name: string; children: ReactNode }): JSX.Element => <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ fontSize: 13, fontWeight: 600 }}>{name}</span>{children}</span>

/** Onde fica o menu: a barra cheia é o menu, o resto é a página. */
function MenuSample({ menu }: { menu: MenuKey }): JSX.Element {
  const t = useTheme()
  const [bar, page] = isTopMenu(menu) ? [[4, 4, 64, 9], [4, 17, 64, 23]]
    : menu === 'baixo' || isLowMenu(menu) ? [[4, 31, 64, 9], [4, 4, 64, 23]]
      : isRightMenu(menu) ? [[46, 4, 22, 36], [4, 4, 38, 36]]
        : menu === 'icones' ? [[4, 4, 9, 36], [17, 4, 51, 36]] : [[4, 4, 22, 36], [30, 4, 38, 36]]
  const rect = ([x, y, width, height]: number[], fill: string, opacity: number): JSX.Element => <rect x={x} y={y} width={width} height={height} rx="3" fill={fill} opacity={opacity} />
  return <svg width="72" height="44" viewBox="0 0 72 44">{rect(page, t.sub, 0.35)}{rect(bar, t.accentText, 1)}</svg>
}

function Customize({ appearance, change }: Props): JSX.Element {
  const t = useTheme()
  const s = styleOf(appearance)
  const set = setter({ appearance, change })
  return (
    <div className="ap-medida">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 30, minWidth: 0 }}>
        {OPTIONS[s.palette] && activePalette(appearance) !== null || s.palette === 'sempre' ? (
          <Group title="Opções do tema" help={`Só do tema ${nameOf(PALETTE_NAMES, s.palette)}. Se mudares de tema, voltam ao de origem.`}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {OPTIONS[s.palette]!.map((o, i) => (
                <div key={o.name} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{o.name}</span>
                  <Chips label={o.name} value={optsOf(s)[i]} onChange={(v) => set({ opts: optsOf(s).map((x, j) => (j === i ? v : x)) })} options={opts(o.options)} />
                </div>
              ))}
            </div>
          </Group>
        ) : null}
        <Group title="Cor" help={appearance.windowsAccent ? 'Agora manda a cor de destaque do Windows. Escolher uma aqui passa a mandar essa.' : appearance.colors === 'jogo' ? 'Agora manda a cor do jogo em destaque. Escolher uma aqui passa para "Da app".' : appearance.colors === 'fundo' ? 'A cor vem do fundo em alta definição ou da tua fotografia.' : 'A cor dos botões e dos destaques. O modo também se muda na lua/sol da barra de cima.'}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Segmented label="Modo" value={appearance.mode} onChange={(mode) => change({ ...appearance, mode })} options={MODE_OPTIONS} />
            <Segmented label="Cores" value={appearance.colors} onChange={(colors) => change({ ...appearance, colors })} options={COLORS_OPTIONS.filter((o) => o.value !== 'fundo' || isImage(s.backdrop))} />
          </div>
          <div role="radiogroup" aria-label="Cor da app" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: '4px 5px' }}>
            {ACCENT_NAMES.map((a) => {
              const own = activePalette(appearance)?.accent?.btn ?? '#3D63D6'
              const c = a.key === 'sempre' ? own : ACCENTS[a.key][t.dark ? 'dark' : 'light']
              const on = a.key === s.accent
              return (
                <button
                  key={a.key} type="button" role="radio" aria-checked={on} aria-label={a.name} title={a.name}
                  onClick={() => change({ ...appearance, colors: 'app', custom: { ...s, accent: a.key } })}
                  style={{ width: 34, height: 34, padding: 0, border: 0, borderRadius: '50%', background: c, cursor: 'pointer', boxShadow: on ? `0 0 0 3px ${t.bg}, 0 0 0 5px ${t.text}` : `inset 0 0 0 1px ${t.sep}` }}
                />
              )
            })}
          </div>
        </Group>
        <Group title="Bordas" help="Uma moldura à volta dos painéis, dos cartões e das janelas. Serve em qualquer tema.">
          <Samples label="Bordas" list={BORDERS} value={s.border} onPick={(border) => set({ border })} draw={(k) => <BorderSample url={borderUrl(k)} />} />
        </Group>
        <Group title="Fundo" help="Por trás de toda a janela. Serve em qualquer tema.">
          <PhotoPicker {...{ appearance, change }} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Em alta definição</span>
          <Samples label="Fundo em alta definição" list={WALLPAPERS} value={s.backdrop as 'montanha'} onPick={(backdrop) => set({ backdrop })} draw={(k) => <img src={wallpaperMini(k)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Desenhados</span>
          <Samples label="Fundo" list={BACKDROPS.filter((o) => o.key === s.backdrop || !THEME_ONLY.includes(o.key))} value={s.backdrop} onPick={(backdrop) => set({ backdrop })} draw={(k) => isScene(k) ? <img src={sceneUrl(k)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (
            <span style={{ flex: 'none', position: 'relative', isolation: 'isolate', width: 480, height: 288, transform: 'scale(.34)', overflow: 'hidden', background: t.bg }}><Backdrop kind={k} /></span>
          )} />
        </Group>
        <Group title="Letra" help="Algumas mudam só os títulos, para o texto pequeno se ler bem.">
          <Samples label="Letra" list={FONTS} value={s.font} onPick={(font) => set({ font })} draw={(k) => <span style={{ fontFamily: FONT_STACKS[k].title, fontSize: 34, lineHeight: 1, fontWeight: 700, fontSynthesis: 'none', fontSizeAdjust: 'none' }}>Ag</span>} />
        </Group>
        <Group title="Menu" help="Onde fica o menu principal da app.">
          <Samples label="Menu" list={MENUS} value={s.menu} onPick={(menu) => set({ menu })} draw={(k) => <MenuSample menu={k} />} />
        </Group>
        <Group title="Forma" help="Cantos dos painéis, vidro fosco ou painéis sólidos, e painéis separados ou tudo num só com linhas.">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Segmented label="Cantos" value={s.corners} onChange={(corners) => set({ corners })} options={opts(CORNERS)} />
            <Segmented label="Material" value={appearance.look} onChange={(look) => change({ ...appearance, look })} options={LOOK_OPTIONS} />
            <Segmented label="Disposição" value={appearance.layout} onChange={(layout) => change({ ...appearance, layout })} options={LAYOUT_OPTIONS} />
          </div>
        </Group>
        <Group title="Ícone da app" help="Na janela, na barra de tarefas e junto ao relógio. O atalho do ambiente de trabalho fica com o de ouro.">
          <IconPicker style={s} onPick={(icon) => set({ icon })} />
        </Group>
      </div>
      <aside className="ag-pane fino ap-lado" aria-label="Como fica" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 14, borderRadius: rad(20), ...pane(t), background: t.surface }}>
        <MiniApp appearance={appearance} />
        <span style={{ fontSize: 13, lineHeight: 1.5, color: t.sub }}>É o teu Início, com os teus jogos. O que escolheres aparece logo aqui e em toda a app.</span>
        <SaveTheme appearance={appearance} />
        {activePalette(appearance) && isTweaked(appearance, s.palette) && (
          <button type="button" className="ag-btn" onClick={() => change(applyTheme({ ...appearance, custom: { ...s, opts: [] } }, s.palette))} style={{ ...rowButton(t), alignSelf: 'flex-start' }}>Repor o tema {nameOf(PALETTE_NAMES, s.palette)}</button>
        )}
      </aside>
    </div>
  )
}

function SaveTheme({ appearance }: { appearance: Appearance }): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getMyThemes(), [], 'my-themes', GENERAL_ONLY)
  const [name, setName] = useState('')
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const clean = name.replace(/\s+/g, ' ').trim()
  const save = (): void => {
    if (!clean || !data) return
    const next = [{ name: clean, code: themeCode(appearance, true) }, ...data.filter((m) => m.name !== clean)]
    if (next.length > MY_THEMES_MAX) { setNote({ ok: false, text: `Já tens ${MY_THEMES_MAX} temas guardados. Apaga um em Temas para guardar este.` }); return }
    api().setMyThemes(next).then(
      () => { setName(''); setNote({ ok: true, text: `${clean} guardado. Está em Temas, em "Os meus temas".` }) },
      () => setNote({ ok: false, text: 'Não deu para guardar. Tenta outra vez.' })
    )
  }
  const ready = !!clean && data !== null
  return (
    <form onSubmit={(e) => { e.preventDefault(); save() }} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <input
          aria-label="Nome do tema" placeholder="Dá-lhe um nome" value={name} maxLength={MY_THEME_NAME_MAX} onChange={(e) => { setName(e.target.value); setNote(null) }}
          style={{ flex: '1 1 150px', minWidth: 0, height: 36, boxSizing: 'border-box', padding: '0 14px', borderRadius: rad(12), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 }}
        />
        <button type="submit" className="ag-btn" disabled={!ready} style={{ ...rowButton(t, 'principal'), opacity: ready ? 1 : 0.5 }}>Guardar como tema meu</button>
      </div>
      {note && <span role="status" style={{ fontSize: 13, lineHeight: 1.45, color: note.ok ? t.sub : t.warn }}>{note.text}</span>}
    </form>
  )
}

// ---- Início e Biblioteca ----

function HomeAndLibrary({ appearance, change }: Props): JSX.Element {
  const t = useTheme()
  const s = styleOf(appearance)
  const set = setter({ appearance, change })
  const labels = appearance.platformLabels ?? 'nome'
  const [libView, setLibView] = useState(readLibraryView)
  const skin = activeSkin(appearance)
  const [boot, setBoot] = useState(false)
  return (
    <>
      <SectionTitle>O teu Início, por peças</SectionTitle>
      <Rows><HomeOrder value={s.home} onChange={(home) => set({ home })} /></Rows>
      {boot && isConsole(skin) && createPortal(<Boot kind={skin} name={null} tint={skinTint(appearance)} onDone={() => setBoot(false)} />, document.body)}
      {isConsole(skin) && (
        <Rows>
          <Row title="Arranque do tema" help="Uma entrada curta com o logótipo quando abres a janela. Um clique ou um botão do comando salta-a.">
            <button type="button" onClick={() => setBoot(true)} style={rowButton(t)}>Ver</button>
            <Switch label="Arranque do tema" checked={s.boot} onChange={() => set({ boot: !s.boot })} />
          </Row>
        </Rows>
      )}
      <SectionTitle>Biblioteca</SectionTitle>
      <Rows>
        <Row title="Jogos na Biblioteca" help="A imagem de cada jogo. Em Disco, as consolas de cartucho aparecem como cartucho.">
          <Dropdown label="Jogos na Biblioteca" value={libView} onChange={(v) => { setLibView(v); saveLibraryView(v) }} options={LIBRARY_VIEWS} />
        </Row>
        <Row title="Jogos a 100%" help="O destaque dos jogos com as conquistas todas.">
          <Dropdown label="Jogos a 100% na Biblioteca" value={s.complete} onChange={(complete) => set({ complete })} options={opts(COMPLETE_STYLES)} />
        </Row>
        <Row
          title="Lojas" help="Nos filtros, nos cartões e na página de cada jogo."
          below={
            <PlatformLabelContext.Provider value={labels}>
              <span data-testid="platform-label-preview" aria-label="Exemplo" style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 13, color: t.sub, flexWrap: 'wrap' }}>
                {(['steam', 'epic', 'xbox', 'psn'] as const).map((p) => <span key={p} style={{ display: 'inline-flex' }}><PlatformLabel p={p} short /></span>)}
              </span>
            </PlatformLabelContext.Provider>
          }
        >
          <Dropdown label="Lojas" value={labels} onChange={(platformLabels) => change({ ...appearance, platformLabels })} options={PLATFORM_LABEL_OPTIONS} />
        </Row>
      </Rows>
    </>
  )
}

/** Os tons de fundo da app de sempre: cada amostra mostra o fundo, a barra lateral e um cartão desse tom. */
function ToneSwatches({ label, tones, value, active, onChange }: { label: string; tones: readonly Tone[]; value: string; active: boolean; onChange: (key: string) => void }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
      <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
      <div role="radiogroup" aria-label={label} style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 10 }}>
        {tones.map((x) => {
          const on = x.key === value
          return (
            <button
              key={x.key} type="button" role="radio" aria-checked={on} aria-label={`${label}: ${x.name}`} onClick={() => onChange(x.key)}
              style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, padding: 0, border: 0, background: 'transparent', color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
            >
              {/* o tom do outro modo fica marcado mais ao de leve: é o que entra ao carregar na lua/sol */}
              <span aria-hidden="true" style={{ display: 'flex', alignSelf: 'stretch', height: 44, borderRadius: rad(12), overflow: 'hidden', background: x.bg, outline: on ? `2px ${active ? 'solid' : 'dashed'} ${active ? t.ring : t.sub}` : `1px solid ${t.sep}`, outlineOffset: on ? 2 : 0 }}>
                <span style={{ width: '28%', background: x.side }} />
                <span style={{ flex: 1, display: 'flex', alignItems: 'center', padding: '0 7px' }}>
                  <span style={{ flex: 1, height: 18, borderRadius: rad(6), background: x.surface, boxShadow: `inset 0 0 0 1px ${x.field}` }} />
                </span>
              </span>
              <span style={{ fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Um tema guardado, em esquema: fundo, menu, painel, cor e borda. */
function ThemeTile({ name, on, appearance, onPick }: { name: string; on: boolean; appearance: Appearance; onPick: () => void }): JSX.Element {
  const t = useTheme()
  const custom = styleOf(appearance)
  const palette = activePalette(appearance)
  const border = borderUrl(custom.border)
  const p = palette ?? (appearance.mode === 'claro' ? lightTone(appearance.lightTone) : darkTone(appearance.darkTone))
  const accent = custom.accent === 'sempre' ? palette?.accent?.btn ?? '#3D63D6' : ACCENTS[custom.accent][appearance.mode === 'claro' ? 'light' : 'dark']
  return (
    <button
      type="button" aria-pressed={on} aria-label={`Usar o tema ${name}`} onClick={onPick}
      style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 0, border: 0, background: 'transparent', color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
    >
      <span aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 6, height: 56, padding: '0 8px', borderRadius: rad(12), background: ('wall' in p && p.wall) || p.bg, ...(border && { borderImage: `url("${border}") 90 / 14px round`, borderWidth: 9, borderStyle: 'solid', borderRadius: 0, boxSizing: 'border-box' as const }), outline: on ? `2px solid ${t.ring}` : `1px solid ${t.sep}`, outlineOffset: on ? 2 : 0 }}>
        <span style={{ width: 18, height: 36, borderRadius: 4, background: p.side }} />
        <span style={{ flex: 1, height: 36, borderRadius: 4, background: p.surface, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ width: 24, height: 10, borderRadius: 3, background: accent }} />
        </span>
      </span>
      <span style={{ fontSize: 13, fontWeight: 600, fontSynthesis: 'none', fontFamily: FONT_STACKS[custom.font].title }}>{name}</span>
    </button>
  )
}

function ThemeCode({ appearance, change }: { appearance: Appearance; change: (a: Appearance) => void }): JSX.Element {
  const t = useTheme()
  const code = themeCode(appearance)
  const [paste, setPaste] = useState('')
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const btn = rowButton(t)
  const copy = (): void => {
    navigator.clipboard.writeText(code).then(
      () => setNote({ ok: true, text: 'Código copiado.' }),
      () => setNote({ ok: false, text: 'Não deu para copiar. Seleciona o código e usa Ctrl+C.' })
    )
  }
  const use = (): void => {
    const next = applyThemeCode(appearance, paste)
    if (!next) { setNote({ ok: false, text: 'Esse código não é de um tema do Ourox. Confirma que o copiaste inteiro.' }); return }
    change(next)
    setPaste('')
    setNote({ ok: true, text: 'Tema aplicado.' })
  }
  return (
    <>
      <Row title="O teu código" help={<code data-testid="theme-code" style={{ fontFamily: FONT_STACKS.maquina.body, userSelect: 'text', overflowWrap: 'anywhere' }}>{code}</code>}>
        <button type="button" className="ag-btn" onClick={copy} style={btn}>Copiar</button>
      </Row>
      <Row
        title="Código de um amigo" help="O código só leva a aparência: nada da tua conta nem dos teus jogos."
        below={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <form onSubmit={(e) => { e.preventDefault(); use() }} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <input
                aria-label="Código de um amigo" placeholder="Cola aqui o código" value={paste} onChange={(e) => { setPaste(e.target.value); setNote(null) }} spellCheck={false}
                style={{ flex: '1 1 260px', minWidth: 0, height: 36, boxSizing: 'border-box', padding: '0 14px', borderRadius: rad(12), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 }}
              />
              <button type="submit" className="ag-btn" disabled={!paste.trim()} style={{ ...btn, opacity: paste.trim() ? 1 : 0.5 }}>Usar código</button>
            </form>
            {note && <span role="status" style={{ fontSize: 13, color: note.ok ? t.sub : t.warn }}>{note.text}</span>}
          </div>
        }
      />
    </>
  )
}

function HomeOrder({ value, onChange }: { value: HomePiece[]; onChange: (v: HomePiece[]) => void }): JSX.Element {
  const t = useTheme()
  const rows = [...value, ...HOME_PIECES.map((p) => p.key).filter((k) => !value.includes(k))]
  const move = (i: number, by: number): void => {
    const next = [...value]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    onChange(next)
  }
  const arrow = { width: 32, height: 32, border: 0, borderRadius: rad(8), background: t.fill, color: t.text, font: 'inherit', fontSize: 14 } as const
  return (
    <>
      <p style={{ margin: 0, padding: '12px 18px', fontSize: 13, lineHeight: 1.45, color: t.sub }}>O destaque fica sempre no topo. Uma peça que ligues entra no fim, e só aparece quando tem alguma coisa para mostrar.</p>
      {rows.map((k, i) => {
        const on = value.includes(k)
        const name = nameOf(HOME_PIECES, k)
        return (
          <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, boxSizing: 'border-box', padding: '6px 18px' }}>
            <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: on ? t.text : t.sub }}>{name}</span>
            {on && (
              <>
                <button type="button" aria-label={`Subir ${name}`} disabled={i === 0} onClick={() => move(i, -1)} style={{ ...arrow, opacity: i === 0 ? 0.35 : 1, cursor: i === 0 ? 'default' : 'pointer' }}>↑</button>
                <button type="button" aria-label={`Descer ${name}`} disabled={i === value.length - 1} onClick={() => move(i, 1)} style={{ ...arrow, marginRight: 8, opacity: i === value.length - 1 ? 0.35 : 1, cursor: i === value.length - 1 ? 'default' : 'pointer' }}>↓</button>
              </>
            )}
            <Switch label={name} checked={on} onChange={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])} />
          </div>
        )
      })}
    </>
  )
}

function IconPicker({ style, onPick }: { style: AppStyle; onPick: (icon: AppStyle['icon']) => void }): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getProfile(), [], 'profile', GENERAL_ONLY)
  const level = data?.level ?? 1
  return (
    <div role="radiogroup" aria-label="Ícone da app" style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
      {APP_ICONS.map((i) => {
        const on = i.key === style.icon
        const locked = i.level > level && !on
        return (
          <button
            key={i.key} type="button" role="radio" aria-checked={on} disabled={locked} onClick={() => onPick(i.key)}
            style={{ width: 96, padding: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, border: 0, borderRadius: rad(12), background: on ? t.accentSoft : 'transparent', boxShadow: on ? `inset 0 0 0 2px ${t.ring}` : 'none', color: t.text, font: 'inherit', cursor: locked ? 'default' : 'pointer' }}
          >
            <img src={appIconUrl({ ...style, icon: i.key })} alt="" width={52} height={52} style={{ display: 'block', opacity: locked ? 0.4 : 1 }} />
            <span style={{ fontSize: 13, fontWeight: 600 }}>{i.name}</span>
            <span style={{ fontSize: 12, color: t.sub }}>{locked ? `Nível ${i.level}` : i.key === 'tema' ? 'Segue a cor' : ' '}</span>
          </button>
        )
      })}
    </div>
  )
}
