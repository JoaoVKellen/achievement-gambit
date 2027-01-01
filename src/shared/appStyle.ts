import type { Appearance, ModeChoice } from './api'
import { DARK_TONES, LIGHT_TONES } from './tones'

/**
 * Personalização da app (temas completos, cor, fundo, letra, cantos, menu, peças do Início, avisos,
 * ícone e jogos a 100%). Vive em Appearance.custom; sem ela, a app fica como sempre foi.
 */
export interface Named<K extends string> { key: K; name: string }

/** Temas de uma conta só: a arte vem do servidor (server/extras.ts) e sem ela a app fica com o Ourox. Não entram em PALETTE_NAMES. */
export type OwnThemeKey = 'urso'
export type PaletteKey = 'sempre' | 'neon' | 'terminal' | 'bd' | 'cartucho' | 'abismo' | SkinKey
/** Temas que mudam também a disposição do Início, o menu e as bordas. */
export type SkinKey = 'terminal' | 'bd' | 'neon' | 'fanzine' | 'secretaria' | 'grimorio' | 'cassete' | SceneKey | ConsoleKey | PalcoKey | OwnThemeKey
/** Dos temas acima, os que têm um cenário e uma letra só deles, com o mesmo nome. */
export type SceneKey = 'eclipse' | 'espectro' | 'tarot' | 'novela' | 'aero'
/** Os inspirados em consolas: mudam todos os ecrãs e têm aviso próprio (src/renderer/src/consolas). */
export type ConsoleKey = 'torres' | 'onda' | 'encaixe'
/** Os que também são temas do Big Picture (src/renderer/src/palcos). prisma: chama-se Cristal; as três letras de "cripta", que saiu, são as mesmas. */
export type PalcoKey = 'prisma' | 'cinema' | 'conves'
export type AccentKey = 'sempre' | 'ouro' | 'coral' | 'rosa' | 'violeta' | 'azul' | 'agua' | 'verde'
/** 'foto': a fotografia do jogador, que nunca sai deste PC (saveOwnPhoto) */
export type BackdropKey = 'nenhum' | 'dunas' | 'grelha' | 'ondas' | 'estrelas' | 'pontos' | 'ecra' | 'colagem' | 'livro' | 'fita' | SceneKey | 'torres' | 'seda' | 'encaixe' | 'prisma' | 'cena' | OwnThemeKey | WallpaperKey | 'foto'
/** Fundos em alta definição (src/renderer/src/assets/fundos). */
export type WallpaperKey = 'montanha' | 'nebulosa' | 'cidade' | 'prado' | 'cerejeira' | 'oceano' | 'aurora'
/** quanto se escurece (ou clareia, nos temas claros) um fundo HD ou uma fotografia, para o texto se ler */
export type DimKey = 'pouco' | 'medio' | 'muito'
export type SoftKey = 'nitido' | 'leve' | 'forte'
export type FontKey = 'atual' | 'redonda' | 'tecnica' | 'maquina' | 'pixel' | 'cartaz' | 'recorte' | 'sistema' | 'gotica' | 'video' | SceneKey | ConsoleKey | 'prisma' | 'conves' | OwnThemeKey
export type CornersKey = 'suaves' | 'retos' | 'redondos'
export type MenuKey = 'lado' | 'icones' | 'baixo' | SkinMenu
export type SkinMenu = 'recortes' | 'ambiente' | 'fitas' | 'gravador'
  | 'fases' | 'letreiro' | 'cartas' | 'comandos' | 'bolhas'
  | 'anel' | 'cruzada' | 'doca'
  | 'coluna' | 'titulo' | 'botoes' | OwnThemeKey
/** Moldura desenhada à volta dos painéis, dos cartões e das janelas. */
export type BorderKey = 'nenhuma' | 'fanzine' | 'secretaria' | 'grimorio' | 'cassete' | SceneKey | 'caveiras' | 'morcegos'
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
  /** o arranque do tema, ao abrir a janela */
  boot: boolean
  /** o que se escolheu em cada opção do tema em uso (OPTIONS), pela mesma ordem */
  opts: string[]
  dim: DimKey
  soft: SoftKey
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
  /** a segunda cor do tema (luzes, céu, fachos) */
  duo?: string
  /** as cores do outro modo, nos temas que têm claro e escuro */
  alt?: Omit<Palette, 'alt'>
}

