import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ACCENT_SWATCHES, type ProfileCustom } from '../../../../shared/profileCustom'
import { NO_SCENE, sceneOf } from '../../../../shared/cosmetics'
import { TAG_GROUPS } from '../../../../shared/profileTags'
import { outlineSrc, sceneSrc, softSrc } from '../../cosmeticArt'
import { glass, rad } from '../../glass'
import { Avatar, bannerSrc } from '../../look'
import { PlateBlock } from '../../placas/PlateBlock'
import { BANNER_GRADIENTS } from '../../profileFrames'
import { useTheme } from '../../theme'
import { COSMETICS_CSS } from '../Cosmetics'
import { CardGroups, NameFxGroup, OpeningGroup, OutlineGroup, ParticlesGroup, ShapeGroup, ThemesGroups, TintGroup } from '../ProfileArtEditor'
import {
  AccentGroup, BackgroundGroup, BannerEdgeGroup, BannerGroup, EDITOR_CSS, EarnedTagsGroup, EmblemGroup, HeaderGroup, LevelTagsGroup, NameFontGroup, NameGroup, PanelsGroup, PhotoFrameGroup, PhotoGroup,
  SectionsGroup, StickersGroup, TagFxGroup, TagsCount, TitleEffectGroup, TitleGroup, TitleIdeasGroup, type EditorProps
} from '../ProfileEditor'
import { PetPicker, PetPicture } from '../PetPicker'
import { NAME_STYLE } from '../ProfileHead'
import { calm } from '../motion'
import { TITLE_BAR_HEIGHT } from '../TitleBar'
import { Chevron, FoldCtx, InnerCtx, type Inner } from './Block'
import { LayoutMenu } from './LayoutMenu'
import { MENUS, groupValue, menuValue, place, resetAll, resetMenu, searchEditor, type GroupId, type MenuKey, type Place } from './menus'
import { Stage, StageCtx, type StageRoom } from './Stage'

/** Os grupos de cada menu, pela ordem de MENUS (confirmada num teste). */
const BODY: Record<MenuKey, (p: EditorProps) => JSX.Element> = {
  temas: (p) => <ThemesGroups {...p} />,
  foto: (p) => <><PhotoGroup {...p} /><ShapeGroup {...p} /><PhotoFrameGroup {...p} /><EmblemGroup {...p} /></>,
  nome: (p) => <><NameGroup {...p} /><NameFontGroup {...p} /><NameFxGroup {...p} /><TitleGroup {...p} /><TitleIdeasGroup {...p} /><TitleEffectGroup {...p} /></>,
  etiquetas: (p) => <><TagsCount {...p} />{TAG_GROUPS.map((g) => <EarnedTagsGroup key={g.key} group={g.key} {...p} />)}<LevelTagsGroup {...p} /><TagFxGroup {...p} /></>,
  banner: (p) => <><BannerGroup {...p} /><HeaderGroup {...p} /><BannerEdgeGroup {...p} /><StickersGroup {...p} /></>,
  cores: (p) => <><AccentGroup {...p} /><TintGroup {...p} /><BackgroundGroup {...p} /><PanelsGroup {...p} /></>,
  efeitos: (p) => <><OutlineGroup {...p} /><ParticlesGroup {...p} /><OpeningGroup {...p} /></>,
  disposicao: (p) => <LayoutMenu {...p} sections={<SectionsGroup {...p} />} />,
  cartao: (p) => <CardGroups {...p} />,
  lista: (p) => <PlateBlock {...p} />,
  pet: ({ data, custom, onCustom, blocks }) => <PetPicker pets={data.pets} pieces={data.pieces} custom={custom} onCustom={onCustom} blocks={blocks} />
}
/** mexem no cabeçalho: ao entrar, o perfil volta ao cimo para se ver o que muda */
const ON_HEAD = new Set<MenuKey>(['temas', 'foto', 'nome', 'etiquetas', 'banner', 'cores', 'efeitos'])
const PARTS = [...new Set(MENUS.map((m) => m.part))]

