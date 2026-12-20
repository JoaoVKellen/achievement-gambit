/** Emblemas e etiquetas do perfil (imagens originais feitas com o Nano Banana, dentro da app). */

export interface LookItem {
  key: string
  name: string
  /** nível a partir do qual fica disponível */
  level: number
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

export const MAX_TAGS = 3

/** Etiquetas de fundo escuro levam texto claro. */
export const DARK_TAGS = new Set(['obsidiana-lua', 'safira-onda', 'rubi-coracao', 'ametista-gema', 'lava-chama', 'esmeralda-trevo', 'bronze-folha'])
