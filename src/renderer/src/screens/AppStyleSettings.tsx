import { useState } from 'react'
import type { Appearance, ColorsChoice, LayoutChoice, LookChoice, ModeChoice, PlatformLabelChoice } from '../../../shared/api'
import {
  ACCENTS, ACCENT_NAMES, APP_ICONS, BACKDROPS, BORDERS, COMPLETE_STYLES, CORNERS, FONTS, HOME_PIECES, MENUS, PALETTES, PALETTE_NAMES, TOAST_STYLES,
  activePalette, applyTheme, applyThemeCode, styleOf, themeCode, type AppStyle, type HomePiece, type PaletteKey
} from '../../../shared/appStyle'
import { LIBRARY_VIEWS } from '../../../shared/libraryView'
import { DARK_TONES, LIGHT_TONES, darkTone, lightTone, type Tone } from '../../../shared/tones'
import { FONT_STACKS, appIconUrl } from '../appStyle'
import { PlatformLabel, PlatformLabelContext } from '../components/PlatformLabel'
import { Dropdown, Fold, Row, Switch, rowButton } from '../components/SettingRows'
import { SectionTitle, Segmented, Panel } from '../components/ui'
import { api, useData } from '../data'
import { pane, rad } from '../glass'
import { readLibraryView, saveLibraryView } from '../libraryViewPref'
import { borderUrl } from '../skins'
import { useTheme } from '../theme'

const opts = <K extends string>(list: readonly { key: K; name: string }[]): { value: K; label: string }[] => list.map((o) => ({ value: o.key, label: o.name }))
const nameOf = <K extends string>(list: readonly { key: K; name: string }[], key: K): string => list.find((o) => o.key === key)?.name ?? ''
const labelOf = <T extends string>(list: readonly { value: T; label: string }[], value: T): string => list.find((o) => o.value === value)?.label ?? ''

const MODE_OPTIONS: { value: ModeChoice; label: string }[] = [{ value: 'escuro', label: 'Escuro' }, { value: 'claro', label: 'Claro' }]
const COLORS_OPTIONS: { value: ColorsChoice; label: string }[] = [{ value: 'jogo', label: 'Do jogo' }, { value: 'app', label: 'Da app' }]
const LOOK_OPTIONS: { value: LookChoice; label: string }[] = [{ value: 'vidro', label: 'Vidro' }, { value: 'solido', label: 'Sólido' }]
const LAYOUT_OPTIONS: { value: LayoutChoice; label: string }[] = [{ value: 'blocos', label: 'Blocos' }, { value: 'continuo', label: 'Contínuo' }]
const PLATFORM_LABEL_OPTIONS: { value: PlatformLabelChoice; label: string }[] = [{ value: 'nome', label: 'Nome' }, { value: 'ambos', label: 'Ícone e nome' }, { value: 'icone', label: 'Só ícone' }]
const TOAST_HELP: Record<AppStyle['toast'], string> = {
  ilha: 'Na ilha quando está à vista; senão, num cartão no canto escolhido em Geral.',
  epico: 'Atravessa o ecrã, como ao vencer um boss.',
  cartucho: 'Uma caixa de diálogo de 16 bits.',
  minimo: 'Uma lingueta na borda do ecrã, sem distrair.'
}

/**
 * Definições › Aparência: os temas e os tons à vista em cima; o resto em grupos que abrem e fecham,
 * cada um com o resumo do que está escolhido.
 */
