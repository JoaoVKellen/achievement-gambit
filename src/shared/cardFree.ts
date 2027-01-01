/**
 * O cartão Novo (o que os amigos veem ao parar o rato): duas faces de 320 × 460 com as peças onde a pessoa as pôs.
 * Vive ao lado do Clássico dentro de ProfileCustom e cada um guarda as suas escolhas. Vem de outras pessoas,
 * por isso cleanCardFree só deixa passar o que conhece, dentro dos limites; o servidor de perfis usa-o também.
 */
import { CARD_FRAMES, NO_SCENE, OUTLINES, PARTICLES, SCENES, SHAPES, type CardFrameKey, type ParticleKey, type ShapeKey } from './cosmetics'
import { STICKER_ART } from './profileLook'

export type CardStyle = 'classica' | 'nova'
export const CARD_STYLES: { key: CardStyle; name: string; how: string }[] = [
  { key: 'classica', name: 'Clássica', how: 'O cartão de sempre' },
  { key: 'nova', name: 'Nova', how: 'Pões tudo onde quiseres' }
]

export const CARD_W = 320
export const CARD_H = 460
export const MAX_PIECES = 24
export const MAX_PIECE_TEXT = 90
export const MIN_SCALE = 0.3
export const MAX_SCALE = 4
/** até onde o centro de uma peça pode ir, em px do cartão */
export const PIECE_AREA = { left: -20, right: CARD_W + 20, top: -60, bottom: CARD_H + 20 } as const

/* ───────────── imagens ───────────── */

/** lugares para as imagens próprias no cartão, guardadas como as outras do perfil */
export const CARD_IMAGES = ['carta1', 'carta2', 'carta3', 'carta4', 'carta5', 'carta6'] as const
export type CardImageKind = (typeof CARD_IMAGES)[number]
export const isCardImage = (v: unknown): v is CardImageKind => CARD_IMAGES.includes(v as CardImageKind)

/** O cavaleiro só é de quem abriu a cena dele com o código: as imagens vêm do servidor, como a cena. */
export const KNIGHT_SCENE = 'tempestade'
export const KNIGHT_POSES = [
  { key: 'cav-joelhos', name: 'Cavaleiro de joelho' },
  { key: 'cav-costas', name: 'Cavaleiro de costas' },
  { key: 'cav-salto', name: 'Cavaleiro a saltar' },
  { key: 'cav-arranque', name: 'Cavaleiro a atacar' }
] as const
export type KnightPose = (typeof KNIGHT_POSES)[number]['key']
export const isKnight = (v: unknown): v is KnightPose => KNIGHT_POSES.some((p) => p.key === v)

/** personagens de todos */
export const FIGURES: { key: string; name: string }[] = [
  { key: 'dr-cima', name: 'Cabeça de dragão' },
  ...['st-gato', 'st-astronauta', 'st-dino', 'st-sapo', 'st-polvo', 'st-robo', 'st-caveira'].map((key) => ({ key, name: STICKER_ART.find((s) => s.key === key)?.name ?? key }))
]
const isFigure = (v: unknown): v is string => isCardImage(v) || isKnight(v) || v === 'dr-cima' || STICKER_ART.some((s) => s.key === v)
const isPaste = (v: unknown): v is string => isCardImage(v) || STICKER_ART.some((s) => s.key === v)

/** o que se pode pôr à frente de tudo: as molduras que se desfazem */
export const FRONTS: { key: string; name: string }[] = OUTLINES.filter((o) => o.soft).map(({ key, name }) => ({ key, name }))

/* ───────────── peças ───────────── */

export type PieceKind = 'per' | 'foto' | 'nome' | 'titulo' | 'estado' | 'nivel' | 'tags' | 'nums' | 'texto' | 'st' | 'platina' | 'jogo' | 'segredo' | 'assin'
export const PIECE_NAMES: Record<PieceKind, string> = {
  per: 'Personagem', foto: 'Foto', nome: 'Nome', titulo: 'Título', estado: 'O que estás a jogar', nivel: 'Nível', tags: 'Etiquetas', nums: 'Números',
  texto: 'Texto', st: 'Autocolante', platina: 'Platina mais difícil', jogo: 'Jogo da minha vida', segredo: 'Segredo para raspar', assin: 'Assinatura'
}
const KINDS = Object.keys(PIECE_NAMES) as PieceKind[]
/** podem repetir-se e, ao tirá-las, desaparecem; as outras há uma por face e só se escondem */
export const isLoose = (t: PieceKind): boolean => t === 'texto' || t === 'st' || t === 'per'

