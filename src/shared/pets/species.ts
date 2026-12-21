import type { Element } from './elements'

/** Atributos de combate. */
export interface Stats {
  hp: number
  atk: number
  def: number
  spd: number
}

export const STAT_KEYS = ['hp', 'atk', 'def', 'spd'] as const

/** O que faz o golpe de apoio (4.º golpe). */
export type SupportEffect =
  | 'atk-up'
  | 'heal'
  | 'drain'
  | 'spd-up'
  | 'foe-spd-down'
  | 'def-up'
  | 'cleanse-heal'
  | 'foe-def-down'
  | 'foe-atk-def-down'

/** Nomes dos 4 golpes nos ranks I a IV: [básico, forte, defesa, apoio]. */
export type MoveNames = readonly [readonly string[], readonly string[], readonly string[], readonly string[]]

export interface Species {
  id: string
  name: string
  element: Element
  base: Stats
  /** uma frase para a ficha do pet */
  blurb: string
  /** golpes próprios (por omissão, os do elemento) */
  moves?: MoveNames
  support?: SupportEffect
}

export const ELEMENT_MOVES: Record<Element, MoveNames> = {
  fogo: [
    ['Faúlha', 'Garra Ardente', 'Investida de Brasas', 'Golpe Vulcânico'],
    ['Sopro de Brasas', 'Labareda', 'Coluna de Fogo', 'Inferno'],
    ['Muralha de Fumo', 'Escudo de Cinza', 'Véu de Chamas', 'Coração de Lava'],
    ['Aquecer', 'Fervura', 'Fúria Ardente', 'Sol Interior']
  ],
  agua: [
    ['Borrifo', 'Jato de Água', 'Onda Cortante', 'Maré Alta'],
    ['Bolha Pesada', 'Torrente', 'Tromba de Água', 'Maremoto'],
    ['Bolha', 'Escudo de Espuma', 'Cúpula de Água', 'Fortaleza do Recife'],
    ['Gole Fresco', 'Nascente', 'Chuva Calma', 'Fonte da Vida']
  ],
  natureza: [
    ['Chicote de Folha', 'Lâmina de Erva', 'Espinhos', 'Raiz Golpeante'],
    ['Semente Explosiva', 'Tempestade de Folhas', 'Floresta Viva', 'Ira do Bosque'],
    ['Casca', 'Escudo de Musgo', 'Muralha de Raízes', 'Árvore Anciã'],
    ['Seiva', 'Drenar', 'Esporos', 'Fotossíntese']
  ],
  trovao: [
    ['Choque', 'Faísca Rápida', 'Descarga', 'Relâmpago'],
    ['Raio', 'Trovoada', 'Tempestade Elétrica', 'Fúria do Céu'],
    ['Estática', 'Campo Magnético', 'Gaiola de Raios', 'Para-Raios'],
    ['Carga', 'Acelerar', 'Sobrecarga', 'Velocidade da Luz']
  ],
  gelo: [
    ['Floco', 'Estilhaço', 'Lança de Gelo', 'Avalanche'],
    ['Sopro Gelado', 'Nevasca', 'Zero Absoluto', 'Inverno Eterno'],
    ['Geada Fina', 'Armadura de Gelo', 'Iglu', 'Glaciar'],
    ['Arrepio', 'Vento Frio', 'Chão Gelado', 'Tempo Parado']
  ],
  terra: [
    ['Pedrada', 'Cabeçada', 'Pisão', 'Abalo'],
    ['Deslizamento', 'Terramoto', 'Fenda', 'Coração da Terra'],
    ['Endurecer', 'Carapaça', 'Muralha de Pedra', 'Montanha'],
    ['Firmeza', 'Raízes Fundas', 'Pele de Rocha', 'Inabalável']
  ],
  luz: [
    ['Brilho', 'Raio de Luz', 'Lança Solar', 'Aurora'],
    ['Clarão', 'Feixe Sagrado', 'Supernova', 'Alvorada'],
    ['Halo', 'Escudo de Luz', 'Prisma', 'Santuário'],
    ['Calor Suave', 'Purificar', 'Bênção', 'Renascer']
  ],
  sombra: [
    ['Arranhão Sombrio', 'Mordida da Noite', 'Golpe Furtivo', 'Eclipse'],
    ['Bola de Sombra', 'Pesadelo', 'Vazio', 'Noite Eterna'],
    ['Desvanecer', 'Manto Escuro', 'Véu da Noite', 'Forma Espectral'],
    ['Olhar Fixo', 'Sussurro', 'Maldição', 'Medo Profundo']
  ]
}

export const ELEMENT_SUPPORT: Record<Element, SupportEffect> = {
  fogo: 'atk-up',
  agua: 'heal',
  natureza: 'drain',
  trovao: 'spd-up',
  gelo: 'foe-spd-down',
  terra: 'def-up',
  luz: 'cleanse-heal',
  sombra: 'foe-def-down'
}

const s = (hp: number, atk: number, def: number, spd: number): Stats => ({ hp, atk, def, spd })

