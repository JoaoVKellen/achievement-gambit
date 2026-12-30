import { createContext, useContext } from 'react'
import type { AmbientPalette, Appearance, Origin, Platform, RarityTier } from '../../shared/api'
import { ACCENTS, activePalette, styleOf, type AccentKey, type Palette } from '../../shared/appStyle'
import { contrast } from '../../shared/ambient'
import { DEFAULT_DARK_TONE, DEFAULT_LIGHT_TONE, darkTone, lightTone } from '../../shared/tones'

export interface Theme {
  dark: boolean
  /** painéis opacos (Aparência: Sólido) em vez de vidro */
  solid: boolean
  /** tudo num só painel com divisórias (Disposição: Contínuo) */
  flow: boolean
  bg: string
  side: string
  surface: string
  fill: string
  sep: string
  text: string
  sub: string
  accentText: string
  accentBtn: string
  /** texto sobre accentBtn */
  onAccent: string
  accentSoft: string
  /** acento para pôr sobre imagens escuras (banner), em qualquer tema */
  accentBright: string
  gold: string
  goldSoft: string
  goldText: string
  purple: string
  purpleSoft: string
  blue: string
  blueSoft: string
  green: string
  greenSoft: string
  gray: string
  graySoft: string
  silverSoft: string
  silverText: string
  bronzeSoft: string
  bronzeText: string
  platSoft: string
  platText: string
  warn: string
  warnSoft: string
  /** fundo da janela (no vidro, uma luz muito ténue para o desfoque se notar) */
  wall: string
  glass: string
  glassStrong: string
  edge: string
  hi: string
  ring: string
  /** grossura do contorno dos painéis, em px */
  line: number
  /** segunda cor do tema */
  duo: string
}

/** Tema escuro suave da proposta v2 (fundo #1A1C22, um só acento azul). */
const darkBase: Omit<Theme, 'solid' | 'flow' | 'wall' | 'glass' | 'glassStrong' | 'edge' | 'hi'> = {
  dark: true,
  bg: '#1A1C22', side: '#16181D', surface: '#22252C', fill: 'rgba(255,255,255,0.08)', sep: 'rgba(255,255,255,0.08)',
  text: '#E6E8EE', sub: '#A3A8B5', accentText: '#8CA9FF', accentBtn: '#3D63D6', onAccent: '#FFFFFF', accentSoft: 'rgba(110,149,255,0.16)', accentBright: '#A9BEFF',
  gold: '#E8C26A', goldSoft: 'rgba(232,194,106,0.14)', goldText: '#E8C26A',
  purple: '#C4AEFF', purpleSoft: 'rgba(160,130,255,0.16)',
  blue: '#8CA9FF', blueSoft: 'rgba(110,149,255,0.16)',
  green: '#7ED492', greenSoft: 'rgba(126,212,146,0.14)',
  gray: '#C9CED8', graySoft: 'rgba(255,255,255,0.07)',
  silverSoft: 'rgba(255,255,255,0.08)', silverText: '#D3D7E0',
  bronzeSoft: 'rgba(217,162,122,0.16)', bronzeText: '#E8B48E',
  platSoft: 'rgba(111,214,196,0.14)', platText: '#7FE0CF',
  warn: '#E8C26A', warnSoft: 'rgba(232,194,106,0.12)',
  ring: '#8CA9FF', line: 1, duo: '#8CA9FF'
}

/** Tema claro suave: cinza-azulado em vez de branco puro, para não cansar a vista. */
const lightBase: typeof darkBase = {
  dark: false,
  bg: '#E4E7ED', side: '#DCE0E8', surface: '#F1F3F6', fill: 'rgba(20,26,40,0.08)', sep: 'rgba(20,26,40,0.10)',
  text: '#1B1E25', sub: '#474C58', accentText: '#2B50BE', accentBtn: '#3D63D6', onAccent: '#FFFFFF', accentSoft: 'rgba(61,99,214,0.12)', accentBright: '#A9BEFF',
  gold: '#8A6414', goldSoft: 'rgba(200,150,40,0.16)', goldText: '#7A5710',
  purple: '#5B3DB8', purpleSoft: 'rgba(110,80,220,0.12)',
  blue: '#2B50BE', blueSoft: 'rgba(61,99,214,0.12)',
  green: '#1F6B3C', greenSoft: 'rgba(40,150,80,0.12)',
  gray: '#4A4F5C', graySoft: 'rgba(20,26,40,0.07)',
  silverSoft: 'rgba(20,26,40,0.07)', silverText: '#4A4F5C',
  bronzeSoft: 'rgba(180,110,60,0.14)', bronzeText: '#7E4418',
  platSoft: 'rgba(30,150,140,0.12)', platText: '#0E6560',
  warn: '#7A5710', warnSoft: 'rgba(200,150,40,0.14)',
  ring: '#3D63D6', line: 1, duo: '#3D63D6'
}