export const PALETTES: Record<Exclude<PaletteKey, 'sempre'>, Palette> = {
  neon: { mode: 'escuro', bg: '#150B2A', side: '#0E071E', surface: '#1F1438', field: '#2C1E4C', text: '#F8F0FF', sub: '#C0AFE2', edge: 'rgba(255,123,208,0.42)', line: 1, accent: { text: '#FF7BD0', btn: '#FF4FBF', bright: '#FF9ADB' }, duo: '#3FE8FF' },
  terminal: { mode: 'escuro', bg: '#050B07', side: '#030704', surface: '#08140C', field: '#0F2115', text: '#C9FFD6', sub: '#7FC493', edge: 'rgba(98,255,145,0.38)', line: 1, accent: { text: '#6BFF97', btn: '#4DF07E', bright: '#8CFFB0' } },
  bd: { mode: 'claro', bg: '#FFD91F', side: '#F7C600', surface: '#FFFDF4', field: '#FFF3CC', text: '#17130A', sub: '#3D3524', edge: '#17130A', line: 3, hard: true, accent: { text: '#B20A14', btn: '#E0141E', bright: '#FFE14D' }, duo: '#E0141E' },
  cartucho: { mode: 'escuro', bg: '#30344F', side: '#262A42', surface: '#3E4364', field: '#4A5075', text: '#FFF6DF', sub: '#C6C8DE', edge: 'rgba(255,246,223,0.24)', line: 2 },
  abismo: { mode: 'escuro', bg: '#06262F', side: '#041C24', surface: '#0C3641', field: '#134552', text: '#E6FBFA', sub: '#94C3C6', edge: 'rgba(160,240,235,0.18)', line: 1 },
  fanzine: { mode: 'escuro', bg: '#B20C18', side: '#930812', surface: '#121212', field: '#262626', text: '#FFFFFF', sub: '#DADADA', edge: '#FFFFFF', line: 2, accent: { text: '#FF6A6E', btn: '#E5131F', bright: '#FFFFFF' }, duo: '#7E0610' },
  secretaria: { mode: 'claro', bg: '#D4D2CC', side: '#C4C2BC', surface: '#E4E2DD', field: '#FFFFFF', text: '#111111', sub: '#3A3A3A', edge: '#6B6B6B', line: 1, wall: '#2F6F73', accent: { text: '#1C2F8C', btn: '#1C2F8C', bright: '#A9C6FF' } },
  grimorio: { mode: 'claro', bg: '#EDD9AC', side: '#DDC289', surface: '#F5E7C6', field: '#FBF1D9', text: '#2C190C', sub: '#5A3D25', edge: '#8A5A2C', line: 1, wall: '#22110D', accent: { text: '#8E1B1B', btn: '#8E1B1B', bright: '#F2C65A' } },
  cassete: { mode: 'escuro', bg: '#1420C8', side: '#0C1489', surface: '#0F18A6', field: '#0C1489', text: '#FFFFFF', sub: '#D5DBFF', edge: '#FFFFFF', line: 3, accent: { text: '#FFE45C', btn: '#FFFFFF', bright: '#FFE45C' } },
  eclipse: { mode: 'escuro', bg: '#090A0E', side: '#050609', surface: '#12141A', field: '#1D2028', text: '#F1F2F6', sub: '#B4B8C4', edge: 'rgba(220,226,240,0.24)', line: 1, accent: { text: '#FF6A55', btn: '#C9281B', bright: '#FF8A70' } },
  espectro: { mode: 'escuro', bg: '#0A0A0A', side: '#000000', surface: '#121212', field: '#1F1F1F', text: '#F4F4F4', sub: '#B0B0B0', edge: '#F4F4F4', line: 2, accent: { text: '#FF5A5A', btn: '#D81E1E', bright: '#FFFFFF' } },
  tarot: { mode: 'escuro', bg: '#0D1430', side: '#080D22', surface: '#141D44', field: '#1F2A5A', text: '#F9F0D6', sub: '#C8C3AF', edge: '#B8923F', line: 1, accent: { text: '#EBC970', btn: '#DDB04A', bright: '#F6DC94' } },
  novela: { mode: 'escuro', bg: '#17123A', side: '#0F0B2A', surface: '#1F184C', field: '#2D2466', text: '#FFFFFF', sub: '#BFC9F5', edge: '#7FE0E8', line: 2, accent: { text: '#7FE0E8', btn: '#FF7FA8', bright: '#FFE08A' } },
  aero: { mode: 'claro', bg: '#DDF2FC', side: '#C6E8F9', surface: '#F3FBFF', field: '#E0F3FC', text: '#0B3049', sub: '#335C78', edge: '#8CC8E8', line: 1, wall: '#8FD3F5', accent: { text: '#0A5F98', btn: '#0F76BC', bright: '#A6F07A' } },
  torres: { mode: 'escuro', bg: '#050816', side: '#03050E', surface: '#0C1738', field: '#14234F', text: '#DCE9FF', sub: '#A3BBE4', edge: 'rgba(110,155,234,0.40)', line: 1, accent: { text: '#8CC0FF', btn: '#2A5BC4', bright: '#BBD6FF' }, duo: '#3F7BFF' },
  onda: { mode: 'escuro', bg: '#0A2458', side: '#071B45', surface: '#0E2C69', field: '#17397F', text: '#FFFFFF', sub: '#C3D6F6', edge: 'rgba(255,255,255,0.22)', line: 1, accent: { text: '#A9D2FF', btn: '#FFFFFF', bright: '#BFE4FF' }, duo: '#4E97E2' },
  encaixe: {
    mode: 'claro', bg: '#EFEFF1', side: '#E3E3E7', surface: '#FFFFFF', field: '#F6F6F8', text: '#2B2B2F', sub: '#5C5C66', edge: '#D3D3DA', line: 1, accent: { text: '#087A94', btn: '#087A94', bright: '#6FE3F2' },
    alt: { mode: 'escuro', bg: '#1F1F23', side: '#18181B', surface: '#2E2E34', field: '#3A3A41', text: '#F5F5F7', sub: '#B9B9C4', edge: '#494952', line: 1, accent: { text: '#5FDCF0', btn: '#12A9C9', bright: '#6FE3F2' } }
  },
  prisma: { mode: 'escuro', bg: '#1B0C45', side: '#14083A', surface: '#2A1358', field: '#3B1D73', text: '#FFFFFF', sub: '#DCCBF2', edge: 'rgba(255,255,255,0.42)', line: 1, accent: { text: '#FFB3E6', btn: '#FFFFFF', bright: '#FFC4EC' }, duo: '#E63AC4' },
  cinema: { mode: 'escuro', bg: '#0D0F12', side: '#08090B', surface: '#16191E', field: '#252A31', text: '#F5F6F8', sub: '#C3C8D0', edge: 'rgba(255,255,255,0.16)', line: 1, accent: { text: '#D9D9D6', btn: '#FFFFFF', bright: '#FFFFFF' }, duo: '#D9D9D6' },
  urso: {
    mode: 'claro', bg: '#F3DCAE', side: '#E8C98F', surface: '#FFF3D6', field: '#F3DCAE', text: '#3B2212', sub: '#6D4A2C', edge: '#4A2C17', line: 1, wall: '#97B9CF', accent: { text: '#A3270F', btn: '#C2351C', bright: '#E39A33' }, duo: '#E39A33',
    alt: { mode: 'escuro', bg: '#47301F', side: '#2A1B12', surface: '#33231A', field: '#47301F', text: '#FFEBC8', sub: '#DCB98A', edge: '#150C07', line: 1, wall: '#26305F', accent: { text: '#F0B04E', btn: '#C2351C', bright: '#F0B04E' }, duo: '#F0B04E' }
  },
  conves: { mode: 'escuro', bg: '#0B1114', side: '#070B0D', surface: '#111A1E', field: '#1E2A30', text: '#F3F6F7', sub: '#BFCBD1', edge: 'rgba(255,255,255,0.16)', line: 1, accent: { text: '#7DEB98', btn: '#5BE07A', bright: '#93F0A8' }, duo: '#5BE07A' }
}

