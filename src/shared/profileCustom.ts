/**
 * Perfil à medida (proposta v14): cor do perfil, fundo da página, moldura da foto, enquadramento
 * do banner, nome a mostrar e ordem das secções. Guardado no PC (sync_state profile_custom).
 */
import { KNIGHT_SCENE, cleanCardFree, usesKnight, type CardFree, type CardStyle } from './cardFree'
import { cleanBlocks, type ProfileBlock, type ProfileLayout } from './profileBlocks'
import { contrast, hsvToHex, type AmbientPalette } from './ambient'
import { isImageVersion } from './imageType'
import { BANNER_PRESETS, EMBLEMS, STICKER_ART, TAGS, type LookItem } from './profileLook'
import { PET_IDS, PETS, type PetId } from './pet/settings'
import { piecesOf, validWear, type PetWear } from './pet/outfits'
import { petKey, pieceKey } from './pet/unlocks'
import { EARNED_TAGS, TAG_FX, isOpen, needText, type TagFxKey } from './profileTags'
import {
  ART_FRAMES, CARD_ENTRANCES, CARD_FRAMES, CARD_SCENES, CARD_SHINES, MAX_CARD_PHRASE, NAME_FX, NO_SCENE, OPENINGS, OUTLINES, PARTICLES, PLATES, SCENES, SHAPES, TINTS, needsCode, secretSet,
  type ArtFrameKey, type BannerEdge, type CardEntranceKey, type CardFrameKey, type CardMaterial, type CardSceneKey, type CardShineKey, type HeaderLayout, type NameFxKey, type OpeningKey, type PlateKey, type Scene, type ShapeKey, type TintKey
} from './cosmetics'

export type { BannerEdge, CardMaterial, HeaderLayout } from './cosmetics'

export interface AccentSwatch { key: string; name: string; text: string; button: string }

/** Cores fixas do perfil; "Do jogo" (jogo) usa o acento tirado da arte do jogo favorito. */
export const ACCENT_SWATCHES: AccentSwatch[] = [
  { key: 'azul', name: 'Azul', text: '#8CA9FF', button: '#3D63D6' },
  { key: 'violeta', name: 'Violeta', text: '#B69CFF', button: '#6B4FC4' },
  { key: 'rosa', name: 'Rosa', text: '#F2A7D8', button: '#A0447F' },
  { key: 'coral', name: 'Coral', text: '#FF9C7A', button: '#B04E2E' },
  { key: 'ouro', name: 'Ouro', text: '#E8C26A', button: '#86682A' },
  { key: 'verde', name: 'Verde', text: '#7EE0A8', button: '#2F7D52' },
  { key: 'ciano', name: 'Ciano', text: '#7FD8E8', button: '#2D7584' },
  { key: 'neutro', name: 'Neutro', text: '#D5D9E2', button: '#565B67' }
]

/** Onde o pet vive no perfil. */
export type PetAt = 'pagina' | 'cartao' | 'ambos'
export const PET_SPOTS: { key: PetAt; name: string }[] = [{ key: 'pagina', name: 'Na página' }, { key: 'cartao', name: 'No cartão' }, { key: 'ambos', name: 'Nos dois' }]
/** o pet, se também se mostrar neste sítio */
export const petIn = (c: Pick<ProfileCustom, 'pet' | 'petAt'>, at: 'pagina' | 'cartao'): PetId | null => (c.petAt === at || c.petAt === 'ambos' ? c.pet : null)

export type PageBackground = 'jogo' | 'banner' | 'liso' | 'imagem'
export const PAGE_BACKGROUNDS: { key: PageBackground; name: string }[] = [
  { key: 'jogo', name: 'Arte do jogo' },
  { key: 'banner', name: 'O banner' },
  { key: 'liso', name: 'Liso' },
  { key: 'imagem', name: 'Imagem ou GIF teu' }
]

export type AvatarFrame = 'nenhuma' | 'cor' | 'metal' | 'aura' | 'orbita' | 'gelo' | 'fogo' | 'chifres' | `arte-${ArtFrameKey}`
export const AVATAR_FRAMES: (LookItem & { key: AvatarFrame })[] = [
  { key: 'nenhuma', name: 'Nenhuma', level: 1 },
  { key: 'cor', name: 'Cor do perfil', level: 1 },
  { key: 'metal', name: 'Metal do nível', level: 10 },
  { key: 'orbita', name: 'Órbita', level: 20 },
  { key: 'aura', name: 'Aura animada', level: 50 },
  { key: 'gelo', name: 'Anel de gelo', level: 1, tag: 'olho-de-lince' },
  { key: 'fogo', name: 'Anel de fogo', level: 1, tag: 'mes-de-ferro' },
  { key: 'chifres', name: 'Anel com chifres', level: 1, tag: 'realeza' },
  ...ART_FRAMES.map((f) => ({ key: `arte-${f.key}` as const, name: f.name, level: 1 }))
]
/** a moldura desenhada, se for uma dessas */
export const artFrameOf = (frame: AvatarFrame): ArtFrameKey | null => ART_FRAMES.find((f) => `arte-${f.key}` === frame)?.key ?? null

