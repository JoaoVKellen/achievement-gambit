/** Tons que se escolhem em Definições › Aparência, um para o tema escuro e outro para o claro. */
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
  { key: 'ardosia', name: 'Ardósia', bg: '#1B2029', side: '#161A22', surface: '#232A35', field: '#2B3340' },
  { key: 'carvao', name: 'Carvão', bg: '#1C1C1E', side: '#171718', surface: '#252527', field: '#2E2E31' },
  { key: 'ameixa', name: 'Ameixa', bg: '#1E1B24', side: '#19161E', surface: '#27232F', field: '#302B39' },
  { key: 'floresta', name: 'Floresta', bg: '#19201E', side: '#151A19', surface: '#212A27', field: '#29332F' },
  { key: 'dourado', name: 'Dourado', bg: '#191713', side: '#121110', surface: '#262320', field: '#312D28' }
]

/** Claros abafados: nenhum passa de #DDE0E5, para não cansar a vista. */
export const LIGHT_TONES: readonly Tone[] = [
  { key: 'nevoa', name: 'Névoa', bg: '#CDD2DA', side: '#C3C8D1', surface: '#D8DCE2', field: '#E0E3E8' },
  { key: 'pedra', name: 'Pedra', bg: '#D1CCC4', side: '#C7C1B8', surface: '#DBD7D0', field: '#E3DFD9' },
  { key: 'salvia', name: 'Sálvia', bg: '#C8D0CA', side: '#BEC7C0', surface: '#D4DAD5', field: '#DCE1DD' },
  { key: 'lavanda', name: 'Lavanda', bg: '#CECCD8', side: '#C4C2D0', surface: '#D9D7E1', field: '#E1DFE7' },
  { key: 'aco', name: 'Aço', bg: '#BFC5CE', side: '#B5BBC5', surface: '#CBD0D7', field: '#D4D8DE' }
]

export const DEFAULT_DARK_TONE = 'grafite'
export const DEFAULT_LIGHT_TONE = 'nevoa'

export function darkTone(key: string | undefined): Tone {
  return DARK_TONES.find((t) => t.key === key) ?? DARK_TONES[0]
}
export function lightTone(key: string | undefined): Tone {
  return LIGHT_TONES.find((t) => t.key === key) ?? LIGHT_TONES[0]
}
