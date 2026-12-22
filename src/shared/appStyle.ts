import type { Appearance, ModeChoice } from './api'
import { DARK_TONES, LIGHT_TONES } from './tones'

/**
 * Personalização da app (temas completos, cor, fundo, letra, cantos, menu, peças do Início, avisos,
 * ícone e jogos a 100%). Vive em Appearance.custom; sem ela, a app fica como sempre foi.
 */
export interface Named<K extends string> { key: K; name: string }

export type PaletteKey = 'sempre' | 'ourox' | 'neon' | 'terminal' | 'bd' | 'cartucho' | 'abismo'
export type AccentKey = 'sempre' | 'ouro' | 'coral' | 'rosa' | 'violeta' | 'azul' | 'agua' | 'verde'
export type BackdropKey = 'nenhum' | 'dunas' | 'grelha' | 'ondas' | 'estrelas' | 'pontos' | 'ecra'
export type FontKey = 'atual' | 'redonda' | 'tecnica' | 'maquina' | 'pixel' | 'cartaz'
export type CornersKey = 'suaves' | 'retos' | 'redondos'
export type MenuKey = 'lado' | 'icones' | 'baixo'
export type ToastStyle = 'ilha' | 'epico' | 'cartucho' | 'minimo'
export type IconKey = 'ouro' | 'bronze' | 'prata' | 'safira' | 'obsidiana' | 'tema'
export type CompleteKey = 'nenhum' | 'selo' | 'moldura' | 'folha'
export type HomePiece = 'desafios' | 'continuar' | 'novidades' | 'recentes' | 'quase' | 'amigos' | 'breve' | 'dia'

export interface AppStyle {
  palette: PaletteKey
  accent: AccentKey
  backdrop: BackdropKey
  font: FontKey
  corners: CornersKey
  menu: MenuKey
  /** peças do Início à vista, por ordem (o destaque fica sempre no topo) */
  home: HomePiece[]
  toast: ToastStyle
  icon: IconKey
  complete: CompleteKey
}

/** Cores de um tema completo; as que faltam (raridades, verdes…) vêm do claro ou do escuro de sempre. */
export interface Palette {
  mode: ModeChoice
  bg: string
  side: string
  surface: string
  field: string
  text: string
  sub: string
  /** contorno dos painéis */
  edge: string
  /** grossura do contorno, em px */
  line: number
  /** sombra dura por baixo dos painéis (banda desenhada) */
  hard?: boolean
}

export const PALETTES: Record<Exclude<PaletteKey, 'sempre'>, Palette> = {
  ourox: { mode: 'escuro', bg: '#191713', side: '#121110', surface: '#262320', field: '#312D28', text: '#F6F1E6', sub: '#B8AE9C', edge: 'rgba(255,240,210,0.14)', line: 1 },
  neon: { mode: 'escuro', bg: '#170F2B', side: '#100A20', surface: '#241A3F', field: '#30234F', text: '#F5EEFF', sub: '#B9A9DC', edge: 'rgba(220,190,255,0.20)', line: 1 },
  terminal: { mode: 'escuro', bg: '#0A130D', side: '#060D08', surface: '#101D14', field: '#17291C', text: '#D8FFE0', sub: '#8DBD99', edge: 'rgba(125,255,160,0.28)', line: 1 },
  bd: { mode: 'claro', bg: '#F1CE4B', side: '#E6BE33', surface: '#FFFBEF', field: '#FFF3CC', text: '#17130A', sub: '#4F4633', edge: '#17130A', line: 2, hard: true },
  cartucho: { mode: 'escuro', bg: '#30344F', side: '#262A42', surface: '#3E4364', field: '#4A5075', text: '#FFF6DF', sub: '#C6C8DE', edge: 'rgba(255,246,223,0.24)', line: 2 },
  abismo: { mode: 'escuro', bg: '#06262F', side: '#041C24', surface: '#0C3641', field: '#134552', text: '#E6FBFA', sub: '#94C3C6', edge: 'rgba(160,240,235,0.18)', line: 1 }
}