/** Onde as partículas aparecem. */
export type ParticlesAt = 'cartao' | 'cabecalho' | 'ambos'
export const PARTICLES_AT: { key: ParticlesAt; name: string }[] = [
  { key: 'ambos', name: 'Nos dois' },
  { key: 'cartao', name: 'No cartão' },
  { key: 'cabecalho', name: 'No cabeçalho' }
]
export type ParticlesTint = 'propria' | 'tema'
export const PARTICLES_TINTS: { key: ParticlesTint; name: string }[] = [
  { key: 'propria', name: 'A delas' },
  { key: 'tema', name: 'A do perfil' }
]
/** quantidade e velocidade das partículas, em percentagem */
export const PARTICLES_MIN = 30
export const PARTICLES_MAX = 200

export const HEADER_LAYOUTS: { key: HeaderLayout; name: string; how: string }[] = [
  { key: 'classico', name: 'Clássico', how: 'O de sempre' },
  { key: 'cartaz', name: 'Cartaz', how: 'Nome por cima do banner' },
  { key: 'dividido', name: 'Dividido', how: 'Banner ao lado do nome' },
  { key: 'centrado', name: 'Centrado', how: 'Tudo ao meio' },
  { key: 'cinema', name: 'Cinema', how: 'Sem caixa, nome enorme' },
  { key: 'faixa', name: 'Faixa', how: 'Banner a desaparecer para o nome' },
  { key: 'ficha', name: 'Ficha de personagem', how: 'Com as tuas estatísticas' }
]
export const BANNER_EDGES: { key: BannerEdge; name: string }[] = [
  { key: 'reto', name: 'Reto' },
  { key: 'dissolve', name: 'Dissolvido' },
  { key: 'diagonal', name: 'Diagonal' },
  { key: 'onda', name: 'Onda' },
  { key: 'rasgado', name: 'Rasgado' }
]
export const MIN_BANNER_HEIGHT = 150
export const MAX_BANNER_HEIGHT = 320

export type NameFont = 'atual' | 'brasao' | 'marcador' | 'pixel' | 'tecnica'
export const NAME_FONTS: { key: NameFont; name: string }[] = [
  { key: 'atual', name: 'Atual' },
  { key: 'brasao', name: 'Brasão' },
  { key: 'marcador', name: 'Marcador' },
  { key: 'pixel', name: 'Píxel' },
  { key: 'tecnica', name: 'Técnica' }
]

export const CARD_MATERIALS: { key: CardMaterial; name: string }[] = [
  { key: 'atual', name: 'Atual' },
  { key: 'metal', name: 'Metal' },
  { key: 'papel', name: 'Papel' },
  { key: 'holo', name: 'Holograma' },
  { key: 'vidro', name: 'Vidro' },
  { key: 'neon', name: 'Néon' },
  { key: 'carbono', name: 'Carbono' },
  { key: 'obsidiana', name: 'Obsidiana' },
  { key: 'marmore', name: 'Mármore' },
  { key: 'madeira', name: 'Madeira' },
  { key: 'circuito', name: 'Circuito' },
  { key: 'aurora', name: 'Aurora' }
]
export type CardCorner = 'normal' | 'redondo' | 'reto' | 'chanfro' | 'bilhete'
export const CARD_CORNERS: { key: CardCorner; name: string }[] = [
  { key: 'normal', name: 'Normal' },
  { key: 'redondo', name: 'Redondo' },
  { key: 'reto', name: 'Reto' },
  { key: 'chanfro', name: 'Cortado' },
  { key: 'bilhete', name: 'Bilhete' }
]

/** O que se vê quando alguém abre o perfil: três simples e as aberturas desenhadas (cosmetics.ts). */
export type Entrance = 'nenhuma' | 'cortina' | 'clarao' | 'portal' | OpeningKey
export const ENTRANCES: { key: Entrance; name: string }[] = [
  { key: 'nenhuma', name: 'Nenhuma' },
  { key: 'cortina', name: 'Cortina' },
  { key: 'clarao', name: 'Clarão' },
  { key: 'portal', name: 'Portal' },
  ...OPENINGS.map(({ key, name }) => ({ key, name }))
]

/** Autocolante no cabeçalho: um desenho ou um emblema já ganho, com o centro em percentagem do cabeçalho, o tamanho em px e a rotação em graus. */
export interface Sticker { key: string; x: number; y: number; size: number; turn: number }
export const MAX_STICKERS = 12
/** Margem para um autocolante nunca sair do cabeçalho, em percentagem. */
export const STICKER_EDGE = 3
export const MIN_STICKER = 40
export const MAX_STICKER = 160
export const STICKER_SIZE = 84

