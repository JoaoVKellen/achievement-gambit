import { createContext, useContext } from 'react'
import type { Appearance, Origin, Platform, RarityTier } from '../../shared/api'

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
  accentSoft: string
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
}

/** Tema escuro suave da proposta v2 (fundo #1A1C22, um só acento azul). */
const darkBase: Omit<Theme, 'solid' | 'flow' | 'wall' | 'glass' | 'glassStrong' | 'edge' | 'hi'> = {
  dark: true,
  bg: '#1A1C22', side: '#16181D', surface: '#22252C', fill: 'rgba(255,255,255,0.08)', sep: 'rgba(255,255,255,0.08)',
  text: '#E6E8EE', sub: '#A3A8B5', accentText: '#8CA9FF', accentBtn: '#3D63D6', accentSoft: 'rgba(110,149,255,0.16)',
  gold: '#E8C26A', goldSoft: 'rgba(232,194,106,0.14)', goldText: '#E8C26A',
  purple: '#C4AEFF', purpleSoft: 'rgba(160,130,255,0.16)',
  blue: '#8CA9FF', blueSoft: 'rgba(110,149,255,0.16)',
  green: '#7ED492', greenSoft: 'rgba(126,212,146,0.14)',
  gray: '#C9CED8', graySoft: 'rgba(255,255,255,0.07)',
  silverSoft: 'rgba(255,255,255,0.08)', silverText: '#D3D7E0',
  bronzeSoft: 'rgba(217,162,122,0.16)', bronzeText: '#E8B48E',
  platSoft: 'rgba(111,214,196,0.14)', platText: '#7FE0CF',
  warn: '#E8C26A', warnSoft: 'rgba(232,194,106,0.12)',
  ring: '#8CA9FF'
}

/** Tema claro suave: cinza-azulado em vez de branco puro, para não cansar a vista. */
const lightBase: typeof darkBase = {
  dark: false,
  bg: '#E4E7ED', side: '#DCE0E8', surface: '#F1F3F6', fill: 'rgba(20,26,40,0.08)', sep: 'rgba(20,26,40,0.10)',
  text: '#1E2128', sub: '#535967', accentText: '#2B50BE', accentBtn: '#3D63D6', accentSoft: 'rgba(61,99,214,0.12)',
  gold: '#8A6414', goldSoft: 'rgba(200,150,40,0.16)', goldText: '#7A5710',
  purple: '#5B3DB8', purpleSoft: 'rgba(110,80,220,0.12)',
  blue: '#2B50BE', blueSoft: 'rgba(61,99,214,0.12)',
  green: '#1F6B3C', greenSoft: 'rgba(40,150,80,0.12)',
  gray: '#4A4F5C', graySoft: 'rgba(20,26,40,0.07)',
  silverSoft: 'rgba(20,26,40,0.07)', silverText: '#4A4F5C',
  bronzeSoft: 'rgba(180,110,60,0.14)', bronzeText: '#7E4418',
  platSoft: 'rgba(30,150,140,0.12)', platText: '#0E6560',
  warn: '#7A5710', warnSoft: 'rgba(200,150,40,0.14)',
  ring: '#3D63D6'
}

export const WALL_GLASS =
  'radial-gradient(900px 600px at 6% 4%, rgba(92,124,230,0.30), rgba(92,124,230,0) 62%), radial-gradient(800px 700px at 96% 22%, rgba(140,100,220,0.24), rgba(140,100,220,0) 62%), radial-gradient(800px 600px at 45% 98%, rgba(50,150,160,0.16), rgba(50,150,160,0) 62%), #1A1C22'
export const WALL_GLASS_LIGHT =
  'radial-gradient(900px 600px at 6% 4%, rgba(120,150,240,0.26), rgba(120,150,240,0) 62%), radial-gradient(800px 700px at 96% 22%, rgba(170,140,235,0.22), rgba(170,140,235,0) 62%), radial-gradient(800px 600px at 45% 98%, rgba(90,190,190,0.16), rgba(90,190,190,0) 62%), #E4E7ED'

export function makeTheme(a: Appearance): Theme {
  const solid = a.look === 'solido'
  const flow = a.layout === 'continuo'
  if (a.mode === 'claro') {
    return solid
      ? { ...lightBase, solid, flow, wall: '#E4E7ED', glass: '#F1F3F6', glassStrong: '#F7F8FA', edge: 'rgba(20,26,40,0.08)', hi: '0 1px 2px rgba(30,40,70,0.08)' }
      : {
          ...lightBase, solid, flow, wall: WALL_GLASS_LIGHT,
          glass: 'linear-gradient(160deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.50) 45%, rgba(240,243,248,0.42) 100%)',
          glassStrong: 'linear-gradient(160deg, rgba(255,255,255,0.86) 0%, rgba(255,255,255,0.68) 100%)',
          edge: 'rgba(255,255,255,0.78)',
          hi: 'inset 0 1px 0 rgba(255,255,255,0.95), 0 10px 28px rgba(30,40,70,0.10)'
        }
  }
  return solid
    ? { ...darkBase, solid, flow, wall: '#1A1C22', glass: '#22252C', glassStrong: '#2A2D35', edge: 'rgba(255,255,255,0.07)', hi: '0 1px 2px rgba(0,0,0,0.20)' }
    : {
        ...darkBase, solid, flow, wall: WALL_GLASS,
        glass: 'linear-gradient(160deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 38%, rgba(40,44,56,0.36) 100%)',
        glassStrong: 'linear-gradient(160deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.05) 40%, rgba(44,48,60,0.62) 100%)',
        edge: 'rgba(255,255,255,0.13)',
        hi: 'inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -1px 0 rgba(255,255,255,0.04), 0 14px 36px rgba(0,0,0,0.30)'
      }
}

export const DEFAULT_APPEARANCE: Appearance = { mode: 'escuro', look: 'vidro', layout: 'blocos' }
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
  native: 'Nativo'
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
  native: 'Nativo'
}

export function originLabel(origin: Origin, platform: Platform | null): string {
  if (origin === 'app') return 'App'
  if (origin === 'save') return 'Save'
  return platform ? PLATFORM_SHORT[platform] : 'Plataforma'
}

/** Cores de cartões sem imagem (mockup: fundos sólidos escuros), estáveis por id. */
const SOLIDS = ['#2B3A4A', '#4A3B22', '#5A1F2B', '#25403A', '#3A2B55', '#40312B']
export const solidFor = (id: number): string => SOLIDS[Math.abs(id) % SOLIDS.length]
