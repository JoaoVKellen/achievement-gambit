import type { Appearance, ModeChoice } from './api'
import { DARK_TONES, LIGHT_TONES } from './tones'

/**
 * Personalização da app (temas completos, cor, fundo, letra, cantos, menu, peças do Início, avisos,
 * ícone e jogos a 100%). Vive em Appearance.custom; sem ela, a app fica como sempre foi.
 */
export interface Named<K extends string> { key: K; name: string }

export type PaletteKey = 'sempre' | 'ourox' | 'neon' | 'terminal' | 'bd' | 'cartucho' | 'abismo' | SkinKey
/** Temas que mudam também a disposição do Início, o menu e as bordas. */
export type SkinKey = 'azulejo' | 'fanzine' | 'secretaria' | 'grimorio' | 'cassete' | 'metro' | SceneKey | ConsoleKey
/** Dos temas acima, os que têm um cenário e uma letra só deles, com o mesmo nome. */
export type SceneKey = 'eclipse' | 'cripta' | 'vitral' | 'horizonte' | 'espectro' | 'tarot' | 'novela' | 'aero'
/** Os inspirados em consolas: mudam todos os ecrãs, têm arranque e aviso próprios (src/renderer/src/consolas). */
export type ConsoleKey = 'torres' | 'onda' | 'canais' | 'encaixe'
export type AccentKey = 'sempre' | 'ouro' | 'coral' | 'rosa' | 'violeta' | 'azul' | 'agua' | 'verde'
export type BackdropKey = 'nenhum' | 'dunas' | 'grelha' | 'ondas' | 'estrelas' | 'pontos' | 'ecra' | 'azulejos' | 'colagem' | 'livro' | 'fita' | 'linhas' | SceneKey | 'torres' | 'seda' | 'canais' | 'encaixe'
export type FontKey = 'atual' | 'redonda' | 'tecnica' | 'maquina' | 'pixel' | 'cartaz' | 'faianca' | 'recorte' | 'sistema' | 'gotica' | 'video' | 'sinal' | SceneKey | ConsoleKey
export type CornersKey = 'suaves' | 'retos' | 'redondos'
export type MenuKey = 'lado' | 'icones' | 'baixo' | SkinMenu
export type SkinMenu = 'mosaico' | 'recortes' | 'ambiente' | 'fitas' | 'gravador' | 'metro'
  | 'fases' | 'lapides' | 'ogivas' | 'orbita' | 'letreiro' | 'cartas' | 'comandos' | 'bolhas'
  | 'anel' | 'cruzada' | 'canais' | 'doca'
/** Moldura desenhada à volta dos painéis, dos cartões e das janelas. */
export type BorderKey = 'nenhuma' | Exclude<SkinKey, 'cripta' | ConsoleKey> | 'caveiras' | 'morcegos'
/** 'tema': o do tema de consola em uso; nos outros temas é igual a 'ilha' */
export type ToastStyle = 'ilha' | 'epico' | 'cartucho' | 'minimo' | 'tema'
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
  border: BorderKey
  /** peças do Início à vista, por ordem (o destaque fica sempre no topo) */
  home: HomePiece[]
  toast: ToastStyle
  icon: IconKey
  complete: CompleteKey
  /** o arranque dos temas de consola, ao abrir a janela */
  boot: boolean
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
  /** cor própria do tema (texto e botões), quando a Cor da app fica "De sempre" */
  accent?: { text: string; btn: string; bright: string }
  /** cor da parede, quando o texto não assenta diretamente nela */
  wall?: string
  /** as cores do outro modo, nos temas que têm claro e escuro */
  alt?: Omit<Palette, 'alt'>
}

