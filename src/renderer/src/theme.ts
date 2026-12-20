import { createContext, useContext, useEffect, useState } from 'react'
import type { Origin, Platform, RarityTier, ThemeChoice } from '../../shared/api'

export interface Theme {
  dark: boolean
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
  /** fundo colorido desfocado por trás do vidro (macOS Tahoe / Liquid Glass) */
  wall: string
  glass: string
  glassStrong: string
  edge: string
  hi: string
  ring: string
}

/** Valores copiados dos mockups aprovados (renderVals de cada ficheiro). */
export const themes: { light: Theme; dark: Theme } = {
  light: {
    dark: false,
    bg: '#F2F2F7', side: '#F9F9FB', surface: '#FFFFFF', fill: '#E9E9EE', sep: '#E2E2E7',
    text: '#1C1C1E', sub: '#6B6B72', accentText: '#0064D2', accentBtn: '#0064D2', accentSoft: '#E6F0FC',
    gold: '#C08A00', goldSoft: '#FFF4D6', goldText: '#8A5C00',
    purple: '#6D3FD1', purpleSoft: '#F0EAFE',
    blue: '#0064D2', blueSoft: '#E6F0FC',
    green: '#1F7A45', greenSoft: '#E5F5EB',
    gray: '#55555E', graySoft: '#EEEEF2',
    silverSoft: '#EEEEF2', silverText: '#55555E',
    bronzeSoft: '#FBEBDD', bronzeText: '#8F4A1A',
    platSoft: '#E0F3F8', platText: '#0B6E8A',
    warn: '#8A5C00', warnSoft: '#FFF4D6',
    wall: 'radial-gradient(circle at 12% 16%, rgba(92,140,255,0.45), rgba(92,140,255,0) 42%), radial-gradient(circle at 88% 6%, rgba(196,120,255,0.38), rgba(196,120,255,0) 46%), radial-gradient(circle at 74% 94%, rgba(56,200,190,0.32), rgba(56,200,190,0) 48%), radial-gradient(circle at 28% 88%, rgba(255,170,110,0.30), rgba(255,170,110,0) 45%), #E7EBF4',
    glass: 'rgba(255,255,255,0.58)', glassStrong: 'rgba(255,255,255,0.78)', edge: 'rgba(255,255,255,0.8)',
    hi: 'inset 0 1px 0 rgba(255,255,255,0.95), 0 10px 30px rgba(40,50,90,0.12)', ring: '#0A64E0'
  },
  dark: {
    dark: true,
    bg: '#000000', side: '#0E0E10', surface: '#1C1C1E', fill: '#2C2C2E', sep: '#2C2C2E',
    text: '#F5F5F7', sub: '#A1A1A8', accentText: '#5AA9FF', accentBtn: '#0A64D8', accentSoft: '#0F2A4A',
    gold: '#F2C14E', goldSoft: '#3A2E10', goldText: '#F2C14E',
    purple: '#BBA2FF', purpleSoft: '#2A2140',
    blue: '#5AA9FF', blueSoft: '#0F2A4A',
    green: '#5BD68A', greenSoft: '#12301F',
    gray: '#C8C8D0', graySoft: '#2C2C2E',
    silverSoft: '#2C2C2E', silverText: '#D0D0D8',
    bronzeSoft: '#3A2415', bronzeText: '#F0A070',
    platSoft: '#0E2F38', platText: '#6FD3EE',
    warn: '#F2C14E', warnSoft: '#3A2E10',
    wall: 'radial-gradient(circle at 12% 16%, rgba(60,100,255,0.42), rgba(60,100,255,0) 42%), radial-gradient(circle at 88% 6%, rgba(150,70,255,0.38), rgba(150,70,255,0) 46%), radial-gradient(circle at 74% 94%, rgba(20,170,160,0.30), rgba(20,170,160,0) 48%), radial-gradient(circle at 28% 88%, rgba(255,110,60,0.22), rgba(255,110,60,0) 45%), #07080D',
    glass: 'rgba(26,26,34,0.56)', glassStrong: 'rgba(34,34,44,0.78)', edge: 'rgba(255,255,255,0.14)',
    hi: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 12px 34px rgba(0,0,0,0.45)', ring: '#74B8FF'
  }
}

export const ThemeContext = createContext<Theme>(themes.light)
export const useTheme = (): Theme => useContext(ThemeContext)

export function resolveTheme(choice: ThemeChoice, systemDark: boolean): Theme {
  if (choice === 'claro') return themes.light
  if (choice === 'escuro') return themes.dark
  return systemDark ? themes.dark : themes.light
}

const DARK_QUERY = '(prefers-color-scheme: dark)'

/** Segue o tema do sistema (nativeTheme chega ao renderer como prefers-color-scheme). */
export function useSystemDark(): boolean {
  const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(DARK_QUERY) : null
  const [dark, setDark] = useState(mq?.matches ?? false)
  useEffect(() => {
    if (!mq) return
    const on = (e: MediaQueryListEvent): void => setDark(e.matches)
    setDark(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [mq])
  return dark
}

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
