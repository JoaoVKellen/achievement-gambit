import { SPECIES, STAT_KEYS, speciesById, type Species, type Stats } from './species'
import { pick, randInt, type Rng } from './rng'
import type { MoveKind } from './battle'
import type { PetTrades } from './trade'

/**
 * Regras do pet: reserva de XP, nível e fases, cuidados (fome, sede, higiene, energia), ovos e criação.
 * Tudo puro: o estado entra e sai, as horas vêm de fora (segundos Unix).
 */

export const MAX_LEVEL = 50
export const FEED_COST = 50
export const FEED_FOOD = 40
export const BREED_COST = 500
export const BREED_MIN_LEVEL = 25
export const BREED_COOLDOWN_SEC = 7 * 86400
export const MAX_PETS = 12
export const WELCOME_SHARE = 0.1
export const WELCOME_MAX = 5000
export const BATTLE_XP_WIN = 40
export const BATTLE_XP_LOSS = 15
export const BATTLE_XP_PER_DAY = 3
export const RARE_ODDS = 64
export const RARE_ODDS_RARE_PARENT = 16

const HOUR = 3600
/** descidas por dia */
const FOOD_PER_DAY = 25
const WATER_PER_DAY = 35
const CLEAN_PER_DAY = 20
const ENERGY_PER_DAY = 30
/** a dormir, a energia sobe isto por hora */
const SLEEP_ENERGY_PER_HOUR = 12

export type Phase = 'ovo' | 'cria' | 'jovem' | 'adulto' | 'lenda'
export const PHASE_NAMES: Record<Phase, string> = { ovo: 'Ovo', cria: 'Cria', jovem: 'Jovem', adulto: 'Adulto', lenda: 'Lenda' }

export const HOMES = [
  { id: 'ninho', name: 'Ninho', level: 1 },
  { id: 'floresta', name: 'Floresta', level: 5 },
  { id: 'recife', name: 'Recife', level: 10 },
  { id: 'gruta', name: 'Gruta de Cristal', level: 15 },
  { id: 'vulcao', name: 'Vulcão', level: 25 },
  { id: 'observatorio', name: 'Observatório', level: 40 }
] as const
export type HomeId = (typeof HOMES)[number]['id']

export interface Needs {
  food: number
  water: number
  clean: number
  energy: number
}

export interface Pet {
  id: string
  speciesId: string
  nickname: string | null
  /** XP do pet (não é o do jogador) */
  xp: number
  genes: Stats
  rare: boolean
  bornAt: number
  hatched: boolean
  needs: Needs
  sleeping: boolean
  /** última vez que as barras foram atualizadas */
  tickAt: number
  home: HomeId
  lastBredAt: number | null
  wins: number
  losses: number
  /** golpes escolhidos para a luta (1 a 4); null = os de omissão da fase */
  moves: MoveKind[] | null
}

export interface PetState {
  /** 2: escolha do ovo (21 dez). Um estado da versão 1 recomeça do zero, para escolher o ovo. */
  version: 2
  /** as espécies dos ovos à escolha, antes do primeiro (o jogador não sabe qual é qual) */
  eggOffer: string[] | null
  /** veio de um estado antigo que recomeçou: o pet estava ligado no perfil */
  resetFromV1?: boolean
  /** XP total do jogador quando recebeu o primeiro ovo */
  baseXp: number
  /** reserva inicial de boas-vindas */
  bonus: number
  /** XP da reserva já gasto (comida, criação) */
  spent: number
  pets: Pet[]
  activeId: string | null
  /** lutas que deram XP hoje */
  battleDay: string | null
  battleCount: number
  nextId: number
  /** trocas com amigos: propostas minhas, respostas minhas e as últimas acabadas (0.19) */
  trades?: PetTrades
}

// ---------- nível e fases ----------

/** Chegar ao nível N custa 20·N² XP do pet. */
export function xpForLevel(level: number): number {
  return 20 * level * level
}

export function levelOf(xp: number): number {
  const l = Math.floor(Math.sqrt(Math.max(0, xp) / 20))
  return Math.min(MAX_LEVEL, Math.max(1, l))
}

export function phaseOf(pet: Pick<Pet, 'hatched' | 'xp'>): Phase {
  if (!pet.hatched) return 'ovo'
  const l = levelOf(pet.xp)
  if (l >= 40) return 'lenda'
  if (l >= 25) return 'adulto'
  if (l >= 10) return 'jovem'
  return 'cria'
}