export type PieceAlign = 'l' | 'c' | 'r'
export type PieceFont = 'atual' | 'brasao' | 'marcador' | 'pixel' | 'tecnica'
const FONTS: PieceFont[] = ['atual', 'brasao', 'marcador', 'pixel', 'tecnica']
/** riscos da assinatura, cada um como x, y, x, y… num espaço de 200 × 80 */
export type Strokes = number[][]
export const SIGN_W = 200
export const SIGN_H = 80
const MAX_STROKES = 40
export const MAX_SIGN_POINTS = 700

export interface CardPiece {
  id: string
  t: PieceKind
  /** px do cartão: y é o centro; x é a esquerda, o centro ou a direita, conforme al */
  x: number
  y: number
  s: number
  /** graus */
  r: number
  /** quanto se mexe com o rato, 0 a 90 px */
  d: number
  al: PieceAlign
  /** opacidade, 10 a 100 */
  o?: number
  hide?: true
  plate?: true
  /** em coluna (etiquetas e números) */
  col?: true
  /** números grandes */
  big?: true
  font?: PieceFont
  /** #RRGGBB; sem ela, a cor do cartão */
  color?: string
  /** forma da foto; sem ela, a do perfil com a moldura dele */
  shape?: ShapeKey | 'quadrado'
  img?: string
  /** a personagem sai por cima do cartão */
  out?: true
  /** bordas esbatidas */
  fade?: true
  text?: string
  strokes?: Strokes
}

export interface CardFace {
  /** um banner desenhado, 'banner' (o do perfil) ou 'imagem' */
  scene: string
  img?: CardImageKind
  /** a arte enche o cartão; senão fica só em cima */
  full: boolean
  dark: number
  /** que parte da arte se vê, 0 a 100 */
  at: number
  /** quanto a arte foge do rato */
  depth: number
  air: ParticleKey
  front: string
  frontDepth: number
  pieces: CardPiece[]
}
export interface CardFree {
  /** a moldura da Nova: a da Clássica é outra, para trocar de versão não estragar nenhuma */
  frame: CardFrameKey
  /** força de todas as camadas, 0 a 200 % */
  force: number
  flip: 'lado' | 'cima'
  /** mexe-se sozinho quando não há rato */
  sway: boolean
  /** jogo da platina; null escolhe a mais difícil */
  platinum: number | null
  /** jogo da minha vida; null usa o favorito do perfil */
  game: number | null
  front: CardFace
  back: CardFace
}
export type CardSide = 'front' | 'back'

/* ───────────── limpar ───────────── */

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const range = (v: unknown, lo: number, hi: number, d: number, step = 1): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * (1 / step)) / (1 / step) : d
const key = <T extends string>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d)
const gameId = (v: unknown): number | null => (Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : null)
/** Mudanças de linha ficam; os outros caracteres de controlo saem. */
export const cleanPieceText = (v: unknown): string => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').slice(0, MAX_PIECE_TEXT) : '')

export function cleanStrokes(v: unknown): Strokes {
  let left = MAX_SIGN_POINTS
  const out: Strokes = []
  for (const raw of Array.isArray(v) ? v.slice(0, MAX_STROKES) : []) {
    if (!Array.isArray(raw) || left < 2) continue
    const n = Math.min(Math.floor(raw.length / 2), left)
    const line: number[] = []
    for (let i = 0; i < n; i++) line.push(range(raw[i * 2], 0, SIGN_W, 0, 0.1), range(raw[i * 2 + 1], 0, SIGN_H, 0, 0.1))
    if (line.length < 4) continue
    left -= n
    out.push(line)
  }
  return out
}

