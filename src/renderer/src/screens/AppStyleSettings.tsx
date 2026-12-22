import { useState, type ReactNode } from 'react'
import type { Appearance } from '../../../shared/api'
import {
  ACCENTS, ACCENT_NAMES, APP_ICONS, BACKDROPS, COMPLETE_STYLES, CORNERS, FONTS, HOME_PIECES, MENUS, PALETTES, PALETTE_NAMES, TOAST_STYLES,
  activePalette, applyTheme, applyThemeCode, styleOf, themeCode, type AppStyle, type HomePiece, type PaletteKey
} from '../../../shared/appStyle'
import { darkTone, lightTone } from '../../../shared/tones'
import { FONT_STACKS, appIconUrl } from '../appStyle'
import { SectionTitle, Segmented, Panel } from '../components/ui'
import { api, useData } from '../data'
import { pane, rad } from '../glass'
import { useTheme } from '../theme'

const opts = <K extends string>(list: readonly { key: K; name: string }[]): { value: K; label: string }[] => list.map((o) => ({ value: o.key, label: o.name }))

function Field({ title, help, children }: { title: string; help?: string; children: ReactNode }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <span style={{ fontSize: 13, fontWeight: 600 }}>{title}</span>
      {children}
      {help && <span style={{ fontSize: 12, color: t.sub }}>{help}</span>}
    </div>
  )
}

/** Definições › Aparência: temas completos, cada parte do tema, Início por peças, avisos, ícone e 100%. */
export function AppStyleSettings({ appearance, change }: { appearance: Appearance; change: (a: Appearance) => void }): JSX.Element {
  const t = useTheme()
  const s = styleOf(appearance)
  const set = (p: Partial<AppStyle>): void => change({ ...appearance, custom: { ...s, ...p } })
  const current: PaletteKey = activePalette(appearance) ? s.palette : 'sempre'
  return (
    <>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <SectionTitle>Tema completo</SectionTitle>
        <div role="radiogroup" aria-label="Tema completo" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))', gap: 12 }}>
          {PALETTE_NAMES.map((p) => <ThemeTile key={p.key} id={p.key} name={p.name} on={p.key === current} appearance={appearance} onPick={() => change(applyTheme(appearance, p.key))} />)}
        </div>
        <span style={{ fontSize: 12, color: t.sub }}>Um toque muda cores, fundo, letra, cantos e menu. Depois afinas cada parte aqui em baixo.</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
          <Field title="Cor da app" help={appearance.colors === 'jogo' ? 'Com "Cores: Do jogo", a arte do jogo em destaque muda esta cor. Escolher uma passa para "Da app".' : undefined}>
            <div role="radiogroup" aria-label="Cor da app" style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {ACCENT_NAMES.map((a) => {
                const c = a.key === 'sempre' ? '#3D63D6' : ACCENTS[a.key][t.dark ? 'dark' : 'light']
                const on = a.key === s.accent
                return (
                  <button
                    key={a.key} type="button" role="radio" aria-checked={on} aria-label={a.name} title={a.name}
                    onClick={() => change({ ...appearance, colors: 'app', custom: { ...s, accent: a.key } })}
                    style={{ width: 34, height: 34, padding: 0, border: 0, borderRadius: '50%', background: c, cursor: 'pointer', boxShadow: on ? `0 0 0 2px ${t.bg}, 0 0 0 4px ${t.text}` : `inset 0 0 0 1px ${t.sep}` }}
                  />
                )
              })}
            </div>
          </Field>
          <Field title="Fundo"><Segmented label="Fundo" value={s.backdrop} onChange={(backdrop) => set({ backdrop })} options={opts(BACKDROPS)} /></Field>
          <Field title="Letra">
            <Segmented label="Letra" value={s.font} onChange={(font) => set({ font })} options={FONTS.map((f) => ({ value: f.key, label: f.name, node: <span style={{ fontFamily: FONT_STACKS[f.key].title, fontSynthesis: 'none', fontSize: f.key === 'cartaz' ? 16 : 13 }}>{f.name}</span> }))} />
          </Field>
          <Field title="Cantos"><Segmented label="Cantos" value={s.corners} onChange={(corners) => set({ corners })} options={opts(CORNERS)} /></Field>
          <Field title="Menu"><Segmented label="Menu" value={s.menu} onChange={(menu) => set({ menu })} options={opts(MENUS)} /></Field>
        </div>
        <ThemeCode appearance={appearance} change={change} />
      </section>

      <HomeOrder value={s.home} onChange={(home) => set({ home })} />

      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <SectionTitle>Conquistas e ícone</SectionTitle>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
          <Field title="Aviso de conquista" help={s.toast === 'ilha' ? 'Na ilha quando está à vista; senão, num cartão no canto escolhido em Geral.' : s.toast === 'epico' ? 'Atravessa o ecrã, como ao vencer um boss.' : s.toast === 'cartucho' ? 'Uma caixa de diálogo de 16 bits.' : 'Uma lingueta na borda do ecrã, sem distrair.'}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Segmented label="Aviso de conquista" value={s.toast} onChange={(toast) => set({ toast })} options={opts(TOAST_STYLES)} />
              <button type="button" className="ag-btn" onClick={() => void api().testNotification().catch(() => undefined)} style={{ height: 36, padding: '0 14px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Experimentar</button>
            </div>
          </Field>
          <Field title="Jogos a 100% na Biblioteca"><Segmented label="Jogos a 100% na Biblioteca" value={s.complete} onChange={(complete) => set({ complete })} options={opts(COMPLETE_STYLES)} /></Field>
        </div>
        <IconPicker style={s} onPick={(icon) => set({ icon })} />
      </section>
    </>
  )
}

