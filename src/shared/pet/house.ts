/**
 * A casa do pet: um bloco do perfil, em pixel art, onde ele dorme, come, toma banho e brinca.
 * Aqui estão os cenários e as contas de onde fica cada coisa; vem de outras pessoas, por isso cleanRooms só deixa passar o que conhece.
 */
export const CHORES = ['dormir', 'comer', 'banho', 'brincar'] as const
export type Chore = (typeof CHORES)[number]
export const CHORE_TEXT: Record<Chore, { name: string; doing: string }> = {
  dormir: { name: 'Dormir', doing: 'a dormir' },
  comer: { name: 'Comer', doing: 'a comer' },
  banho: { name: 'Tomar banho', doing: 'no banho' },
  brincar: { name: 'Brincar', doing: 'a brincar' }
}

export type HouseScene = 'cabana' | 'floresta' | 'gruta' | 'recife' | 'vulcao' | 'observatorio'
/** bed: onde se dorme, em fração do desenho */
export const HOUSE_SCENES: { key: HouseScene; name: string; bed: [number, number] }[] = [
  { key: 'cabana', name: 'Cabana', bed: [0.245, 0.7] },
  { key: 'floresta', name: 'Floresta', bed: [0.52, 0.76] },
  { key: 'gruta', name: 'Gruta de cristal', bed: [0.51, 0.78] },
  { key: 'recife', name: 'Recife', bed: [0.5, 0.78] },
  { key: 'vulcao', name: 'Vulcão', bed: [0.495, 0.76] },
  { key: 'observatorio', name: 'Observatório', bed: [0.6, 0.84] }
]
/** O cenário de cada sítio. Uma divisão com mais do que um usa o do primeiro. */
export type HouseRooms = Record<Chore, HouseScene>
export const DEFAULT_ROOMS: HouseRooms = { dormir: 'cabana', comer: 'floresta', banho: 'recife', brincar: 'observatorio' }
export function cleanRooms(v: unknown): HouseRooms {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  return Object.fromEntries(CHORES.map((c) => [c, HOUSE_SCENES.find((s) => s.key === o[c])?.key ?? DEFAULT_ROOMS[c]])) as HouseRooms
}

/** O que há em cada divisão, da esquerda para a direita. */
export const roomChores = (n: number): Chore[][] => Array.from({ length: n }, (_, d) => CHORES.filter((_, i) => Math.floor((i * n) / CHORES.length) === d))

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v))

/** altura do pet, em px: é a medida dos espaços */
const U = 76
/** uma divisão mais estreita do que isto não leva um móvel e o pet ao lado */
const MIN_ROOM = 170
/** larguras dos cenários, em píxeis do desenho, e a altura por cada um de largura */
const SCENE_WIDTHS = [175, 205, 278] as const
const SCENE_TALL = 0.713
/** móveis: largura e altura, em píxeis do desenho. 'largo' é para quando cada um ocupa mais do que 2 px do ecrã */
export const FURNITURE = {
  fino: { banheira: [63, 46], taca: [31, 21], bola: [32, 32] },
  largo: { banheira: [52, 38], taca: [26, 17], bola: [27, 27] }
} as const
export type Grain = keyof typeof FURNITURE
export type Piece = keyof (typeof FURNITURE)['fino']

export interface Box { x: number; y: number; w: number; h: number }
export interface HouseLayout {
  /** px do ecrã por cada píxel do desenho */
  cell: number
  grain: Grain
  /** art: a largura do cenário a usar; img: onde fica, a contar do canto da divisão */
  rooms: { scene: HouseScene; chores: Chore[]; art: number; x: number; w: number; img: Box }[]
  furniture: Record<Piece, Box>
  /** onde o pet assenta os pés em cada sítio; comer e brincar faz-se ao lado */
  spots: Record<Chore, { x: number; y: number }>
  floor: number
}

/** Quantos píxeis do ecrã leva cada um do desenho: sempre um número inteiro deles, para o pixel art não ficar torto. */
export const cellFor = (ratio: number): number => Math.max(1, Math.round(2 * ratio)) / ratio

/** Onde fica cada coisa numa casa de w por h px. most: as divisões que o tamanho do bloco pede. */
export function houseLayout(w: number, h: number, most: number, rooms: HouseRooms, ratio = 1): HouseLayout {
  const cell = cellFor(ratio), grain: Grain = cell > 2.15 ? 'largo' : 'fino'
  const n = clamp(Math.min(most, Math.floor(w / MIN_ROOM)), 1, CHORES.length)
  const floor = h - h * 0.06 - 6
  const spots = {} as HouseLayout['spots'], at = {} as Record<Chore, number>
  const out = roomChores(n).map((chores, d): HouseLayout['rooms'][number] => {
    const x = (w * d) / n, rw = w / n, scene = rooms[chores[0]]
    const tall = (a: number): number => Math.round(a * SCENE_TALL)
    // o cenário mais pequeno que enche a divisão sem se esticar
    const art = SCENE_WIDTHS.find((a) => a * cell >= rw && tall(a) * cell >= h) ?? SCENE_WIDTHS[SCENE_WIDTHS.length - 1]
    const k = Math.max(cell, rw / art, h / tall(art)), iw = art * k, ih = tall(art) * k
    const img = { x: Math.round((rw - iw) / 2), y: Math.round((h - ih) * 0.86), w: iw, h: ih }
    const others = chores.filter((c) => c !== 'dormir')
    const sleeps = others.length < chores.length
    if (sleeps) {
      const [bx, by] = HOUSE_SCENES.find((s) => s.key === scene)?.bed ?? [0.5, 0.78]
      spots.dormir = { x: x + clamp(img.x + bx * iw, U * 0.5, rw - U * 0.5), y: Math.min(img.y + by * ih, floor) }
    }
    const places = !sleeps ? (others.length === 1 ? [0.5] : [0.27, 0.74])
      : others.length === 3 ? [0.1, 0.8, 0.38] : others.length === 1 ? [spots.dormir.x - x > rw / 2 ? 0.17 : 0.78] : [0.15, 0.85]
    others.forEach((c, i) => {
      const half = U * (c === 'banho' ? 0.92 : c === 'comer' ? 0.5 : 0.42)
      at[c] = x + clamp(rw * places[i], half, rw - half - 4)
    })
    return { scene, chores, art, x, w: rw, img }
  })
  for (const c of ['comer', 'banho', 'brincar'] as const) spots[c] = { x: at[c], y: c === 'banho' ? floor - U * 0.34 : floor }
  const snap = (v: number): number => Math.round(v / cell) * cell
  const piece = (p: Piece, c: Chore): Box => {
    const [aw, ah] = FURNITURE[grain][p]
    // a tira da bola tem folga à volta, para rodar
    return { x: snap(at[c] - (aw * cell) / 2), y: snap(floor - ah * cell + (p === 'bola' ? U * 0.07 : 0)), w: aw * cell, h: ah * cell }
  }
  return { cell, grain, rooms: out, furniture: { banheira: piece('banheira', 'banho'), taca: piece('taca', 'comer'), bola: piece('bola', 'brincar') }, spots, floor }
}