export const PALETTES: Record<Exclude<PaletteKey, 'sempre'>, Palette> = {
  ourox: { mode: 'escuro', bg: '#191713', side: '#121110', surface: '#262320', field: '#312D28', text: '#F6F1E6', sub: '#B8AE9C', edge: 'rgba(255,240,210,0.14)', line: 1 },
  neon: { mode: 'escuro', bg: '#170F2B', side: '#100A20', surface: '#241A3F', field: '#30234F', text: '#F5EEFF', sub: '#B9A9DC', edge: 'rgba(220,190,255,0.20)', line: 1 },
  terminal: { mode: 'escuro', bg: '#0A130D', side: '#060D08', surface: '#101D14', field: '#17291C', text: '#D8FFE0', sub: '#8DBD99', edge: 'rgba(125,255,160,0.28)', line: 1 },
  bd: { mode: 'claro', bg: '#F1CE4B', side: '#E6BE33', surface: '#FFFBEF', field: '#FFF3CC', text: '#17130A', sub: '#4F4633', edge: '#17130A', line: 2, hard: true },
  cartucho: { mode: 'escuro', bg: '#30344F', side: '#262A42', surface: '#3E4364', field: '#4A5075', text: '#FFF6DF', sub: '#C6C8DE', edge: 'rgba(255,246,223,0.24)', line: 2 },
  abismo: { mode: 'escuro', bg: '#06262F', side: '#041C24', surface: '#0C3641', field: '#134552', text: '#E6FBFA', sub: '#94C3C6', edge: 'rgba(160,240,235,0.18)', line: 1 },
  azulejo: { mode: 'claro', bg: '#F1F5FB', side: '#DDE7F5', surface: '#FBFDFF', field: '#E6EEF9', text: '#122F66', sub: '#3B5790', edge: '#1D4FA3', line: 2, accent: { text: '#1D4FA3', btn: '#F0B429', bright: '#FFD36B' } },
  fanzine: { mode: 'claro', bg: '#DEDDD7', side: '#CFCEC7', surface: '#FFFFFF', field: '#F4F3EE', text: '#111111', sub: '#3F3F3C', edge: '#111111', line: 2, accent: { text: '#A8003F', btn: '#FF2E7E', bright: '#FFE14A' } },
  secretaria: { mode: 'claro', bg: '#D4D2CC', side: '#C4C2BC', surface: '#E4E2DD', field: '#FFFFFF', text: '#111111', sub: '#3A3A3A', edge: '#6B6B6B', line: 1, wall: '#2F6F73', accent: { text: '#1C2F8C', btn: '#1C2F8C', bright: '#A9C6FF' } },
  grimorio: { mode: 'claro', bg: '#EDD9AC', side: '#DDC289', surface: '#F5E7C6', field: '#FBF1D9', text: '#2C190C', sub: '#5A3D25', edge: '#8A5A2C', line: 1, wall: '#22110D', accent: { text: '#8E1B1B', btn: '#8E1B1B', bright: '#F2C65A' } },
  cassete: { mode: 'escuro', bg: '#1420C8', side: '#0C1489', surface: '#0F18A6', field: '#0C1489', text: '#FFFFFF', sub: '#D5DBFF', edge: '#FFFFFF', line: 3, accent: { text: '#FFE45C', btn: '#FFFFFF', bright: '#FFE45C' } },
  metro: { mode: 'claro', bg: '#F5F6F4', side: '#E6E9E6', surface: '#FFFFFF', field: '#EDEFEC', text: '#14181C', sub: '#4B545C', edge: '#14181C', line: 2, accent: { text: '#B8231D', btn: '#C92A23', bright: '#FFC93C' } },
  eclipse: { mode: 'escuro', bg: '#090A0E', side: '#050609', surface: '#12141A', field: '#1D2028', text: '#F1F2F6', sub: '#B4B8C4', edge: 'rgba(220,226,240,0.24)', line: 1, accent: { text: '#FF6A55', btn: '#C9281B', bright: '#FF8A70' } },
  cripta: { mode: 'escuro', bg: '#13110D', side: '#0C0B08', surface: '#1E1B15', field: '#2B271E', text: '#F1E9D3', sub: '#BDB196', edge: '#6E624A', line: 1, accent: { text: '#E3CC90', btn: '#8F1A1A', bright: '#EBD9A6' } },
  vitral: { mode: 'escuro', bg: '#0D0F17', side: '#090A10', surface: '#171A26', field: '#232739', text: '#F5F0E1', sub: '#BDB9AE', edge: '#555B72', line: 2, accent: { text: '#FFBE55', btn: '#A81E2A', bright: '#FFD37A' } },
  horizonte: { mode: 'escuro', bg: '#060304', side: '#030102', surface: '#140A0A', field: '#221010', text: '#FFF1EA', sub: '#CBAEA3', edge: 'rgba(255,100,55,0.38)', line: 1, accent: { text: '#FF8A5A', btn: '#FF6A33', bright: '#FFC08A' } },
  espectro: { mode: 'escuro', bg: '#0A0A0A', side: '#000000', surface: '#121212', field: '#1F1F1F', text: '#F4F4F4', sub: '#B0B0B0', edge: '#F4F4F4', line: 2, accent: { text: '#FF5A5A', btn: '#D81E1E', bright: '#FFFFFF' } },
  tarot: { mode: 'escuro', bg: '#0D1430', side: '#080D22', surface: '#141D44', field: '#1F2A5A', text: '#F9F0D6', sub: '#C8C3AF', edge: '#B8923F', line: 1, accent: { text: '#EBC970', btn: '#DDB04A', bright: '#F6DC94' } },
  novela: { mode: 'escuro', bg: '#17123A', side: '#0F0B2A', surface: '#1F184C', field: '#2D2466', text: '#FFFFFF', sub: '#BFC9F5', edge: '#7FE0E8', line: 2, accent: { text: '#7FE0E8', btn: '#FF7FA8', bright: '#FFE08A' } },
  aero: { mode: 'claro', bg: '#DDF2FC', side: '#C6E8F9', surface: '#F3FBFF', field: '#E0F3FC', text: '#0B3049', sub: '#335C78', edge: '#8CC8E8', line: 1, wall: '#8FD3F5', accent: { text: '#0A5F98', btn: '#0F76BC', bright: '#A6F07A' } },
  torres: { mode: 'escuro', bg: '#050816', side: '#03050E', surface: '#0C1738', field: '#14234F', text: '#DCE9FF', sub: '#A3BBE4', edge: 'rgba(110,155,234,0.40)', line: 1, accent: { text: '#8CC0FF', btn: '#2A5BC4', bright: '#BBD6FF' } },
  onda: { mode: 'escuro', bg: '#0A2458', side: '#071B45', surface: '#0E2C69', field: '#17397F', text: '#FFFFFF', sub: '#C3D6F6', edge: 'rgba(255,255,255,0.22)', line: 1, accent: { text: '#A9D2FF', btn: '#FFFFFF', bright: '#BFE4FF' } },
  canais: { mode: 'claro', bg: '#E9EDF0', side: '#DDE4E9', surface: '#FFFFFF', field: '#F4F7F9', text: '#36424C', sub: '#55626D', edge: '#B4BDC5', line: 2, accent: { text: '#0A7196', btn: '#0B7CA6', bright: '#7FDCF7' } },
  encaixe: {
    mode: 'claro', bg: '#EFEFF1', side: '#E3E3E7', surface: '#FFFFFF', field: '#F6F6F8', text: '#2B2B2F', sub: '#5C5C66', edge: '#D3D3DA', line: 1, accent: { text: '#087A94', btn: '#087A94', bright: '#6FE3F2' },
    alt: { mode: 'escuro', bg: '#1F1F23', side: '#18181B', surface: '#2E2E34', field: '#3A3A41', text: '#F5F5F7', sub: '#B9B9C4', edge: '#494952', line: 1, accent: { text: '#5FDCF0', btn: '#12A9C9', bright: '#6FE3F2' } }
  }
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
  { key: 'bd', name: 'BD' }, { key: 'cartucho', name: 'Cartucho' }, { key: 'abismo', name: 'Abismo' },
  { key: 'azulejo', name: 'Azulejo' }, { key: 'fanzine', name: 'Fanzine' }, { key: 'secretaria', name: 'Secretária antiga' }, { key: 'grimorio', name: 'Grimório' },
  { key: 'cassete', name: 'Cassete' }, { key: 'metro', name: 'Metro' },
  { key: 'eclipse', name: 'Eclipse' }, { key: 'cripta', name: 'Cripta' }, { key: 'vitral', name: 'Vitral' }, { key: 'horizonte', name: 'Horizonte' }, { key: 'espectro', name: 'Espectro' }, { key: 'tarot', name: 'Tarot' }, { key: 'novela', name: 'Novela 98' }, { key: 'aero', name: 'Aero' },
  { key: 'torres', name: 'Torres' }, { key: 'onda', name: 'Onda' }, { key: 'canais', name: 'Canais' }, { key: 'encaixe', name: 'Encaixe' }
]
export const ACCENT_NAMES: Named<AccentKey>[] = [
  { key: 'sempre', name: 'De sempre' }, { key: 'ouro', name: 'Ouro' }, { key: 'coral', name: 'Coral' }, { key: 'rosa', name: 'Rosa' },
  { key: 'violeta', name: 'Violeta' }, { key: 'azul', name: 'Azul' }, { key: 'agua', name: 'Água' }, { key: 'verde', name: 'Verde' }
]
export const BACKDROPS: Named<BackdropKey>[] = [
  { key: 'nenhum', name: 'Nenhum' }, { key: 'dunas', name: 'Dunas' }, { key: 'grelha', name: 'Grelha' }, { key: 'ondas', name: 'Ondas' },
  { key: 'estrelas', name: 'Estrelas' }, { key: 'pontos', name: 'Pontos' }, { key: 'ecra', name: 'Ecrã antigo' },
  { key: 'azulejos', name: 'Azulejos' }, { key: 'colagem', name: 'Colagem' }, { key: 'livro', name: 'Livro aberto' }, { key: 'fita', name: 'Fita de vídeo' }, { key: 'linhas', name: 'Linhas de metro' },
  { key: 'eclipse', name: 'Eclipse' }, { key: 'cripta', name: 'Cripta' }, { key: 'vitral', name: 'Vitral' }, { key: 'horizonte', name: 'Horizonte' }, { key: 'espectro', name: 'Espectro' }, { key: 'tarot', name: 'Tarot' }, { key: 'novela', name: 'Novela 98' }, { key: 'aero', name: 'Aero' },
  { key: 'torres', name: 'Torres de vidro' }, { key: 'seda', name: 'Fita de luz' }, { key: 'canais', name: 'Riscas' }, { key: 'encaixe', name: 'Dois lados' }
]
export const FONTS: Named<FontKey>[] = [
  { key: 'atual', name: 'Atual' }, { key: 'redonda', name: 'Redonda' }, { key: 'tecnica', name: 'Técnica' }, { key: 'maquina', name: 'Máquina' },
  { key: 'pixel', name: 'Píxel' }, { key: 'cartaz', name: 'Cartaz' },
  { key: 'faianca', name: 'Faiança' }, { key: 'recorte', name: 'Recorte' }, { key: 'sistema', name: 'Sistema antigo' }, { key: 'gotica', name: 'Gótica' }, { key: 'video', name: 'Vídeo' }, { key: 'sinal', name: 'Sinalética' },
  { key: 'eclipse', name: 'Eclipse' }, { key: 'cripta', name: 'Cripta' }, { key: 'vitral', name: 'Vitral' }, { key: 'horizonte', name: 'Horizonte' }, { key: 'espectro', name: 'Espectro' }, { key: 'tarot', name: 'Tarot' }, { key: 'novela', name: 'Novela 98' }, { key: 'aero', name: 'Aero' },
  { key: 'torres', name: 'Torres' }, { key: 'onda', name: 'Onda' }, { key: 'canais', name: 'Canais' }, { key: 'encaixe', name: 'Encaixe' }
]
export const CORNERS: Named<CornersKey>[] = [{ key: 'retos', name: 'Retos' }, { key: 'suaves', name: 'Suaves' }, { key: 'redondos', name: 'Redondos' }]
export const MENUS: Named<MenuKey>[] = [{ key: 'lado', name: 'Ao lado' }, { key: 'icones', name: 'Só ícones' }, { key: 'baixo', name: 'Em baixo' },
  { key: 'mosaico', name: 'Azulejos' }, { key: 'recortes', name: 'Recortes, à direita' }, { key: 'ambiente', name: 'Ícones e barra de tarefas' }, { key: 'fitas', name: 'Fitas, em cima' },
  { key: 'gravador', name: 'Menu de vídeo' }, { key: 'metro', name: 'Linha de metro, em cima' },
  { key: 'fases', name: 'Fases da lua' }, { key: 'lapides', name: 'Lápides' }, { key: 'ogivas', name: 'Janelas em ogiva, em cima' }, { key: 'orbita', name: 'Em órbita' },
  { key: 'letreiro', name: 'Letreiro' }, { key: 'cartas', name: 'Leque de cartas, em baixo' }, { key: 'comandos', name: 'Janela de comandos, em baixo' }, { key: 'bolhas', name: 'Bolhas, em cima' },
  { key: 'anel', name: 'Lista de luz, à direita' }, { key: 'cruzada', name: 'Ícones em linha, em cima' }, { key: 'canais', name: 'Barra com relógio, em baixo' }, { key: 'doca', name: 'Botões redondos, em baixo' }
]
export const BORDERS: Named<BorderKey>[] = [
  { key: 'nenhuma', name: 'Nenhuma' }, { key: 'eclipse', name: 'Eclipses' }, { key: 'caveiras', name: 'Caveiras' }, { key: 'azulejo', name: 'Azulejo' }, { key: 'fanzine', name: 'Papel rasgado' },
  { key: 'secretaria', name: 'Caixa de computador' }, { key: 'grimorio', name: 'Runas' }, { key: 'cassete', name: 'Bobinas' }, { key: 'metro', name: 'Azulejo de metro' },
  { key: 'morcegos', name: 'Correntes e morcegos' }, { key: 'vitral', name: 'Vitral' }, { key: 'horizonte', name: 'Horizonte' }, { key: 'espectro', name: 'Espectro' }, { key: 'tarot', name: 'Tarot' }, { key: 'novela', name: 'Novela 98' }, { key: 'aero', name: 'Aero' }
]
export const TOAST_STYLES: Named<ToastStyle>[] = [{ key: 'ilha', name: 'Ilha' }, { key: 'epico', name: 'Épico' }, { key: 'cartucho', name: 'Cartucho' }, { key: 'minimo', name: 'Mínimo' }, { key: 'tema', name: 'Do tema' }]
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
  palette: 'sempre', accent: 'sempre', backdrop: 'nenhum', font: 'atual', corners: 'suaves', menu: 'lado', border: 'nenhuma',
  home: ['desafios', 'continuar', 'novidades', 'recentes'], toast: 'ilha', icon: 'ouro', complete: 'nenhum', boot: true
}

