/**
 * Perfil por blocos: a pessoa monta o perfil numa grelha de 6 colunas. Vive ao lado das secções de sempre em
 * ProfileCustom (layout) e cada maneira guarda as suas escolhas. Vem de outras pessoas e de outros aparelhos,
 * por isso cleanBlocks só deixa passar o que conhece, dentro dos limites e sem sobreposições; o servidor usa-o também.
 */
import type { AchievementView, GameCard, GenreKey, LifeMark, Platform, RecentActivity, ShowcaseEntry } from './api'
import { OUTLINES } from './cosmetics'
import { cleanRooms, type HouseRooms } from './pet/house'
import {
  ACCENT_SWATCHES, CARD_MATERIALS, NAME_FONTS, sectionLayout,
  type CardMaterial, type NameFont, type ProfileSong, type SectionKey, type TopFive
} from './profileCustom'

export type ProfileLayout = 'agora' | 'blocos'
export const PROFILE_LAYOUTS: { key: ProfileLayout; name: string; how: string }[] = [
  { key: 'agora', name: 'Como agora', how: 'As secções de sempre' },
  { key: 'blocos', name: 'Por blocos', how: 'Montas tu a grelha' }
]

export const BLOCK_COLS = 6
/** altura de uma linha e espaço entre blocos, em px */
export const BLOCK_ROW = 84
export const BLOCK_GAP = 14
export const MAX_BLOCK_ROWS = 6
export const MAX_BLOCKS = 24
/** linha mais funda em que um bloco pode começar (todos os blocos, um por linha, à altura máxima) */
const MAX_Y = MAX_BLOCKS * MAX_BLOCK_ROWS

/* ───────────── o que se pode mostrar ───────────── */

export type BlockKind =
  | 'horas' | 'conquistas' | 'jogos' | 'media' | 'jogo' | 'rara' | 'vitrine' | 'lojas' | 'completos'
  | 'atividade' | 'dias' | 'adn' | 'linha' | 'som' | 'cinco' | 'cartao' | 'casa'
export interface BlockForm { key: string; name: string; /** tamanho mínimo, em colunas e linhas */ min: [number, number]; /** a arte do jogo enche o bloco */ art?: 'larga' | 'alta' }
export interface BlockInfo {
  name: string
  forms: BlockForm[]
  /** tamanho com que entra */
  size: [number, number]
  /** de onde vêm os dados: tudo ou uma loja ('loja'), ou também um só jogo ('jogo') */
  source?: 'loja' | 'jogo'
  period?: true
  /** mostra um jogo à escolha */
  game?: true
  /** altura máxima em linhas, se for menos do que MAX_BLOCK_ROWS */
  max?: number
  /** só pode haver um no perfil */
  one?: true
}
const NUMBER: BlockForm = { key: 'numero', name: 'Número', min: [2, 1] }
const PHRASE: BlockForm = { key: 'frase', name: 'Frase', min: [2, 1] }
const TIME: BlockForm[] = [NUMBER, { key: 'grafico', name: 'Gráfico', min: [2, 2] }, { key: 'calendario', name: 'Calendário', min: [2, 2] }, PHRASE]

