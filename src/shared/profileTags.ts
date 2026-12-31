/** Etiquetas do perfil que se ganham a jogar (as 12 antigas, em profileLook.ts, abrem com o nível). */

export type TagGroup = 'completar' | 'raras' | 'ritmo' | 'dedicacao' | 'colecao' | 'desafios' | 'secretas'
export const TAG_GROUPS: { key: TagGroup; name: string }[] = [
  { key: 'completar', name: 'Completar jogos' },
  { key: 'raras', name: 'Conquistas raras' },
  { key: 'ritmo', name: 'Ritmo' },
  { key: 'dedicacao', name: 'Dedicação' },
  { key: 'colecao', name: 'Coleção' },
  { key: 'desafios', name: 'Desafios do Início' },
  { key: 'secretas', name: 'Secretas' }
]

/** Medidas de onde saem as etiquetas (main/xp/tags.ts calcula-as). */
export type TagMetric =
  | 'completos' | 'rajada' | 'falta-uma' | 'raras' | 'lendarias' | 'completo-lendario'
  | 'melhor-dia' | 'madrugada' | 'manha' | 'fim-de-semana'
  | 'horas-jogo' | 'dias-seguidos' | 'regresso'
  | 'jogos' | 'lojas' | 'conquistas' | 'hardcore'
  | 'semana-limpa' | 'meses' | 'meia-noite' | 'ano-novo'

export interface EarnedTag {
  key: string
  name: string
  color: string
  group: TagGroup
  how: string
  metric: TagMetric
  target: number
  /** as mais difíceis têm um brilho a passar */
  hard?: boolean
}

const g = (group: TagGroup, list: [key: string, name: string, color: string, how: string, metric: TagMetric, target: number, hard?: boolean][]): EarnedTag[] =>
  list.map(([key, name, color, how, metric, target, hard]) => ({ key, name, color, group, how, metric, target, ...(hard ? { hard } : {}) }))

export const EARNED_TAGS: EarnedTag[] = [
  ...g('completar', [
    ['primeira-coroa', 'Primeira Coroa', '#E8C26A', '1 jogo a 100%', 'completos', 1],
    ['coroado', 'Coroado', '#F2B84B', '10 jogos a 100%', 'completos', 10],
    ['realeza', 'Realeza', '#FFD76A', '25 jogos a 100%', 'completos', 25, true],
    ['de-rajada', 'De Rajada', '#FF9A5C', 'Um jogo a 100% em 7 dias, contados da primeira conquista', 'rajada', 1],
    ['por-um-fio', 'Por um Fio', '#FF8E9E', 'Um jogo em que só falta uma conquista', 'falta-uma', 1]
  ]),
  ...g('raras', [
    ['olho-de-lince', 'Olho de Lince', '#6FD6C4', '10 conquistas que 10% dos jogadores ou menos têm', 'raras', 10],
    ['um-em-cem', 'Um em Cem', '#9BD3FF', '1 conquista que menos de 1% têm', 'lendarias', 1],
    ['fora-de-serie', 'Fora de Série', '#B9A2FF', '25 conquistas que menos de 1% têm', 'lendarias', 25, true],
    ['contra-todos', 'Contra Todos', '#FF7A6B', 'Um jogo a 100% com uma conquista abaixo de 1%', 'completo-lendario', 1, true]
  ]),
  ...g('ritmo', [
    ['dia-em-cheio', 'Dia em Cheio', '#FFB86B', '10 conquistas no mesmo dia', 'melhor-dia', 10],
    ['coruja', 'Coruja', '#A99BFF', '25 conquistas entre a meia-noite e as 5h', 'madrugada', 25],
    ['madrugador', 'Madrugador', '#FFD59B', '10 conquistas entre as 5h e as 8h', 'manha', 10],
    ['domingueiro', 'Domingueiro', '#7ED492', '50 conquistas ao fim de semana', 'fim-de-semana', 50]
  ]),
  ...g('dedicacao', [
    ['cem-horas', 'Cem Horas', '#7FB2FF', '100 horas num jogo', 'horas-jogo', 100],
    ['residente', 'Residente', '#6C9BFF', '1.000 horas num jogo', 'horas-jogo', 1000, true],
    ['semana-cheia', 'Semana Cheia', '#FF9A5C', '7 dias seguidos a jogar', 'dias-seguidos', 7],
    ['mes-de-ferro', 'Mês de Ferro', '#C9CED8', '30 dias seguidos a jogar', 'dias-seguidos', 30, true],
    ['bom-filho', 'Bom Filho', '#7EE0A8', 'Voltar a um jogo mais de um ano depois', 'regresso', 1]
  ]),
  ...g('colecao', [
    ['ecletico', 'Eclético', '#D59BF2', 'Conquistas em 50 jogos diferentes', 'jogos', 50],
    ['viajante', 'Viajante', '#7FD8E8', 'Conquistas em 4 lojas', 'lojas', 4],
    ['mil-e-uma', 'Mil e Uma', '#F2A7D8', '1.001 conquistas', 'conquistas', 1001],
    ['cinco-mil', 'Cinco Mil', '#FF8FC8', '5.000 conquistas', 'conquistas', 5000, true],
    ['velha-guarda', 'Velha Guarda', '#D9A27A', '1 conquista do RetroAchievements no modo hardcore', 'hardcore', 1]
  ]),
  ...g('desafios', [
    ['semana-limpa', 'Semana Limpa', '#7ED492', 'Os 3 desafios da mesma semana', 'semana-limpa', 3],
    ['mes-cumprido', 'Mês Cumprido', '#5FD0A0', '3 desafios do mês', 'meses', 3, true]
  ]),
  ...g('secretas', [
    ['meia-noite', 'Meia-Noite', '#8C9BFF', 'Uma conquista às 00:00 em ponto', 'meia-noite', 1],
    ['ano-novo', 'Ano Novo', '#FFE08A', 'Uma conquista no dia 1 de janeiro', 'ano-novo', 1],
    ['sete-sete-sete', '777', '#7EE07E', 'Chegar às 777 conquistas', 'conquistas', 777]
  ])
]