/** O que cada tema completo muda de uma vez. */
type ThemeParts = Pick<AppStyle, 'accent' | 'backdrop' | 'font' | 'corners' | 'menu' | 'border'>
const PARTS: Record<PaletteKey, ThemeParts> = {
  sempre: { accent: 'sempre', backdrop: 'nenhum', font: 'atual', corners: 'suaves', menu: 'lado', border: 'nenhuma' },
  ourox: { accent: 'ouro', backdrop: 'dunas', font: 'atual', corners: 'suaves', menu: 'lado', border: 'nenhuma' },
  neon: { accent: 'rosa', backdrop: 'grelha', font: 'tecnica', corners: 'retos', menu: 'icones', border: 'nenhuma' },
  terminal: { accent: 'verde', backdrop: 'ecra', font: 'maquina', corners: 'retos', menu: 'lado', border: 'nenhuma' },
  bd: { accent: 'coral', backdrop: 'pontos', font: 'cartaz', corners: 'retos', menu: 'lado', border: 'nenhuma' },
  cartucho: { accent: 'coral', backdrop: 'estrelas', font: 'pixel', corners: 'retos', menu: 'baixo', border: 'nenhuma' },
  abismo: { accent: 'agua', backdrop: 'ondas', font: 'redonda', corners: 'redondos', menu: 'baixo', border: 'nenhuma' },
  azulejo: { accent: 'sempre', backdrop: 'azulejos', font: 'faianca', corners: 'retos', menu: 'mosaico', border: 'azulejo' },
  fanzine: { accent: 'sempre', backdrop: 'colagem', font: 'recorte', corners: 'retos', menu: 'recortes', border: 'fanzine' },
  secretaria: { accent: 'sempre', backdrop: 'nenhum', font: 'sistema', corners: 'retos', menu: 'ambiente', border: 'secretaria' },
  grimorio: { accent: 'sempre', backdrop: 'livro', font: 'gotica', corners: 'retos', menu: 'fitas', border: 'grimorio' },
  cassete: { accent: 'sempre', backdrop: 'fita', font: 'video', corners: 'retos', menu: 'gravador', border: 'cassete' },
  metro: { accent: 'sempre', backdrop: 'linhas', font: 'sinal', corners: 'redondos', menu: 'metro', border: 'metro' },
  eclipse: { accent: 'sempre', backdrop: 'eclipse', font: 'eclipse', corners: 'suaves', menu: 'fases', border: 'eclipse' },
  cripta: { accent: 'sempre', backdrop: 'cripta', font: 'cripta', corners: 'retos', menu: 'lapides', border: 'caveiras' },
  vitral: { accent: 'sempre', backdrop: 'vitral', font: 'vitral', corners: 'retos', menu: 'ogivas', border: 'vitral' },
  horizonte: { accent: 'sempre', backdrop: 'horizonte', font: 'horizonte', corners: 'suaves', menu: 'orbita', border: 'horizonte' },
  espectro: { accent: 'sempre', backdrop: 'espectro', font: 'espectro', corners: 'retos', menu: 'letreiro', border: 'espectro' },
  tarot: { accent: 'sempre', backdrop: 'tarot', font: 'tarot', corners: 'retos', menu: 'cartas', border: 'tarot' },
  novela: { accent: 'sempre', backdrop: 'novela', font: 'novela', corners: 'retos', menu: 'comandos', border: 'novela' },
  aero: { accent: 'sempre', backdrop: 'aero', font: 'aero', corners: 'redondos', menu: 'bolhas', border: 'aero' },
  torres: { accent: 'sempre', backdrop: 'torres', font: 'torres', corners: 'retos', menu: 'anel', border: 'nenhuma' },
  onda: { accent: 'sempre', backdrop: 'seda', font: 'onda', corners: 'suaves', menu: 'cruzada', border: 'nenhuma' },
  canais: { accent: 'sempre', backdrop: 'canais', font: 'canais', corners: 'redondos', menu: 'canais', border: 'nenhuma' },
  encaixe: { accent: 'sempre', backdrop: 'encaixe', font: 'encaixe', corners: 'suaves', menu: 'doca', border: 'nenhuma' }
}