export const BLOCKS: Record<BlockKind, BlockInfo> = {
  horas: { name: 'Horas jogadas', forms: TIME, size: [3, 2], source: 'jogo', period: true },
  conquistas: { name: 'Conquistas', forms: TIME, size: [3, 2], source: 'jogo', period: true },
  jogos: { name: 'Jogos na biblioteca', forms: [NUMBER], size: [2, 2] },
  media: { name: 'Conclusão média', forms: [NUMBER], size: [2, 2] },
  jogo: {
    name: 'Um jogo', size: [3, 3], game: true,
    forms: [{ key: 'cartaz', name: 'Cartaz', min: [2, 2], art: 'larga' }, { key: 'anel', name: 'Anel', min: [2, 2] }, { key: 'capa', name: 'Capa', min: [2, 2], art: 'alta' }, PHRASE]
  },
  rara: { name: 'Conquista mais rara', forms: [{ key: 'cartao', name: 'Cartão', min: [2, 2] }, NUMBER, PHRASE], size: [3, 2], source: 'jogo', period: true },
  vitrine: { name: 'Vitrine', forms: [{ key: 'fila', name: 'Fila', min: [3, 2] }, { key: 'mosaico', name: 'Mosaico', min: [3, 2] }, { key: 'leque', name: 'Leque', min: [2, 2] }], size: [6, 2] },
  lojas: { name: 'Horas por loja', forms: [{ key: 'barras', name: 'Barras', min: [2, 2] }, { key: 'anel', name: 'Anel', min: [2, 2] }], size: [3, 3], period: true },
  completos: {
    name: 'Jogos a 100%', forms: [{ key: 'capas', name: 'Capas', min: [2, 2] }, { key: 'estante', name: 'Estante', min: [3, 2] }, NUMBER],
    size: [6, 2], source: 'loja', period: true
  },
  atividade: { name: 'Atividade recente', forms: [{ key: 'lista', name: 'Lista', min: [2, 2] }], size: [3, 3], source: 'jogo' },
  dias: { name: 'Dias seguidos', forms: [NUMBER, PHRASE], size: [2, 2] },
  adn: { name: 'ADN de jogador', forms: [{ key: 'teia', name: 'Teia', min: [2, 2] }, { key: 'barras', name: 'Barras', min: [2, 2] }], size: [3, 3], period: true },
  linha: { name: 'Linha da vida', forms: [{ key: 'linha', name: 'Linha', min: [3, 2] }, { key: 'lista', name: 'Lista', min: [2, 2] }], size: [6, 2] },
  som: { name: 'Banda sonora', forms: [{ key: 'disco', name: 'Disco', min: [2, 2] }, { key: 'faixa', name: 'Faixa', min: [2, 1] }], size: [3, 2] },
  cinco: { name: 'Os meus cinco', forms: [{ key: 'lista', name: 'Lista', min: [2, 2] }, { key: 'podio', name: 'Pódio', min: [2, 2] }], size: [3, 3] },
  cartao: { name: 'Cartão de jogador', forms: [{ key: 'cartao', name: 'Cartão', min: [2, 3] }], size: [2, 4] },
  casa: { name: 'Casa do pet', forms: [{ key: 'casa', name: 'Casa', min: [2, 2] }], size: [3, 3], max: 4, one: true }
}
export const BLOCK_KINDS = Object.keys(BLOCKS) as BlockKind[]
const isKind = (v: unknown): v is BlockKind => typeof v === 'string' && Object.hasOwn(BLOCKS, v)

export type BlockPeriod = 'semana' | 'mes' | 'ano' | 'sempre'
export const BLOCK_PERIODS: { key: BlockPeriod; name: string; days: number | null; text: string }[] = [
  { key: 'semana', name: 'Últimos 7 dias', days: 7, text: 'nos últimos 7 dias' },
  { key: 'mes', name: 'Últimos 30 dias', days: 30, text: 'nos últimos 30 dias' },
  { key: 'ano', name: 'Últimos 12 meses', days: 365, text: 'nos últimos 12 meses' },
  { key: 'sempre', name: 'Desde sempre', days: null, text: 'desde sempre' }
]

/** tudo, uma loja ou um jogo da biblioteca */
export type BlockSource = 'tudo' | `l:${Platform}` | `j:${number}`
const STORES: readonly string[] = ['steam', 'epic', 'ea', 'ubisoft', 'gog', 'xbox', 'battlenet', 'rockstar', 'psn', 'nintendo', 'native', 'emulacao'] satisfies Platform[]
export const sourceStore = (s: BlockSource): Platform | null => (s.startsWith('l:') ? (s.slice(2) as Platform) : null)
export const sourceGame = (s: BlockSource): number | null => (s.startsWith('j:') ? Number(s.slice(2)) : null)

/* ───────────── estilo ───────────── */

export type BlockMaterial = CardMaterial | 'nu' | 'arte'
/** os materiais dos cartões do perfil e mais dois; é uma função porque profileCustom também importa este ficheiro */
export const blockMaterials = (): { key: BlockMaterial; name: string }[] => [
  CARD_MATERIALS[0], { key: 'nu', name: 'Sem fundo' }, { key: 'arte', name: 'Arte do jogo' }, ...CARD_MATERIALS.slice(1)
]
export const PLAIN_FRAMES = ['nenhuma', 'linha', 'dupla', 'cantos', 'brilho'] as const
export const BLOCK_FRAMES: { key: string; name: string }[] = [
  { key: 'nenhuma', name: 'Nenhuma' }, { key: 'linha', name: 'Linha' }, { key: 'dupla', name: 'Dupla' }, { key: 'cantos', name: 'Cantos' }, { key: 'brilho', name: 'Brilho' },
  ...OUTLINES.filter((o) => o.soft).map(({ key, name }) => ({ key, name }))
]
export const isDrawnFrame = (key: string): boolean => !(PLAIN_FRAMES as readonly string[]).includes(key)