/** #RRGGBB → rgba(r,g,b,a), para tingir o vidro com o tom escolhido */
const rgba = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

const glow = (base: string, a1: number, a2: number, a3: number): string =>
  `radial-gradient(900px 600px at 6% 4%, rgba(92,124,230,${a1}), rgba(92,124,230,0) 62%), radial-gradient(800px 700px at 96% 22%, rgba(140,100,220,${a2}), rgba(140,100,220,0) 62%), radial-gradient(800px 600px at 45% 98%, rgba(50,150,160,${a3}), rgba(50,150,160,0) 62%), ${base}`

/** Com as cores do jogo, as luzes do fundo tomam a cor do acento em vez do azul e violeta da app. */
const tintedGlow = (base: string, color: string, a1: number, a2: number): string =>
  `radial-gradient(900px 600px at 6% 4%, ${rgba(color, a1)}, ${rgba(color, 0)} 62%), radial-gradient(800px 700px at 96% 22%, ${rgba(color, a2)}, ${rgba(color, 0)} 62%), ${base}`

/** Troca o acento da app pelo acento tirado da arte do jogo. */
function withAmbient(th: Theme, amb: AmbientPalette | null | undefined): Theme {
  if (!amb) return th
  const text = th.dark ? amb.accentDark : amb.accentLight
  return {
    ...th,
    accentText: text,
    accentBtn: amb.button,
    onAccent: '#FFFFFF',
    accentBright: amb.accentDark,
    accentSoft: th.dark ? rgba(amb.accentDark, 0.16) : rgba(amb.button, 0.12),
    ring: text,
    wall: th.solid ? th.wall : tintedGlow(th.bg, th.dark ? amb.button : amb.accentDark, th.dark ? 0.26 : 0.10, th.dark ? 0.18 : 0.08)
  }
}

export const WALL_GLASS = glow('#1A1C22', 0.3, 0.24, 0.16)

/** Cor escolhida no perfil: vale só no ecrã do perfil, mesmo com Aparência › Cores: Da app. */
export const withAccent = (th: Theme, amb: AmbientPalette): Theme => withAmbient(th, amb)

const INK = '#14110B'
const inkOn = (c: string): string => (contrast(c, INK) > contrast(c, '#FFFFFF') ? INK : '#FFFFFF')

/** Cor da app escolhida em Definições › Aparência: clara nos temas escuros, escura nos claros. */
function withAppAccent(th: Theme, key: AccentKey): Theme {
  if (key === 'sempre') return th
  const c = th.dark ? ACCENTS[key].dark : ACCENTS[key].light
  return {
    ...th,
    accentText: c, accentBtn: c, onAccent: inkOn(c),
    accentBright: ACCENTS[key].dark, accentSoft: rgba(c, th.dark ? 0.16 : 0.12), ring: c,
    wall: th.solid ? th.wall : tintedGlow(th.bg, c, th.dark ? 0.16 : 0.10, th.dark ? 0.10 : 0.08)
  }
}

/** clareia (ou escurece) uma cor só o preciso para se distinguir do fundo */
function readable(c: string, bg: string, dark: boolean, min: number): string {
  const rgb = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  const end = dark ? 255 : 0
  for (let k = 0; k <= 20; k++) {
    const out = '#' + rgb.map((v) => Math.round(v + ((end - v) * k) / 20).toString(16).padStart(2, '0')).join('').toUpperCase()
    if (contrast(out, bg) >= min) return out
  }
  return dark ? '#FFFFFF' : '#000000'
}