/** Banda sonora: a música que o jogador escolheu. uri vazio = não veio do Spotify (procura-se pelo nome). */
export interface ProfileSong { title: string; artist: string; cover: string | null; uri: string | null }
/** Os meus cinco: um tema escrito pelo jogador e até cinco nomes. */
export interface TopFive { title: string; items: string[] }
export const MAX_TOP_TITLE = 40
export const MAX_TOP_ITEM = 60
/** Jogos com lugar escolhido na estante; os outros a 100% vêm a seguir, do mais recente para o mais antigo. */
export const MAX_SHELF = 24

export type SectionKey =
  | 'numeros' | 'destaque' | 'rara' | 'vitrine' | 'mapa' | 'lojas' | 'atividade' | 'completos'
  | 'estante' | 'cartao' | 'linha' | 'som' | 'adn' | 'cinco'
/** full: linha inteira; half: metade; small: ao lado de outra, fica com um terço */
export const PROFILE_SECTIONS: { key: SectionKey; name: string; size: 'full' | 'half' | 'small' }[] = [
  { key: 'numeros', name: 'Números', size: 'full' },
  { key: 'destaque', name: 'Jogo favorito', size: 'half' },
  { key: 'vitrine', name: 'Vitrine', size: 'full' },
  { key: 'mapa', name: 'Mapa de atividade', size: 'full' },
  { key: 'rara', name: 'Conquista mais rara', size: 'small' },
  { key: 'lojas', name: 'Horas por plataforma', size: 'half' },
  { key: 'atividade', name: 'Atividade recente', size: 'half' },
  { key: 'completos', name: 'Jogos a 100%', size: 'full' },
  { key: 'estante', name: 'Estante de troféus', size: 'full' },
  { key: 'cartao', name: 'Cartão de jogador', size: 'half' },
  { key: 'linha', name: 'Linha da vida', size: 'half' },
  { key: 'som', name: 'Banda sonora', size: 'half' },
  { key: 'adn', name: 'ADN de jogador', size: 'half' },
  { key: 'cinco', name: 'Os meus cinco', size: 'half' }
]
const SECTION_KEYS = PROFILE_SECTIONS.map((s) => s.key)
/**
 * Secções que só aparecem se o jogador as ligar. Um 'pet' guardado em order, hidden ou optIn (o Companheiro,
 * que saiu na 0.19.4) ignora-se ao ler, como qualquer chave desconhecida.
 */
export const OPT_IN_SECTIONS: readonly SectionKey[] = ['estante', 'cartao', 'linha', 'som', 'adn', 'cinco']
const isOptIn = (k: SectionKey): boolean => OPT_IN_SECTIONS.includes(k)

export const MAX_DISPLAY_NAME = 24
export const MAX_PAGE_BLUR = 80

export interface ProfileCustom {
  /** 'jogo', a chave de uma cor fixa ou uma cor escolhida (#RRGGBB) */
  accent: string
  background: PageBackground
  /** desfoque do fundo da página, 0 a 80 px */
  blur: number
  frame: AvatarFrame
  /** enquadramento vertical do banner, 0 (topo) a 100 (fundo) */
  bannerY: number
  /** escurecer o banner, 0 a 70 % */
  bannerDark: number
  /** altura do banner em px; no Cartaz e no Dividido soma-se à deles */
  bannerHeight: number
  bannerEdge: BannerEdge
  /** vazio: usa o nome da Steam */
  displayName: string
  order: SectionKey[]
  hidden: SectionKey[]
  /** secções opcionais que o jogador ligou; as outras opcionais ficam em hidden */
  optIn: SectionKey[]
  header: HeaderLayout
  /** as medalhas e o nível no cabeçalho */
  medals: boolean
  nameFont: NameFont
  material: CardMaterial
  corner: CardCorner
  stickers: Sticker[]
  entrance: Entrance
  song: ProfileSong | null
  topFive: TopFive
  /** ids dos jogos com lugar escolhido na estante, da esquerda para a direita */
  shelf: number[]
  /** banner desenhado, por cima do banner escolhido; NO_SCENE mostra o banner */
  scene: string
  /** o banner desenhado mexe-se em ciclo */
  sceneMoves: boolean
  /** pinta de uma cor o banner desenhado, a moldura e os efeitos do cartão */
  tint: TintKey
  /** forma da foto */
  shape: ShapeKey
  nameFx: NameFxKey
  /** moldura à volta do cabeçalho */
  outline: string
  /** força das molduras que se desfazem, 20 a 100 % */
  outlineForce: number
  /** partículas do cartão e do cabeçalho; as de um tema com código são "x:<tema>" */
  particles: string
  particlesAt: ParticlesAt
  particlesTint: ParticlesTint
  particlesAmount: number
  particlesSpeed: number
  /** efeito de cada etiqueta; as que não estão aqui são lisas */
  tagFx: Record<string, TagFxKey>
  /** fundo da minha linha na lista de amigos dos outros */
  plate: PlateKey
  /** cartão de mouseover: o brilho, como entra e a frase */
  cardShine: CardShineKey
  cardEntrance: CardEntranceKey
  cardPhrase: string
  /** a cena que passa no cartão quando ele abre */
  cardScene: CardSceneKey
  /** moldura à volta do cartão */
  cardFrame: CardFrameKey
  /** qual dos dois cartões os amigos veem; cada um guarda as suas escolhas */
  cardStyle: CardStyle
  cardFree: CardFree | null
  /** pet que vive no perfil, e onde; pode não ser o do ecrã */
  pet: PetId | null
  petAt: PetAt
  /** o que ele tem vestido no perfil */
  petWear: PetWear
  /** as secções de sempre ou a grelha de blocos; cada maneira guarda as suas escolhas */
  layout: ProfileLayout
  /** null: ainda não montou nenhum */
  blocks: ProfileBlock[] | null
}