/** Cada cor tem uma versão para fundos escuros e outra para claros. */
export const ACCENTS: Record<Exclude<AccentKey, 'sempre'>, { dark: string; light: string }> = {
  ouro: { dark: '#F4C452', light: '#7A4F00' },
  coral: { dark: '#FF8A66', light: '#B02410' },
  rosa: { dark: '#FF7BD0', light: '#A01269' },
  violeta: { dark: '#B79BFF', light: '#5E30BA' },
  azul: { dark: '#7FB0FF', light: '#1C4DAE' },
  agua: { dark: '#5FE0D0', light: '#0A5E59' },
  verde: { dark: '#7DF59B', light: '#18602E' }
}

export const PALETTE_NAMES: Named<PaletteKey>[] = [
  { key: 'sempre', name: 'De sempre' }, { key: 'ourox', name: 'Ourox' }, { key: 'neon', name: 'Néon' }, { key: 'terminal', name: 'Terminal' },
  { key: 'bd', name: 'BD' }, { key: 'cartucho', name: 'Cartucho' }, { key: 'abismo', name: 'Abismo' }
]
export const ACCENT_NAMES: Named<AccentKey>[] = [
  { key: 'sempre', name: 'De sempre' }, { key: 'ouro', name: 'Ouro' }, { key: 'coral', name: 'Coral' }, { key: 'rosa', name: 'Rosa' },
  { key: 'violeta', name: 'Violeta' }, { key: 'azul', name: 'Azul' }, { key: 'agua', name: 'Água' }, { key: 'verde', name: 'Verde' }
]
export const BACKDROPS: Named<BackdropKey>[] = [
  { key: 'nenhum', name: 'Nenhum' }, { key: 'dunas', name: 'Dunas' }, { key: 'grelha', name: 'Grelha' }, { key: 'ondas', name: 'Ondas' },
  { key: 'estrelas', name: 'Estrelas' }, { key: 'pontos', name: 'Pontos' }, { key: 'ecra', name: 'Ecrã antigo' }
]
export const FONTS: Named<FontKey>[] = [
  { key: 'atual', name: 'Atual' }, { key: 'redonda', name: 'Redonda' }, { key: 'tecnica', name: 'Técnica' }, { key: 'maquina', name: 'Máquina' },
  { key: 'pixel', name: 'Píxel' }, { key: 'cartaz', name: 'Cartaz' }
]
export const CORNERS: Named<CornersKey>[] = [{ key: 'retos', name: 'Retos' }, { key: 'suaves', name: 'Suaves' }, { key: 'redondos', name: 'Redondos' }]
export const MENUS: Named<MenuKey>[] = [{ key: 'lado', name: 'Ao lado' }, { key: 'icones', name: 'Só ícones' }, { key: 'baixo', name: 'Em baixo' }]
export const TOAST_STYLES: Named<ToastStyle>[] = [{ key: 'ilha', name: 'Ilha' }, { key: 'epico', name: 'Épico' }, { key: 'cartucho', name: 'Cartucho' }, { key: 'minimo', name: 'Mínimo' }]
export const COMPLETE_STYLES: Named<CompleteKey>[] = [{ key: 'nenhum', name: 'Nada' }, { key: 'selo', name: 'Selo' }, { key: 'moldura', name: 'Moldura' }, { key: 'folha', name: 'Folha de ouro' }]
/** level: o nível a partir do qual o ícone se pode escolher */
export const APP_ICONS: (Named<IconKey> & { level: number })[] = [
  { key: 'ouro', name: 'Ouro', level: 1 }, { key: 'bronze', name: 'Bronze', level: 10 }, { key: 'prata', name: 'Prata', level: 30 },
  { key: 'safira', name: 'Safira', level: 80 }, { key: 'obsidiana', name: 'Obsidiana', level: 100 }, { key: 'tema', name: 'Do teu tema', level: 1 }
]
export const HOME_PIECES: Named<HomePiece>[] = [
  { key: 'desafios', name: 'Desafios' }, { key: 'continuar', name: 'Continuar a jogar' }, { key: 'novidades', name: 'Novidades da Steam' }, { key: 'recentes', name: 'Conquistas recentes' },
  { key: 'quase', name: 'Quase a cair' }, { key: 'amigos', name: 'Amigos a jogar' }, { key: 'breve', name: 'A sair em breve' }, { key: 'dia', name: 'Neste dia' }
]