const ID = /^[a-z0-9]{1,8}$/
function cleanPiece(v: unknown): CardPiece | null {
  const o = obj(v)
  const t = o.t as PieceKind
  if (!KINDS.includes(t)) return null
  const p: CardPiece = {
    id: typeof o.id === 'string' && ID.test(o.id) ? o.id : '', t,
    x: range(o.x, PIECE_AREA.left, PIECE_AREA.right, CARD_W / 2, 0.1), y: range(o.y, PIECE_AREA.top, PIECE_AREA.bottom, CARD_H / 2, 0.1),
    s: range(o.s, MIN_SCALE, MAX_SCALE, 1, 0.01), r: range(o.r, -180, 180, 0, 0.1), d: range(o.d, 0, 90, 16), al: key(['l', 'c', 'r'], o.al, 'c')
  }
  const opacity = range(o.o, 10, 100, 100)
  if (opacity < 100) p.o = opacity
  for (const k of ['hide', 'plate', 'col', 'big', 'out', 'fade'] as const) if (o[k] === true) p[k] = true
  if (FONTS.includes(o.font as PieceFont)) p.font = o.font as PieceFont
  if (typeof o.color === 'string' && /^#[0-9a-f]{6}$/i.test(o.color)) p.color = o.color.toUpperCase()
  if (t === 'foto' && (o.shape === 'quadrado' || SHAPES.some((s) => s.key === o.shape))) p.shape = o.shape as CardPiece['shape']
  if (t === 'per' || t === 'st') {
    if (!(t === 'per' ? isFigure : isPaste)(o.img)) return null
    p.img = o.img as string
  }
  if (t === 'texto' || t === 'segredo') p.text = cleanPieceText(o.text)
  if (t === 'assin') p.strokes = cleanStrokes(o.strokes)
  return p
}
function cleanPieces(v: unknown): CardPiece[] {
  const out: CardPiece[] = []
  const ids = new Set<string>()
  for (const raw of Array.isArray(v) ? v.slice(0, MAX_PIECES * 2) : []) {
    const p = cleanPiece(raw)
    // uma personagem por face; dos dados do perfil também só há um de cada
    if (!p || out.length === MAX_PIECES || (p.t !== 'texto' && p.t !== 'st' && out.some((x) => x.t === p.t))) continue
    for (let n = out.length; !p.id || ids.has(p.id); n++) p.id = `p${n}`
    ids.add(p.id)
    out.push(p)
  }
  return out
}
function cleanFace(v: unknown): CardFace {
  const o = obj(v)
  const img = isCardImage(o.img) ? o.img : undefined
  const scene = o.scene === 'imagem' && img ? 'imagem' : SCENES.some((s) => s.key === o.scene && s.key !== NO_SCENE) ? (o.scene as string) : 'banner'
  return {
    scene, ...(scene === 'imagem' ? { img } : {}),
    full: o.full !== false, dark: range(o.dark, 0, 100, 60), at: range(o.at, 0, 100, 50), depth: range(o.depth, 0, 80, 40),
    air: key(PARTICLES.map((p) => p.key), o.air, 'nenhuma'), front: FRONTS.some((f) => f.key === o.front) ? (o.front as string) : '', frontDepth: range(o.frontDepth, 0, 110, 62),
    pieces: cleanPieces(o.pieces)
  }
}
/** null: a pessoa ainda não fez nenhum cartão Novo. */
export function cleanCardFree(v: unknown): CardFree | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Obj
  return {
    frame: key(CARD_FRAMES.map((f) => f.key), o.frame, 'nenhuma'), force: range(o.force, 0, 200, 100), flip: key(['lado', 'cima'], o.flip, 'lado'), sway: o.sway !== false,
    platinum: gameId(o.platinum), game: gameId(o.game), front: cleanFace(o.front), back: cleanFace(o.back)
  }
}

/* ───────────── o que um cartão usa ───────────── */

const faces = (c: CardFree): CardFace[] => [c.front, c.back]
/** as imagens próprias que ainda estão no cartão */
export const cardImagesOf = (c: CardFree | null): CardImageKind[] =>
  CARD_IMAGES.filter((k) => !!c && faces(c).some((f) => f.img === k || f.pieces.some((p) => p.img === k)))
export const usesKnight = (c: CardFree | null): boolean => !!c && faces(c).some((f) => f.pieces.some((p) => isKnight(p.img)))

/** O que se esconde no perfil também não aparece no cartão. */
export const PIECE_SECTION: Partial<Record<PieceKind, string>> = { nums: 'numeros', platina: 'completos', jogo: 'destaque' }
export const isPrivate = (t: PieceKind, hidden: readonly string[]): boolean => hidden.includes(PIECE_SECTION[t] ?? '')
/** O cartão que segue para os amigos: sem as peças escondidas, nem o que elas diziam. */
export function shareCardFree(c: CardFree, hidden: readonly string[]): CardFree {
  const strip = (f: CardFace): CardFace => ({ ...f, pieces: f.pieces.filter((p) => !p.hide && !isPrivate(p.t, hidden)) })
  return { ...c, platinum: null, game: null, front: strip(c.front), back: strip(c.back) }
}

/* ───────────── platina e jogo ───────────── */

/** um jogo a 100%, com a conquista mais rara dele */
export interface CardPlatinum { id: number; name: string; cover: string | null; achievement: string; rarityPct: number | null }
export interface CardGame { id: number; name: string; cover: string | null; hours: number }
export interface CardFacts { platinum: CardPlatinum | null; game: CardGame | null }
/** platinas da mais difícil para a mais fácil; jogos do mais jogado para o menos */
export interface CardChoices { platinums: CardPlatinum[]; games: CardGame[]; favorite: number | null }
export function cardFacts(c: CardChoices, free: Pick<CardFree, 'platinum' | 'game'>): CardFacts {
  const find = <T extends { id: number }>(list: T[], id: number | null): T | undefined => list.find((x) => x.id === id)
  return {
    platinum: find(c.platinums, free.platinum) ?? c.platinums[0] ?? null,
    game: find(c.games, free.game) ?? find(c.games, c.favorite) ?? c.games[0] ?? null
  }
}