export const DEFAULT_PROFILE_CUSTOM: ProfileCustom = {
  accent: 'jogo', background: 'jogo', blur: 64, frame: 'cor', bannerY: 35, bannerDark: 0, bannerHeight: 170, bannerEdge: 'reto', displayName: '', order: [...SECTION_KEYS], hidden: [...OPT_IN_SECTIONS], optIn: [],
  header: 'classico', medals: true, nameFont: 'atual', material: 'atual', corner: 'normal', stickers: [], entrance: 'nenhuma', song: null, topFive: { title: '', items: [] }, shelf: [],
  scene: NO_SCENE, sceneMoves: true, tint: 'original', shape: 'circulo', nameFx: 'simples', outline: 'nenhuma', outlineForce: 100, plate: 'nenhuma',
  particles: 'nenhuma', particlesAt: 'ambos', particlesTint: 'propria', particlesAmount: 100, particlesSpeed: 100, tagFx: {},
  cardShine: 'nenhum', cardEntrance: 'simples', cardPhrase: '', cardScene: 'nenhuma', cardFrame: 'nenhuma', cardFree: null, cardStyle: 'classica', pet: null, petAt: 'pagina', petWear: {},
  // os blocos antes da escolha: nos aparelhos ligados cada campo chega por esta ordem, e sem blocos a escolha não fica
  blocks: null, layout: 'agora'
}

const HEX = /^#[0-9A-Fa-f]{6}$/
const isAccent = (a: unknown): a is string =>
  typeof a === 'string' && (a === 'jogo' || ACCENT_SWATCHES.some((s) => s.key === a) || HEX.test(a))
const clamp = (n: unknown, lo: number, hi: number, d: number): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n))) : d

const line = (s: unknown, max: number): string =>
  typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : ''
export const cleanDisplayName = (s: unknown): string => line(s, MAX_DISPLAY_NAME)

const keyOr = <T extends string>(list: { key: T }[], v: unknown, d: T): T => list.find((x) => x.key === v)?.key ?? d
/** Uma escolha da lista, ou a de um tema com código ("x:<tema>"): se está aberto confirma-se ao guardar e no servidor. */
const keyOrSecret = (list: readonly { key: string }[], v: unknown, d: string): string =>
  typeof v === 'string' && (secretSet(v) !== null || list.some((x) => x.key === v)) ? v : d

/** Até à 0.35 a posição era em percentagem do banner; em cada cabeçalho o banner ocupava uma parte diferente. */
const OLD_BANNER: Partial<Record<HeaderLayout, { x: [number, number]; y: [number, number]; size: number }>> = {
  classico: { x: [0, 1], y: [0, 0.5], size: 58 },
  cartaz: { x: [0, 1], y: [0, 0.54], size: 76 },
  dividido: { x: [50, 0.5], y: [0, 1], size: 76 }
}
/** Autocolantes conhecidos, sem repetidos e dentro do cabeçalho. */
function cleanStickers(v: unknown, header: HeaderLayout): Sticker[] {
  const out: Sticker[] = []
  const place = (n: unknown): number => clamp(n, STICKER_EDGE, 100 - STICKER_EDGE, 50)
  for (const raw of Array.isArray(v) ? v : []) {
    const s = (raw ?? {}) as Partial<Sticker>
    if (out.length === MAX_STICKERS) break
    if (![...EMBLEMS, ...STICKER_ART].some((e) => e.key === s.key) || out.some((o) => o.key === s.key)) continue
    const old = s.size === undefined ? OLD_BANNER[header] : undefined
    const from = (n: unknown, [start, part]: [number, number]): number => place(start + clamp(n, 0, 100, 50) * part)
    out.push({
      key: s.key as string, x: old ? from(s.x, old.x) : place(s.x), y: old ? from(s.y, old.y) : place(s.y),
      size: clamp(s.size, MIN_STICKER, MAX_STICKER, old?.size ?? STICKER_SIZE), turn: clamp(s.turn, -180, 180, 0)
    })
  }
  return out
}

