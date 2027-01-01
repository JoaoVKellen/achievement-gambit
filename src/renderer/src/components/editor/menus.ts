import {
  ACCENT_SWATCHES, AVATAR_FRAMES, BANNER_EDGES, CARD_CORNERS, CARD_MATERIALS, DEFAULT_PROFILE_CUSTOM, ENTRANCES, HEADER_LAYOUTS, NAME_FONTS, OPT_IN_SECTIONS, PAGE_BACKGROUNDS,
  PET_SPOTS, PROFILE_SECTIONS, cardFrameOf, type ProfileCustom
} from '../../../../shared/profileCustom'
import { CARD_ENTRANCES, CARD_FRAMES, CARD_SCENES, CARD_SHINES, NAME_FX, NO_SCENE, OUTLINES, PARTICLES, PLATES, SCENES, SHAPES, TINTS, sceneOf, secretSet } from '../../../../shared/cosmetics'
import { CARD_STYLES } from '../../../../shared/cardFree'
import { BANNER_PRESETS, EMBLEMS, STICKER_ART, TAGS, TITLE_EFFECTS, TITLE_IDEAS } from '../../../../shared/profileLook'
import { EARNED_TAGS, TAG_FX, TAG_GROUPS, type TagGroup } from '../../../../shared/profileTags'
import { PROFILE_LAYOUTS } from '../../../../shared/profileBlocks'
import { pieceName, piecesOf } from '../../../../shared/pet/outfits'
import { PET_IDS, PETS } from '../../../../shared/pet/settings'
import { tagName } from '../../look'
import type { EditorProps } from '../ProfileEditor'

/** A lista de menus de Editar perfil: nomes, grupos, resumos, pesquisa e o que o Repor limpa. */

export type MenuKey = 'temas' | 'foto' | 'nome' | 'etiquetas' | 'banner' | 'cores' | 'efeitos' | 'disposicao' | 'cartao' | 'lista' | 'pet'
export type GroupId =
  | 'temas' | 'codigo'
  | 'foto' | 'forma-foto' | 'moldura-foto' | 'emblema'
  | 'nome' | 'letra' | 'efeito-nome' | 'titulo' | 'sugestoes' | 'efeito-titulo'
  | `tag-${TagGroup}` | 'tags-nivel' | 'efeito-tags'
  | 'banner' | 'cabecalho' | 'fim-banner' | 'autocolantes'
  | 'cor' | 'cor-arte' | 'fundo' | 'paineis'
  | 'moldura' | 'particulas' | 'abertura'
  | 'montagem' | 'seccoes'
  | 'cartao-versao' | 'cartao-frase' | 'cartao-efeito' | 'cartao-moldura' | 'cartao-brilho' | 'cartao-entrada'
  | 'lista' | 'pet'

/** um sítio do editor: o menu e o grupo aberto */
export interface Place { menu: MenuKey; group: GroupId | null }
export type EditorLook = Pick<EditorProps, 'data' | 'custom' | 'emblem' | 'tags'>

interface Group {
  name: string
  /** o nome fora do menu, na pesquisa, quando sozinho não se percebe */
  full?: string
  /** sempre à vista, sem se dobrar */
  flat?: true
  /** nomes das opções, para a pesquisa */
  options?: readonly string[]
}
const names = (l: readonly { name: string }[]): string[] => l.map((x) => x.name)