/** Cor de destaque do Windows (Definições › Windows), acertada para se ler no tom escolhido. */
function withSystemAccent(th: Theme, c: string): Theme {
  const text = readable(c, th.bg, th.dark, 4.6)
  const btn = readable(c, th.bg, th.dark, 1.6)
  return {
    ...th,
    accentText: text, accentBtn: btn, onAccent: inkOn(btn),
    accentBright: readable(c, '#1A1C22', true, 4.6), accentSoft: rgba(text, th.dark ? 0.16 : 0.12), ring: text,
    wall: th.solid ? th.wall : tintedGlow(th.bg, btn, th.dark ? 0.16 : 0.10, th.dark ? 0.10 : 0.08)
  }
}

/** `amb`: cores tiradas da arte do jogo em destaque; só contam com Aparência › Cores: Do jogo. */
export function makeTheme(a: Appearance, amb?: AmbientPalette | null): Theme {
  if (a.windowsAccent) return withSystemAccent(baseTheme(a), a.windowsAccent)
  const th = withAppAccent(baseTheme(a), styleOf(a).accent)
  return a.colors === 'app' ? th : withAmbient(th, amb)
}

function baseTheme(a: Appearance): Theme {
  const solid = a.look === 'solido'
  const flow = a.layout === 'continuo'
  const palette = activePalette(a)
  if (palette) return paletteTheme(palette, solid, flow)
  if (a.mode === 'claro') {
    const tone = lightTone(a.lightTone)
    const base = { ...lightBase, bg: tone.bg, side: tone.side, surface: tone.surface, solid, flow }
    return solid
      ? { ...base, wall: tone.bg, glass: tone.surface, glassStrong: tone.field, edge: 'rgba(20,26,40,0.10)', hi: '0 1px 2px rgba(30,40,70,0.10)' }
      : {
          // luzes ténues, para o tom escolhido mandar na cor do fundo
          ...base, wall: glow(tone.bg, 0.10, 0.08, 0.06),
          // o vidro claro é feito do próprio tom (não de branco), para cada tom se notar nos painéis
          glass: `linear-gradient(160deg, ${rgba(tone.field, 0.78)} 0%, ${rgba(tone.surface, 0.62)} 45%, ${rgba(tone.surface, 0.50)} 100%)`,
          glassStrong: `linear-gradient(160deg, ${rgba(tone.field, 0.90)} 0%, ${rgba(tone.surface, 0.78)} 100%)`,
          edge: 'rgba(255,255,255,0.45)',
          hi: 'inset 0 1px 0 rgba(255,255,255,0.55), 0 10px 28px rgba(30,40,70,0.12)'
        }
  }
  const tone = darkTone(a.darkTone)
  const base = { ...darkBase, bg: tone.bg, side: tone.side, surface: tone.surface, solid, flow }
  return solid
    ? { ...base, wall: tone.bg, glass: tone.surface, glassStrong: tone.field, edge: 'rgba(255,255,255,0.07)', hi: '0 1px 2px rgba(0,0,0,0.20)' }
    : {
        ...base, wall: glow(tone.bg, 0.22, 0.18, 0.12),
        glass: `linear-gradient(160deg, rgba(255,255,255,0.08) 0%, ${rgba(tone.surface, 0.40)} 38%, ${rgba(tone.surface, 0.60)} 100%)`,
        glassStrong: `linear-gradient(160deg, rgba(255,255,255,0.10) 0%, ${rgba(tone.field, 0.60)} 40%, ${rgba(tone.field, 0.82)} 100%)`,
        edge: 'rgba(255,255,255,0.13)',
        hi: 'inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -1px 0 rgba(255,255,255,0.04), 0 14px 36px rgba(0,0,0,0.30)'
      }
}

/** Tema completo: as cores dele por cima do claro ou do escuro de sempre. */
function paletteTheme(p: Palette, solid: boolean, flow: boolean): Theme {
  const dark = p.mode === 'escuro'
  return {
    ...(dark ? darkBase : lightBase), solid, flow,
    bg: p.bg, side: p.side, surface: p.surface, text: p.text, sub: p.sub, edge: p.edge, line: p.line, wall: p.wall ?? p.bg, duo: p.duo ?? p.accent?.bright ?? p.field,
    ...(p.accent && { accentText: p.accent.text, accentBtn: p.accent.btn, onAccent: inkOn(p.accent.btn), accentBright: p.accent.bright, accentSoft: rgba(p.accent.text, dark ? 0.16 : 0.12), ring: p.accent.text }),
    fill: rgba(p.text, 0.09), sep: rgba(p.text, dark ? 0.10 : 0.22),
    glass: solid ? p.surface : `linear-gradient(160deg, ${rgba(p.field, 0.72)} 0%, ${rgba(p.surface, 0.66)} 100%)`,
    glassStrong: solid ? p.field : `linear-gradient(160deg, ${rgba(p.field, 0.90)} 0%, ${rgba(p.surface, 0.84)} 100%)`,
    hi: p.hard ? `3px 3px 0 ${p.edge}` : '0 1px 2px rgba(0,0,0,0.20)'
  }
}

