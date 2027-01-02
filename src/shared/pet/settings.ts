import { validWear, type PetWardrobe } from './outfits'

/** Os pets do ecrã: quem são, o que podem fazer e as opções de quem os tem. */
export const PET_IDS = ['kitsu', 'ouro', 'fenix', 'gelatina', 'sombra', 'geada', 'grifo'] as const
export type PetId = (typeof PET_IDS)[number]

/** O que um pet traquina faz às janelas do PC. Cada uma tem a sua permissão, desligada de origem. */
export const MISCHIEFS = ['minimizar', 'empurrar', 'congelar', 'levar'] as const
export type Mischief = (typeof MISCHIEFS)[number]

export interface PetInfo {
  name: string
  /** artigo: "o Kitsu", "a Geada" */
  art: 'o' | 'a'
  mood: string
  /** como se desloca */
  move: 'anda' | 'salta' | 'voa'
  /** por onde se agarra, em pontos do desenho a contar do topo */
  grip: number
  /** ampliação do desenho, para todos parecerem do mesmo tamanho */
  fit: number
  mischief?: Mischief
}
export const PETS: Record<PetId, PetInfo> = {
  kitsu: { name: 'Kitsu', art: 'o', mood: 'Calmo', move: 'anda', grip: 60, fit: 0.84 },
  ouro: { name: 'Ouro', art: 'o', mood: 'Calmo', move: 'anda', grip: 80, fit: 0.84 },
  fenix: { name: 'Fénix', art: 'a', mood: 'Calma', move: 'anda', grip: 50, fit: 0.84 },
  gelatina: { name: 'Gelatina', art: 'a', mood: 'Traquina', move: 'salta', grip: 50, fit: 0.88, mischief: 'minimizar' },
  sombra: { name: 'Sombra', art: 'a', mood: 'Traquina', move: 'voa', grip: 70, fit: 0.84, mischief: 'empurrar' },
  geada: { name: 'Geada', art: 'a', mood: 'Traquina', move: 'anda', grip: 70, fit: 0.88, mischief: 'congelar' },
  grifo: { name: 'Grifo', art: 'o', mood: 'Traquina', move: 'anda', grip: 70, fit: 0.86, mischief: 'levar' }
}
export const petNamed = (id: PetId): string => `${PETS[id].art} ${PETS[id].name}`

export const MISCHIEF_TEXT: Record<Mischief, { title: string; asks: string; help: string; now: string }> = {
  minimizar: { title: 'Aspirar e minimizar janelas', asks: 'aspirar janelas', now: 'Aspirar uma janela', help: 'De vez em quando a Gelatina engole uma janela e minimiza-a. Volta com um clique na barra de tarefas.' },
  empurrar: { title: 'Empurrar janelas', asks: 'empurrar janelas', now: 'Empurrar uma janela', help: 'De vez em quando a Sombra encosta-se a uma janela e arrasta-a um bocado para o lado.' },
  congelar: { title: 'Congelar janelas', asks: 'congelar janelas', now: 'Congelar uma janela', help: 'De vez em quando a Geada cobre uma janela de gelo. Um clique parte-o, e ao fim de 20 segundos derrete sozinho.' },
  levar: { title: 'Levar janelas', asks: 'levar janelas', now: 'Levar uma janela', help: 'De vez em quando o Grifo pega numa janela pelo topo, leva-a para outro sítio e senta-se em cima dela.' }
}

export const PET_PLACES = ['sempre', 'jogos', 'overlay'] as const
export type PetPlace = (typeof PET_PLACES)[number]
export const PET_PACES = ['raro', 'vontade'] as const
export type PetPace = (typeof PET_PACES)[number]
/** tempo mínimo entre duas traquinices */
export const PACE_SECONDS: Record<PetPace, number> = { raro: 15 * 60, vontade: 3 * 60 }

export const MIN_PET_SIZE = 60, MAX_PET_SIZE = 180

export interface PetSettings {
  /** null: sem pet */
  pet: PetId | null
  place: PetPlace
  /** altura do pet sentado, em pontos do ecrã */
  size: number
  /** a dormir num canto */
  quiet: boolean
  pace: PetPace
  allowed: Mischief[]
  /** já se perguntou se pode fazer isto */
  asked: Mischief[]
  /** apps em que nenhum pet mexe (nome do executável, em minúsculas) */
  safeApps: string[]
  /** o que cada pet tem vestido */
  wear: PetWardrobe
}
export const DEFAULT_PET: PetSettings = { pet: null, place: 'sempre', size: 110, quiet: false, pace: 'raro', allowed: [], asked: [], safeApps: [], wear: {} }

const listOf = <T extends string>(all: readonly T[], v: unknown): v is T[] => Array.isArray(v) && v.every((x) => all.includes(x as T)) && new Set(v).size === v.length
const EXE = /^[^\\/:*?"<>|]{1,80}\.exe$/
const CHECK: { [K in keyof PetSettings]: (v: unknown) => boolean } = {
  pet: (v) => v === null || PET_IDS.includes(v as PetId),
  place: (v) => PET_PLACES.includes(v as PetPlace),
  size: (v) => Number.isInteger(v) && (v as number) >= MIN_PET_SIZE && (v as number) <= MAX_PET_SIZE,
  quiet: (v) => typeof v === 'boolean',
  pace: (v) => PET_PACES.includes(v as PetPace),
  allowed: (v) => listOf(MISCHIEFS, v),
  asked: (v) => listOf(MISCHIEFS, v),
  safeApps: (v) => Array.isArray(v) && v.length <= 60 && v.every((x) => typeof x === 'string' && x === x.toLowerCase() && EXE.test(x)),
  wear: (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([id, w]) => PET_IDS.includes(id as PetId) && validWear(id as PetId, w))
}
export const validPet = (k: string, v: unknown): boolean => Object.hasOwn(CHECK, k) && CHECK[k as keyof PetSettings](v)

/** O pet pode fazer a traquinice dele? */
export const petMay = (s: PetSettings): Mischief | null => {
  const m = s.pet ? PETS[s.pet].mischief : undefined
  return m && s.allowed.includes(m) ? m : null
}
/** Falta perguntar se este pet pode fazer a dele? */
export const petAsks = (s: PetSettings): Mischief | null => {
  const m = s.pet ? PETS[s.pet].mischief : undefined
  return m && !s.asked.includes(m) && !s.allowed.includes(m) ? m : null
}

/** Uma app aberta, para a lista das que nenhum pet toca. */
export interface PetApp { exe: string; title: string }
/** O que se faz ao pet com o rato, e o clique que parte o gelo. */
export const PET_POINTERS = ['agarrar', 'largar', 'menu', 'gelo'] as const
export type PetPointer = (typeof PET_POINTERS)[number]