const CSS = `
.pe-row{background:transparent;transition:background .14s ease}
.pe-row:hover,.pe-row:focus-visible{background:var(--pe-hover)}
@keyframes pe-in{from{opacity:0;transform:translateX(18px)}}
@keyframes pe-out{from{opacity:0;transform:translateX(-18px)}}
@keyframes pe-opens{from{opacity:0;transform:translateY(-6px)}}
@keyframes pe-stage{from{opacity:0}}
.pe-in{animation:pe-in .2s ease-out}
.pe-out{animation:pe-out .2s ease-out}
.pe-opens{animation:pe-opens .18s ease-out}
.pe-stage{animation:pe-stage .22s ease-out}
@media (prefers-reduced-motion:reduce){.pe-in,.pe-out,.pe-opens,.pe-stage{animation:none}}`

interface Step { can: boolean; run: () => void }
export interface PanelProps extends EditorProps {
  /** o menu e o grupo abertos; null é a lista. Também se abrem ao carregar numa parte do perfil */
  place: Place | null
  onPlace: (p: Place | null) => void
  /** com o rato num menu, o que ele muda no perfil */
  onPoint: (m: MenuKey | null) => void
  undo: Step
  redo: Step
}

const TYPING = 'textarea, select, input:not([type=range]):not([type=color]):not([type=checkbox]):not([type=radio])'
const different = (a: ProfileCustom, b: ProfileCustom): boolean => JSON.stringify(a) !== JSON.stringify(b)
/** a página que desliza e que tem o painel lá dentro */
const scroller = (from: HTMLElement | null): HTMLElement | null => {
  for (let x = from?.parentElement ?? null; x; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(x).overflowY)) return x
  return null
}

const MIN_PANEL = 320
/** Até ao fundo do que se vê da página. Nos temas com o menu em cima, o painel começa mais abaixo e ganha esse espaço ao deslizar. */
export const panelHeight = (view: { top: number; bottom: number }, from: number): number => Math.max(MIN_PANEL, view.bottom - Math.max(view.top, from))