/** A app como sempre foi. */
export const DEFAULT_APP_STYLE: AppStyle = {
  palette: 'sempre', accent: 'sempre', backdrop: 'nenhum', font: 'atual', corners: 'suaves', menu: 'lado',
  home: ['desafios', 'continuar', 'novidades', 'recentes'], toast: 'ilha', icon: 'ouro', complete: 'nenhum'
}

/** O que cada tema completo muda de uma vez. */
type ThemeParts = Pick<AppStyle, 'accent' | 'backdrop' | 'font' | 'corners' | 'menu'>
const PARTS: Record<PaletteKey, ThemeParts> = {
  sempre: { accent: 'sempre', backdrop: 'nenhum', font: 'atual', corners: 'suaves', menu: 'lado' },
  ourox: { accent: 'ouro', backdrop: 'dunas', font: 'atual', corners: 'suaves', menu: 'lado' },
  neon: { accent: 'rosa', backdrop: 'grelha', font: 'tecnica', corners: 'retos', menu: 'icones' },
  terminal: { accent: 'verde', backdrop: 'ecra', font: 'maquina', corners: 'retos', menu: 'lado' },
  bd: { accent: 'coral', backdrop: 'pontos', font: 'cartaz', corners: 'retos', menu: 'lado' },
  cartucho: { accent: 'coral', backdrop: 'estrelas', font: 'pixel', corners: 'retos', menu: 'baixo' },
  abismo: { accent: 'agua', backdrop: 'ondas', font: 'redonda', corners: 'redondos', menu: 'baixo' }
}

export const styleOf = (a: Appearance): AppStyle => a.custom ?? DEFAULT_APP_STYLE

/** A paleta em uso: a lua/sol da barra troca o tema pelos tons normais do outro modo. */
export function activePalette(a: Appearance): Palette | null {
  const k = styleOf(a).palette
  if (k === 'sempre') return null
  const p = PALETTES[k]
  return p.mode === a.mode ? p : null
}

/** Aplica um tema completo. As peças do Início, o aviso, o ícone e os 100% não mudam. */
export function applyTheme(a: Appearance, palette: PaletteKey): Appearance {
  const custom = { ...styleOf(a), palette, ...PARTS[palette] }
  if (palette === 'sempre') return { ...a, colors: 'jogo', look: 'vidro', layout: 'blocos', custom }
  return { ...a, mode: PALETTES[palette].mode, colors: 'app', look: 'solido', layout: 'blocos', custom }
}

/** Ficheiro do ícone (build/icones); null = o de ouro, que já vem no instalador. */
export function iconFile(s: AppStyle): string | null {
  if (s.icon === 'ouro') return null
  return s.icon === 'tema' ? `tema-${s.accent}` : s.icon
}

export interface ToastLook {
  style: ToastStyle
  /** cor do aviso Mínimo e Cartucho (#RRGGBB) */
  color: string
}
export function toastLook(a: Appearance): ToastLook {
  const s = styleOf(a)
  return { style: s.toast, color: ACCENTS[s.accent === 'sempre' ? 'ouro' : s.accent].dark }
}

const has = <K extends string>(list: readonly Named<K>[], v: unknown): v is K => list.some((o) => o.key === v)

