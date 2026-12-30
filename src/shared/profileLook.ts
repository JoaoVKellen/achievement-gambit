/** Emblemas, etiquetas, títulos, medalhas e banners do perfil (imagens feitas com o Nano Banana, dentro da app). */

import { EARNED_TAGS } from './profileTags'

export interface LookItem {
  key: string
  name: string
  /** nível a partir do qual fica disponível */
  level: number
  /** em vez do nível, abre com esta etiqueta ganha */
  tag?: string
}

export const EMBLEMS: LookItem[] = [
  { key: 'trofeu', name: 'Troféu', level: 1 },
  { key: 'comando', name: 'Comando', level: 1 },
  { key: 'espadas', name: 'Espadas', level: 1 },
  { key: 'bussola', name: 'Bússola', level: 1 },
  { key: 'mapa', name: 'Mapa', level: 1 },
  { key: 'chave', name: 'Chave', level: 1 },
  { key: 'escudo', name: 'Escudo', level: 3 },
  { key: 'estrela', name: 'Estrela', level: 5 },
  { key: 'ampulheta', name: 'Ampulheta', level: 8 },
  { key: 'montanha', name: 'Montanha', level: 10 },
  { key: 'chama', name: 'Chama', level: 12 },
  { key: 'coroa', name: 'Coroa', level: 15 },
  { key: 'raio', name: 'Raio', level: 18 },
  { key: 'cavalo', name: 'Cavalo de xadrez', level: 20 },
  { key: 'caveira', name: 'Caveira', level: 25 },
  { key: 'infinito', name: 'Infinito', level: 30 }
]

export const TAGS: LookItem[] = [
  { key: 'bronze-folha', name: 'Iniciante', level: 1 },
  { key: 'prata-estrela', name: 'Aventureiro', level: 1 },
  { key: 'esmeralda-trevo', name: 'Sortudo', level: 3 },
  { key: 'safira-onda', name: 'Navegador', level: 5 },
  { key: 'obsidiana-lua', name: 'Noctívago', level: 8 },
  { key: 'rubi-coracao', name: 'Dedicado', level: 10 },
  { key: 'ouro-coroa', name: 'Perfeccionista', level: 12 },
  { key: 'ametista-gema', name: 'Colecionador', level: 15 },
  { key: 'gelo-floco', name: 'Sangue-frio', level: 18 },
  { key: 'lava-chama', name: 'Implacável', level: 20 },
  { key: 'aurora-cometa', name: 'Lendário', level: 25 },
  { key: 'platina-diamante', name: 'Platina', level: 30 }
]

/** Todas as etiquetas que um perfil pode mostrar: as do nível e as ganhas a jogar. */
export const isTag = (key: unknown): key is string => TAGS.some((t) => t.key === key) || EARNED_TAGS.some((t) => t.key === key)

export const MAX_TAGS = 3

/** Um título e uma medalha a cada 10 níveis (medalhas feitas no Gemini). */
export interface LevelMilestone {
  level: number
  title: string
  /** ficheiro da medalha em assets/perfil/medalhas (null no nível 1) */
  medal: string | null
  material: string
}

export const LEVEL_MILESTONES: LevelMilestone[] = [
  { level: 1, title: 'Novato', medal: null, material: '' },
  { level: 10, title: 'Aprendiz', medal: 'n10', material: 'Bronze' },
  { level: 20, title: 'Aventureiro', medal: 'n20', material: 'Bronze escuro' },
  { level: 30, title: 'Caçador de Troféus', medal: 'n30', material: 'Prata' },
  { level: 40, title: 'Veterano', medal: 'n40', material: 'Prata azulada' },
  { level: 50, title: 'Mestre das Conquistas', medal: 'n50', material: 'Ouro' },
  { level: 60, title: 'Campeão', medal: 'n60', material: 'Ouro rosa' },
  { level: 70, title: 'Lenda Viva', medal: 'n70', material: 'Esmeralda' },
  { level: 80, title: 'Mítico', medal: 'n80', material: 'Safira' },
  { level: 90, title: 'Imortal', medal: 'n90', material: 'Ametista' },
  { level: 100, title: 'Ourox Supremo', medal: 'n100', material: 'Obsidiana' }
]

export const levelTitlesFor = (level: number): string[] =>
  LEVEL_MILESTONES.filter((m) => m.level <= level).map((m) => m.title)

/** As últimas medalhas ganhas, da mais antiga para a mais recente. */
export const recentMedals = (level: number, n = 3): LevelMilestone[] =>
  LEVEL_MILESTONES.filter((m) => m.medal !== null && m.level <= level).slice(-n)

export const TITLE_EFFECTS: LookItem[] = [
  { key: 'liso', name: 'Liso', level: 1 },
  { key: 'metal', name: 'Metálico', level: 10 },
  { key: 'halo', name: 'Halo', level: 20 },
  { key: 'neon', name: 'Néon', level: 15 },
  { key: 'brilho', name: 'Brilho', level: 30 },
  { key: 'gelo', name: 'Gelado', level: 40 },
  { key: 'brasa', name: 'Brasa', level: 50 },
  { key: 'prisma', name: 'Prismático', level: 80 },
  { key: 'falha', name: 'Falha', level: 1, tag: 'meia-noite' },
  { key: 'ouro', name: 'Ouro líquido', level: 1, tag: 'fora-de-serie' }
]

export const MAX_CUSTOM_TITLE = 24

/** Banners pré-definidos (o primeiro é uma imagem feita no Gemini; os outros são gradientes). */
export const BANNER_PRESETS: { key: string; name: string }[] = [
  { key: 'montanhas', name: 'Montanhas ao anoitecer' },
  { key: 'ardosia', name: 'Ardósia' },
  { key: 'aurora', name: 'Aurora suave' },
  { key: 'brasa', name: 'Brasa' }
]

/** Cor de cada etiqueta (cápsula pequena com fundo transparente). */
export const TAG_COLORS: Record<string, string> = {
  'bronze-folha': '#D9A27A',
  'prata-estrela': '#C9CED8',
  'esmeralda-trevo': '#7ED492',
  'safira-onda': '#7FB2FF',
  'obsidiana-lua': '#B9A2FF',
  'rubi-coracao': '#FF8E9E',
  'ouro-coroa': '#E8C26A',
  'ametista-gema': '#D59BF2',
  'gelo-floco': '#9BD3FF',
  'lava-chama': '#FF9A5C',
  'aurora-cometa': '#6FD6C4',
  'platina-diamante': '#DDE3EE',
  ...Object.fromEntries(EARNED_TAGS.map((t) => [t.key, t.color]))
}

/** Ficheiros aceites para banner e avatar: até 8 MB. */
export const MAX_MEDIA_BYTES = 8 * 1024 * 1024
/** as imagens da lista de amigos são pequenas: pedem-se várias ao mesmo tempo */
export const MAX_PLATE_BYTES = 1.5 * 1024 * 1024