export interface ProfileBlock {
  id: number
  kind: BlockKind
  form: string
  x: number
  y: number
  w: number
  h: number
  source: BlockSource
  period: BlockPeriod
  /** jogo mostrado; 0 é o favorito */
  game: number
  material: BlockMaterial
  /** chave de uma cor fixa ou #RRGGBB; vazio é a cor do perfil */
  color: string
  font: NameFont
  frame: string
  /** mostra o nome do bloco */
  title: boolean
  /** só na casa do pet: o cenário de cada sítio, se não forem os de origem */
  rooms?: HouseRooms
}
export type BlockStyle = Pick<ProfileBlock, 'material' | 'color' | 'font' | 'frame'>

export const formOf = (b: Pick<ProfileBlock, 'kind' | 'form'>): BlockForm => BLOCKS[b.kind].forms.find((f) => f.key === b.form) ?? BLOCKS[b.kind].forms[0]

/** O que um bloco mostra, já calculado no PC do dono. Só vem preenchido o que a forma usa. */
export interface BlockFacts {
  /** o jogo escolhido já não está na biblioteca */
  gone?: true
  /** nome do jogo escolhido em "De onde" */
  where?: string
  value?: number
  /** dia (AAAA-MM-DD) em que isto foi calculado; o calendário acaba aqui */
  today?: string
  days?: { day: string; v: number }[]
  /** barras do gráfico: o primeiro dia de cada uma */
  bars?: { day: string; v: number }[]
  game?: GameCard
  games?: GameCard[]
  /** fundo do material "Arte do jogo" */
  art?: GameCard
  achievement?: AchievementView
  showcase?: ShowcaseEntry[]
  stores?: { platform: Platform; hours: number }[]
  genres?: { key: GenreKey; pct: number }[]
  recent?: RecentActivity[]
  streak?: { now: number; best: number }
  marks?: LifeMark[]
  song?: ProfileSong
  top?: TopFive
}

/** Dois blocos com a mesma chave mostram os mesmos dados: mudar de sítio, de tamanho ou de cor não os volta a pedir. */
export const factKey = (b: ProfileBlock): string => {
  const info = BLOCKS[b.kind]
  return [b.kind, b.form, info.source ? b.source : '', info.period ? b.period : '', info.game ? b.game : '', b.material === 'arte' ? 'arte' : ''].join('|')
}

/* ───────────── grelha ───────────── */

type Spot = Pick<ProfileBlock, 'x' | 'y' | 'w' | 'h'>
const hits = (a: Spot, b: Spot): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const byPlace = (a: Spot, b: Spot): number => a.y - b.y || a.x - b.x
export const inReadingOrder = (l: readonly ProfileBlock[]): ProfileBlock[] => [...l].sort(byPlace)

/** Pela ordem dada, cada bloco sobe até encostar ao de cima; se estiver em cima de outro, desce até caber. */
function settle(ordered: readonly ProfileBlock[]): ProfileBlock[] {
  const placed: ProfileBlock[] = []
  for (const block of ordered) {
    const b = { ...block }
    while (b.y > 0 && !placed.some((o) => hits({ ...b, y: b.y - 1 }, o))) b.y--
    while (placed.some((o) => hits(b, o))) b.y++
    placed.push(b)
  }
  return placed
}
const sameOrder = (like: readonly ProfileBlock[], l: ProfileBlock[]): ProfileBlock[] => like.flatMap((b) => l.find((x) => x.id === b.id) ?? [])

/** Fecha os buracos da grelha sem trocar a ordem dos blocos. */
export const compact = (l: readonly ProfileBlock[]): ProfileBlock[] => sameOrder(l, settle(inReadingOrder(l)))

/** Um bloco com o tamanho entre o mínimo da forma e o máximo, dentro das colunas. */
export function fit(b: ProfileBlock): ProfileBlock {
  const [minW, minH] = formOf(b).min
  const w = Math.min(BLOCK_COLS, Math.max(minW, b.w))
  return { ...b, w, h: Math.min(BLOCKS[b.kind].max ?? MAX_BLOCK_ROWS, Math.max(minH, b.h)), x: Math.max(0, Math.min(BLOCK_COLS - w, b.x)), y: Math.max(0, b.y) }
}