export const SCENES: readonly SceneKey[] = ['eclipse', 'cripta', 'vitral', 'horizonte', 'espectro', 'tarot', 'novela', 'aero']
export const isScene = (k: string): k is SceneKey => (SCENES as readonly string[]).includes(k)
export const CONSOLES: readonly ConsoleKey[] = ['torres', 'onda', 'canais', 'encaixe']
export const isConsole = (k: string | null | undefined): k is ConsoleKey => (CONSOLES as readonly string[]).includes(k ?? '')
const SKINS: readonly string[] = ['azulejo', 'fanzine', 'secretaria', 'grimorio', 'cassete', 'metro', ...SCENES, ...CONSOLES]
/** O tema que manda na disposição agora; null nos outros e quando a lua/sol pôs os tons do outro modo. */
export function activeSkin(a: Appearance): SkinKey | null {
  const k = styleOf(a).palette
  return SKINS.includes(k) && activePalette(a) ? (k as SkinKey) : null
}

export const styleOf = (a: Appearance): AppStyle => a.custom ?? DEFAULT_APP_STYLE

/** A paleta em uso: a lua/sol da barra troca o tema pelos tons normais do outro modo. */
export function activePalette(a: Appearance): Palette | null {
  const k = styleOf(a).palette
  if (k === 'sempre') return null
  const p = PALETTES[k]
  return p.mode === a.mode ? p : p.alt?.mode === a.mode ? p.alt : null
}