const TAG_KEYS = new Set([...TAGS, ...EARNED_TAGS].map((t) => t.key))
/** Só etiquetas e efeitos conhecidos; uma lisa não se guarda. */
function cleanTagFx(v: unknown): Record<string, TagFxKey> {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v) : []
  return Object.fromEntries(o.filter(([k, fx]) => TAG_KEYS.has(k) && fx !== 'liso' && TAG_FX.some((f) => f.key === fx))) as Record<string, TagFxKey>
}

/** Até à 0.35 havia "O que cai" (cardFx, no cartão) e o efeito do banner (bannerFx): cada um passa para as partículas mais parecidas. */
const OLD_CARD_FX: Record<string, string> = {
  petala: 'petalas', neve: 'neve', outono: 'folhas', folha: 'folhas', bolha: 'bolhas', chama: 'brasas', faisca: 'brasas', raio: 'arcos', estrela: 'cometas',
  morcego: 'morcegos', moeda: 'poeira', gota: 'tempestade', pixel: 'desfazer'
}
const OLD_BANNER_FX: Record<string, string> = { neve: 'neve', estrelas: 'cometas', chuva: 'tempestade', brasas: 'brasas', ouro: 'poeira' }
function cleanParticles(o: Record<string, unknown>): Pick<ProfileCustom, 'particles' | 'particlesAt'> {
  const d = DEFAULT_PROFILE_CUSTOM
  if (o.particles !== undefined) return { particles: keyOrSecret(PARTICLES, o.particles, d.particles), particlesAt: keyOr(PARTICLES_AT, o.particlesAt, d.particlesAt) }
  const card = typeof o.cardFx === 'string' ? (secretSet(o.cardFx) !== null ? o.cardFx : OLD_CARD_FX[o.cardFx]) : undefined
  const banner = typeof o.bannerFx === 'string' ? OLD_BANNER_FX[o.bannerFx] : undefined
  if (!card && !banner) return { particles: d.particles, particlesAt: d.particlesAt }
  return { particles: card ?? banner ?? d.particles, particlesAt: card && banner ? 'ambos' : card ? 'cartao' : 'cabecalho' }
}

const SONG_URI = /^spotify:track:[0-9A-Za-z]{22}$/
/** Só capas dos servidores do Spotify (as únicas que a página deixa carregar). */
const SONG_COVER = /^https:\/\/(i\.scdn\.co|mosaic\.scdn\.co|image-cdn-[a-z]+\.spotifycdn\.com)\/[\w\-/.]{1,300}$/
export function cleanSong(v: unknown): ProfileSong | null {
  const s = (v && typeof v === 'object' ? v : {}) as Partial<ProfileSong>
  const title = line(s.title, 120)
  if (!title) return null
  return {
    title,
    artist: line(s.artist, 120),
    cover: typeof s.cover === 'string' && SONG_COVER.test(s.cover) ? s.cover : null,
    uri: typeof s.uri === 'string' && SONG_URI.test(s.uri) ? s.uri : null
  }
}

export function cleanTopFive(v: unknown): TopFive {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<TopFive>
  const items = (Array.isArray(o.items) ? o.items : []).slice(0, 5).map((x) => line(x, MAX_TOP_ITEM))
  while (items.length > 0 && items[items.length - 1] === '') items.pop()
  return { title: line(o.title, MAX_TOP_TITLE), items }
}

const cleanShelf = (v: unknown): number[] =>
  [...new Set((Array.isArray(v) ? v : []).filter((n): n is number => Number.isSafeInteger(n) && n > 0))].slice(0, MAX_SHELF)

/**
 * A ordem guardada, sem repetidos nem chaves desconhecidas. Uma secção que falta entra logo a seguir
 * à que a antecede na ordem original, para uma secção nova não ir parar ao fundo do perfil;
 * sem essa vizinha, vai para o fim.
 */
export function cleanOrder(order: unknown): SectionKey[] {
  const known = Array.isArray(order) ? order.filter((k): k is SectionKey => SECTION_KEYS.includes(k as SectionKey)) : []
  const out = [...new Set(known)]
  SECTION_KEYS.forEach((k, i) => {
    if (out.includes(k)) return
    const prev = SECTION_KEYS.slice(0, i).reverse().find((p) => out.includes(p))
    out.splice(prev ? out.indexOf(prev) + 1 : out.length, 0, k)
  })
  return out
}

/**
 * Lê o que está guardado sem nunca falhar: o que não se perceber volta ao de origem.
 * As secções opcionais só aparecem se estiverem em optIn. Guardado antes de haver optIn, conta
 * o que se passa em `had` (quem já usava a secção continua a vê-la).
 */