/**
 * Muda um bloco de sítio ou de tamanho: os outros fecham o lugar dele e depois desviam-se. Com `drag`, passar
 * do meio de um bloco para baixo põe-no depois desse (senão ele ficava sempre por cima).
 */
export function place(l: readonly ProfileBlock[], id: number, to: Partial<Spot>, drag = false): ProfileBlock[] {
  const old = l.find((b) => b.id === id)
  if (!old) return [...l]
  const m = fit({ ...old, ...to })
  const others = compact(l.filter((b) => b.id !== id))
  if (drag) for (const o of inReadingOrder(others)) if (hits(m, o) && o.y < m.y && m.y >= o.y + o.h / 2) m.y = o.y + o.h
  const placed: ProfileBlock[] = [m]
  for (const b of inReadingOrder(others)) {
    while (placed.some((p) => hits(b, p))) b.y++
    placed.push(b)
  }
  // na mesma linha, o que se mexeu fica à frente
  const at = (b: ProfileBlock): Spot => (b === m ? { ...b, y: b.y - 0.5 } : b)
  return sameOrder(l, settle([...placed].sort((a, b) => byPlace(at(a), at(b)))))
}

/** Anda uma casa. Para cima e para baixo salta o bloco vizinho, porque a grelha fecha os buracos. Igual se não houver para onde ir. */
export function nudge(l: ProfileBlock[], id: number, dx: number, dy: number): ProfileBlock[] {
  const b = l.find((x) => x.id === id)
  if (!b) return l
  for (let n = 1; n <= MAX_BLOCK_ROWS + 2; n++) {
    const next = place(l, id, { x: b.x + dx * n, y: b.y + dy * n }, true)
    const now = next.find((x) => x.id === id) as ProfileBlock
    if (dx ? now.x !== b.x : Math.sign(now.y - b.y) === Math.sign(dy)) return next
  }
  return l
}

/** Quantas divisões tem uma casa deste tamanho; quem a desenha põe menos se não houver largura para elas. */
export const houseRooms = (b: Pick<ProfileBlock, 'w' | 'h'>): number =>
  Math.min(4, Math.max(1, Math.round((b.w * 164 - BLOCK_GAP) / ((b.h * (BLOCK_ROW + BLOCK_GAP) - BLOCK_GAP) * 1.3))))

export const bottomOf = (l: readonly Spot[]): number => l.reduce((n, b) => Math.max(n, b.y + b.h), 0)
const nextId = (l: readonly ProfileBlock[]): number => l.reduce((n, b) => Math.max(n, b.id), 0) + 1

const PLAIN: Omit<ProfileBlock, 'id' | 'kind' | 'form' | 'x' | 'y' | 'w' | 'h'> = {
  source: 'tudo', period: 'sempre', game: 0, material: 'atual', color: '', font: 'atual', frame: 'nenhuma', title: true
}
/** O bloco que já lá está e de que só pode haver um. */
export const only = (l: readonly ProfileBlock[], kind: BlockKind): ProfileBlock | undefined => (BLOCKS[kind].one ? l.find((b) => b.kind === kind) : undefined)
/** Junta um bloco ao fundo, com o tamanho de entrada. */
export function addBlock(l: readonly ProfileBlock[], kind: BlockKind): { blocks: ProfileBlock[]; id: number } {
  const there = only(l, kind)
  if (there) return { id: there.id, blocks: [...l] }
  const id = nextId(l)
  const [w, h] = BLOCKS[kind].size
  return { id, blocks: compact([...l, { ...PLAIN, id, kind, form: BLOCKS[kind].forms[0].key, x: 0, y: bottomOf(l), w, h }]) }
}
/** Uma cópia igual, logo a seguir ao bloco. */
export function copyBlock(l: readonly ProfileBlock[], id: number): { blocks: ProfileBlock[]; id: number } {
  const b = l.find((x) => x.id === id)
  if (!b || BLOCKS[b.kind].one) return { blocks: [...l], id }
  const copy = nextId(l)
  return { id: copy, blocks: place([...l, { ...b, id: copy, y: b.y + b.h }], copy, {}) }
}
export const removeBlock = (l: readonly ProfileBlock[], id: number): ProfileBlock[] => compact(l.filter((b) => b.id !== id))