/** O arranque a mostrar quando a janela abre; null sem um tema de consola ou com o arranque desligado. */
export function bootSkin(a: Appearance): ConsoleKey | null {
  const k = activeSkin(a)
  return isConsole(k) && styleOf(a).boot ? k : null
}

/** Os temas de consola trazem o seu aviso, e levam-no ao sair; um aviso escolhido à mão fica. */
const toastWith = (now: ToastStyle, palette: PaletteKey): ToastStyle => (now === 'ilha' || now === 'tema' ? (isConsole(palette) ? 'tema' : 'ilha') : now)

/** Aplica um tema completo. As peças do Início, o ícone, os 100% e um aviso escolhido à mão não mudam. */
export function applyTheme(a: Appearance, palette: PaletteKey): Appearance {
  const now = styleOf(a)
  const custom = { ...now, palette, ...PARTS[palette], toast: toastWith(now.toast, palette) }
  if (palette === 'sempre') return { ...a, colors: 'jogo', look: 'vidro', layout: 'blocos', custom }
  const p = PALETTES[palette]
  return { ...a, mode: p.alt ? a.mode : p.mode, colors: 'app', look: 'solido', layout: 'blocos', custom }
}

/** Ficheiro do ícone (build/icones); null = o de ouro, que já vem no instalador. */
export function iconFile(s: AppStyle): string | null {
  if (s.icon === 'ouro') return null
  return s.icon === 'tema' ? `tema-${s.accent}` : s.icon
}