export function AppStyleSettings({ appearance, change }: { appearance: Appearance; change: (a: Appearance) => void }): JSX.Element {
  const t = useTheme()
  const s = styleOf(appearance)
  const set = (p: Partial<AppStyle>): void => change({ ...appearance, custom: { ...s, ...p } })
  const inTheme = activePalette(appearance) !== null
  const current: PaletteKey = inTheme ? s.palette : 'sempre'
  const labels = appearance.platformLabels ?? 'nome'
  const [libView, setLibView] = useState(readLibraryView)
  /** um tom traz a app de sempre: com um tema posto, sai dele por inteiro (letra, cantos e menu também) */
  const base = s.palette === 'sempre' ? appearance : applyTheme(appearance, 'sempre')
  const sub = { fontSize: 13, color: t.sub, lineHeight: 1.45 } as const
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 12 }}>
        <SectionTitle>Temas e cores</SectionTitle>
        <Panel style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 20, ...pane(t) }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>Temas completos</span>
            <div role="radiogroup" aria-label="Tema completo" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(108px, 1fr))', gap: 12 }}>
              {PALETTE_NAMES.map((p) => <ThemeTile key={p.key} id={p.key} name={p.name} on={p.key === current} appearance={appearance} onPick={() => change(applyTheme(appearance, p.key))} />)}
            </div>
            <span style={sub}>Um toque muda cores, fundo, letra, cantos e menu. Os seis últimos mudam também as bordas e a disposição do Início.</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '20px 28px' }}>
            <ToneSwatches label="Tons do escuro" tones={DARK_TONES} value={inTheme ? '' : appearance.darkTone} active={t.dark} onChange={(darkTone) => change({ ...base, darkTone, mode: 'escuro' })} />
            <ToneSwatches label="Tons do claro" tones={LIGHT_TONES} value={inTheme ? '' : appearance.lightTone} active={!t.dark} onChange={(lightTone) => change({ ...base, lightTone, mode: 'claro' })} />
          </div>
          {inTheme && <span style={sub}>Escolher um tom sai do tema {nameOf(PALETTE_NAMES, current)} e volta à app de sempre nessa cor.</span>}
        </Panel>
      </section>

      <Fold id="aparencia-cores" title="Cores e fundo" initialOpen summary={[labelOf(MODE_OPTIONS, appearance.mode), `cores ${labelOf(COLORS_OPTIONS, appearance.colors).toLowerCase()}`, labelOf(LOOK_OPTIONS, appearance.look).toLowerCase()].join(', ')}>
        <Row title="Modo" help="Também na lua/sol da barra de cima.">
          <Segmented label="Tema" value={appearance.mode} onChange={(mode) => change({ ...appearance, mode })} options={MODE_OPTIONS} />
        </Row>
        <Row title="Cores" help="Acompanham o jogo em destaque, ou ficam fixas.">
          <Segmented label="Cores" value={appearance.colors} onChange={(colors) => change({ ...appearance, colors })} options={COLORS_OPTIONS} />
        </Row>
        <Row title="Cor da app" help={appearance.colors === 'jogo' ? 'Agora manda a cor do jogo. Escolher uma aqui passa para "Da app".' : 'A cor dos botões e dos destaques.'}>
          <div role="radiogroup" aria-label="Cor da app" style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {ACCENT_NAMES.map((a) => {
              const c = a.key === 'sempre' ? '#3D63D6' : ACCENTS[a.key][t.dark ? 'dark' : 'light']
              const on = a.key === s.accent
              return (
                <button
                  key={a.key} type="button" role="radio" aria-checked={on} aria-label={a.name} title={a.name}
                  onClick={() => change({ ...appearance, colors: 'app', custom: { ...s, accent: a.key } })}
                  style={{ width: 28, height: 28, padding: 0, border: 0, borderRadius: '50%', background: c, cursor: 'pointer', boxShadow: on ? `0 0 0 2px ${t.bg}, 0 0 0 4px ${t.text}` : `inset 0 0 0 1px ${t.sep}` }}
                />
              )
            })}
          </div>
        </Row>
        <Row title="Fundo" help="O desenho por trás de toda a janela.">
          <Dropdown label="Fundo" value={s.backdrop} onChange={(backdrop) => set({ backdrop })} options={opts(BACKDROPS)} />
        </Row>
        <Row title="Material" help="Vidro fosco translúcido, ou painéis sólidos.">
          <Segmented label="Material" value={appearance.look} onChange={(look) => change({ ...appearance, look })} options={LOOK_OPTIONS} />
        </Row>
      </Fold>

      <Fold id="aparencia-forma" title="Letra, bordas, cantos e menu" summary={`${nameOf(FONTS, s.font)}, ${s.border === 'nenhuma' ? 'sem bordas' : `bordas ${nameOf(BORDERS, s.border).toLowerCase()}`}, cantos ${nameOf(CORNERS, s.corners).toLowerCase()}, menu ${nameOf(MENUS, s.menu).toLowerCase()}`}>
        <Row title="Letra" help="Píxel e Cartaz mudam só os títulos.">
          <Dropdown label="Letra" value={s.font} onChange={(font) => set({ font })} options={FONTS.map((f) => ({ value: f.key, label: f.name, node: <span style={{ fontFamily: FONT_STACKS[f.key].title, fontSynthesis: 'none', fontSize: f.key === 'cartaz' ? 16 : 13 }}>{f.name}</span> }))} />
        </Row>
        <Row title="Bordas" help="Uma moldura desenhada à volta dos painéis, dos cartões e das janelas. Serve em qualquer tema.">
          <Dropdown label="Bordas" value={s.border} onChange={(border) => set({ border })} options={opts(BORDERS)} />
        </Row>
        <Row title="Cantos"><Dropdown label="Cantos" value={s.corners} onChange={(corners) => set({ corners })} options={opts(CORNERS)} /></Row>
        <Row title="Menu" help="Onde fica o menu principal da app."><Dropdown label="Menu" value={s.menu} onChange={(menu) => set({ menu })} options={opts(MENUS)} /></Row>
        <Row title="Disposição" help="Painéis separados, ou tudo num só painel com linhas.">
          <Segmented label="Disposição" value={appearance.layout} onChange={(layout) => change({ ...appearance, layout })} options={LAYOUT_OPTIONS} />
        </Row>
      </Fold>

      <Fold id="aparencia-biblioteca" title="Biblioteca" summary={`${labelOf(LIBRARY_VIEWS, libView)}, lojas com ${labelOf(PLATFORM_LABEL_OPTIONS, labels).toLowerCase()}`}>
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
      </Fold>

      <Fold id="aparencia-inicio" title="O teu Início, por peças" summary={s.home.length === 0 ? 'Só o destaque' : s.home.map((k) => nameOf(HOME_PIECES, k)).join(', ')}>
        <HomeOrder value={s.home} onChange={(home) => set({ home })} />
      </Fold>

      <Fold id="aparencia-avisos" title="Aviso de conquista e ícone" summary={`${nameOf(TOAST_STYLES, s.toast)}, ícone ${nameOf(APP_ICONS, s.icon).toLowerCase()}`}>
        <Row title="Aviso de conquista" help={TOAST_HELP[s.toast]}>
          <button type="button" className="ag-btn" onClick={() => void api().testNotification().catch(() => undefined)} style={rowButton(t)}>Experimentar</button>
          <Dropdown label="Aviso de conquista" value={s.toast} onChange={(toast) => set({ toast })} options={opts(TOAST_STYLES)} />
        </Row>
        <Row title="Ícone da app" help="Na janela, na barra de tarefas e junto ao relógio. O atalho do ambiente de trabalho fica com o de ouro." below={<IconPicker style={s} onPick={(icon) => set({ icon })} />} />
      </Fold>

      <Fold id="aparencia-partilhar" title="Partilhar o tema" summary="Copiar o teu código ou usar o de um amigo">
        <ThemeCode appearance={appearance} change={change} />
      </Fold>
    </div>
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

function ThemeTile({ id, name, on, appearance, onPick }: { id: PaletteKey; name: string; on: boolean; appearance: Appearance; onPick: () => void }): JSX.Element {
  const t = useTheme()
  const preview = applyTheme(appearance, id)
  const custom = styleOf(preview)
  const border = borderUrl(custom.border)
  const p = id === 'sempre' ? (appearance.mode === 'claro' ? lightTone(appearance.lightTone) : darkTone(appearance.darkTone)) : PALETTES[id]
  const accent = custom.accent === 'sempre' ? (id !== 'sempre' && PALETTES[id].accent?.btn) || '#3D63D6' : ACCENTS[custom.accent][preview.mode === 'claro' ? 'light' : 'dark']
  return (
    <button
      type="button" role="radio" aria-checked={on} aria-label={`Tema ${name}`} onClick={onPick}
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
  const { data } = useData((a) => a.getProfile(), [], 'profile')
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