/** Lê o que está guardado: cada campo estranho volta ao de origem. */
export function parseAppStyle(raw: unknown): AppStyle {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const pick = <K extends string>(list: readonly Named<K>[], v: unknown, d: K): K => (has(list, v) ? v : d)
  const d = DEFAULT_APP_STYLE
  return {
    palette: pick(PALETTE_NAMES, o.palette, d.palette),
    accent: pick(ACCENT_NAMES, o.accent, d.accent),
    backdrop: pick(BACKDROPS, o.backdrop, d.backdrop),
    font: pick(FONTS, o.font, d.font),
    corners: pick(CORNERS, o.corners, d.corners),
    menu: pick(MENUS, o.menu, d.menu),
    home: Array.isArray(o.home) ? [...new Set(o.home.filter((p): p is HomePiece => has(HOME_PIECES, p)))] : [...d.home],
    toast: pick(TOAST_STYLES, o.toast, d.toast),
    icon: pick(APP_ICONS, o.icon, d.icon),
    complete: pick(COMPLETE_STYLES, o.complete, d.complete)
  }
}

/** Valida o que vem da janela; null se algum campo não existir. */
export function checkAppStyle(raw: unknown): AppStyle | null {
  if (!raw || typeof raw !== 'object') return null
  const clean = parseAppStyle(raw)
  const o = raw as Record<string, unknown>
  const same = (Object.keys(clean) as (keyof AppStyle)[]).every((k) => JSON.stringify(clean[k]) === JSON.stringify(o[k]))
  return same ? clean : null
}

// ---- código do tema ----

/** As três primeiras letras de cada opção; dentro de cada lista não há duas iguais (há um teste). */
export const token = (key: string): string => key.slice(0, 3).toUpperCase()
const LOOKS: Named<Appearance['look']>[] = [{ key: 'vidro', name: '' }, { key: 'solido', name: '' }]
const COLORS: Named<Appearance['colors']>[] = [{ key: 'jogo', name: '' }, { key: 'app', name: '' }]
const LAYOUTS: Named<Appearance['layout']>[] = [{ key: 'blocos', name: '' }, { key: 'continuo', name: '' }]
export const CODE_LISTS: readonly (readonly { key: string }[])[] = [PALETTE_NAMES, ACCENT_NAMES, BACKDROPS, FONTS, CORNERS, MENUS, LOOKS, COLORS, LAYOUTS, [...DARK_TONES, ...LIGHT_TONES]]

/** OUROX-NEO-ROS-GRE-TEC-RET-ICO-SOL-APP-BLO-GRA: só a aparência, nada da conta nem dos jogos. */
export function themeCode(a: Appearance): string {
  const s = styleOf(a)
  const palette = activePalette(a) ? s.palette : 'sempre'
  const tone = a.mode === 'claro' ? a.lightTone : a.darkTone
  return ['ourox', palette, s.accent, s.backdrop, s.font, s.corners, s.menu, a.look, a.colors, a.layout, tone].map((k, i) => (i === 0 ? 'OUROX' : token(k))).join('-')
}

/** Aplica o código de um amigo por cima da aparência atual; null se não for um código válido. */
export function applyThemeCode(a: Appearance, code: string): Appearance | null {
  const parts = code.trim().toUpperCase().split('-')
  if (parts.shift() !== 'OUROX' || parts.length !== CODE_LISTS.length) return null
  const keys = CODE_LISTS.map((list, i) => list.find((o) => token(o.key) === parts[i])?.key)
  if (keys.some((k) => k === undefined)) return null
  const [palette, accent, backdrop, font, corners, menu, look, colors, layout, tone] = keys as string[]
  const light = LIGHT_TONES.some((t) => t.key === tone)
  const mode: ModeChoice = palette === 'sempre' ? (light ? 'claro' : 'escuro') : PALETTES[palette as keyof typeof PALETTES].mode
  if ((mode === 'claro') !== light) return null
  return {
    ...a, mode, look: look as Appearance['look'], colors: colors as Appearance['colors'], layout: layout as Appearance['layout'],
    ...(light ? { lightTone: tone } : { darkTone: tone }),
    custom: { ...styleOf(a), palette, accent, backdrop, font, corners, menu } as AppStyle
  }
}