/** Editar perfil: painel à direita com uma lista de menus, e o perfil à vista ao lado. */
export function ProfileEditor({ place: at, onPlace, onPoint, undo, redo, ...p }: PanelProps): JSX.Element {
  const t = useTheme()
  const { custom, blocks } = p
  const [text, setText] = useState('')
  const [room, setRoom] = useState<StageRoom | null>(null)
  /** o ecrã aberto dentro do menu: um bloco, ou a lista para juntar outro */
  const [inner, setInner] = useState<Inner | null>(null)
  const aside = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  /** o foco só muda de sítio quando o menu se abriu aqui dentro: num autocolante do perfil, as setas continuam a ser dele */
  const inside = useRef<{ from: MenuKey | null } | null>(null)
  const M = MENUS.find((m) => m.key === at?.menu) ?? null

  const go = (to: Place): void => { inside.current = { from: null }; onPoint(null); setText(''); onPlace(to) }
  const leave = (): void => { inside.current = { from: M?.key ?? null }; onPlace(null) }
  const goUp = (): void => (inner ? inner.back() : leave())
  useLayoutEffect(() => {
    body.current?.scrollTo?.({ top: 0 })
    const moved = inside.current
    inside.current = null
    if (!moved) return
    if (M) back.current?.focus({ preventScroll: true })
    else body.current?.querySelector<HTMLElement>(`[data-menu="${moved.from}"]`)?.focus()
  }, [M?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    body.current?.scrollTo?.({ top: 0 })
    // quem carregou no botão que abriu este ecrã já não o tem; sem andar com a página, que pode ir a caminho de um bloco
    if (inner && (!document.activeElement || document.activeElement === document.body)) back.current?.focus({ preventScroll: true })
  }, [inner?.name]) // eslint-disable-line react-hooks/exhaustive-deps
  // carregar num bloco do perfil abre o painel dele; sair do menu larga-o
  useEffect(() => { if (blocks.selected !== null && M?.key !== 'disposicao') onPlace(place('disposicao')) }, [blocks.selected]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (M?.key !== 'disposicao' && blocks.selected !== null) blocks.select(null) }, [M?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const steps = useRef({ undo, redo })
  steps.current = { undo, redo }
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase()
      if (!(e.ctrlKey || e.metaKey) || (k !== 'z' && k !== 'y') || e.defaultPrevented) return
      // num campo de texto é do campo; numa janela por cima (o cartão, recortar) é dela
      if (e.target instanceof HTMLElement && e.target.matches(TYPING)) return
      if (document.querySelector('[role="dialog"]')) return
      e.preventDefault()
      const s = k === 'y' || e.shiftKey ? steps.current.redo : steps.current.undo
      if (s.can) s.run()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (M && ON_HEAD.has(M.key)) scroller(aside.current)?.scrollTo?.({ top: 0, behavior: calm() ? 'auto' : 'smooth' })
  }, [M?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const fit = (): void => {
      const el = aside.current
      if (!el?.parentElement) return
      const page = scroller(el)?.getBoundingClientRect()
      el.style.height = `${panelHeight({ top: page?.top ?? TITLE_BAR_HEIGHT, bottom: Math.min(window.innerHeight, page?.bottom ?? window.innerHeight) }, el.parentElement.getBoundingClientRect().top)}px`
    }
    fit()
    window.addEventListener('resize', fit)
    document.addEventListener('scroll', fit, true)
    return () => { window.removeEventListener('resize', fit); document.removeEventListener('scroll', fit, true) }
  })
  // o grupo que se abre fica à vista
  useEffect(() => {
    const box = body.current
    const el = at?.group && box?.querySelector<HTMLElement>(`[data-group="${at.group}"]`)
    if (!box || !el) return
    const a = el.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    if (a.top < b.top || a.bottom > b.bottom) box.scrollTo?.({ top: box.scrollTop + a.top - b.top - 12, behavior: calm() ? 'auto' : 'smooth' })
  }, [at])
  useEffect(() => () => onPoint(null), []) // eslint-disable-line react-hooks/exhaustive-deps

  const clean = M && resetMenu(custom, M.key)
  const hits = M ? [] : searchEditor(text)
  const searching = text.trim().length >= 2
  const btn: CSSProperties = { height: 36, padding: '0 14px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }
  const quiet: CSSProperties = { ...btn, height: 34, padding: '0 8px', border: 0, color: t.sub }
  const row = (key: string, menu: MenuKey, name: string, value: string, to: Place, own: boolean): JSX.Element => (
    <button key={key} type="button" className="pe-row" aria-label={name} aria-description={value} data-menu={own ? menu : undefined} onClick={() => go(to)} onMouseEnter={() => onPoint(menu)} onMouseLeave={() => onPoint(null)}
      style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 46, padding: '5px 8px', border: 0, borderRadius: rad(12), color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
      <MenuSample menu={menu} p={p} />
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span style={{ fontSize: 14, fontWeight: 650 }}>{name}</span>
        <span style={{ fontSize: 12, color: t.sub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</span>
      </span>
      <span style={{ color: t.sub }}><Chevron to="direita" /></span>
    </button>
  )
  const fold = {
    open: at?.group ?? null,
    toggle: (id: GroupId): void => { if (M) onPlace({ menu: M.key, group: at?.group === id ? null : id }) },
    value: (id: GroupId): string => groupValue(p, id)
  }
  const onKey = (e: React.KeyboardEvent<HTMLElement>): void => {
    // as janelas abertas daqui (recortar, editor do cartão) tratam do Esc delas
    if (e.key !== 'Escape' || e.defaultPrevented || !e.currentTarget.contains(e.target as Node)) return
    if (M) { e.preventDefault(); goUp() }
    else if (text) { e.preventDefault(); setText('') }
  }

  return (
    <aside ref={aside} aria-label="Editor do perfil" onKeyDown={onKey}
      style={{ flex: '0 0 376px', width: 376, minWidth: 0, position: 'sticky', top: 0, zIndex: M?.key === 'cartao' ? 5 : undefined, alignSelf: 'flex-start', boxSizing: 'border-box', padding: '16px 16px 16px 0', display: 'flex' }}>
      <style>{EDITOR_CSS + COSMETICS_CSS + CSS}</style>
      {M?.key === 'cartao' && <Stage onRoom={setRoom} />}
      <section id="personalizar" aria-labelledby="pers-h" style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', borderRadius: rad(20), overflow: 'hidden', ...glass(t), ['--pf-acc' as string]: t.accentText, ['--pe-hover' as string]: t.fill }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 36, padding: M ? '12px 14px 10px 12px' : '14px 18px 10px' }}>
          {M && (
            <button ref={back} type="button" aria-label={inner ? `Voltar a ${M.name}` : 'Voltar a todos os menus'} onClick={goUp}
              style={{ ...btn, display: 'flex', alignItems: 'center', gap: 4, height: 34, padding: '0 10px 0 6px', border: 0, background: t.fill }}><Chevron to="esquerda" />Voltar</button>
          )}
          <h2 id="pers-h" style={{ margin: 0, flex: 1, minWidth: 0, fontSize: 16, fontWeight: 700, letterSpacing: '-0.01em' }}>{inner?.name ?? M?.name ?? 'Editar perfil'}</h2>
          {M && !inner && clean && different(clean, custom) && (
            <button type="button" onClick={() => p.onCustom(clean)} title={`Volta este menu ao de origem.${M.keeps ? ` ${M.keeps}` : ''}`} style={quiet}>Repor</button>
          )}
        </div>
        {!M && (
          <div style={{ padding: '0 18px 8px' }}>
            <input type="search" aria-label="Procurar no editor" placeholder="Procurar: moldura, dragão, título…" value={text} onChange={(e) => setText(e.target.value)}
              style={{ width: '100%', height: 38, boxSizing: 'border-box', padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14 }} />
          </div>
        )}
        <div ref={body} className="ag-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
          {M ? (
            <div key={M.key} className="pe-in" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '4px 14px 18px' }}>
              <StageCtx.Provider value={room}><InnerCtx.Provider value={setInner}><FoldCtx.Provider value={fold}>{BODY[M.key](p)}</FoldCtx.Provider></InnerCtx.Provider></StageCtx.Provider>
            </div>
          ) : (
            <div key="lista" className="pe-out" style={{ padding: '0 10px 12px' }}>
              {searching && hits.map((h, i) => row(`${h.menu}-${h.group}-${i}`, h.menu, h.name, h.where, place(h.menu, h.group), false))}
              {searching && <p role="status" style={{ margin: '14px 8px', fontSize: 13, color: t.sub }}>{hits.length === 0 ? `Nada com “${text.trim()}”.` : ''}</p>}
              {!searching && PARTS.map((part) => (
                <div key={part} role="group" aria-label={part || 'Temas'} style={{ paddingTop: part ? 8 : 0 }}>
                  {part && <h3 style={{ margin: '0 8px 2px', fontSize: 12, fontWeight: 600, color: t.sub }}>{part}</h3>}
                  {MENUS.filter((m) => m.part === part).map((m) => row(m.key, m.key, m.name, menuValue(p, m.key), place(m.key), true))}
                </div>
              ))}
              {!searching && (
                <button type="button" onClick={() => p.onCustom(resetAll(custom))} title="Volta todos os menus ao de origem. O título, o emblema, as etiquetas, as tuas imagens, a música, os meus cinco, a estante, o cartão Novo e os teus blocos ficam."
                  style={{ ...quiet, marginTop: 6 }}>Repor tudo</button>
              )}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, padding: '12px 18px 16px', borderTop: `1px solid ${t.sep}` }}>
          <button type="button" disabled={!undo.can} onClick={undo.run} title="Desfaz a última mudança (Ctrl+Z)" style={{ ...btn, opacity: undo.can ? 1 : 0.45, cursor: undo.can ? 'pointer' : 'default' }}>Anular</button>
          {redo.can && <button type="button" onClick={redo.run} title="Volta a pôr o que anulaste (Ctrl+Y)" style={btn}>Refazer</button>}
          <button type="button" onClick={p.onDone} style={{ ...btn, marginLeft: 'auto', padding: '0 18px', border: 0, background: t.accentBtn, color: t.onAccent, fontWeight: 700 }}>Concluir</button>
        </div>
      </section>
    </aside>
  )
}