export const DEFAULT_APPEARANCE: Appearance = { mode: 'escuro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: DEFAULT_DARK_TONE, lightTone: DEFAULT_LIGHT_TONE, platformLabels: 'nome' }
export const themes = { escuro: makeTheme(DEFAULT_APPEARANCE), claro: makeTheme({ ...DEFAULT_APPEARANCE, mode: 'claro' }) }

export const ThemeContext = createContext<Theme>(themes.escuro)
export const useTheme = (): Theme => useContext(ThemeContext)

export interface RarityStyle {
  label: string
  bg: (t: Theme) => string
  fg: (t: Theme) => string
}

export const RARITY: Record<RarityTier, RarityStyle> = {
  lendaria: { label: 'Lendária', bg: (t) => t.goldSoft, fg: (t) => t.goldText },
  epica: { label: 'Épica', bg: (t) => t.purpleSoft, fg: (t) => t.purple },
  rara: { label: 'Rara', bg: (t) => t.blueSoft, fg: (t) => t.blue },
  incomum: { label: 'Incomum', bg: (t) => t.greenSoft, fg: (t) => t.green },
  comum: { label: 'Comum', bg: (t) => t.graySoft, fg: (t) => t.gray },
  'sem-dados': { label: 'Sem dados', bg: (t) => t.graySoft, fg: (t) => t.gray }
}

/** Cor do troféu de uma conquista recente (como no mockup Início). */
export function rarityIconColors(tier: RarityTier, t: Theme): { bg: string; fg: string } {
  return { bg: RARITY[tier].bg(t), fg: RARITY[tier].fg(t) }
}

export const TIER_NAMES = ['Sem grau', 'Bronze', 'Prata', 'Ouro', 'Platina'] as const

export function tierColors(tier: 0 | 1 | 2 | 3 | 4, t: Theme): { bg: string; fg: string } {
  switch (tier) {
    case 1: return { bg: t.bronzeSoft, fg: t.bronzeText }
    case 2: return { bg: t.silverSoft, fg: t.silverText }
    case 3: return { bg: t.goldSoft, fg: t.goldText }
    case 4: return { bg: t.platSoft, fg: t.platText }
    default: return { bg: t.fill, fg: t.sub }
  }
}

export const PLATFORM_NAMES: Record<Platform, string> = {
  steam: 'Steam',
  epic: 'Epic Games',
  ea: 'EA app',
  ubisoft: 'Ubisoft Connect',
  gog: 'GOG',
  xbox: 'Xbox',
  battlenet: 'Battle.net',
  rockstar: 'Rockstar Games',
  psn: 'PlayStation',
  nintendo: 'Nintendo Switch',
  native: 'Nativo',
  emulacao: 'Emulação'
}

export const PLATFORM_SHORT: Record<Platform, string> = {
  steam: 'Steam',
  epic: 'Epic',
  ea: 'EA',
  ubisoft: 'Ubisoft',
  gog: 'GOG',
  xbox: 'Xbox',
  battlenet: 'Battle.net',
  rockstar: 'Rockstar',
  psn: 'PlayStation',
  nintendo: 'Switch',
  native: 'Nativo',
  emulacao: 'Emulação'
}

export function originLabel(origin: Origin, platform: Platform | null): string {
  if (origin === 'app') return 'App'
  if (origin === 'save') return 'Save'
  return platform ? PLATFORM_SHORT[platform] : 'Plataforma'
}

/** Cores de cartões sem imagem (mockup: fundos sólidos escuros), estáveis por id. */
const SOLIDS = ['#2B3A4A', '#4A3B22', '#5A1F2B', '#25403A', '#3A2B55', '#40312B']
export const solidFor = (id: number): string => SOLIDS[Math.abs(id) % SOLIDS.length]