/** quantos golpes-rank estão abertos (1 = só rank I) */
export function rankOf(phase: Phase): 0 | 1 | 2 | 3 | 4 {
  return ({ ovo: 0, cria: 1, jovem: 2, adulto: 3, lenda: 4 } as const)[phase]
}

export function homesUnlocked(maxLevel: number): HomeId[] {
  return HOMES.filter((h) => Math.max(1, maxLevel) >= h.level).map((h) => h.id)
}

// ---------- atributos ----------

export function statsAt(sp: Species, genes: Stats, level: number): Stats {
  const calc = (base: number, gene: number): number => Math.floor(((2 * base + gene) * level) / 100) + 5
  return {
    hp: Math.floor(((2 * sp.base.hp + genes.hp) * level) / 100) + level + 10,
    atk: calc(sp.base.atk, genes.atk),
    def: calc(sp.base.def, genes.def),
    spd: calc(sp.base.spd, genes.spd)
  }
}

/** +5% com tudo acima de 50, −10% com alguma barra abaixo de 20 */
export function moodFactor(needs: Needs): number {
  const v = [needs.food, needs.water, needs.clean, needs.energy]
  if (v.some((x) => x < 20)) return 0.9
  if (v.every((x) => x > 50)) return 1.05
  return 1
}

export type Mood = 'feliz' | 'normal' | 'triste'
export function moodOf(needs: Needs): Mood {
  const f = moodFactor(needs)
  return f > 1 ? 'feliz' : f < 1 ? 'triste' : 'normal'
}

// ---------- reserva de XP ----------

export function emptyState(): PetState {
  return { version: 2, eggOffer: null, baseXp: 0, bonus: 0, spent: 0, pets: [], activeId: null, battleDay: null, battleCount: 0, nextId: 1 }
}

export function poolOf(state: PetState, playerXp: number): number {
  if (state.pets.length === 0) return 0
  return Math.max(0, Math.floor(state.bonus + Math.max(0, playerXp - state.baseXp) - state.spent))
}

// ---------- cuidados ----------

const clamp = (v: number): number => Math.max(0, Math.min(100, v))

/** Avança as barras até `now`. Os ovos não têm fome. */
export function tick(pet: Pet, now: number): Pet {
  const dt = Math.max(0, now - pet.tickAt)
  if (!pet.hatched || dt === 0) return { ...pet, tickAt: Math.max(pet.tickAt, now) }
  const days = dt / 86400
  const hours = dt / HOUR
  const energy = pet.sleeping ? pet.needs.energy + SLEEP_ENERGY_PER_HOUR * hours : pet.needs.energy - ENERGY_PER_DAY * days
  const needs = {
    food: clamp(pet.needs.food - FOOD_PER_DAY * days),
    water: clamp(pet.needs.water - WATER_PER_DAY * days),
    clean: clamp(pet.needs.clean - CLEAN_PER_DAY * days),
    energy: clamp(energy)
  }
  // acorda sozinho com a energia cheia
  const sleeping = pet.sleeping && needs.energy < 100
  return { ...pet, needs, sleeping, tickAt: now }
}

export class PetError extends Error {}

/**
 * Dá XP da reserva ao pet: cada 50 XP é uma refeição (Fome +40). `meals` = quantas de uma vez
 * (Infinity = toda a reserva). O pet come sempre: com a barra cheia, o XP continua a contar.
 */
export function feed(state: PetState, petId: string, playerXp: number, now: number, meals = 1): PetState {
  const pet = findPet(state, petId)
  const can = Math.floor(poolOf(state, playerXp) / FEED_COST)
  if (can < 1) throw new PetError(`Precisas de ${FEED_COST} XP na reserva. Desbloqueia conquistas ou acaba desafios para ganhares mais.`)
  const p = tick(pet, now)
  if (p.sleeping) throw new PetError('Está a dormir. Acorda-o primeiro.')
  const n = Math.max(1, Math.min(can, Math.floor(meals)))
  const cost = n * FEED_COST
  const base = p.hatched ? p.needs : { food: 40, water: 100, clean: 100, energy: 100 }
  const fed: Pet = { ...p, hatched: true, xp: p.xp + cost, needs: { ...base, food: clamp(base.food + FEED_FOOD * n) } }
  return replacePet({ ...state, spent: state.spent + cost }, fed)
}