export function parseProfileCustom(raw: string | null | undefined, had: Partial<Record<SectionKey, boolean>> = {}): ProfileCustom {
  let o: Record<string, unknown> = {}
  try { const v: unknown = raw ? JSON.parse(raw) : {}; if (v && typeof v === 'object') o = v as Record<string, unknown> } catch { /* fica o de origem */ }
  const d = DEFAULT_PROFILE_CUSTOM
  const optIn = Array.isArray(o.optIn)
    ? OPT_IN_SECTIONS.filter((k) => (o.optIn as unknown[]).includes(k))
    : OPT_IN_SECTIONS.filter((k) => had[k] === true && !(Array.isArray(o.hidden) && o.hidden.includes(k)))
  const header = keyOr(HEADER_LAYOUTS, o.header, d.header)
  const cardFree = cleanCardFree(o.cardFree)
  const blocks = cleanBlocks(o.blocks)
  const pet = PET_IDS.find((id) => id === o.pet) ?? null
  const hiddenSaved = Array.isArray(o.hidden) ? o.hidden.filter((k): k is SectionKey => SECTION_KEYS.includes(k as SectionKey) && !isOptIn(k as SectionKey)) : []
  return {
    accent: isAccent(o.accent) ? (HEX.test(o.accent) ? o.accent.toUpperCase() : o.accent) : d.accent,
    background: PAGE_BACKGROUNDS.some((b) => b.key === o.background) ? (o.background as PageBackground) : d.background,
    blur: clamp(o.blur, 0, MAX_PAGE_BLUR, d.blur),
    frame: AVATAR_FRAMES.some((f) => f.key === o.frame) ? (o.frame as AvatarFrame) : d.frame,
    bannerY: clamp(o.bannerY, 0, 100, d.bannerY),
    bannerDark: clamp(o.bannerDark, 0, 70, d.bannerDark),
    bannerHeight: clamp(o.bannerHeight, MIN_BANNER_HEIGHT, MAX_BANNER_HEIGHT, d.bannerHeight),
    bannerEdge: keyOr(BANNER_EDGES, o.bannerEdge, d.bannerEdge),
    displayName: cleanDisplayName(o.displayName),
    order: cleanOrder(o.order),
    hidden: [...new Set([...hiddenSaved, ...OPT_IN_SECTIONS.filter((k) => !optIn.includes(k))])],
    optIn,
    header,
    medals: o.medals !== false,
    nameFont: keyOr(NAME_FONTS, o.nameFont, d.nameFont),
    material: keyOr(CARD_MATERIALS, o.material, d.material),
    corner: keyOr(CARD_CORNERS, o.corner, d.corner),
    stickers: cleanStickers(o.stickers, header),
    entrance: keyOr(ENTRANCES, o.entrance, d.entrance),
    song: cleanSong(o.song),
    topFive: cleanTopFive(o.topFive),
    shelf: cleanShelf(o.shelf),
    scene: keyOrSecret(SCENES, o.scene, d.scene),
    sceneMoves: o.sceneMoves !== false,
    tint: keyOr(TINTS, o.tint, d.tint),
    shape: keyOr(SHAPES, o.shape, d.shape),
    nameFx: keyOr(NAME_FX, o.nameFx, d.nameFx),
    outline: keyOrSecret(OUTLINES, o.outline, d.outline),
    outlineForce: clamp(o.outlineForce, 20, 100, d.outlineForce),
    ...cleanParticles(o),
    particlesTint: keyOr(PARTICLES_TINTS, o.particlesTint, d.particlesTint),
    particlesAmount: clamp(o.particlesAmount, PARTICLES_MIN, PARTICLES_MAX, d.particlesAmount),
    particlesSpeed: clamp(o.particlesSpeed, PARTICLES_MIN, PARTICLES_MAX, d.particlesSpeed),
    tagFx: cleanTagFx(o.tagFx),
    plate: keyOr(PLATES, o.plate, d.plate),
    // até à 0.34 o cartão podia ter um eclipse desenhado por cima: passa a ser a cena
    cardScene: keyOr(CARD_SCENES, o.cardScene ?? (o.cardOver === 'eclipse' ? 'eclipse' : undefined), d.cardScene),
    cardFrame: keyOr(CARD_FRAMES, o.cardFrame, d.cardFrame),
    cardShine: keyOr(CARD_SHINES, o.cardShine, d.cardShine),
    cardEntrance: keyOr(CARD_ENTRANCES, o.cardEntrance, d.cardEntrance),
    cardPhrase: line(o.cardPhrase, MAX_CARD_PHRASE),
    cardStyle: o.cardStyle === 'nova' && cardFree ? 'nova' : 'classica',
    cardFree,
    pet,
    petAt: keyOr(PET_SPOTS, o.petAt, d.petAt),
    petWear: pet && validWear(pet, o.petWear) ? o.petWear : {},
    layout: o.layout === 'blocos' && blocks ? 'blocos' : 'agora',
    blocks
  }
}