export const earnedTag = (key: string): EarnedTag | undefined => EARNED_TAGS.find((t) => t.key === key)

/** Uma escolha do perfil que abre com o nível ou, se tiver tag, com uma etiqueta ganha. */
export interface Unlockable { name: string; level: number; tag?: string }

export const isOpen = (x: Unlockable, level: number, earned: readonly string[]): boolean =>
  x.tag !== undefined ? earned.includes(x.tag) : x.level <= level

/** O que falta para abrir. As etiquetas secretas não se dizem. */
export function needText(x: Unlockable): string {
  if (x.tag === undefined) return `Nível ${x.level}`
  const t = earnedTag(x.tag)
  return !t || t.group === 'secretas' ? 'Etiqueta secreta' : `Etiqueta ${t.name}`
}

/** Efeitos das etiquetas: cada etiqueta do perfil tem o seu. */
export type TagFxKey = 'liso' | 'brilho' | 'neon' | 'orbita' | 'holo' | 'fogo' | 'gelo' | 'falha' | 'liquido' | 'radar' | 'pixel' | 'galaxia'
export const TAG_FX: (Unlockable & { key: TagFxKey })[] = [
  { key: 'liso', name: 'Lisa', level: 1 },
  { key: 'brilho', name: 'Brilho', level: 1 },
  { key: 'neon', name: 'Néon', level: 1 },
  { key: 'orbita', name: 'Órbita', level: 1 },
  { key: 'holo', name: 'Holograma', level: 1 },
  { key: 'gelo', name: 'Gelo', level: 1 },
  { key: 'falha', name: 'Falha', level: 1 },
  { key: 'radar', name: 'Radar', level: 1 },
  { key: 'pixel', name: 'Píxeis', level: 1 },
  { key: 'galaxia', name: 'Galáxia', level: 1, tag: 'coruja' },
  { key: 'fogo', name: 'Fogo', level: 1, tag: 'semana-cheia' },
  { key: 'liquido', name: 'Ouro líquido', level: 1, tag: 'coroado' }
]