export const GROUPS: Record<GroupId, Group> = {
  temas: { name: 'Temas', flat: true, options: names(SCENES) },
  codigo: { name: 'Tens um código?' },
  foto: { name: 'Imagem', full: 'Imagem da foto' },
  'forma-foto': { name: 'Forma da foto', options: names(SHAPES) },
  'moldura-foto': { name: 'Moldura da foto', options: names(AVATAR_FRAMES) },
  emblema: { name: 'Emblema', options: names(EMBLEMS) },
  nome: { name: 'Nome a mostrar' },
  letra: { name: 'Letra do nome', options: names(NAME_FONTS) },
  'efeito-nome': { name: 'Efeito do nome', options: names(NAME_FX) },
  titulo: { name: 'Título' },
  sugestoes: { name: 'Sugestões de título', options: TITLE_IDEAS.flatMap((g) => g.titles) },
  'efeito-titulo': { name: 'Efeito do título', options: names(TITLE_EFFECTS) },
  ...(Object.fromEntries(TAG_GROUPS.map((g) => [
    // as secretas não se dizem
    `tag-${g.key}`, { name: g.name, options: g.key === 'secretas' ? [] : names(EARNED_TAGS.filter((x) => x.group === g.key)) }
  ])) as unknown as Record<`tag-${TagGroup}`, Group>),
  'tags-nivel': { name: 'Com o nível', full: 'Etiquetas com o nível', options: names(TAGS) },
  'efeito-tags': { name: 'Efeito de cada etiqueta', options: names(TAG_FX) },
  banner: { name: 'Imagem do banner', options: names(BANNER_PRESETS) },
  cabecalho: { name: 'Forma do cabeçalho', options: names(HEADER_LAYOUTS) },
  'fim-banner': { name: 'Como o banner acaba', options: names(BANNER_EDGES) },
  autocolantes: { name: 'Autocolantes', options: names(STICKER_ART) },
  cor: { name: 'Cor do perfil', options: names(ACCENT_SWATCHES) },
  'cor-arte': { name: 'Cor da arte', options: names(TINTS) },
  fundo: { name: 'Fundo da página', options: names(PAGE_BACKGROUNDS) },
  paineis: { name: 'Painéis', options: names([...CARD_MATERIALS, ...CARD_CORNERS]) },
  moldura: { name: 'Moldura do perfil', options: names(OUTLINES) },
  particulas: { name: 'Partículas', options: names(PARTICLES) },
  abertura: { name: 'Abertura do perfil', options: names(ENTRANCES) },
  montagem: { name: 'Montagem', flat: true, options: names(PROFILE_LAYOUTS) },
  seccoes: { name: 'Secções do perfil', flat: true, options: names(PROFILE_SECTIONS) },
  'cartao-versao': { name: 'Versão', full: 'Versão do cartão', options: names(CARD_STYLES) },
  'cartao-frase': { name: 'Frase', full: 'Frase do cartão' },
  // as cenas que abrem com código não aparecem em lado nenhum a quem não as tem
  'cartao-efeito': { name: 'Efeito', full: 'Efeitos do cartão', options: names(CARD_SCENES.filter((x) => !x.code)) },
  'cartao-moldura': { name: 'Moldura', full: 'Moldura do cartão', options: names(CARD_FRAMES) },
  'cartao-brilho': { name: 'Brilho', full: 'Brilho do cartão', options: names(CARD_SHINES) },
  'cartao-entrada': { name: 'Como aparece', full: 'Como o cartão aparece', options: names(CARD_ENTRANCES) },
  lista: { name: 'Na lista de amigos', flat: true, options: PLATES.map((x) => x.name.split(' (')[0]) },
  pet: { name: 'Pet do perfil', flat: true, options: PET_IDS.map((id) => PETS[id].name) }
}

export interface EditorMenu {
  key: MenuKey
  name: string
  /** a parte da lista em que está; os Temas ficam no cimo, sem parte */
  part: '' | 'Tu' | 'A tua página' | 'O que os amigos veem'
  groups: GroupId[]
  /** o que é deste menu, e que o Repor dele limpa */
  fields: (keyof ProfileCustom)[]
  /** o que o Repor deixa ficar */
  keeps?: string
  /** outras palavras por que se procura */
  also?: string
}