/** Estilo com que o aviso se desenha: 'tema' já resolvido. */
export type ToastShape = Exclude<ToastStyle, 'tema'> | ConsoleKey
export interface ToastLook {
  style: ToastShape
  /** cor do aviso Mínimo e Cartucho (#RRGGBB) */
  color: string
}
export function toastLook(a: Appearance): ToastLook {
  const s = styleOf(a)
  const skin = activeSkin(a)
  return { style: s.toast !== 'tema' ? s.toast : isConsole(skin) ? skin : 'ilha', color: ACCENTS[s.accent === 'sempre' ? 'ouro' : s.accent].dark }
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
    border: pick(BORDERS, o.border, d.border),
    home: Array.isArray(o.home) ? [...new Set(o.home.filter((p): p is HomePiece => has(HOME_PIECES, p)))] : [...d.home],
    toast: pick(TOAST_STYLES, o.toast, d.toast),
    icon: pick(APP_ICONS, o.icon, d.icon),
    complete: pick(COMPLETE_STYLES, o.complete, d.complete),
    boot: typeof o.boot === 'boolean' ? o.boot : d.boot
  }
}

/** Valida o que vem da janela; null se algum campo não existir. */
export function checkAppStyle(raw: unknown): AppStyle | null {
  if (!raw || typeof raw !== 'object') return null
  const clean = parseAppStyle(raw)
  // um aparelho com uma versão anterior ainda não fala das bordas nem do arranque
  const o: Record<string, unknown> = { border: DEFAULT_APP_STYLE.border, boot: DEFAULT_APP_STYLE.boot, ...raw }
  const same = (Object.keys(clean) as (keyof AppStyle)[]).every((k) => JSON.stringify(clean[k]) === JSON.stringify(o[k]))
  return same ? clean : null
}