/* ───────────── a amostra de cada linha ───────────── */

const full: CSSProperties = { width: '100%', height: '100%', objectFit: 'cover', display: 'block' }
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

function MenuSample({ menu, p }: { menu: MenuKey; p: EditorProps }): JSX.Element {
  const t = useTheme()
  const { data, custom: c, tags } = p
  const box: CSSProperties = { position: 'relative', flex: '0 0 44px', width: 44, height: 32, borderRadius: rad(9), overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: t.dark ? 'rgba(0,0,0,.3)' : 'rgba(20,26,40,.08)', color: t.text }
  const show = (inner: ReactNode, style: CSSProperties = {}): JSX.Element => <span aria-hidden="true" style={{ ...box, ...style }}>{inner}</span>
  const scene = sceneOf(c.scene) ? <img src={sceneSrc(c.scene, 't')} alt="" style={full} /> : null
  switch (menu) {
    case 'temas': return show(scene ?? <span style={{ fontSize: 16, color: t.sub }}>–</span>)
    case 'foto': return show(<Avatar url={data.customAvatarUrl ?? data.avatarUrl} name={data.name ?? 'Jogador'} emblem={null} size={32} shape={c.shape} />, { background: 'transparent', overflow: 'visible' })
    case 'nome': return show('Aa', { ...NAME_STYLE[c.nameFont], fontSize: 17, lineHeight: 1, letterSpacing: 0 })
    case 'etiquetas': return show([0, 1, 2].map((i) => <i key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: tags[i] ? t.accentText : t.sep }} />), { gap: 4 })
    case 'banner': {
      const b = data.banner
      const src = b.kind === 'preset' ? bannerSrc(b.key) : b.url
      return show(c.scene !== NO_SCENE && scene ? scene : src && <img src={src} alt="" style={full} />, b.kind === 'preset' && BANNER_GRADIENTS[b.key] ? { background: BANNER_GRADIENTS[b.key] } : {})
    }
    case 'cores': {
      const s = ACCENT_SWATCHES.find((x) => x.key === c.accent)
      const [a, b] = s ? [s.text, s.button] : c.accent.startsWith('#') ? [c.accent, c.accent] : [t.accentText, t.accentBtn]
      return show(null, { background: `linear-gradient(115deg, ${a} 50%, ${b} 50%)` })
    }
    case 'efeitos': {
      const src = softSrc(c.outline) ?? outlineSrc(c.outline)
      return show(src ? <img src={src} alt="" style={{ ...full, objectFit: 'fill' }} />
        : <svg width="18" height="18" viewBox="0 0 24 24" {...line}><path d="M12 3l1.9 5.6L19.5 10.5 13.9 12.4 12 18l-1.9-5.6L4.5 10.5l5.6-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" /></svg>)
    }
    case 'disposicao': return show(<svg width="24" height="20" viewBox="0 0 24 20" fill="currentColor" opacity=".75"><rect width="24" height="5" rx="1.5" /><rect y="7" width="11" height="6" rx="1.5" /><rect x="13" y="7" width="11" height="13" rx="1.5" /><rect y="15" width="11" height="5" rx="1.5" /></svg>)
    case 'cartao': return show(<svg width="18" height="24" viewBox="0 0 18 24" {...line}><rect x="1" y="1" width="16" height="22" rx="3" /><circle cx="9" cy="8.5" r="3" /><path d="M5 16h8M6.5 19h5" /></svg>)
    case 'lista': return show(<svg width="26" height="18" viewBox="0 0 26 18" {...line}><circle cx="4" cy="4" r="2.4" /><path d="M10 4h14M10 14h14" /><circle cx="4" cy="14" r="2.4" /></svg>)
    case 'pet': return show(c.pet ? <PetPicture pet={c.pet} open size={30} />
      : <svg width="20" height="20" viewBox="0 0 24 24" {...line}><path d="M12 12c-3 0-5.5 2.8-5.5 5.2 0 1.7 1.3 2.5 2.8 2.3 1-.1 1.8-.5 2.7-.5s1.7.4 2.7.5c1.5.2 2.8-.6 2.8-2.3C17.5 14.8 15 12 12 12z" /><ellipse cx="5" cy="10.5" rx="1.7" ry="2.2" /><ellipse cx="9.3" cy="6" rx="1.7" ry="2.3" /><ellipse cx="14.7" cy="6" rx="1.7" ry="2.3" /><ellipse cx="19" cy="10.5" rx="1.7" ry="2.2" /></svg>)
  }
}