/** O que se pode mudar dentro de um tema; a primeira escolha é a de origem. */
export interface ThemeOption { name: string; options: Named<string>[] }
const opt = (name: string, ...o: [key: string, name: string][]): ThemeOption => ({ name, options: o.map(([key, n]) => ({ key, name: n })) })
export const OPTIONS: Partial<Record<PaletteKey, ThemeOption[]>> = {
  sempre: [
    opt('Destaque', ['normal', 'Normal'], ['cinema', 'Cinema'], ['compacto', 'Compacto']),
    opt('Contorno', ['nenhum', 'Discreto'], ['fino', 'Fio de cor'], ['brilho', 'Com brilho']),
    opt('Cor do jogo', ['media', 'Média'], ['suave', 'Suave'], ['forte', 'Forte'])
  ],
  neon: [
    opt('Luzes', ['noite', 'Rosa e ciano'], ['acido', 'Lima e violeta'], ['brasa', 'Laranja e magenta'], ['gelo', 'Azul e branco'], ['rubro', 'Vermelho e ouro']),
    opt('Cenário', ['sol', 'Sol e grelha'], ['cidade', 'Cidade'], ['chuva', 'Chuva'], ['tunel', 'Túnel']),
    opt('Brilho', ['normal', 'Normal'], ['suave', 'Suave'], ['forte', 'Forte'], ['treme', 'A tremer'])
  ],
  bd: [
    opt('Cor', ['amarelo', 'Amarelo'], ['vermelho', 'Vermelho'], ['azul', 'Azul'], ['rosa', 'Rosa'], ['verde', 'Verde'], ['manga', 'Preto e branco']),
    opt('Trama', ['raios', 'Raios'], ['pontos', 'Pontos'], ['riscas', 'Riscas'], ['velocidade', 'Velocidade']),
    opt('Quadrados', ['tortos', 'Tortos'], ['direitos', 'Direitos'], ['cortados', 'Cortados'])
  ],
  fanzine: [opt('Cor', ['vermelho', 'Vermelho'], ['rosa', 'Rosa'], ['azul', 'Azul'], ['roxo', 'Roxo'], ['verde', 'Verde'])],
  terminal: [opt('Efeitos', ['normal', 'Normais'], ['calmo', 'Calmos'], ['forte', 'Fortes'])],
  onda: [opt('Cor', ['azul', 'Azul'], ['violeta', 'Violeta'], ['verde', 'Verde'], ['rubro', 'Vermelho'], ['ouro', 'Ouro'], ['grafite', 'Grafite'])],
  torres: [opt('Cor', ['azul', 'Azul'], ['violeta', 'Violeta'], ['esmeralda', 'Esmeralda'], ['rubro', 'Vermelho'])],
  encaixe: [opt('Fundo', ['jogo', 'Cor do jogo'], ['liso', 'Liso'])],
  prisma: [opt('Cor', ['magenta', 'Magenta'], ['lagoa', 'Lagoa'], ['brasa', 'Brasa'], ['jogo', 'Cor do jogo'])],
  cinema: [opt('Cor', ['prata', 'Prata'], ['ouro', 'Ouro'], ['azul', 'Azul'])],
  conves: [opt('Cor', ['verde', 'Verde'], ['ouro', 'Ouro'], ['azul', 'Azul'])],
  urso: [
    opt('Menu', ['icones', 'Só ícones'], ['pequenas', 'Placas pequenas'], ['placas', 'Placas grandes']),
    opt('Cor dos ícones', ['madeira', 'Castanho'], ['mel', 'Mel'], ['creme', 'Creme'], ['neon', 'Néon']),
    opt('Luz do rio', ['pc', 'Hora do PC'], ['manha', 'Manhã'], ['tarde', 'Tarde'], ['por', 'Pôr do sol'], ['noite', 'Noite']),
    opt('O urso fala', ['sim', 'Sim'], ['nao', 'Não'])
  ],
  secretaria: [opt('Janelas', ['azul', 'Azul'], ['agua', 'Verde-água'], ['ameixa', 'Ameixa'], ['preto', 'Preto'])],
  grimorio: [opt('Tinta', ['vermelha', 'Vermelha'], ['azul', 'Azul'], ['verde', 'Verde'])]
}
/** As cores que a primeira opção de um tema troca. */
const TINTS: Partial<Record<PaletteKey, Record<string, Partial<Palette>>>> = {
  neon: {
    acido: { bg: '#0C0F14', side: '#07090D', surface: '#151A20', field: '#202730', sub: '#B9C4B4', edge: 'rgba(184,255,60,0.40)', accent: { text: '#B8FF3C', btn: '#A6F02A', bright: '#CCFF73' }, duo: '#A06BFF' },
    brasa: { bg: '#1E0A18', side: '#14060F', surface: '#2B1222', field: '#3B1B2E', sub: '#E0B4C0', edge: 'rgba(255,148,72,0.42)', accent: { text: '#FF9A52', btn: '#FF8A3A', bright: '#FFB57F' }, duo: '#FF3D9A' },
    gelo: { bg: '#071226', side: '#040B19', surface: '#0E1D38', field: '#172B4E', sub: '#A9C2E6', edge: 'rgba(110,200,255,0.42)', accent: { text: '#7AD0FF', btn: '#4DBDFF', bright: '#A5DFFF' }, duo: '#FFFFFF' },
    rubro: { bg: '#180609', side: '#0F0305', surface: '#260C11', field: '#36141A', sub: '#E2B3B0', edge: 'rgba(255,88,88,0.44)', accent: { text: '#FF7070', btn: '#FF4444', bright: '#FF9A95' }, duo: '#FFC24A' }
  },
  bd: {
    vermelho: { sub: '#1C1707', wall: '#FF1F1F', bg: '#FFD6D2', side: '#FFFDF4', field: '#FFE7E5', accent: { text: '#B20A14', btn: '#FFD60A', bright: '#FFE14D' }, duo: '#FFD60A' },
    azul: { sub: '#1C1707', wall: '#2F7BFF', bg: '#CFE0FF', side: '#FFFDF4', field: '#E1ECFF', accent: { text: '#0B45B0', btn: '#E0141E', bright: '#FFE14D' }, duo: '#E0141E' },
    rosa: { sub: '#1C1707', wall: '#FF4FAE', bg: '#FFD0E8', side: '#FFFDF4', field: '#FFE3F1', accent: { text: '#B0126A', btn: '#19D3F3', bright: '#A8F4FF' }, duo: '#19D3F3' },
    verde: { sub: '#1C1707', wall: '#16B84E', bg: '#C6F0D4', side: '#FFFDF4', field: '#DDF6E5', accent: { text: '#5B1AA0', btn: '#6A1FB8', bright: '#FFE14D' }, duo: '#6A1FB8' },
    manga: { bg: '#F2F2EF', side: '#E2E2DE', surface: '#FFFFFF', field: '#EFEFEC', text: '#111111', sub: '#444444', edge: '#111111', accent: { text: '#111111', btn: '#111111', bright: '#FFFFFF' }, duo: '#111111' }
  },
  fanzine: {
    rosa: { bg: '#AD0F54', side: '#8D0A43', accent: { text: '#FF75AF', btn: '#D9156B', bright: '#FFFFFF' }, duo: '#780635' },
    azul: { bg: '#1248BE', side: '#0C3796', accent: { text: '#7FAAFF', btn: '#1F5CE0', bright: '#FFFFFF' }, duo: '#07256A' },
    roxo: { bg: '#6A1FB8', side: '#541593', accent: { text: '#C595FF', btn: '#7E2BD6', bright: '#FFFFFF' }, duo: '#3A0B6A' },
    verde: { bg: '#0A6239', side: '#064B2B', accent: { text: '#5FE0A2', btn: '#0D8350', bright: '#FFFFFF' }, duo: '#033D23' }
  },
  onda: {
    violeta: { bg: '#2B1458', side: '#1E0D42', surface: '#351B6A', field: '#46277F', sub: '#D9CCF6', accent: { text: '#D3BDFF', btn: '#FFFFFF', bright: '#E0D0FF' }, duo: '#9A6BE8' },
    verde: { bg: '#0B3A2C', side: '#07291F', surface: '#104836', field: '#195C47', sub: '#C2E8D8', accent: { text: '#A6F0D0', btn: '#FFFFFF', bright: '#C2F7E0' }, duo: '#43B58C' },
    rubro: { bg: '#4A0E18', side: '#350910', surface: '#5B1520', field: '#73202D', sub: '#F2CBCF', accent: { text: '#FFB9BD', btn: '#FFFFFF', bright: '#FFD0D2' }, duo: '#D8485A' },
    ouro: { bg: '#3D2A08', side: '#2B1D04', surface: '#4C360D', field: '#604616', sub: '#EFDDB4', accent: { text: '#FFDE94', btn: '#FFFFFF', bright: '#FFE9B8' }, duo: '#C99A35' },
    grafite: { bg: '#1D2126', side: '#14171B', surface: '#282D33', field: '#363C44', sub: '#CBD1D8', accent: { text: '#D6DDE6', btn: '#FFFFFF', bright: '#E8EDF2' }, duo: '#7B8794' }
  },
  torres: {
    violeta: { bg: '#0B0518', side: '#07030F', surface: '#1B0F3A', field: '#2A1A54', text: '#EEE4FF', sub: '#C0AEE6', edge: 'rgba(160,120,240,0.42)', accent: { text: '#C3A3FF', btn: '#6A3CC8', bright: '#DCC9FF' }, duo: '#8A4DFF' },
    esmeralda: { bg: '#031210', side: '#020B0A', surface: '#0A2A25', field: '#113B34', text: '#DDFFF5', sub: '#9ED2C4', edge: 'rgba(90,210,175,0.40)', accent: { text: '#7CEBCB', btn: '#14806A', bright: '#B4F7E4' }, duo: '#1FC79C' },
    rubro: { bg: '#140406', side: '#0D0204', surface: '#300C12', field: '#46151D', text: '#FFE6E6', sub: '#E2AEB0', edge: 'rgba(234,110,120,0.42)', accent: { text: '#FF9CA0', btn: '#B82836', bright: '#FFC7C9' }, duo: '#FF3F52' }
  },
  prisma: {
    lagoa: { bg: '#062B4A', side: '#041F38', surface: '#0B3A5E', field: '#124E78', sub: '#C3E2EE', accent: { text: '#8DEBF0', btn: '#FFFFFF', bright: '#B6F5F2' }, duo: '#19B7C9' },
    brasa: { bg: '#3A0D22', side: '#2B0719', surface: '#521530', field: '#6D2040', sub: '#F4CDD2', accent: { text: '#FFBE9A', btn: '#FFFFFF', bright: '#FFD3B5' }, duo: '#FF7A3C' },
    jogo: { bg: '#17171F', side: '#101017', surface: '#262631', field: '#363644', sub: '#CFCFDB', accent: { text: '#E4E4F2', btn: '#FFFFFF', bright: '#FFFFFF' }, duo: '#8A8AA8' }
  },
  cinema: {
    ouro: { accent: { text: '#F4C452', btn: '#F4C452', bright: '#FFDD8F' }, duo: '#F4C452' },
    azul: { accent: { text: '#8CC8FF', btn: '#5FB4FF', bright: '#A9D8FF' }, duo: '#5FB4FF' }
  },
  conves: {
    ouro: { accent: { text: '#F4C452', btn: '#F4C452', bright: '#FFDD8F' }, duo: '#F4C452' },
    azul: { accent: { text: '#8CC8FF', btn: '#5FB4FF', bright: '#A9D8FF' }, duo: '#5FB4FF' }
  },
  secretaria: {
    agua: { accent: { text: '#0B5A5A', btn: '#0B6A6A', bright: '#9FE8E2' }, wall: '#24506E' },
    ameixa: { accent: { text: '#6A1F5A', btn: '#7A2A68', bright: '#F0B8E2' }, wall: '#4A3A66' },
    preto: { accent: { text: '#1C1C1C', btn: '#1C1C1C', bright: '#E0E0E0' }, wall: '#5A5F66' }
  },
  grimorio: {
    azul: { accent: { text: '#1F3F86', btn: '#1F3F86', bright: '#F2C65A' } },
    verde: { accent: { text: '#27592A', btn: '#27592A', bright: '#F2C65A' } }
  }
}
/** As escolhas do tema, sempre completas: o que faltar ou não existir volta à de origem. */
export const optsOf = (s: Pick<AppStyle, 'palette' | 'opts'>): string[] =>
  (OPTIONS[s.palette] ?? []).map((o, i) => (o.options.some((c) => c.key === s.opts?.[i]) ? s.opts[i] : o.options[0].key))