export const SPECIES: readonly Species[] = [
  {
    id: 'ouro', name: 'Ouro', element: 'luz', base: s(85, 80, 80, 75),
    blurb: 'Dragão-serpente que morde a própria cauda. O companheiro original do Gambit.',
    moves: [
      ['Mordidinha', 'Mordida Dourada', 'Presa Solar', 'Mordida do Rei'],
      ['Faísca de Ouro', 'Raio Dourado', 'Coroa Radiante', 'Eclipse Dourado'],
      ['Enrolar', 'Anel Infinito', 'Anel Eterno', 'Ouroboros'],
      ['Chiar', 'Rugido', 'Rugido Real', 'Xeque-Mate']
    ],
    support: 'foe-atk-def-down'
  },
  { id: 'brasa', name: 'Brasa', element: 'fogo', base: s(75, 95, 70, 80), blurb: 'Dragão de fogo com chamas na cauda. Nunca tem frio.' },
  { id: 'geada', name: 'Geada', element: 'gelo', base: s(80, 80, 90, 70), blurb: 'Dragão de gelo com cristais nas costas.' },
  { id: 'musgo', name: 'Musgo', element: 'natureza', base: s(90, 75, 90, 65), blurb: 'Dragão da floresta onde nascem flores.' },
  { id: 'trovao', name: 'Trovão', element: 'trovao', base: s(70, 90, 65, 95), blurb: 'Dragão elétrico, rápido como um relâmpago.' },
  { id: 'nebula', name: 'Nébula', element: 'sombra', base: s(75, 90, 70, 85), blurb: 'Dragão cósmico com estrelas no corpo.' },
  { id: 'coral', name: 'Coral', element: 'agua', base: s(90, 75, 85, 70), blurb: 'Dragão do mar com barbatanas cor de coral.' },
  { id: 'fenix', name: 'Fénix', element: 'fogo', base: s(70, 90, 65, 95), blurb: 'Pássaro de fogo dourado e carmim.' },
  { id: 'grifo', name: 'Grifo', element: 'terra', base: s(80, 95, 75, 70), blurb: 'Meio águia, meio leão, todo coragem.' },
  { id: 'kitsu', name: 'Kitsu', element: 'sombra', base: s(70, 85, 65, 100), blurb: 'Raposa mística de várias caudas com chamas azuis.' },
  { id: 'gelatina', name: 'Gelatina', element: 'agua', base: s(110, 60, 90, 60), blurb: 'Slime verde com uma pequena coroa.' },
  { id: 'cervo', name: 'Cervo', element: 'natureza', base: s(80, 80, 75, 85), blurb: 'Espírito da floresta com chifres de cristal.' },
  { id: 'polvinho', name: 'Polvinho', element: 'agua', base: s(85, 85, 80, 70), blurb: 'Pequeno kraken roxo com muitos abraços.' },
  { id: 'sombra', name: 'Sombra', element: 'sombra', base: s(70, 90, 70, 90), blurb: 'Gato-morcego da noite com olhos amarelos.' },
  { id: 'lumi', name: 'Lumi', element: 'luz', base: s(75, 75, 75, 95), blurb: 'Fada-coelho luminosa com asas de borboleta.' },
  { id: 'rocha', name: 'Rocha', element: 'terra', base: s(95, 80, 110, 35), blurb: 'Pequeno golem de pedra, musgo e cristais.' },
  { id: 'bolota', name: 'Bolota', element: 'natureza', base: s(75, 85, 70, 90), blurb: 'Esquilo-mago de chapéu e cauda de folhas.' },
  { id: 'medusa', name: 'Medusa', element: 'trovao', base: s(85, 80, 80, 75), blurb: 'Alforreca que flutua e dá choques.' },
  { id: 'cogumelo', name: 'Cogumelo', element: 'natureza', base: s(100, 70, 95, 55), blurb: 'Criatura-cogumelo de chapéu vermelho às pintas.' },
  { id: 'faisca', name: 'Faísca', element: 'trovao', base: s(70, 85, 75, 90), blurb: 'Robô-raposa com olhos de LED.' },
  { id: 'pudim', name: 'Pudim', element: 'luz', base: s(110, 65, 90, 55), blurb: 'Urso-nuvem fofo que flutua.' },
  { id: 'escama', name: 'Escama', element: 'terra', base: s(95, 75, 105, 45), blurb: 'Tartaruga-dragão com carapaça de jade.' },
  { id: 'vela', name: 'Vela', element: 'fogo', base: s(75, 90, 70, 85), blurb: 'Fantasminha simpático com uma chama na cabeça.' },
  { id: 'cristal', name: 'Cristal', element: 'gelo', base: s(70, 90, 95, 65), blurb: 'Lagarto feito de cristais que brilham.' },
  { id: 'uivo', name: 'Uivo', element: 'sombra', base: s(80, 95, 65, 80), blurb: 'Lobinho lunar com marcas de lua.' }
]

const BY_ID = new Map(SPECIES.map((sp) => [sp.id, sp]))

export function speciesById(id: string): Species | null {
  return BY_ID.get(id) ?? null
}

export function movesOf(sp: Species): MoveNames {
  return sp.moves ?? ELEMENT_MOVES[sp.element]
}

export function supportOf(sp: Species): SupportEffect {
  return sp.support ?? ELEMENT_SUPPORT[sp.element]
}