// ---- código do tema ----

/** As três primeiras letras de cada opção; dentro de cada lista não há duas iguais (há um teste). */
export const token = (key: string): string => key.slice(0, 3).toUpperCase()
const LOOKS: Named<Appearance['look']>[] = [{ key: 'vidro', name: '' }, { key: 'solido', name: '' }]
const COLORS: Named<Appearance['colors']>[] = [{ key: 'jogo', name: '' }, { key: 'app', name: '' }]
const LAYOUTS: Named<Appearance['layout']>[] = [{ key: 'blocos', name: '' }, { key: 'continuo', name: '' }]
export const CODE_LISTS: readonly (readonly { key: string }[])[] = [PALETTE_NAMES, ACCENT_NAMES, BACKDROPS, FONTS, CORNERS, MENUS, LOOKS, COLORS, LAYOUTS, [...DARK_TONES, ...LIGHT_TONES], BORDERS]

/** OUROX-NEO-ROS-GRE-TEC-RET-ICO-SOL-APP-BLO-GRA: só a aparência, nada da conta nem dos jogos. */
export function themeCode(a: Appearance): string {
  const s = styleOf(a)
  const palette = activePalette(a) ? s.palette : 'sempre'
  const tone = a.mode === 'claro' ? a.lightTone : a.darkTone
  // sem borda, o código fica igual ao das versões anteriores e serve também nelas
  const border = s.border === 'nenhuma' ? [] : [s.border]
  return ['ourox', palette, s.accent, s.backdrop, s.font, s.corners, s.menu, a.look, a.colors, a.layout, tone, ...border].map((k, i) => (i === 0 ? 'OUROX' : token(k))).join('-')
}