const FIRST_OPTS = (palette: PaletteKey): string[] => optsOf({ palette, opts: [] })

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
  { key: 'sempre', name: 'Ourox' }, { key: 'neon', name: 'Néon' }, { key: 'terminal', name: 'Terminal' },
  { key: 'bd', name: 'BD' }, { key: 'cartucho', name: 'Cartucho' }, { key: 'abismo', name: 'Abismo' },
  { key: 'fanzine', name: 'Fanzine' }, { key: 'secretaria', name: 'Secretária antiga' }, { key: 'grimorio', name: 'Grimório' },
  { key: 'cassete', name: 'Cassete' },
  { key: 'eclipse', name: 'Eclipse' }, { key: 'espectro', name: 'Espectro' }, { key: 'tarot', name: 'Tarot' }, { key: 'novela', name: 'Novela 98' }, { key: 'aero', name: 'Aero' },
  { key: 'torres', name: 'Torres' }, { key: 'onda', name: 'Onda' }, { key: 'encaixe', name: 'Encaixe' },
  { key: 'prisma', name: 'Cristal' }, { key: 'cinema', name: 'Cinema' }, { key: 'conves', name: 'Convés' }
]
/** parts: os ficheiros da arte. version: sobe quando a arte muda, para os PCs a irem buscar outra vez. */
export const OWN_THEMES: (Named<OwnThemeKey> & { version: number; parts: string[] })[] = [
  { key: 'urso', name: 'Dia de pesca', version: 1, parts: ['rio', 'pesca', 'puxa', 'peixe', 'ri'] }
]
export const isOwnTheme = (k: string | null | undefined): k is OwnThemeKey => OWN_THEMES.some((o) => o.key === k)
/** peças dos temas de uma conta só: leem-se sempre, mas só se oferecem dentro deles */
const OWN_PARTS: Named<OwnThemeKey>[] = OWN_THEMES.map(({ key, name }) => ({ key, name }))
export const ALL_THEMES: Named<PaletteKey>[] = [...PALETTE_NAMES, ...OWN_PARTS]
export const ACCENT_NAMES: Named<AccentKey>[] = [
  { key: 'sempre', name: 'De sempre' }, { key: 'ouro', name: 'Ouro' }, { key: 'coral', name: 'Coral' }, { key: 'rosa', name: 'Rosa' },
  { key: 'violeta', name: 'Violeta' }, { key: 'azul', name: 'Azul' }, { key: 'agua', name: 'Água' }, { key: 'verde', name: 'Verde' }
]
export const BACKDROPS: Named<BackdropKey>[] = [
  { key: 'nenhum', name: 'Nenhum' }, { key: 'dunas', name: 'Dunas' }, { key: 'grelha', name: 'Grelha' }, { key: 'ondas', name: 'Ondas' },
  { key: 'estrelas', name: 'Estrelas' }, { key: 'pontos', name: 'Pontos' }, { key: 'ecra', name: 'Ecrã antigo' },
  { key: 'colagem', name: 'Colagem' }, { key: 'livro', name: 'Livro aberto' }, { key: 'fita', name: 'Fita de vídeo' },
  { key: 'eclipse', name: 'Eclipse' }, { key: 'espectro', name: 'Espectro' }, { key: 'tarot', name: 'Tarot' }, { key: 'novela', name: 'Novela 98' }, { key: 'aero', name: 'Aero' },
  { key: 'torres', name: 'Torres de vidro' }, { key: 'seda', name: 'Fita de luz' }, { key: 'encaixe', name: 'Cor do jogo' },
  { key: 'prisma', name: 'Luz através do vidro' }, { key: 'cena', name: 'Arte do jogo' }
]
export const WALLPAPERS: Named<WallpaperKey>[] = [
  { key: 'montanha', name: 'Lago ao anoitecer' }, { key: 'nebulosa', name: 'Planeta com anéis' }, { key: 'cidade', name: 'Rua com chuva' }, { key: 'oceano', name: 'Fundo do mar' },
  { key: 'aurora', name: 'Aurora' }, { key: 'cerejeira', name: 'Cerejeiras' }, { key: 'prado', name: 'Prado' }
]
export const isWallpaper = (k: string): k is WallpaperKey => WALLPAPERS.some((w) => w.key === k)
export const DIMS: Named<DimKey>[] = [{ key: 'pouco', name: 'Pouco' }, { key: 'medio', name: 'Médio' }, { key: 'muito', name: 'Muito' }]
export const SOFTS: Named<SoftKey>[] = [{ key: 'nitido', name: 'Nítido' }, { key: 'leve', name: 'Leve' }, { key: 'forte', name: 'Forte' }]
export const FONTS: Named<FontKey>[] = [
  { key: 'atual', name: 'Atual' }, { key: 'redonda', name: 'Redonda' }, { key: 'tecnica', name: 'Técnica' }, { key: 'maquina', name: 'Máquina' },
  { key: 'pixel', name: 'Píxel' }, { key: 'cartaz', name: 'Cartaz' },
  { key: 'recorte', name: 'Recorte' }, { key: 'sistema', name: 'Sistema antigo' }, { key: 'gotica', name: 'Gótica' }, { key: 'video', name: 'Vídeo' },
  { key: 'eclipse', name: 'Eclipse' }, { key: 'espectro', name: 'Espectro' }, { key: 'tarot', name: 'Tarot' }, { key: 'novela', name: 'Novela 98' }, { key: 'aero', name: 'Aero' },
  { key: 'torres', name: 'Torres' }, { key: 'onda', name: 'Onda' }, { key: 'encaixe', name: 'Encaixe' },
  { key: 'prisma', name: 'Cristal' }, { key: 'conves', name: 'Convés' }
]
export const CORNERS: Named<CornersKey>[] = [{ key: 'retos', name: 'Retos' }, { key: 'suaves', name: 'Suaves' }, { key: 'redondos', name: 'Redondos' }]
export const MENUS: Named<MenuKey>[] = [{ key: 'lado', name: 'Ao lado' }, { key: 'icones', name: 'Só ícones' }, { key: 'baixo', name: 'Em baixo' },
  { key: 'recortes', name: 'Recortes, à direita' }, { key: 'ambiente', name: 'Ícones e barra de tarefas' }, { key: 'fitas', name: 'Fitas, em cima' },
  { key: 'gravador', name: 'Menu de vídeo' },
  { key: 'fases', name: 'Fases da lua' },
  { key: 'letreiro', name: 'Letreiro' }, { key: 'cartas', name: 'Leque de cartas, em baixo' }, { key: 'comandos', name: 'Janela de comandos, em baixo' }, { key: 'bolhas', name: 'Bolhas, em cima' },
  { key: 'anel', name: 'Lista de luz, à direita' }, { key: 'cruzada', name: 'Ícones em linha, em cima' }, { key: 'doca', name: 'Botões redondos, em baixo' },
  { key: 'coluna', name: 'Coluna de vidro' }, { key: 'titulo', name: 'Ícones ao centro, em cima' }, { key: 'botoes', name: 'Botões redondos, em cima' }
]
export const BORDERS: Named<BorderKey>[] = [
  { key: 'nenhuma', name: 'Nenhuma' }, { key: 'eclipse', name: 'Eclipses' }, { key: 'caveiras', name: 'Caveiras' }, { key: 'fanzine', name: 'Papel rasgado' },
  { key: 'secretaria', name: 'Caixa de computador' }, { key: 'grimorio', name: 'Runas' }, { key: 'cassete', name: 'Bobinas' },
  { key: 'morcegos', name: 'Correntes e morcegos' }, { key: 'espectro', name: 'Espectro' }, { key: 'tarot', name: 'Tarot' }, { key: 'novela', name: 'Novela 98' }, { key: 'aero', name: 'Aero' }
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
  home: ['desafios', 'continuar', 'novidades', 'recentes'], toast: 'ilha', icon: 'ouro', complete: 'nenhum', boot: true, opts: FIRST_OPTS('sempre'), dim: 'medio', soft: 'nitido'
}

