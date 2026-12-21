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
  /** golpe rápido próprio (por omissão, o do elemento) */
  quick?: readonly string[]
  support?: SupportEffect
  /** elemento do golpe de cobertura, aprendido em Adulto */
  coverage: Element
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

/** Golpe rápido (age antes dos outros) nos ranks I a IV. */
export const ELEMENT_QUICK: Record<Element, readonly string[]> = {
  fogo: ['Centelha', 'Chama Veloz', 'Rasto de Fogo', 'Cometa Ardente'],
  agua: ['Salpico', 'Gota Veloz', 'Corrente Rápida', 'Flecha de Maré'],
  natureza: ['Pólen', 'Folha Veloz', 'Vento das Folhas', 'Seta de Espinho'],
  trovao: ['Estalo', 'Pulso', 'Arco Elétrico', 'Raio Instantâneo'],
  gelo: ['Granizo', 'Caco de Gelo', 'Patinar', 'Flecha Glacial'],
  terra: ['Seixo', 'Rolar', 'Investida de Pedra', 'Avanço Sísmico'],
  luz: ['Lampejo', 'Reflexo', 'Raio Veloz', 'Luz Instantânea'],
  sombra: ['Rasteira', 'Golpe Rápido', 'Sombra Veloz', 'Passo do Vazio']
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
    id: 'ouro', name: 'Ouro', element: 'luz', base: s(69, 85, 85, 75),
    blurb: 'Dragão-serpente que morde a própria cauda. O companheiro original do Gambit.',
    moves: [
      ['Mordidinha', 'Mordida Dourada', 'Presa Solar', 'Mordida do Rei'],
      ['Faísca de Ouro', 'Raio Dourado', 'Coroa Radiante', 'Eclipse Dourado'],
      ['Enrolar', 'Anel Infinito', 'Anel Eterno', 'Ouroboros'],
      ['Chiar', 'Rugido', 'Rugido Real', 'Xeque-Mate']
    ],
    quick: ['Bote', 'Bote Dourado', 'Bote Real', 'Bote do Infinito'],
    support: 'foe-atk-def-down',
    coverage: 'fogo'
  },
  { id: 'brasa', name: 'Brasa', element: 'fogo', base: s(64, 95, 70, 80), coverage: 'trovao', blurb: 'Dragão de fogo com chamas na cauda. Nunca tem frio.' },
  { id: 'geada', name: 'Geada', element: 'gelo', base: s(90, 80, 90, 70), coverage: 'agua', blurb: 'Dragão de gelo com cristais nas costas.' },
  { id: 'musgo', name: 'Musgo', element: 'natureza', base: s(91, 75, 90, 65), coverage: 'terra', blurb: 'Dragão da floresta onde nascem flores.' },
  { id: 'trovao', name: 'Trovão', element: 'trovao', base: s(67, 90, 65, 95), coverage: 'agua', blurb: 'Dragão elétrico, rápido como um relâmpago.' },
  { id: 'nebula', name: 'Nébula', element: 'sombra', base: s(68, 90, 70, 85), coverage: 'terra', blurb: 'Dragão cósmico com estrelas no corpo.' },
  { id: 'coral', name: 'Coral', element: 'agua', base: s(95, 75, 85, 70), coverage: 'gelo', blurb: 'Dragão do mar com barbatanas cor de coral.' },
  { id: 'fenix', name: 'Fénix', element: 'fogo', base: s(59, 90, 65, 95), coverage: 'natureza', blurb: 'Pássaro de fogo dourado e carmim.' },
  { id: 'grifo', name: 'Grifo', element: 'terra', base: s(100, 95, 75, 70), coverage: 'gelo', blurb: 'Meio águia, meio leão, todo coragem.' },
  { id: 'kitsu', name: 'Kitsu', element: 'sombra', base: s(66, 85, 65, 100), coverage: 'gelo', blurb: 'Raposa mística de várias caudas com chamas azuis.' },
  { id: 'gelatina', name: 'Gelatina', element: 'agua', base: s(123, 60, 90, 60), coverage: 'terra', blurb: 'Slime verde com uma pequena coroa.' },
  { id: 'cervo', name: 'Cervo', element: 'natureza', base: s(97, 80, 75, 85), coverage: 'luz', blurb: 'Espírito da floresta com chifres de cristal.' },
  { id: 'polvinho', name: 'Polvinho', element: 'agua', base: s(88, 85, 80, 70), coverage: 'sombra', blurb: 'Pequeno kraken roxo com muitos abraços.' },
  { id: 'sombra', name: 'Sombra', element: 'sombra', base: s(61, 90, 70, 90), coverage: 'terra', blurb: 'Gato-morcego da noite com olhos amarelos.' },
  { id: 'lumi', name: 'Lumi', element: 'luz', base: s(95, 75, 75, 95), coverage: 'fogo', blurb: 'Fada-coelho luminosa com asas de borboleta.' },
  { id: 'rocha', name: 'Rocha', element: 'terra', base: s(86, 80, 110, 35), coverage: 'natureza', blurb: 'Pequeno golem de pedra, musgo e cristais.' },
  { id: 'bolota', name: 'Bolota', element: 'natureza', base: s(89, 85, 70, 90), coverage: 'fogo', blurb: 'Esquilo-mago de chapéu e cauda de folhas.' },
  { id: 'medusa', name: 'Medusa', element: 'trovao', base: s(65, 80, 80, 75), coverage: 'agua', blurb: 'Alforreca que flutua e dá choques.' },
  { id: 'cogumelo', name: 'Cogumelo', element: 'natureza', base: s(101, 70, 95, 55), coverage: 'terra', blurb: 'Criatura-cogumelo de chapéu vermelho às pintas.' },
  { id: 'faisca', name: 'Faísca', element: 'trovao', base: s(59, 85, 75, 90), coverage: 'luz', blurb: 'Robô-raposa com olhos de LED.' },
  { id: 'pudim', name: 'Pudim', element: 'luz', base: s(108, 65, 90, 55), coverage: 'trovao', blurb: 'Urso-nuvem fofo que flutua.' },
  { id: 'escama', name: 'Escama', element: 'terra', base: s(99, 75, 105, 45), coverage: 'gelo', blurb: 'Tartaruga-dragão com carapaça de jade.' },
  { id: 'vela', name: 'Vela', element: 'fogo', base: s(62, 90, 70, 85), coverage: 'trovao', blurb: 'Fantasminha simpático com uma chama na cabeça.' },
  { id: 'cristal', name: 'Cristal', element: 'gelo', base: s(68, 90, 95, 65), coverage: 'terra', blurb: 'Lagarto feito de cristais que brilham.' },
  { id: 'uivo', name: 'Uivo', element: 'sombra', base: s(72, 95, 65, 80), coverage: 'gelo', blurb: 'Lobinho lunar com marcas de lua.' }
]

const BY_ID = new Map(SPECIES.map((sp) => [sp.id, sp]))

export function speciesById(id: string): Species | null {
  return BY_ID.get(id) ?? null
}

export function movesOf(sp: Species): MoveNames {
  return sp.moves ?? ELEMENT_MOVES[sp.element]
}

export function quickOf(sp: Species): readonly string[] {
  return sp.quick ?? ELEMENT_QUICK[sp.element]
}

export function supportOf(sp: Species): SupportEffect {
  return sp.support ?? ELEMENT_SUPPORT[sp.element]
}