/** O que um tema muda no perfil. Uma cena do cartão que abriu com código fica: é da pessoa. */
export const themePatch = (s: Scene, now?: Pick<ProfileCustom, 'cardScene'>): Partial<ProfileCustom> => {
  const { cardScene, ...look } = s.look
  return { scene: s.key, tint: 'original', accent: s.colors.acc.toUpperCase(), ...look, ...(now && needsCode(now.cardScene) ? {} : { cardScene }) }
}

/** O que se vê de uma pessoa na lista de amigos; segue com o perfil curto. */
export interface ShortLook extends Pick<ProfileCustom, 'plate' | 'scene' | 'shape' | 'tint'> {
  /** versão da imagem da linha (a que a pessoa pôs, ou a faixa do banner do perfil) */
  plateImage?: string
  /** "O teu banner" com um banner pré-definido: qual */
  banner?: string
}
export const shortLook = ({ plate, scene, shape, tint }: ShortLook): ShortLook => ({ plate, scene, shape, tint })
/** A imagem que a linha de alguém usa na lista de amigos; null se for desenhada pela app. */
export const plateImageOf = ({ plate, scene }: Pick<ShortLook, 'plate' | 'scene'>): 'placa' | 'faixa' | null =>
  plate === 'minha' ? 'placa' : plate === 'cena' && scene === NO_SCENE ? 'faixa' : null
/** O que veio de outra pessoa; null se a versão dela ainda não o mandava. */
export function cleanLook(v: unknown): ShortLook | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const { plateImage, banner } = v as Record<string, unknown>
  return {
    ...shortLook(parseProfileCustom(JSON.stringify(v))),
    ...(isImageVersion(plateImage) ? { plateImage } : {}),
    ...(BANNER_PRESETS.some((b) => b.key === banner) ? { banner: banner as string } : {})
  }
}

/** Os temas com código que esta personalização usa. */
export const secretSetsOf = (c: Pick<ProfileCustom, 'scene' | 'outline' | 'particles'>): string[] =>
  [...new Set([c.scene, c.outline, c.particles].flatMap((k) => secretSet(k) ?? []))]

/** Valida o que vem do ecrã antes de guardar; recusa molduras e efeitos ainda bloqueados. `sets` e `scenes`: temas e cenas do cartão abertos com código. */
export function checkProfileCustom(c: unknown, level: number, earned: readonly string[] = [], sets: readonly string[] = [], scenes: readonly string[] = [], items: readonly string[] = ['pet:kitsu']): ProfileCustom {
  if (!c || typeof c !== 'object') throw new Error('Personalização inválida')
  const o = c as Record<string, unknown>
  if (!isAccent(o.accent)) throw new Error('Cor inválida')
  if (!PAGE_BACKGROUNDS.some((b) => b.key === o.background)) throw new Error('Fundo inválido')
  const frame = AVATAR_FRAMES.find((f) => f.key === o.frame)
  if (!frame) throw new Error('Moldura inválida')
  if (!isOpen(frame, level, earned)) throw new Error(frame.tag ? `A moldura ${frame.name} abre com: ${needText(frame)}` : `A moldura ${frame.name} abre no nível ${frame.level}`)
  const fx = TAG_FX.find((f) => !isOpen(f, level, earned) && Object.values(cleanTagFx(o.tagFx)).includes(f.key))
  if (fx) throw new Error(`O efeito ${fx.name} abre com: ${needText(fx)}`)
  if (typeof o.displayName === 'string' && o.displayName.trim().length > MAX_DISPLAY_NAME) throw new Error(`O nome tem no máximo ${MAX_DISPLAY_NAME} caracteres`)
  const closed = cleanStickers(o.stickers, 'classico').map((x) => EMBLEMS.find((e) => e.key === x.key)).find((e) => e && e.level > level)
  if (closed) throw new Error(`O autocolante ${closed.name} abre no nível ${closed.level}`)
  // o ecrã liga e desliga as secções só por hidden: as opcionais que não estão lá ficam ligadas
  const hidden = Array.isArray(o.hidden) ? o.hidden : []
  const out = parseProfileCustom(JSON.stringify({ ...o, optIn: OPT_IN_SECTIONS.filter((k) => !hidden.includes(k)) }))
  if (secretSetsOf(out).some((k) => !sets.includes(k))) throw new Error('Este tema só abre com um código')
  if (needsCode(out.cardScene) && !scenes.includes(out.cardScene)) throw new Error('Esta cena só abre com um código')
  if (out.pet && !items.includes(petKey(out.pet))) throw new Error(`${PETS[out.pet].name} ainda não está aberto`)
  if (piecesOf(out.petWear).some((p) => !items.includes(pieceKey(p)))) throw new Error('Esta peça ainda não está aberta')
  if (usesKnight(out.cardFree) && !scenes.includes(KNIGHT_SCENE)) throw new Error('O cavaleiro só abre com um código')
  return out
}