/** O que cada tema completo muda de uma vez. */
type ThemeParts = Pick<AppStyle, 'accent' | 'backdrop' | 'font' | 'corners' | 'menu' | 'border'>
const PARTS: Record<PaletteKey, ThemeParts> = {
  sempre: { accent: 'sempre', backdrop: 'nenhum', font: 'atual', corners: 'suaves', menu: 'lado', border: 'nenhuma' },
  neon: { accent: 'sempre', backdrop: 'grelha', font: 'tecnica', corners: 'suaves', menu: 'icones', border: 'nenhuma' },
  terminal: { accent: 'sempre', backdrop: 'ecra', font: 'video', corners: 'retos', menu: 'gravador', border: 'nenhuma' },
  bd: { accent: 'sempre', backdrop: 'pontos', font: 'cartaz', corners: 'retos', menu: 'lado', border: 'nenhuma' },
  cartucho: { accent: 'coral', backdrop: 'estrelas', font: 'pixel', corners: 'retos', menu: 'baixo', border: 'nenhuma' },
  abismo: { accent: 'agua', backdrop: 'ondas', font: 'redonda', corners: 'redondos', menu: 'baixo', border: 'nenhuma' },
  fanzine: { accent: 'sempre', backdrop: 'colagem', font: 'recorte', corners: 'retos', menu: 'recortes', border: 'nenhuma' },
  secretaria: { accent: 'sempre', backdrop: 'nenhum', font: 'sistema', corners: 'retos', menu: 'ambiente', border: 'nenhuma' },
  grimorio: { accent: 'sempre', backdrop: 'livro', font: 'gotica', corners: 'retos', menu: 'fitas', border: 'nenhuma' },
  cassete: { accent: 'sempre', backdrop: 'fita', font: 'video', corners: 'retos', menu: 'gravador', border: 'cassete' },
  eclipse: { accent: 'sempre', backdrop: 'eclipse', font: 'eclipse', corners: 'suaves', menu: 'fases', border: 'eclipse' },
  espectro: { accent: 'sempre', backdrop: 'espectro', font: 'espectro', corners: 'retos', menu: 'letreiro', border: 'espectro' },
  tarot: { accent: 'sempre', backdrop: 'tarot', font: 'tarot', corners: 'retos', menu: 'cartas', border: 'tarot' },
  novela: { accent: 'sempre', backdrop: 'novela', font: 'novela', corners: 'retos', menu: 'comandos', border: 'nenhuma' },
  aero: { accent: 'sempre', backdrop: 'aero', font: 'aero', corners: 'redondos', menu: 'bolhas', border: 'nenhuma' },
  torres: { accent: 'sempre', backdrop: 'torres', font: 'torres', corners: 'retos', menu: 'anel', border: 'nenhuma' },
  onda: { accent: 'sempre', backdrop: 'seda', font: 'onda', corners: 'suaves', menu: 'cruzada', border: 'nenhuma' },
  encaixe: { accent: 'sempre', backdrop: 'encaixe', font: 'encaixe', corners: 'suaves', menu: 'doca', border: 'nenhuma' },
  prisma: { accent: 'sempre', backdrop: 'prisma', font: 'prisma', corners: 'redondos', menu: 'coluna', border: 'nenhuma' },
  cinema: { accent: 'sempre', backdrop: 'cena', font: 'encaixe', corners: 'retos', menu: 'titulo', border: 'nenhuma' },
  conves: { accent: 'sempre', backdrop: 'cena', font: 'conves', corners: 'suaves', menu: 'botoes', border: 'nenhuma' },
  urso: { accent: 'sempre', backdrop: 'urso', font: 'urso', corners: 'retos', menu: 'urso', border: 'nenhuma' }
}