export function bathe(state: PetState, petId: string, now: number): PetState {
  const p = tick(findPet(state, petId), now)
  if (!p.hatched) throw new PetError('Os ovos não tomam banho.')
  if (p.sleeping) throw new PetError('Está a dormir. Acorda-o primeiro.')
  return replacePet(state, { ...p, needs: { ...p.needs, clean: 100 } })
}

/** Água é de graça: enche a sede. */
export function giveWater(state: PetState, petId: string, now: number): PetState {
  const p = tick(findPet(state, petId), now)
  if (!p.hatched) throw new PetError('Os ovos não bebem.')
  if (p.sleeping) throw new PetError('Está a dormir. Acorda-o primeiro.')
  return replacePet(state, { ...p, needs: { ...p.needs, water: 100 } })
}

export function setSleeping(state: PetState, petId: string, sleeping: boolean, now: number): PetState {
  const p = tick(findPet(state, petId), now)
  if (!p.hatched) throw new PetError('Os ovos já dormem o dia todo.')
  return replacePet(state, { ...p, sleeping })
}

// ---------- ovos ----------

export function randomGenes(rng: Rng): Stats {
  return { hp: randInt(rng, 0, 31), atk: randInt(rng, 0, 31), def: randInt(rng, 0, 31), spd: randInt(rng, 0, 31) }
}

function newPet(state: PetState, speciesId: string, genes: Stats, rare: boolean, now: number): Pet {
  return {
    id: `p${state.nextId}`,
    speciesId,
    nickname: null,
    xp: 0,
    genes,
    rare,
    bornAt: now,
    hatched: false,
    needs: { food: 100, water: 100, clean: 100, energy: 100 },
    sleeping: false,
    tickAt: now,
    home: 'ninho',
    lastBredAt: null,
    wins: 0,
    losses: 0,
    moves: null
  }
}

/** Quantos ovos há à escolha para o primeiro pet. */
export const EGG_CHOICES = 3

/** Sorteia as espécies dos ovos à escolha (diferentes entre si), se ainda não houver. */
export function offerEggs(state: PetState, rng: Rng): PetState {
  if (state.pets.length > 0 || (state.eggOffer && state.eggOffer.length === EGG_CHOICES)) return state
  const pool = [...SPECIES]
  const offer: string[] = []
  while (offer.length < EGG_CHOICES && pool.length) offer.push(pool.splice(randInt(rng, 0, pool.length - 1), 1)[0].id)
  return { ...state, eggOffer: offer }
}

/**
 * O primeiro ovo: o jogador escolhe um dos ovos à escolha sem saber a espécie de cada um
 * (sem escolha, sai um ao acaso). Genes aleatórios, 1 em 64 raro.
 */
export function receiveFirstEgg(state: PetState, playerXp: number, now: number, rng: Rng, choice?: number): PetState {
  if (state.pets.length > 0) throw new PetError('Já recebeste o teu ovo.')
  if (choice !== undefined && (!Number.isInteger(choice) || choice < 0 || choice >= EGG_CHOICES)) throw new PetError('Esse ovo não existe.')
  const offered = state.eggOffer && choice !== undefined ? speciesById(state.eggOffer[choice] ?? '') : null
  const sp = offered ?? pick(rng, SPECIES)
  const pet = newPet(state, sp.id, randomGenes(rng), rng() < 1 / RARE_ODDS, now)
  return {
    ...state,
    eggOffer: null,
    baseXp: Math.max(0, Math.floor(playerXp)),
    bonus: Math.min(WELCOME_MAX, Math.floor(Math.max(0, playerXp) * WELCOME_SHARE)),
    spent: 0,
    pets: [pet],
    activeId: pet.id,
    nextId: state.nextId + 1
  }
}

export interface BreedCheck {
  ok: boolean
  reason: string | null
}

