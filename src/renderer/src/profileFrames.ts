import { AVATAR_FRAMES, type AvatarFrame } from '../../shared/profileCustom'
import { LEVEL_MILESTONES } from '../../shared/profileLook'
import type { Theme } from './theme'

/** Gradientes dos banners pré-definidos (o "montanhas" é uma imagem). */
export const BANNER_GRADIENTS: Record<string, string> = {
  ardosia: 'linear-gradient(135deg, #2B3242 0%, #1E222B 100%)',
  aurora: 'linear-gradient(120deg, #24304A 0%, #2E2747 50%, #1F3A3A 100%)',
  brasa: 'linear-gradient(120deg, #3A241E 0%, #2B2026 55%, #1E1D24 100%)'
}

/** Cores do metal de cada marco de nível (a moldura "Metal do nível"). */
const METALS: Record<string, [string, string]> = {
  Bronze: ['#E0A77A', '#6E4426'],
  'Bronze escuro': ['#B88358', '#4A2E1C'],
  Prata: ['#EEF1F6', '#858D9B'],
  'Prata azulada': ['#DCE7FF', '#5F77A3'],
  Ouro: ['#F7D774', '#94701F'],
  'Ouro rosa': ['#F8CDBF', '#AE6A61'],
  Esmeralda: ['#8EEBB6', '#1F7A4D'],
  Safira: ['#9CC1FF', '#2A4FA8'],
  Ametista: ['#DDB5FF', '#6E3FA8'],
  Obsidiana: ['#9DA1B6', '#1A1B24']
}

/** Material do último marco de nível atingido (null antes do nível 10). */
export function levelMetal(level: number): string | null {
  const m = [...LEVEL_MILESTONES].reverse().find((x) => x.medal !== null && x.level <= level)
  return m ? m.material : null
}

/** Moldura à volta da foto: fundo do anel e se gira. Molduras bloqueadas caem para "Cor do perfil". */
export function frameLook(frame: AvatarFrame, t: Theme, level: number): { background: string; spin: boolean; glow: string; seconds?: number } {
  const f = AVATAR_FRAMES.find((x) => x.key === frame)
  const k = f && f.level <= level ? frame : 'cor'
  if (k === 'nenhuma') return { background: 'transparent', spin: false, glow: 'none' }
  if (k === 'metal') {
    const [a, b] = METALS[levelMetal(level) ?? ''] ?? METALS.Prata
    return { background: `linear-gradient(140deg, ${a} 0%, ${b} 45%, ${a} 70%, ${b} 100%)`, spin: false, glow: '0 4px 14px rgba(0,0,0,0.35)' }
  }
  if (k === 'orbita') return { background: `${t.accentText}66`, spin: false, glow: 'none' }
  if (k === 'fogo') {
    return { background: 'conic-gradient(#FF6A2B,#FFD36B,#FF6A2B,#C22E10,#FFB443,#FF6A2B,#FFE6A8,#C22E10,#FF6A2B)', spin: true, seconds: 3, glow: '0 0 22px rgba(255,110,40,0.75)' }
  }
  if (k === 'gelo') {
    return { background: 'conic-gradient(#fff,#9BD3FF,#4F8FCB,#E8F6FF,#9BD3FF,#fff,#5FA3DA,#D5EEFF,#fff)', spin: true, seconds: 14, glow: '0 0 20px rgba(155,211,255,0.6)' }
  }
  if (k === 'chifres') {
    return { background: 'conic-gradient(#94701F,#FFEBB0,#C9962F,#94701F,#F7D774,#FFF7DA,#94701F)', spin: false, glow: '0 0 18px rgba(232,194,106,0.5)' }
  }
  if (k === 'aura') {
    return { background: `conic-gradient(from 0deg, ${t.accentText}, ${t.accentBtn}, rgba(255,255,255,0.85), ${t.accentText})`, spin: true, glow: `0 0 22px ${t.accentText}66` }
  }
  return { background: `linear-gradient(140deg, ${t.accentText}, rgba(255,255,255,0.15))`, spin: false, glow: 'none' }
}