/* ───────────── limpeza ───────────── */

const HEX = /^#[0-9A-Fa-f]{6}$/
const SOURCE_GAME = /^j:\d{1,9}$/
const whole = (v: unknown, lo: number, hi: number, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v))) : d)
const known = <T extends string>(list: readonly { key: T }[], v: unknown, d: T): T => list.find((x) => x.key === v)?.key ?? d

function cleanSource(v: unknown, info: BlockInfo): BlockSource {
  if (!info.source || typeof v !== 'string') return 'tudo'
  if (v.startsWith('l:') && STORES.includes(v.slice(2))) return v as BlockSource
  return info.source === 'jogo' && SOURCE_GAME.test(v) ? (v as BlockSource) : 'tudo'
}

/** Blocos conhecidos, dentro da grelha e sem sobreposições; null se ainda não montou nenhum. */
export function cleanBlocks(v: unknown): ProfileBlock[] | null {
  if (!Array.isArray(v)) return null
  const out: ProfileBlock[] = []
  for (const raw of v) {
    if (out.length === MAX_BLOCKS) break
    const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    if (!isKind(o.kind) || only(out, o.kind)) continue
    const info = BLOCKS[o.kind]
    const id = Number.isSafeInteger(o.id) && (o.id as number) > 0 && !out.some((b) => b.id === o.id) ? (o.id as number) : nextId(out)
    const color = typeof o.color === 'string' && (ACCENT_SWATCHES.some((s) => s.key === o.color) || HEX.test(o.color)) ? o.color : ''
    out.push(fit({
      id, kind: o.kind, form: (info.forms.find((f) => f.key === o.form) ?? info.forms[0]).key,
      x: whole(o.x, 0, BLOCK_COLS, 0), y: whole(o.y, 0, MAX_Y, MAX_Y), w: whole(o.w, 1, BLOCK_COLS, info.size[0]), h: whole(o.h, 1, MAX_BLOCK_ROWS, info.size[1]),
      source: cleanSource(o.source, info),
      period: info.period ? known(BLOCK_PERIODS, o.period, PLAIN.period) : PLAIN.period,
      game: info.game ? whole(o.game, 0, 1e9, 0) : 0,
      material: known(blockMaterials(), o.material, PLAIN.material),
      color: color.startsWith('#') ? color.toUpperCase() : color,
      font: known(NAME_FONTS, o.font, PLAIN.font),
      frame: known(BLOCK_FRAMES, o.frame, PLAIN.frame),
      title: o.title !== false,
      ...(o.kind === 'casa' && o.rooms ? { rooms: cleanRooms(o.rooms) } : {})
    }))
  }
  return compact(out)
}

/** Troca os jogos dos blocos (o id de um jogo só vale num aparelho); o que não se encontrar fica sem jogo. */
export function swapBlockGames(v: unknown, swap: (game: unknown) => unknown): unknown {
  if (!Array.isArray(v)) return v
  return v.map((b: Record<string, unknown>) => ({
    ...b,
    game: b.game === 0 ? 0 : swap(b.game) ?? 0,
    // um jogo de onde vêm os dados pode ir como referência (objeto) e volta como "j:<id>"
    ...(typeof b.source === 'string' && SOURCE_GAME.test(b.source) ? { source: { j: swap(Number(b.source.slice(2))) } }
      : b.source && typeof b.source === 'object' ? { source: `j:${swap((b.source as { j: unknown }).j) ?? 0}` } : {})
  }))
}

/* ───────────── pontos de partida ───────────── */

type Start = [kind: BlockKind, form: string, x: number, y: number, w: number, h: number, more?: Partial<ProfileBlock>]
const build = (l: Start[]): ProfileBlock[] => l.map(([kind, form, x, y, w, h, more], i) => ({ ...PLAIN, id: i + 1, kind, form, x, y, w, h, ...more }))

