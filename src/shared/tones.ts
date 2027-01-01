/**
 * Tons do tema Ourox (Definições › Aparência › À tua medida), um para o escuro e outro para o claro.
 * O primeiro de cada lista é o de origem; os outros têm de se distinguir dele e entre si mesmo através do vidro (há um teste).
 */
export interface Tone {
  key: string
  name: string
  /** fundo da janela */
  bg: string
  /** barra lateral e barra de título */
  side: string
  /** cartões (aparência Sólido) */
  surface: string
  /** campos e cartões secundários */
  field: string
}

export const DARK_TONES: readonly Tone[] = [
  { key: 'grafite', name: 'Grafite', bg: '#1A1C22', side: '#16181D', surface: '#22252C', field: '#2A2D35' },
  { key: 'ardosia', name: 'Ardósia', bg: '#13233C', side: '#0E1B2F', surface: '#1B3050', field: '#253E63' },
  { key: 'carvao', name: 'Carvão', bg: '#0E0E0F', side: '#080809', surface: '#19191B', field: '#242427' },
  { key: 'ameixa', name: 'Ameixa', bg: '#2A1738', side: '#1F102A', surface: '#38214A', field: '#472C5C' },
  { key: 'floresta', name: 'Floresta', bg: '#10291F', side: '#0A1E16', surface: '#193829', field: '#21432F' },
  { key: 'dourado', name: 'Dourado', bg: '#2A2010', side: '#1E160A', surface: '#3A2D18', field: '#4A3A20' }
]

/** Claros abafados: nenhum fundo chega perto do branco, para não cansar a vista. */
export const LIGHT_TONES: readonly Tone[] = [
  { key: 'nevoa', name: 'Névoa', bg: '#CDD2DA', side: '#C3C8D1', surface: '#D8DCE2', field: '#E0E3E8' },
  { key: 'pedra', name: 'Pedra', bg: '#DCCDB2', side: '#D0BF9F', surface: '#E6DAC4', field: '#EEE5D3' },
  { key: 'salvia', name: 'Sálvia', bg: '#B9D2BE', side: '#A9C5AF', surface: '#C9DECD', field: '#D6E7D9' },
  { key: 'lavanda', name: 'Lavanda', bg: '#D0C6EC', side: '#C4B9E4', surface: '#DDD6F3', field: '#E7E2F8' },
  { key: 'aco', name: 'Aço', bg: '#B2C6E0', side: '#A8BEDB', surface: '#C7D7EB', field: '#D1DDEE' }
]

export const DEFAULT_DARK_TONE = 'grafite'
export const DEFAULT_LIGHT_TONE = 'nevoa'

export function darkTone(key: string | undefined): Tone {
  return DARK_TONES.find((t) => t.key === key) ?? DARK_TONES[0]
}
export function lightTone(key: string | undefined): Tone {
  return LIGHT_TONES.find((t) => t.key === key) ?? LIGHT_TONES[0]
}
