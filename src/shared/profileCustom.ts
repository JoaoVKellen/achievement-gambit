/**
 * Perfil à medida (proposta v14): cor do perfil, fundo da página, moldura da foto, enquadramento
 * do banner, nome a mostrar e ordem das secções. Guardado no PC (sync_state profile_custom).
 */
import { contrast, hsvToHex, type AmbientPalette } from './ambient'
import type { LookItem } from './profileLook'
import { isOpen, needText } from './profileTags'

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

export type AvatarFrame = 'nenhuma' | 'cor' | 'metal' | 'aura' | 'orbita' | 'gelo' | 'fogo' | 'chifres'
export const AVATAR_FRAMES: (LookItem & { key: AvatarFrame })[] = [
  { key: 'nenhuma', name: 'Nenhuma', level: 1 },
  { key: 'cor', name: 'Cor do perfil', level: 1 },
  { key: 'metal', name: 'Metal do nível', level: 10 },
  { key: 'orbita', name: 'Órbita', level: 20 },
  { key: 'aura', name: 'Aura animada', level: 50 },
  { key: 'gelo', name: 'Gelo', level: 1, tag: 'olho-de-lince' },
  { key: 'fogo', name: 'Fogo', level: 1, tag: 'mes-de-ferro' },
  { key: 'chifres', name: 'Chifres de ouro', level: 1, tag: 'realeza' }
]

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

export type SectionKey = 'numeros' | 'destaque' | 'rara' | 'vitrine' | 'mapa' | 'lojas' | 'atividade' | 'completos'
/** full: linha inteira; half: metade; small: ao lado de outra, fica com um terço */
export const PROFILE_SECTIONS: { key: SectionKey; name: string; size: 'full' | 'half' | 'small' }[] = [
  { key: 'numeros', name: 'Números', size: 'full' },
  { key: 'destaque', name: 'Jogo favorito', size: 'half' },
  { key: 'vitrine', name: 'Vitrine', size: 'full' },
  { key: 'mapa', name: 'Mapa de atividade', size: 'full' },
  { key: 'rara', name: 'Conquista mais rara', size: 'small' },
  { key: 'lojas', name: 'Horas por plataforma', size: 'half' },
  { key: 'atividade', name: 'Atividade recente', size: 'half' },
  { key: 'completos', name: 'Jogos a 100%', size: 'full' }
]
const SECTION_KEYS = PROFILE_SECTIONS.map((s) => s.key)
/**
 * Secções que só aparecem se o jogador as ligar. Nenhuma de momento: o Companheiro (pet) era a única
 * e saiu na 0.19.4. Um 'pet' guardado em order, hidden ou optIn ignora-se ao ler (chave desconhecida).
 */
export const OPT_IN_SECTIONS: readonly SectionKey[] = []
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
}

export const DEFAULT_PROFILE_CUSTOM: ProfileCustom = {
  accent: 'jogo', background: 'jogo', blur: 64, frame: 'cor', bannerY: 35, bannerDark: 0, bannerFx: 'nada', displayName: '', order: [...SECTION_KEYS], hidden: [...OPT_IN_SECTIONS], optIn: []
}

const HEX = /^#[0-9A-Fa-f]{6}$/
const isAccent = (a: unknown): a is string =>
  typeof a === 'string' && (a === 'jogo' || ACCENT_SWATCHES.some((s) => s.key === a) || HEX.test(a))
const clamp = (n: unknown, lo: number, hi: number, d: number): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n))) : d

export function cleanDisplayName(s: unknown): string {
  return typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_DISPLAY_NAME) : ''
}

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
    optIn
  }
}

/** Valida o que vem do ecrã antes de guardar; recusa molduras e efeitos ainda bloqueados. */
export function checkProfileCustom(c: unknown, level: number, earned: readonly string[] = []): ProfileCustom {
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
  // o ecrã liga e desliga as secções só por hidden: as opcionais que não estão lá ficam ligadas
  const hidden = Array.isArray(o.hidden) ? o.hidden : []
  return parseProfileCustom(JSON.stringify({ ...o, optIn: OPT_IN_SECTIONS.filter((k) => !hidden.includes(k)) }))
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
 */
export function sectionLayout(order: SectionKey[], hidden: SectionKey[]): { key: SectionKey; span: number }[] {
  const size = (k: SectionKey): 'full' | 'half' | 'small' => PROFILE_SECTIONS.find((s) => s.key === k)?.size ?? 'full'
  const shown = cleanOrder(order).filter((k) => !hidden.includes(k))
  const out: { key: SectionKey; span: number }[] = []
  for (let i = 0; i < shown.length; i++) {
    const a = shown[i]
    const b = shown[i + 1]
    if (size(a) !== 'full' && b !== undefined && size(b) !== 'full') {
      const small = size(a) === 'small' ? 'a' : size(b) === 'small' ? 'b' : null
      out.push({ key: a, span: small === 'a' ? 2 : small === 'b' ? 4 : 3 }, { key: b, span: small === 'b' ? 2 : small === 'a' ? 4 : 3 })
      i++
    } else {
      out.push({ key: a, span: 6 })
    }
  }
  return out
}
