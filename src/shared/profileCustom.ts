/**
 * Perfil à medida (proposta v14): cor do perfil, fundo da página, moldura da foto, enquadramento
 * do banner, nome a mostrar e ordem das secções. Guardado no PC (sync_state profile_custom).
 */
import { contrast, hsvToHex, type AmbientPalette } from './ambient'
import { isImageVersion } from './imageType'
import { BANNER_PRESETS, EMBLEMS, type LookItem } from './profileLook'
import { isOpen, needText } from './profileTags'
import {
  ART_FRAMES, CARD_ENTRANCES, CARD_FRAMES, CARD_FX, CARD_SCENES, CARD_SHINES, MAX_CARD_PHRASE, NAME_FX, NO_SCENE, OPENINGS, OUTLINES, PLATES, SCENES, SHAPES, TINTS, needsCode, secretSet,
  type ArtFrameKey, type CardEntranceKey, type CardFrameKey, type CardSceneKey, type CardShineKey, type NameFxKey, type OpeningKey, type PlateKey, type ShapeKey, type TintKey
} from './cosmetics'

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

/** O que cai ou brilha por cima do banner. */
export type BannerEffect = 'nada' | 'neve' | 'estrelas' | 'chuva' | 'brasas' | 'ouro'
export const BANNER_EFFECTS: (LookItem & { key: BannerEffect })[] = [
  { key: 'nada', name: 'Nenhum', level: 1 },
  { key: 'neve', name: 'Neve', level: 1 },
  { key: 'estrelas', name: 'Estrelas', level: 15 },
  { key: 'chuva', name: 'Chuva', level: 1, tag: 'coruja' },
  { key: 'brasas', name: 'Brasas', level: 1, tag: 'semana-cheia' },
  { key: 'ouro', name: 'Chuva de ouro', level: 1, tag: 'coroado' }
]

/** Disposição do cabeçalho do perfil. */
export type HeaderLayout = 'classico' | 'cartaz' | 'dividido'
export const HEADER_LAYOUTS: { key: HeaderLayout; name: string; how: string }[] = [
  { key: 'classico', name: 'Clássico', how: 'O de sempre' },
  { key: 'cartaz', name: 'Cartaz', how: 'Nome por cima do banner' },
  { key: 'dividido', name: 'Dividido', how: 'Banner ao lado do nome' }
]

export type NameFont = 'atual' | 'brasao' | 'marcador' | 'pixel' | 'tecnica'
export const NAME_FONTS: { key: NameFont; name: string }[] = [
  { key: 'atual', name: 'Atual' },
  { key: 'brasao', name: 'Brasão' },
  { key: 'marcador', name: 'Marcador' },
  { key: 'pixel', name: 'Píxel' },
  { key: 'tecnica', name: 'Técnica' }
]

/** Material dos cartões do perfil. */
export type CardMaterial = 'atual' | 'metal' | 'papel' | 'holo'
export const CARD_MATERIALS: { key: CardMaterial; name: string }[] = [
  { key: 'atual', name: 'Atual' },
  { key: 'metal', name: 'Metal' },
  { key: 'papel', name: 'Papel' },
  { key: 'holo', name: 'Holograma' }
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

/** Autocolante no banner: um emblema já ganho, com o centro em percentagem da largura e da altura. */
export interface Sticker { key: string; x: number; y: number }
export const MAX_STICKERS = 8
/** Margem para um autocolante nunca sair do banner, em percentagem. */
export const STICKER_EDGE = 6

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
  bannerFx: BannerEffect
  /** vazio: usa o nome da Steam */
  displayName: string
  order: SectionKey[]
  hidden: SectionKey[]
  /** secções opcionais que o jogador ligou; as outras opcionais ficam em hidden */
  optIn: SectionKey[]
  header: HeaderLayout
  nameFont: NameFont
  material: CardMaterial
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
  /** fundo da minha linha na lista de amigos dos outros */
  plate: PlateKey
  /** cartão de mouseover: o que cai, o brilho, como entra e a frase */
  cardFx: string
  cardShine: CardShineKey
  cardEntrance: CardEntranceKey
  cardPhrase: string
  /** a cena que passa no cartão quando ele abre */
  cardScene: CardSceneKey
  /** moldura à volta do cartão */
  cardFrame: CardFrameKey
}