export const MENUS: EditorMenu[] = [
  { key: 'temas', name: 'Temas', part: '', groups: ['temas', 'codigo'], fields: ['scene', 'sceneMoves'] },
  { key: 'foto', name: 'Foto', part: 'Tu', groups: ['foto', 'forma-foto', 'moldura-foto', 'emblema'], fields: ['shape', 'frame'], keeps: 'A imagem e o emblema ficam.', also: 'avatar' },
  { key: 'nome', name: 'Nome e título', part: 'Tu', groups: ['nome', 'letra', 'efeito-nome', 'titulo', 'sugestoes', 'efeito-titulo'], fields: ['displayName', 'nameFont', 'nameFx'], keeps: 'O título fica.' },
  { key: 'etiquetas', name: 'Etiquetas', part: 'Tu', groups: [...TAG_GROUPS.map((g): GroupId => `tag-${g.key}`), 'tags-nivel', 'efeito-tags'], fields: ['tagFx'], keeps: 'As etiquetas ficam, sem efeito.', also: 'tags' },
  {
    key: 'banner', name: 'Banner e cabeçalho', part: 'A tua página', groups: ['banner', 'cabecalho', 'fim-banner', 'autocolantes'],
    fields: ['bannerY', 'bannerDark', 'header', 'bannerHeight', 'medals', 'bannerEdge', 'stickers'], keeps: 'A imagem do banner fica.', also: 'stickers medalhas enquadrar escurecer altura'
  },
  { key: 'cores', name: 'Cores e fundo', part: 'A tua página', groups: ['cor', 'cor-arte', 'fundo', 'paineis'], fields: ['accent', 'tint', 'background', 'blur', 'material', 'corner'], also: 'desfoque cantos vidro cartões material' },
  {
    key: 'efeitos', name: 'Moldura e efeitos', part: 'A tua página', groups: ['moldura', 'particulas', 'abertura'],
    fields: ['outline', 'outlineForce', 'particles', 'particlesAt', 'particlesTint', 'particlesAmount', 'particlesSpeed', 'entrance'], also: 'entrada'
  },
  { key: 'disposicao', name: 'Disposição', part: 'A tua página', groups: ['montagem', 'seccoes'], fields: ['layout', 'order', 'hidden', 'optIn'], keeps: 'As secções opcionais que ligaste e os teus blocos ficam.', also: 'secções ordem esconder blocos grelha modelos' },
  {
    key: 'cartao', name: 'Cartão', part: 'O que os amigos veem', groups: ['cartao-versao', 'cartao-frase', 'cartao-efeito', 'cartao-moldura', 'cartao-brilho', 'cartao-entrada'],
    fields: ['cardStyle', 'cardPhrase', 'cardScene', 'cardFrame', 'cardShine', 'cardEntrance'], keeps: 'O cartão Novo fica guardado para quando o voltares a escolher.'
  },
  { key: 'lista', name: 'Lista de amigos', part: 'O que os amigos veem', groups: ['lista'], fields: ['plate'], also: 'placa banner gif' },
  { key: 'pet', name: 'Pet', part: 'O que os amigos veem', groups: ['pet'], fields: ['pet', 'petAt', 'petWear'], also: 'pets shimeji companheiro roupa vestir coroa óculos casa' }
]
/** o que se muda na própria secção, e o que se monta à mão (o cartão Novo e os blocos): nenhum Repor lhes mexe */
export const ELSEWHERE: (keyof ProfileCustom)[] = ['song', 'topFive', 'shelf', 'cardFree', 'blocks']

const menu = (key: MenuKey): EditorMenu => MENUS.find((m) => m.key === key) as EditorMenu
export const menuOf = (g: GroupId): EditorMenu => MENUS.find((m) => m.groups.includes(g)) as EditorMenu
export const menuName = (key: MenuKey): string => menu(key).name
/** o grupo que abre ao entrar; null quando o que interessa já está à vista */
export const firstGroup = (key: MenuKey): GroupId | null => (GROUPS[menu(key).groups[0]].flat ? null : menu(key).groups[0])

/** onde se vai parar ao abrir um menu, ou um grupo dele */
export const place = (key: MenuKey, group?: GroupId): Place => ({ menu: key, group: group ?? firstGroup(key) })

/** o nome da escolha; as de um tema com código são "x:<tema>" e o nome delas não está aqui */
const nameIn = (l: readonly { key: string; name: string }[], k: string): string => l.find((x) => x.key === k)?.name ?? (secretSet(k) ? 'Com código' : '')
const many = (n: number, one: string, more: string, none: string): string => (n === 0 ? none : n === 1 ? `1 ${one}` : `${n} ${more}`)