const FROM_SECTION: Record<Exclude<SectionKey, 'numeros'>, { kind: BlockKind; form: string; h: number; more?: Partial<ProfileBlock> }> = {
  destaque: { kind: 'jogo', form: 'cartaz', h: 3, more: { title: false } },
  rara: { kind: 'rara', form: 'cartao', h: 3 },
  vitrine: { kind: 'vitrine', form: 'fila', h: 2 },
  mapa: { kind: 'horas', form: 'calendario', h: 2, more: { period: 'ano' } },
  lojas: { kind: 'lojas', form: 'barras', h: 3 },
  atividade: { kind: 'atividade', form: 'lista', h: 3 },
  completos: { kind: 'completos', form: 'capas', h: 2 },
  estante: { kind: 'completos', form: 'estante', h: 3 },
  cartao: { kind: 'cartao', form: 'cartao', h: 6 },
  linha: { kind: 'linha', form: 'lista', h: 3 },
  som: { kind: 'som', form: 'disco', h: 3 },
  adn: { kind: 'adn', form: 'barras', h: 3 },
  cinco: { kind: 'cinco', form: 'lista', h: 3 }
}

/** O perfil de agora em blocos, para a montagem não começar do zero. */
export function blocksFromSections(order: SectionKey[], hidden: SectionKey[]): ProfileBlock[] {
  const out: ProfileBlock[] = []
  const floor = Array<number>(BLOCK_COLS).fill(0)
  // cada um no sítio mais acima em que caiba, como na grelha das secções
  const put = (kind: BlockKind, form: string, w: number, h: number, more: Partial<ProfileBlock> = {}): void => {
    const spots = Array.from({ length: BLOCK_COLS - w + 1 }, (_, x) => ({ x, y: Math.max(...floor.slice(x, x + w)) }))
    const { x, y } = spots.reduce((a, b) => (b.y < a.y ? b : a))
    floor.fill(y + h, x, x + w)
    out.push({ ...PLAIN, id: out.length + 1, kind, form, x, y, w, h, ...more })
  }
  for (const { key, span } of sectionLayout(order, hidden)) {
    if (key === 'numeros') {
      put('horas', 'numero', 2, 1)
      put('conquistas', 'numero', 2, 1)
      put('completos', 'numero', 2, 1)
      put('jogos', 'numero', 3, 1)
      put('media', 'numero', 3, 1)
      continue
    }
    const s = FROM_SECTION[key]
    put(s.kind, s.form, span, s.h, { ...s.more, ...(key === 'linha' && span === BLOCK_COLS ? { form: 'linha' } : {}) })
  }
  return cleanBlocks(out) ?? []
}

const RELIC: Partial<ProfileBlock> = { font: 'brasao', frame: 'cantos' }
const ARCADE: Partial<ProfileBlock> = { font: 'pixel', frame: 'brilho' }
const TECH: Partial<ProfileBlock> = { font: 'tecnica', frame: 'linha' }
const BARE: Partial<ProfileBlock> = { material: 'nu', frame: 'nenhuma' }
/**
 * Montagens já feitas; todas usam o jogo favorito de quem as escolhe. Mudam a disposição, as formas e a letra:
 * as cores são sempre as do perfil, por isso só levam materiais e molduras que as seguem (THEMED).
 */
export const BLOCK_TEMPLATES: { key: string; name: string; blocks: ProfileBlock[] }[] = [
  {
    key: 'reliquia', name: 'Relíquia', blocks: build([
      ['jogo', 'cartaz', 0, 0, 4, 4, { font: 'brasao', frame: 'dupla', title: false }], ['horas', 'numero', 4, 0, 2, 2, RELIC], ['rara', 'cartao', 4, 2, 2, 2, RELIC],
      ['completos', 'estante', 0, 4, 6, 3, RELIC], ['conquistas', 'frase', 0, 7, 6, 1, { ...RELIC, ...BARE, title: false }],
      ['horas', 'calendario', 0, 8, 4, 2, { ...RELIC, period: 'ano' }], ['adn', 'teia', 4, 8, 2, 3, RELIC], ['linha', 'linha', 0, 10, 4, 2, RELIC]
    ])
  },
  {
    key: 'revista', name: 'Revista', blocks: build([
      ['horas', 'frase', 0, 0, 4, 2, { title: false }], ['jogo', 'capa', 4, 0, 2, 4, { title: false }], ['vitrine', 'mosaico', 0, 2, 4, 3, { ...BARE, title: false }],
      ['cinco', 'lista', 4, 4, 2, 3], ['rara', 'frase', 0, 5, 4, 2, { title: false }], ['horas', 'grafico', 0, 7, 3, 2, { period: 'ano' }],
      ['som', 'disco', 3, 7, 3, 2]
    ])
  },
  {
    key: 'arcada', name: 'Arcada', blocks: build([
      ['conquistas', 'numero', 0, 0, 4, 2, ARCADE], ['dias', 'numero', 4, 0, 2, 2, ARCADE],
      ['jogo', 'cartaz', 0, 2, 3, 3, { ...ARCADE, title: false }], ['lojas', 'anel', 3, 2, 3, 3, ARCADE],
      ['conquistas', 'grafico', 0, 5, 4, 2, { ...ARCADE, period: 'ano' }], ['cinco', 'podio', 4, 5, 2, 2, ARCADE]
    ])
  },
  {
    key: 'inverno', name: 'Painel', blocks: build([
      ['jogo', 'cartaz', 0, 0, 6, 3, { ...TECH, title: false }], ['jogo', 'anel', 0, 3, 2, 3, TECH], ['horas', 'numero', 2, 3, 4, 1, { ...TECH, period: 'mes', title: false }],
      ['horas', 'grafico', 2, 4, 4, 2, { ...TECH, period: 'mes' }], ['atividade', 'lista', 0, 6, 3, 3, TECH], ['vitrine', 'leque', 3, 6, 3, 3, { ...TECH, ...BARE }]
    ])
  },
  { key: 'vazio', name: 'Vazio', blocks: [] }
]