export const SCENES: readonly SceneKey[] = ['eclipse', 'espectro', 'tarot', 'novela', 'aero']
export const isScene = (k: string): k is SceneKey => (SCENES as readonly string[]).includes(k)
export const CONSOLES: readonly ConsoleKey[] = ['torres', 'onda', 'encaixe']
export const isConsole = (k: string | null | undefined): k is ConsoleKey => (CONSOLES as readonly string[]).includes(k ?? '')
export const PALCOS: readonly PalcoKey[] = ['prisma', 'cinema', 'conves']
export const isPalco = (k: string | null | undefined): k is PalcoKey => (PALCOS as readonly string[]).includes(k ?? '')
const SKINS: readonly string[] = ['terminal', 'bd', 'neon', 'fanzine', 'secretaria', 'grimorio', 'cassete', ...SCENES, ...CONSOLES, ...PALCOS, 'urso']
/** O tema que manda na disposição agora; null nos outros e quando a lua/sol pôs os tons do outro modo. */
export function activeSkin(a: Appearance): SkinKey | null {
  const k = styleOf(a).palette
  return SKINS.includes(k) && activePalette(a) ? (k as SkinKey) : null
}

/** As cores de um tema numa das escolhas da primeira opção dele (o Big Picture tem a sua). */
export const tinted = (k: Exclude<PaletteKey, 'sempre'>, opt: string): Palette => ({ ...PALETTES[k], ...TINTS[k]?.[opt] })

export const styleOf = (a: Appearance): AppStyle => a.custom ?? DEFAULT_APP_STYLE

/** A paleta em uso: a lua/sol da barra troca o tema pelos tons normais do outro modo. */
export function activePalette(a: Appearance): Palette | null {
  const k = styleOf(a).palette
  if (k === 'sempre') return null
  const s = styleOf(a)
  const p = { ...PALETTES[k], ...TINTS[k]?.[optsOf(s)[0]] }
  return p.mode === a.mode ? p : p.alt?.mode === a.mode ? p.alt : null
}

/** A luz do rio no tema do urso. */
export type RiverLight = 'manha' | 'tarde' | 'por' | 'noite'
export const riverLight = (option: string, hour: number): RiverLight =>
  option !== 'pc' ? (option as RiverLight) : hour >= 7 && hour < 11 ? 'manha' : hour >= 11 && hour < 17 ? 'tarde' : hour >= 17 && hour < 20 ? 'por' : 'noite'
/** No tema do urso, claro ou escuro não se escolhe: segue a luz do rio. Nos outros temas não muda nada. */
export function litAppearance(a: Appearance, hour = new Date().getHours()): Appearance {
  const s = styleOf(a)
  return s.palette === 'urso' ? { ...a, mode: riverLight(optsOf(s)[2], hour) === 'noite' ? 'escuro' : 'claro' } : a
}
/** A lua/sol da barra de cima, no tema do urso: passa o rio para a noite ou para a tarde. */
export function flipLight(a: Appearance, hour = new Date().getHours()): Appearance {
  const s = styleOf(a)
  return { ...a, custom: { ...s, opts: optsOf(s).map((o, i) => (i === 2 ? (litAppearance(a, hour).mode === 'escuro' ? 'tarde' : 'noite') : o)) } }
}