/** O que está escolhido num grupo, em poucas palavras. */
export function groupValue({ data, custom: c, emblem }: EditorLook, id: GroupId): string {
  if (id.startsWith('tag-')) {
    const all = EARNED_TAGS.filter((x) => `tag-${x.group}` === id)
    return `${all.filter((x) => data.earnedTags.includes(x.key)).length} de ${all.length} ganhas`
  }
  switch (id) {
    case 'temas': return c.scene === NO_SCENE ? 'Sem tema' : nameIn(SCENES, c.scene)
    case 'foto': return data.customAvatarUrl ? 'A tua imagem' : 'Da Steam'
    case 'forma-foto': return nameIn(SHAPES, c.shape)
    case 'moldura-foto': return nameIn(AVATAR_FRAMES, c.frame)
    case 'emblema': return emblem ? nameIn(EMBLEMS, emblem) : 'Nenhum'
    case 'nome': return c.displayName || data.name || 'Jogador'
    case 'letra': return nameIn(NAME_FONTS, c.nameFont)
    case 'efeito-nome': return nameIn(NAME_FX, c.nameFx)
    case 'titulo': return data.title ?? 'Sem título'
    case 'sugestoes': return `${TITLE_IDEAS.reduce((n, x) => n + x.titles.length, 0)} ideias`
    case 'efeito-titulo': return nameIn(TITLE_EFFECTS, data.titleEffect)
    case 'tags-nivel': return `${TAGS.filter((x) => x.level <= data.level).length} de ${TAGS.length} abertas`
    case 'efeito-tags': return many(Object.keys(c.tagFx).length, 'com efeito', 'com efeito', 'Lisas')
    case 'banner': return c.scene !== NO_SCENE ? 'Do tema' : data.banner.kind === 'file' ? 'A tua imagem' : nameIn(BANNER_PRESETS, data.banner.key)
    case 'cabecalho': return nameIn(HEADER_LAYOUTS, c.header)
    case 'fim-banner': return bannerFades(c) ? 'Sozinho' : nameIn(BANNER_EDGES, c.bannerEdge)
    case 'autocolantes': return many(c.stickers.length, 'colado', 'colados', 'Nenhum')
    case 'cor': return c.accent === 'jogo' ? 'Do jogo favorito' : !c.accent.startsWith('#') ? nameIn(ACCENT_SWATCHES, c.accent) : c.accent === sceneOf(c.scene)?.colors.acc.toUpperCase() ? 'Do tema' : 'Cor tua'
    case 'cor-arte': return nameIn(TINTS, c.tint)
    case 'fundo': return nameIn(PAGE_BACKGROUNDS, c.background)
    case 'paineis': return nameIn(CARD_MATERIALS, c.material)
    case 'moldura': return nameIn(OUTLINES, c.outline)
    case 'particulas': return nameIn(PARTICLES, c.particles)
    case 'abertura': return nameIn(ENTRANCES, c.entrance)
    case 'montagem': return nameIn(PROFILE_LAYOUTS, c.layout)
    case 'seccoes': return many(c.order.filter((k) => !c.hidden.includes(k)).length, 'secção à vista', 'secções à vista', 'Nada à vista')
    case 'cartao-versao': return nameIn(CARD_STYLES, c.cardStyle)
    case 'cartao-frase': return c.cardPhrase || 'Sem frase'
    case 'cartao-efeito': return nameIn(CARD_SCENES, c.cardScene)
    case 'cartao-moldura': return nameIn(CARD_FRAMES, cardFrameOf(c))
    case 'cartao-brilho': return nameIn(CARD_SHINES, c.cardShine)
    case 'cartao-entrada': return nameIn(CARD_ENTRANCES, c.cardEntrance)
    case 'lista': return nameIn(PLATES, c.plate).split(' (')[0]
    case 'pet': return c.pet ? `${PETS[c.pet].name}, ${nameIn(PET_SPOTS, c.petAt).toLowerCase()}${piecesOf(c.petWear).map((p) => `, ${pieceName(p).toLowerCase()}`).join('')}` : 'Nenhum'
    default: return ''
  }
}
/** nestes cabeçalhos o banner desfaz-se sozinho: não há como escolher o fim dele */
export const bannerFades = (c: ProfileCustom): boolean => c.header === 'cinema' || c.header === 'faixa'