const THEMED: readonly string[] = ['atual', 'nu', 'arte']
/** O bloco só usa as cores do perfil? */
export const isThemed = (b: ProfileBlock): boolean => b.color === '' && THEMED.includes(b.material) && !isDrawnFrame(b.frame)
/** O mesmo bloco com as cores do perfil: a letra e as molduras simples ficam. */
export const themed = (b: ProfileBlock): ProfileBlock =>
  isThemed(b) ? b : { ...b, color: '', material: THEMED.includes(b.material) ? b.material : 'atual', frame: isDrawnFrame(b.frame) ? 'nenhuma' : b.frame }

/** O estilo que os modelos traziam até à 0.41.0, bloco a bloco: material, cor e moldura. */
const OLD_STYLES: Record<string, [BlockMaterial, string, string][]> = {
  reliquia: [['atual', '', 'ouro'], ['obsidiana', '', 'nenhuma'], ['obsidiana', '', 'nenhuma'], ['madeira', '', 'nenhuma'], ['nu', '', 'nenhuma'], ['obsidiana', '', 'nenhuma'], ['obsidiana', '', 'nenhuma'], ['obsidiana', '', 'nenhuma']],
  revista: [['papel', '', 'nenhuma'], ['atual', '', 'nenhuma'], ['nu', '', 'nenhuma'], ['papel', '', 'nenhuma'], ['papel', 'coral', 'nenhuma'], ['papel', '', 'nenhuma'], ['madeira', '', 'nenhuma']],
  arcada: [['neon', 'rosa', 'nenhuma'], ['neon', 'ciano', 'nenhuma'], ['atual', 'violeta', 'brilho'], ['neon', 'violeta', 'nenhuma'], ['neon', 'ciano', 'nenhuma'], ['neon', 'rosa', 'nenhuma']],
  inverno: [['atual', '', 'geada'], ['aurora', 'ciano', 'nenhuma'], ['aurora', 'ciano', 'nenhuma'], ['aurora', 'ciano', 'nenhuma'], ['aurora', 'ciano', 'nenhuma'], ['nu', 'ciano', 'nenhuma']]
}
/** menos do que isto podia ser um estilo escolhido à mão */
const SURE = 3
/** Passa às cores do perfil o que veio de um modelo antigo; o que a pessoa mudou à mão fica. Corre uma vez (main/db/database.ts). */
export function recolorOldTemplate(l: readonly ProfileBlock[]): ProfileBlock[] {
  for (const t of BLOCK_TEMPLATES) {
    const from = l.map((b) => t.blocks.find((n, i) => {
      const [material, color, frame] = OLD_STYLES[t.key][i]
      return n.kind === b.kind && n.font === b.font && material === b.material && color === b.color && frame === b.frame
    }))
    if (from.filter((n) => n).length < SURE || !l.some((b, i) => from[i] && !isThemed(b))) continue
    return l.map((b, i) => { const n = from[i]; return n ? { ...b, material: n.material, color: n.color, frame: n.frame } : b })
  }
  return [...l]
}
