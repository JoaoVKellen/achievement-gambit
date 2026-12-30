import type { GameCard, Platform } from '../../../shared/api'

/** De que é feita a caixa: plástico com película (os jogos de disco e os do PC) ou cartão (as consolas de cartucho). */
export interface Shell { kind: 'plastico' | 'cartao'; /** cor do plástico ou do cartão */ body: string; /** cor da faixa de cima */ band: string; ink: string }

const PLASTIC = '#23262E'
/** A faixa diz de que loja é o jogo. As cores são só para se distinguirem na estante. */
const STORES: Record<Platform, [body: string, band: string]> = {
  steam: [PLASTIC, '#1B3A5C'], epic: [PLASTIC, '#33353D'], ea: [PLASTIC, '#A92F3A'], ubisoft: [PLASTIC, '#2A53B8'], gog: [PLASTIC, '#6A35A0'],
  battlenet: [PLASTIC, '#1471B8'], rockstar: [PLASTIC, '#B07A10'], native: [PLASTIC, '#4A5160'], xbox: ['#3E8E41', '#2E7A32'], psn: ['#2C5FB8', '#1F4FA6'],
  nintendo: ['#C9CDD6', '#C4232B'], emulacao: [PLASTIC, '#4B4F5C']
}

/** Consolas de cartucho: a caixa é de cartão, e na vista Disco aparece o cartucho (cor, largura/altura, cantos de cima e de baixo). */
export const CARTRIDGES: Record<string, { body: string; ratio: number; top: number; foot: number }> = {
  nes: { body: '#8D8F96', ratio: 0.9, top: 3, foot: 3 }, snes: { body: '#A9A8B4', ratio: 1.42, top: 9, foot: 4 }, n64: { body: '#7C7E86', ratio: 1.5, top: 22, foot: 5 },
  gb: { body: '#A3A5A8', ratio: 0.88, top: 4, foot: 4 }, gbc: { body: '#7A5AB8', ratio: 0.88, top: 4, foot: 4 }, gba: { body: '#4A4D57', ratio: 1.62, top: 8, foot: 4 },
  nds: { body: '#3A3D45', ratio: 0.94, top: 4, foot: 6 }, md: { body: '#26272C', ratio: 1.3, top: 14, foot: 3 }, switch: { body: '#2B2D34', ratio: 0.7, top: 5, foot: 5 }
}

/** Consolas de disco que não têm loja própria. */
const DISCS: Record<string, [body: string, band: string]> = { ps1: [PLASTIC, '#4B4F5C'], ps2: ['#1B1D24', '#1F4FA6'], ps3: STORES.psn, psp: ['#D5D8DF', '#3B3E48'], xbox: STORES.xbox, gc: ['#1B1D24', '#5A3FA0'], wii: ['#E4E7EC', '#5C97B0'], wiiu: ['#3C9CC4', '#2B7FA3'], switch: STORES.nintendo }

export function shellOf(g: Pick<GameCard, 'emulation'>, p: Platform | null): Shell {
  const cart = g.emulation ? CARTRIDGES[g.emulation.system] : undefined
  if (cart && g.emulation?.system !== 'switch') return { kind: 'cartao', body: '#D9D4C8', band: '#3B3E48', ink: '#fff' }
  const [body, band] = (g.emulation && DISCS[g.emulation.system]) || STORES[p ?? 'native']
  return { kind: 'plastico', body, band, ink: '#fff' }
}