/** O que o arranque precisa de saber do tema. A janela abre antes de os dados da app chegarem, por isso isto vai no endereço dela. */
export interface BootLook {
  palette: PaletteKey
  opts: string[]
  accent: AccentKey
  mode: ModeChoice
}
/** O arranque do tema em uso. Com a lua/sol no modo que o tema não tem, é o do Ourox: são as cores dele que se veem. */
export function bootLook(a: Appearance): BootLook {
  const s = styleOf(a)
  const palette = activePalette(a) ? s.palette : 'sempre'
  return { palette, opts: palette === s.palette ? optsOf(s) : FIRST_OPTS(palette), accent: s.accent, mode: a.mode }
}
/** O pedaço do endereço da janela com o arranque; null com ele desligado. */
export function bootQuery(a: Appearance): string | null {
  if (!styleOf(a).boot) return null
  const l = bootLook(a)
  return new URLSearchParams({ arranque: l.palette, op: l.opts.join('.'), cor: l.accent, modo: l.mode }).toString()
}
/** Lê o que bootQuery escreveu; null sem arranque ou com um tema que não existe. */
export function readBoot(search: string): BootLook | null {
  const q = new URLSearchParams(search)
  const palette = q.get('arranque')
  if (!has(ALL_THEMES, palette)) return null
  const accent = q.get('cor')
  return { palette, opts: optsOf({ palette, opts: (q.get('op') ?? '').split('.') }), accent: has(ACCENT_NAMES, accent) ? accent : 'sempre', mode: q.get('modo') === 'claro' ? 'claro' : 'escuro' }
}

/** A cor viva de um tema de consola, com a opção "Cor" já contada: vai para os avisos e o overlay, que abrem fora da janela principal. */
export function skinTint(a: Appearance): string | null {
  return isConsole(activeSkin(a)) ? activePalette(a)?.duo ?? null : null
}

/** Os temas de consola trazem o seu aviso, e levam-no ao sair; um aviso escolhido à mão fica. */
const toastWith = (now: ToastStyle, palette: PaletteKey): ToastStyle => (now === 'ilha' || now === 'tema' ? (isConsole(palette) || isOwnTheme(palette) ? 'tema' : 'ilha') : now)