export function canBreed(state: PetState, aId: string, bId: string, playerXp: number, now: number): BreedCheck {
  if (aId === bId) return { ok: false, reason: 'Escolhe dois pets diferentes.' }
  const a = state.pets.find((p) => p.id === aId)
  const b = state.pets.find((p) => p.id === bId)
  if (!a || !b) return { ok: false, reason: 'Pet não encontrado.' }
  // os pets de parte numa troca também contam: voltam ou são trocados por outro
  const held = (state.trades?.out.length ?? 0) + (state.trades?.answers.filter((x) => x.escrow).length ?? 0)
  if (state.pets.length + held >= MAX_PETS) return { ok: false, reason: `Já tens ${MAX_PETS} pets.` }
  for (const p of [a, b]) {
    if (!p.hatched || levelOf(p.xp) < BREED_MIN_LEVEL) return { ok: false, reason: `Os dois têm de estar no nível ${BREED_MIN_LEVEL} ou acima.` }
    if (p.lastBredAt !== null && now - p.lastBredAt < BREED_COOLDOWN_SEC) return { ok: false, reason: `${nameOf(p)} ainda está a descansar da última criação.` }
  }
  if (poolOf(state, playerXp) < BREED_COST) return { ok: false, reason: `Precisas de ${BREED_COST} XP na reserva.` }
  return { ok: true, reason: null }
}

/** Ovo de dois pais: espécie de um deles, cada gene de um dos pais com mutação de −3 a +3. */
export function breed(state: PetState, aId: string, bId: string, playerXp: number, now: number, rng: Rng): PetState {
  const check = canBreed(state, aId, bId, playerXp, now)
  if (!check.ok) throw new PetError(check.reason ?? 'Não é possível criar agora.')
  const a = findPet(state, aId)
  const b = findPet(state, bId)
  const speciesId = rng() < 0.5 ? a.speciesId : b.speciesId
  const genes = {} as Stats
  for (const k of STAT_KEYS) {
    const from = rng() < 0.5 ? a.genes[k] : b.genes[k]
    genes[k] = Math.max(0, Math.min(31, from + randInt(rng, -3, 3)))
  }
  const odds = a.rare || b.rare ? RARE_ODDS_RARE_PARENT : RARE_ODDS
  const egg = newPet(state, speciesId, genes, rng() < 1 / odds, now)
  let next: PetState = { ...state, spent: state.spent + BREED_COST, nextId: state.nextId + 1, pets: [...state.pets, egg] }
  next = replacePet(next, { ...tick(a, now), lastBredAt: now })
  next = replacePet(next, { ...tick(b, now), lastBredAt: now })
  return next
}

// ---------- utilitários ----------

export function findPet(state: PetState, id: string): Pet {
  const p = state.pets.find((x) => x.id === id)
  if (!p) throw new PetError('Pet não encontrado.')
  return p
}

export function replacePet(state: PetState, pet: Pet): PetState {
  return { ...state, pets: state.pets.map((p) => (p.id === pet.id ? pet : p)) }
}

export function nameOf(p: Pick<Pet, 'nickname' | 'speciesId'>): string {
  return p.nickname || speciesById(p.speciesId)?.name || 'Pet'
}

export function cleanNickname(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw !== 'string') throw new PetError('Nome inválido.')
  const t = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  if (t.length === 0) return null
  if (t.length > 16) throw new PetError('O nome tem no máximo 16 letras.')
  return t
}

/** Lê o estado guardado; o que vier estragado volta ao estado vazio. */
export function parseState(raw: string | null): PetState {
  if (!raw) return emptyState()
  try {
    const v = JSON.parse(raw) as PetState | { version: 1 }
    // os pets da 0.17.0/0.17.1 recomeçam para o jogador escolher o ovo
    if (v && v.version === 1) return { ...emptyState(), resetFromV1: true }
    if (!v || v.version !== 2 || !Array.isArray(v.pets)) return emptyState()
    const pets = v.pets
      .filter((p) => p && typeof p.id === 'string' && speciesById(p.speciesId))
      // guardados antes da água: começam com a sede cheia
      .map((p) => (typeof p.needs?.water === 'number' ? p : { ...p, needs: { ...p.needs, water: 100 } }))
      // guardados antes da escolha de golpes: levam os de omissão
      .map((p) => (Array.isArray(p.moves) ? p : { ...p, moves: null }))
    const offer = Array.isArray(v.eggOffer) && v.eggOffer.every((id) => typeof id === 'string' && speciesById(id)) ? v.eggOffer : null
    const t = v.trades
    const trades = t && Array.isArray(t.out) && Array.isArray(t.answers)
      ? { out: t.out, answers: t.answers, log: Array.isArray(t.log) ? t.log : [], acks: Array.isArray(t.acks) ? t.acks : [] }
      : undefined
    return { ...emptyState(), ...v, eggOffer: offer, pets, trades }
  } catch {
    return emptyState()
  }
}