/** A linha por baixo do nome do menu, na lista. */
export function menuValue(p: EditorLook, key: MenuKey): string {
  const c = p.custom
  const v = (g: GroupId): string => groupValue(p, g)
  switch (key) {
    case 'foto': return `${v('forma-foto')}, ${c.frame === 'nenhuma' ? 'sem moldura' : v('moldura-foto')}`
    case 'nome': return `${v('nome')}, ${p.data.title ?? 'sem título'}`
    case 'etiquetas': return p.tags.length ? p.tags.map(tagName).join(', ') : 'Nenhuma'
    case 'banner': return [v('cabecalho'), ...(c.stickers.length ? [many(c.stickers.length, 'autocolante', 'autocolantes', '')] : [])].join(', ')
    case 'cores': return `${v('cor')}, painéis ${v('paineis')}`
    case 'efeitos': return `${c.outline === 'nenhuma' ? 'Sem moldura' : v('moldura')}, ${c.particles === 'nenhuma' ? 'sem partículas' : v('particulas')}`
    case 'disposicao': return c.layout === 'blocos' ? many(c.blocks?.length ?? 0, 'bloco', 'blocos', 'Sem blocos') : v('seccoes')
    case 'cartao': return `${v('cartao-versao')}, ${c.cardScene === 'nenhuma' ? 'sem efeito' : v('cartao-efeito')}`
    default: return v(menu(key).groups[0])
  }
}

export interface Hit { menu: MenuKey; group?: GroupId; name: string; where: string }
const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const MAX_HITS = 12

/** Menus, grupos e opções com este texto no nome, por esta ordem; os menus abrem-se também pelas palavras de antes. */
export function searchEditor(text: string): Hit[] {
  const q = plain(text)
  if (q.length < 2) return []
  const found: (Hit & { rank: number })[] = []
  for (const m of MENUS) {
    if (plain(m.name).includes(q) || plain(m.also ?? '').split(' ').some((w) => w.startsWith(q))) {
      found.push({ menu: m.key, name: m.name, where: m.groups.slice(0, 4).map((g) => GROUPS[g].name).join(', '), rank: 0 })
    }
    for (const g of m.groups) {
      const { name, full = name, flat, options = [] } = GROUPS[g]
      // um grupo com o nome do menu já lá está
      if (plain(full).includes(q)) { if (full !== m.name) found.push({ menu: m.key, group: g, name: full, where: m.name, rank: 1 }); continue }
      for (const o of options) {
        if (o === 'Nenhuma' || o === 'Nenhum' || !plain(o).includes(q)) continue
        found.push({ menu: m.key, group: g, name: o, where: flat ? m.name : `${m.name}, ${name}`, rank: plain(o).startsWith(q) ? 2 : 3 })
      }
    }
  }
  return found.sort((a, b) => a.rank - b.rank).slice(0, MAX_HITS).map(({ rank: _rank, ...h }) => h)
}

/** Volta um menu ao de origem. Nas secções só a ordem e as que escondeste: as opcionais que ligaste continuam. */
export function resetMenu(c: ProfileCustom, key: MenuKey): ProfileCustom {
  if (key === 'disposicao') return { ...c, layout: DEFAULT_PROFILE_CUSTOM.layout, order: [...DEFAULT_PROFILE_CUSTOM.order], hidden: OPT_IN_SECTIONS.filter((k) => c.hidden.includes(k)) }
  return { ...c, ...Object.fromEntries(menu(key).fields.map((k) => [k, DEFAULT_PROFILE_CUSTOM[k]])) }
}
export const resetAll = (c: ProfileCustom): ProfileCustom =>
  ({ ...DEFAULT_PROFILE_CUSTOM, ...Object.fromEntries(ELSEWHERE.map((k) => [k, c[k]])) })