/** Aplica um tema completo. As peças do Início, o ícone, os 100% e um aviso escolhido à mão não mudam. */
export function applyTheme(a: Appearance, palette: PaletteKey): Appearance {
  const now = styleOf(a)
  const custom = { ...now, palette, ...PARTS[palette], opts: palette === now.palette ? optsOf(now) : FIRST_OPTS(palette), toast: toastWith(now.toast, palette) }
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
export type ToastShape = Exclude<ToastStyle, 'tema'> | ConsoleKey | OwnThemeKey
export interface ToastLook {
  style: ToastShape
  /** cor do aviso Mínimo e Cartucho (#RRGGBB) */
  color: string
}
export function toastLook(a: Appearance): ToastLook {
  const s = styleOf(a)
  const skin = activeSkin(a)
  return { style: s.toast !== 'tema' ? s.toast : isConsole(skin) || isOwnTheme(skin) ? skin : 'ilha', color: (s.toast === 'tema' && skinTint(a)) || ACCENTS[s.accent === 'sempre' ? 'ouro' : s.accent].dark }
}

const has = <K extends string>(list: readonly Named<K>[], v: unknown): v is K => list.some((o) => o.key === v)

/** Temas que saíram na 0.33. Quem usa um deles passa para o Ourox; uma peça solta (letra, menu, fundo, borda) passa para a do Ourox. */
const GONE_THEMES: readonly string[] = ['azulejo', 'metro', 'cripta', 'vitral', 'horizonte', 'canais']
/** o Ourox de antes, dourado, é agora um tom do Ourox */
const GOLD_THEME = 'ourox'
const GOLD_TONE = 'dourado'

/** Lê o que está guardado: cada campo estranho volta ao de origem. */
export function parseAppStyle(raw: unknown): AppStyle {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const gone = GONE_THEMES.includes(String(saved.palette))
  const o: Record<string, unknown> = gone ? { ...saved, palette: 'sempre', ...PARTS.sempre, toast: toastWith((saved.toast ?? 'ilha') as ToastStyle, 'sempre') } : saved
  const pick = <K extends string>(list: readonly Named<K>[], v: unknown, d: K): K => (has(list, v) ? v : d)
  const d = DEFAULT_APP_STYLE
  const palette = pick(ALL_THEMES, o.palette, d.palette)
  return {
    palette,
    accent: pick(ACCENT_NAMES, o.accent, d.accent),
    backdrop: o.backdrop === 'foto' ? 'foto' : pick([...BACKDROPS, ...WALLPAPERS, ...OWN_PARTS], o.backdrop, d.backdrop),
    font: pick([...FONTS, ...OWN_PARTS], o.font, d.font),
    corners: pick(CORNERS, o.corners, d.corners),
    menu: pick([...MENUS, ...OWN_PARTS], o.menu, d.menu),
    border: pick(BORDERS, o.border, d.border),
    home: Array.isArray(o.home) ? [...new Set(o.home.filter((p): p is HomePiece => has(HOME_PIECES, p)))] : [...d.home],
    toast: pick(TOAST_STYLES, o.toast, d.toast),
    icon: pick(APP_ICONS, o.icon, d.icon),
    complete: pick(COMPLETE_STYLES, o.complete, d.complete),
    boot: typeof o.boot === 'boolean' ? o.boot : d.boot,
    opts: optsOf({ palette, opts: Array.isArray(o.opts) ? (o.opts as string[]) : [] }),
    dim: pick(DIMS, o.dim, d.dim),
    soft: pick(SOFTS, o.soft, d.soft)
  }
}

/** A aparência de quem tinha um tema que saiu; null se não há nada a mudar. raw: a personalização tal como está guardada. */
export function upgradeAppearance(a: Appearance, raw: unknown): Appearance | null {
  const was = String((raw as { palette?: unknown } | null)?.palette)
  if (was === GOLD_THEME) return { ...a, darkTone: GOLD_TONE, custom: parseAppStyle(raw) }
  return GONE_THEMES.includes(was) ? { ...a, colors: 'jogo', look: 'vidro', custom: parseAppStyle(raw) } : null
}

/** Valida o que vem da janela; null se algum campo não existir. */
export function checkAppStyle(raw: unknown): AppStyle | null {
  if (!raw || typeof raw !== 'object') return null
  const clean = parseAppStyle(raw)
  // um aparelho com uma versão anterior ainda não fala das bordas, do arranque nem das opções
  const { border, boot, dim, soft } = DEFAULT_APP_STYLE
  const o: Record<string, unknown> = { border, boot, dim, soft, ...raw }
  // as opções são de cada tema: as que não servem voltam às de origem, em vez de se recusar tudo
  const same = (Object.keys(clean) as (keyof AppStyle)[]).every((k) => k === 'opts' || JSON.stringify(clean[k]) === JSON.stringify(o[k]))
  return same ? clean : null
}

// ---- código do tema ----

/** As três primeiras letras de cada opção; dentro de cada lista não há duas iguais (há um teste). */
export const token = (key: string): string => key.slice(0, 3).toUpperCase()
const LOOKS: Named<Appearance['look']>[] = [{ key: 'vidro', name: '' }, { key: 'solido', name: '' }]
const COLORS: Named<Appearance['colors']>[] = [{ key: 'jogo', name: '' }, { key: 'app', name: '' }, { key: 'fundo', name: '' }]
const LAYOUTS: Named<Appearance['layout']>[] = [{ key: 'blocos', name: '' }, { key: 'continuo', name: '' }]
export const CODE_LISTS: readonly (readonly { key: string }[])[] = [ALL_THEMES, ACCENT_NAMES, [...BACKDROPS, ...WALLPAPERS, ...OWN_PARTS], [...FONTS, ...OWN_PARTS], CORNERS, [...MENUS, ...OWN_PARTS], LOOKS, COLORS, LAYOUTS, [...DARK_TONES, ...LIGHT_TONES], BORDERS]

/** O que saiu na 0.33, pela ordem de CODE_LISTS: um código antigo com estas letras ainda se lê. */
const GONE_PARTS: Partial<Record<number, readonly string[]>> = {
  2: ['azulejos', 'linhas', 'cripta', 'vitral', 'horizonte', 'canais'],
  3: ['faianca', 'sinal', 'cripta', 'vitral', 'horizonte', 'canais'],
  5: ['mosaico', 'metro', 'lapides', 'ogivas', 'orbita', 'canais'],
  10: ['azulejo', 'metro', 'vitral', 'horizonte']
}
const OLD_PARTS: Partial<Record<number, string>> = { 2: PARTS.sempre.backdrop, 3: PARTS.sempre.font, 5: PARTS.sempre.menu, 10: PARTS.sempre.border }
const BACKDROP_AT = 2

/**
 * OUROX-NEO-ROS-GRE-TEC-RET-ICO-SOL-APP-BLO-GRA: só a aparência, nada da conta nem dos jogos.
 * Com borda leva mais um grupo; com opções fora das de origem leva a borda e um grupo de algarismos (escurecer, desfoque e as opções do tema).
 * Um tema de uma conta só nunca sai dela: o código para os outros é o do Ourox.
 * own: para guardar em "os meus temas". Fora disso, a fotografia do jogador nunca é referida: vai o fundo do tema.
 */
export function themeCode(a: Appearance, own = false): string {
  if (!own && isOwnTheme(styleOf(a).palette)) return themeCode(applyTheme(a, 'sempre'))
  const s = styleOf(a)
  const palette = activePalette(a) ? s.palette : 'sempre'
  const tone = a.mode === 'claro' ? a.lightTone : a.darkTone
  const photo = s.backdrop === 'foto' && !own
  const backdrop = photo ? PARTS[palette].backdrop : s.backdrop
  const colors = photo && a.colors === 'fundo' ? (palette === 'sempre' ? 'jogo' : 'app') : a.colors
  const image = isWallpaper(backdrop) || backdrop === 'foto'
  const opts = palette === s.palette ? optsOf(s) : FIRST_OPTS(palette)
  const chosen = [
    image ? DIMS.findIndex((o) => o.key === s.dim) : 1, image ? SOFTS.findIndex((o) => o.key === s.soft) : 0,
    ...(OPTIONS[palette] ?? []).map((o, i) => o.options.findIndex((c) => c.key === opts[i]))
  ].join('')
  const plain = /^10*$/.test(chosen)
  // sem borda nem opções, o código fica igual ao das versões anteriores e serve também nelas
  const border = s.border === 'nenhuma' && plain ? [] : [s.border]
  return ['OUROX', ...[palette, s.accent, backdrop, s.font, s.corners, s.menu, a.look, colors, a.layout, tone, ...border].map(token), ...(plain ? [] : [chosen])].join('-')
}

/** Aplica o código de um amigo (ou de "os meus temas", com own) por cima da aparência atual; null se não for um código válido. */
export function applyThemeCode(a: Appearance, code: string, own = false): Appearance | null {
  const parts = code.trim().toUpperCase().split('-')
  if (parts.shift() !== 'OUROX') return null
  const chosen = parts.length === CODE_LISTS.length + 1 && /^\d{2,6}$/.test(parts[CODE_LISTS.length]) ? [...(parts.pop() as string)].map(Number) : []
  if (parts.length === CODE_LISTS.length - 1) parts.push(token('nenhuma'))
  if (parts.length !== CODE_LISTS.length) return null
  const gone = GONE_THEMES.some((k) => token(k) === parts[0])
  const gold = parts[0] === token(GOLD_THEME)
  if (gone || gold) parts[0] = token('sempre')
  const keys = CODE_LISTS.map((list, i) => list.find((o) => token(o.key) === parts[i])?.key
    ?? (GONE_PARTS[i]?.some((k) => token(k) === parts[i]) ? OLD_PARTS[i] : i === BACKDROP_AT && own && parts[i] === token('foto') ? 'foto' : undefined))
  if (keys.some((k) => k === undefined) || (!own && keys.some(isOwnTheme))) return null
  const [palette, accent, backdrop, font, corners, menu, look, colors, layout, tone, border] = keys as [PaletteKey, ...string[]]
  const light = LIGHT_TONES.some((t) => t.key === tone)
  const p = palette === 'sempre' ? null : PALETTES[palette]
  const mode: ModeChoice = !p || p.alt ? (light ? 'claro' : 'escuro') : p.mode
  if ((mode === 'claro') !== light) return null
  const base = { ...a, mode, ...(light ? { lightTone: tone } : { darkTone: gold ? GOLD_TONE : tone }), layout: layout as Appearance['layout'] }
  const now = styleOf(a)
  if (gone) return { ...applyTheme({ ...base, custom: { ...now, opts: FIRST_OPTS('sempre') } }, 'sempre'), layout: base.layout }
  const [dim = 1, soft = 0, ...opts] = chosen
  return {
    ...base, look: look as Appearance['look'], colors: colors as Appearance['colors'],
    custom: {
      ...now, palette, accent, backdrop, font, corners, menu, border, toast: toastWith(now.toast, palette),
      opts: (OPTIONS[palette] ?? []).map((o, i) => (o.options[opts[i]] ?? o.options[0]).key),
      dim: (DIMS[dim] ?? DIMS[1]).key, soft: (SOFTS[soft] ?? SOFTS[0]).key
    } as AppStyle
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
    const look = typeof x?.code === 'string' ? applyThemeCode(base, x.code, true) : null
    if (name && look && !out.some((o) => o.name === name)) out.push({ name, code: themeCode(look, true) })
  }
  return out.slice(0, MY_THEMES_MAX)
}