function ThemeTile({ id, name, on, appearance, onPick }: { id: PaletteKey; name: string; on: boolean; appearance: Appearance; onPick: () => void }): JSX.Element {
  const t = useTheme()
  const preview = applyTheme(appearance, id)
  const custom = styleOf(preview)
  const p = id === 'sempre' ? (appearance.mode === 'claro' ? lightTone(appearance.lightTone) : darkTone(appearance.darkTone)) : PALETTES[id]
  const accent = custom.accent === 'sempre' ? '#3D63D6' : ACCENTS[custom.accent][preview.mode === 'claro' ? 'light' : 'dark']
  return (
    <button
      type="button" role="radio" aria-checked={on} aria-label={`Tema ${name}`} onClick={onPick}
      style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 0, border: 0, background: 'transparent', color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
    >
      <span aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 8, height: 64, padding: '0 10px', borderRadius: rad(12), background: p.bg, outline: on ? `2px solid ${t.ring}` : `1px solid ${t.sep}`, outlineOffset: on ? 2 : 0 }}>
        <span style={{ width: 22, height: 40, borderRadius: 4, background: p.side }} />
        <span style={{ flex: 1, height: 40, borderRadius: 4, background: p.surface, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ width: 28, height: 12, borderRadius: 3, background: accent }} />
        </span>
      </span>
      <span style={{ fontSize: 14, fontWeight: 600, fontSynthesis: 'none', fontFamily: FONT_STACKS[custom.font].title }}>{name}</span>
    </button>
  )
}

function ThemeCode({ appearance, change }: { appearance: Appearance; change: (a: Appearance) => void }): JSX.Element {
  const t = useTheme()
  const code = themeCode(appearance)
  const [paste, setPaste] = useState('')
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const btn = { height: 36, padding: '0 14px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' } as const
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
    <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12, ...pane(t) }}>
      <span style={{ fontSize: 13, fontWeight: 600 }}>Partilhar este tema</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        <code data-testid="theme-code" style={{ fontFamily: FONT_STACKS.maquina.body, fontSize: 13, userSelect: 'text', overflowWrap: 'anywhere' }}>{code}</code>
        <button type="button" className="ag-btn" onClick={copy} style={btn}>Copiar</button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); use() }} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <input
          aria-label="Código de um amigo" placeholder="Cola aqui o código de um amigo" value={paste} onChange={(e) => { setPaste(e.target.value); setNote(null) }} spellCheck={false}
          style={{ flex: '1 1 260px', minWidth: 0, height: 36, boxSizing: 'border-box', padding: '0 14px', borderRadius: rad(12), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 }}
        />
        <button type="submit" className="ag-btn" disabled={!paste.trim()} style={{ ...btn, opacity: paste.trim() ? 1 : 0.5 }}>Usar código</button>
      </form>
      <span role="status" style={{ fontSize: 12, color: note && !note.ok ? t.warn : t.sub }}>{note?.text ?? 'O código só leva a aparência: nada da tua conta nem dos teus jogos.'}</span>
    </Panel>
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
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionTitle>O teu Início, por peças</SectionTitle>
      <Panel>
        {rows.map((k, i) => {
          const on = value.includes(k)
          const name = HOME_PIECES.find((p) => p.key === k)!.name
          return (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, padding: '4px 14px', borderBottom: i === rows.length - 1 ? undefined : `1px solid ${t.sep}` }}>
              <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 600, color: on ? t.text : t.sub, cursor: 'pointer' }}>
                <input type="checkbox" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])} style={{ accentColor: t.accentBtn }} />
                {name}
              </label>
              {on && (
                <>
                  <button type="button" aria-label={`Subir ${name}`} disabled={i === 0} onClick={() => move(i, -1)} style={{ ...arrow, opacity: i === 0 ? 0.35 : 1, cursor: i === 0 ? 'default' : 'pointer' }}>↑</button>
                  <button type="button" aria-label={`Descer ${name}`} disabled={i === value.length - 1} onClick={() => move(i, 1)} style={{ ...arrow, opacity: i === value.length - 1 ? 0.35 : 1, cursor: i === value.length - 1 ? 'default' : 'pointer' }}>↓</button>
                </>
              )}
            </div>
          )
        })}
      </Panel>
      <span style={{ fontSize: 12, color: t.sub }}>O destaque fica sempre no topo. Uma peça que ligues entra no fim, e só aparece quando tem alguma coisa para mostrar.</span>
    </section>
  )
}

function IconPicker({ style, onPick }: { style: AppStyle; onPick: (icon: AppStyle['icon']) => void }): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getProfile(), [], 'profile')
  const level = data?.level ?? 1
  return (
    <Field title="Ícone da app" help="Muda na janela, na barra de tarefas com a app aberta e junto ao relógio. O atalho do ambiente de trabalho fica com o de ouro.">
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
    </Field>
  )
}