/** Aplica o código de um amigo por cima da aparência atual; null se não for um código válido. */
export function applyThemeCode(a: Appearance, code: string): Appearance | null {
  const parts = code.trim().toUpperCase().split('-')
  if (parts.shift() !== 'OUROX') return null
  if (parts.length === CODE_LISTS.length - 1) parts.push(token('nenhuma'))
  if (parts.length !== CODE_LISTS.length) return null
  const keys = CODE_LISTS.map((list, i) => list.find((o) => token(o.key) === parts[i])?.key)
  if (keys.some((k) => k === undefined)) return null
  const [palette, accent, backdrop, font, corners, menu, look, colors, layout, tone, border] = keys as string[]
  const light = LIGHT_TONES.some((t) => t.key === tone)
  const p = palette === 'sempre' ? null : PALETTES[palette as keyof typeof PALETTES]
  const mode: ModeChoice = !p || p.alt ? (light ? 'claro' : 'escuro') : p.mode
  if ((mode === 'claro') !== light) return null
  return {
    ...a, mode, look: look as Appearance['look'], colors: colors as Appearance['colors'], layout: layout as Appearance['layout'],
    ...(light ? { lightTone: tone } : { darkTone: tone }),
    custom: { ...styleOf(a), palette, accent, backdrop, font, corners, menu, border, toast: toastWith(styleOf(a).toast, palette as PaletteKey) } as AppStyle
  }
}

// ---- os meus temas ----

/** Uma mistura guardada com nome; o código leva tudo o que é da aparência. */
export interface MyTheme { name: string; code: string }
export const MY_THEMES_MAX = 24
export const MY_THEME_NAME_MAX = 24

/** Lê o que está guardado ou vem da janela: sem nomes repetidos nem códigos desta app que não existam. */
export function parseMyThemes(raw: unknown, base: Appearance): MyTheme[] {
  const out: MyTheme[] = []
  for (const x of Array.isArray(raw) ? raw : []) {
    const name = typeof x?.name === 'string' ? x.name.replace(/\s+/g, ' ').trim().slice(0, MY_THEME_NAME_MAX) : ''
    const look = typeof x?.code === 'string' ? applyThemeCode(base, x.code) : null
    if (name && look && !out.some((o) => o.name === name)) out.push({ name, code: themeCode(look) })
  }
  return out.slice(0, MY_THEMES_MAX)
}