export const DEFAULT_PROFILE_CUSTOM: ProfileCustom = {
  accent: 'jogo', background: 'jogo', blur: 64, frame: 'cor', bannerY: 35, bannerDark: 0, bannerFx: 'nada', displayName: '', order: [...SECTION_KEYS], hidden: [...OPT_IN_SECTIONS], optIn: [],
  header: 'classico', nameFont: 'atual', material: 'atual', stickers: [], entrance: 'nenhuma', song: null, topFive: { title: '', items: [] }, shelf: [],
  scene: NO_SCENE, sceneMoves: true, tint: 'original', shape: 'circulo', nameFx: 'simples', outline: 'nenhuma', plate: 'nenhuma',
  cardFx: 'nenhum', cardShine: 'nenhum', cardEntrance: 'simples', cardPhrase: '', cardScene: 'nenhuma', cardFrame: 'nenhuma'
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
/** Uma escolha da lista, ou a de um conjunto com código ("x:<conjunto>"): se está aberto confirma-se ao guardar e no servidor. */
const keyOrSecret = (list: readonly { key: string }[], v: unknown, d: string): string =>
  typeof v === 'string' && (secretSet(v) !== null || list.some((x) => x.key === v)) ? v : d

/** Autocolantes conhecidos, sem repetidos e dentro do banner. */
function cleanStickers(v: unknown): Sticker[] {
  const out: Sticker[] = []
  for (const raw of Array.isArray(v) ? v : []) {
    const s = (raw ?? {}) as Partial<Sticker>
    if (out.length === MAX_STICKERS) break
    if (!EMBLEMS.some((e) => e.key === s.key) || out.some((o) => o.key === s.key)) continue
    out.push({ key: s.key as string, x: clamp(s.x, STICKER_EDGE, 100 - STICKER_EDGE, 50), y: clamp(s.y, STICKER_EDGE, 100 - STICKER_EDGE, 50) })
  }
  return out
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
  const hiddenSaved = Array.isArray(o.hidden) ? o.hidden.filter((k): k is SectionKey => SECTION_KEYS.includes(k as SectionKey) && !isOptIn(k as SectionKey)) : []
  return {
    accent: isAccent(o.accent) ? (HEX.test(o.accent) ? o.accent.toUpperCase() : o.accent) : d.accent,
    background: PAGE_BACKGROUNDS.some((b) => b.key === o.background) ? (o.background as PageBackground) : d.background,
    blur: clamp(o.blur, 0, MAX_PAGE_BLUR, d.blur),
    frame: AVATAR_FRAMES.some((f) => f.key === o.frame) ? (o.frame as AvatarFrame) : d.frame,
    bannerY: clamp(o.bannerY, 0, 100, d.bannerY),
    bannerDark: clamp(o.bannerDark, 0, 70, d.bannerDark),
    bannerFx: BANNER_EFFECTS.some((f) => f.key === o.bannerFx) ? (o.bannerFx as BannerEffect) : d.bannerFx,
    displayName: cleanDisplayName(o.displayName),
    order: cleanOrder(o.order),
    hidden: [...new Set([...hiddenSaved, ...OPT_IN_SECTIONS.filter((k) => !optIn.includes(k))])],
    optIn,
    header: keyOr(HEADER_LAYOUTS, o.header, d.header),
    nameFont: keyOr(NAME_FONTS, o.nameFont, d.nameFont),
    material: keyOr(CARD_MATERIALS, o.material, d.material),
    stickers: cleanStickers(o.stickers),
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
    plate: keyOr(PLATES, o.plate, d.plate),
    cardFx: keyOrSecret(CARD_FX, o.cardFx, d.cardFx),
    // até à 0.34 o cartão podia ter um eclipse desenhado por cima: passa a ser a cena
    cardScene: keyOr(CARD_SCENES, o.cardScene ?? (o.cardOver === 'eclipse' ? 'eclipse' : undefined), d.cardScene),
    cardFrame: keyOr(CARD_FRAMES, o.cardFrame, d.cardFrame),
    cardShine: keyOr(CARD_SHINES, o.cardShine, d.cardShine),
    cardEntrance: keyOr(CARD_ENTRANCES, o.cardEntrance, d.cardEntrance),
    cardPhrase: line(o.cardPhrase, MAX_CARD_PHRASE)
  }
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

/** Os conjuntos com código que esta personalização usa. */
export const secretSetsOf = (c: Pick<ProfileCustom, 'scene' | 'outline' | 'cardFx'>): string[] =>
  [...new Set([c.scene, c.outline, c.cardFx].flatMap((k) => secretSet(k) ?? []))]

/** Valida o que vem do ecrã antes de guardar; recusa molduras e efeitos ainda bloqueados. `sets` e `scenes`: conjuntos e cenas do cartão abertos com código. */
export function checkProfileCustom(c: unknown, level: number, earned: readonly string[] = [], sets: readonly string[] = [], scenes: readonly string[] = []): ProfileCustom {
  if (!c || typeof c !== 'object') throw new Error('Personalização inválida')
  const o = c as Record<string, unknown>
  if (!isAccent(o.accent)) throw new Error('Cor inválida')
  if (!PAGE_BACKGROUNDS.some((b) => b.key === o.background)) throw new Error('Fundo inválido')
  const frame = AVATAR_FRAMES.find((f) => f.key === o.frame)
  if (!frame) throw new Error('Moldura inválida')
  if (!isOpen(frame, level, earned)) throw new Error(frame.tag ? `A moldura ${frame.name} abre com: ${needText(frame)}` : `A moldura ${frame.name} abre no nível ${frame.level}`)
  const fx = BANNER_EFFECTS.find((f) => f.key === (o.bannerFx ?? 'nada'))
  if (!fx) throw new Error('Efeito do banner inválido')
  if (!isOpen(fx, level, earned)) throw new Error(`O efeito ${fx.name} abre com: ${needText(fx)}`)
  if (typeof o.displayName === 'string' && o.displayName.trim().length > MAX_DISPLAY_NAME) throw new Error(`O nome tem no máximo ${MAX_DISPLAY_NAME} caracteres`)
  const closed = cleanStickers(o.stickers).map((x) => EMBLEMS.find((e) => e.key === x.key)).find((e) => e && e.level > level)
  if (closed) throw new Error(`O autocolante ${closed.name} abre no nível ${closed.level}`)
  // o ecrã liga e desliga as secções só por hidden: as opcionais que não estão lá ficam ligadas
  const hidden = Array.isArray(o.hidden) ? o.hidden : []
  const out = parseProfileCustom(JSON.stringify({ ...o, optIn: OPT_IN_SECTIONS.filter((k) => !hidden.includes(k)) }))
  if (secretSetsOf(out).some((k) => !sets.includes(k))) throw new Error('Este conjunto só abre com um código')
  if (needsCode(out.cardScene) && !scenes.includes(out.cardScene)) throw new Error('Esta cena só abre com um código')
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