function hexToHsv(h: string): { h: number; s: number; v: number } {
  const n = parseInt(h.slice(1), 16)
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  let hue = 0
  if (d > 0) hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: (hue * 60 + 360) % 360, s: max === 0 ? 0 : d / max, v: max }
}

/** Acento escuro para texto claro, botão com texto branco legível e acento para o tema claro. */
function paletteFrom(text: string, button: string | null): AmbientPalette {
  const { h, s } = hexToHsv(text)
  let accentDark = text
  let v = hexToHsv(text).v
  let ds = s
  // sobre o fundo escuro o texto tem de se ler: clareia se a cor escolhida for escura e, já no máximo
  // de brilho (um azul puro, um roxo forte), tira-lhe saturação até se ler
  while (contrast(accentDark, '#1A1C22') < 4.5 && (v < 1 || ds > 0)) {
    if (v < 1) v = Math.min(1, v + 0.05)
    else ds = Math.max(0, ds - 0.05)
    accentDark = hsvToHex(h, ds, v)
  }
  let btn = button ?? hsvToHex(h, Math.min(0.82, Math.max(s, s > 0.1 ? 0.55 : 0)), 0.78)
  let bv = hexToHsv(btn).v
  while (contrast(btn, '#FFFFFF') < 4.5 && bv > 0.15) { bv -= 0.03; btn = hsvToHex(h, hexToHsv(btn).s, bv) }
  let lv = 0.5
  const ls = s > 0.1 ? 0.75 : 0
  let accentLight = hsvToHex(h, ls, lv)
  while (contrast(accentLight, '#E4E7ED') < 4.5 && lv > 0.15) { lv -= 0.04; accentLight = hsvToHex(h, ls, lv) }
  return { accentDark, accentLight, button: btn, hue: Math.round(h) }
}

/** Cores do perfil para a escolha feita; null em "Do jogo" (fica a do jogo). */
export function accentPalette(accent: string): AmbientPalette | null {
  if (accent === 'jogo') return null
  const sw = ACCENT_SWATCHES.find((s) => s.key === accent)
  if (sw) return paletteFrom(sw.text, sw.button)
  return HEX.test(accent) ? paletteFrom(accent.toUpperCase(), null) : null
}

/**
 * Secções visíveis por ordem, com a largura numa grelha de 6 colunas: duas metades seguidas
 * ficam lado a lado (3 + 3, ou 4 + 2 quando uma é pequena); uma metade sozinha ocupa a linha.
 * O cartão de jogador é alto: ocupa duas filas (rows), com as duas metades vizinhas empilhadas ao lado.
 */
export function sectionLayout(order: SectionKey[], hidden: SectionKey[]): { key: SectionKey; span: number; rows?: 2 }[] {
  const size = (k: SectionKey): 'full' | 'half' | 'small' => PROFILE_SECTIONS.find((s) => s.key === k)?.size ?? 'full'
  const shown = cleanOrder(order).filter((k) => !hidden.includes(k))
  const out: { key: SectionKey; span: number; rows?: 2 }[] = []
  for (let i = 0; i < shown.length; i++) {
    const a = shown[i]
    const b = shown[i + 1]
    const three = shown.slice(i, i + 3)
    if ((a === 'cartao' || b === 'cartao') && three.length === 3 && three.every((k) => size(k) !== 'full')) {
      out.push(...three.map((key) => (key === 'cartao' ? { key, span: 3, rows: 2 as const } : { key, span: 3 })))
      i += 2
    } else if (size(a) !== 'full' && b !== undefined && size(b) !== 'full') {
      const small = size(a) === 'small' ? 'a' : size(b) === 'small' ? 'b' : null
      out.push({ key: a, span: small === 'a' ? 2 : small === 'b' ? 4 : 3 }, { key: b, span: small === 'b' ? 2 : small === 'a' ? 4 : 3 })
      i++
    } else {
      out.push({ key: a, span: 6 })
    }
  }
  return out
}

/** Jogos da estante: primeiro os que têm lugar escolhido, depois os outros pela ordem em que vieram. */
export function shelfOrder<T extends { game: { id: number } }>(items: T[], shelf: number[]): T[] {
  const place = (x: T): number => { const i = shelf.indexOf(x.game.id); return i < 0 ? shelf.length : i }
  return [...items].sort((a, b) => place(a) - place(b))
}

/** A moldura do cartão que se está a usar, e o que muda ao escolher outra: cada versão tem a sua. */
export const cardFrameOf = (c: Pick<ProfileCustom, 'cardStyle' | 'cardFree' | 'cardFrame'>): CardFrameKey => (c.cardStyle === 'nova' && c.cardFree ? c.cardFree.frame : c.cardFrame)
export const withCardFrame = (c: ProfileCustom, frame: CardFrameKey): Partial<ProfileCustom> => (c.cardStyle === 'nova' && c.cardFree ? { cardFree: { ...c.cardFree, frame } } : { cardFrame: frame })
