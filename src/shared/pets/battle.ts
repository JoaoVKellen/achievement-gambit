import { ELEMENT_NAMES, effectiveness, type Element } from './elements'
import { ELEMENT_MOVES, movesOf, quickOf, speciesById, supportOf, type Stats, type SupportEffect } from './species'
import { rankOf, statsAt, type Phase } from './core'
import type { Rng } from './rng'

/**
 * Motor de luta por turnos (v2). Cada pet aprende até 6 golpes e leva 4 para a luta:
 * básico, forte, rápido (Jovem), cobertura de outro elemento (Adulto), proteção e apoio.
 * Os golpes sobem de rank (I a IV) com a fase. Primeiro joga a prioridade (proteção, depois
 * rápido), a seguir o mais veloz. Dano com a fórmula clássica dos jogos de criaturas.
 * Os números saíram das simulações de scripts/pets-sim.ts (ver "Ciência das batalhas" no conceito).
 */

export type Slot = 0 | 1 | 2 | 3
export type Status = 'queimado' | 'paralisado' | 'congelado' | 'adormecido' | null
export type StageKey = 'atk' | 'def' | 'spd'
export type MoveKind = 'basico' | 'forte' | 'rapido' | 'cobertura' | 'defesa' | 'apoio'

/** ordem em que aparecem no separador Golpes */
export const MOVE_KINDS: readonly MoveKind[] = ['basico', 'forte', 'rapido', 'cobertura', 'defesa', 'apoio']

/** fase em que cada golpe se aprende */
export const LEARN_PHASE: Record<MoveKind, Exclude<Phase, 'ovo'>> = {
  basico: 'cria',
  forte: 'cria',
  defesa: 'cria',
  apoio: 'cria',
  rapido: 'jovem',
  cobertura: 'adulto'
}

export const MAX_EQUIPPED = 4

export interface Fighter {
  name: string
  speciesId: string
  element: Element
  /** elemento do golpe de cobertura */
  coverage: Element
  level: number
  rank: 1 | 2 | 3 | 4
  rare: boolean
  stats: Stats
  hp: number
  /** golpes levados para a luta (1 a 4) */
  moves: MoveKind[]
  /** usos que restam de cada golpe levado */
  pp: number[]
  stages: Record<StageKey, number>
  status: Status
  /** turnos que ainda perde a dormir ou congelado */
  lockTurns: number
  /** protegido neste turno */
  guarding: boolean
  /** usou a proteção no turno anterior */
  guardedLast: boolean
  /** bónus do contra-ataque no próximo golpe (0,3 = +30%) */
  counter: number
}

export interface MoveInfo {
  slot: Slot
  kind: MoveKind
  name: string
  element: Element
  power: number
  accuracy: number
  /** quem joga primeiro: proteção 4, rápido 1, os outros 0 */
  priority: number
  maxPp: number
  pp: number
  description: string
}

export interface Battle {
  a: Fighter
  b: Fighter
  turn: number
  log: string[]
  winner: 'a' | 'b' | null
}

export const MAX_TURNS = 60
/** a Vida dos atributos multiplica por isto na luta: lutas de 6 a 9 turnos */
export const HP_SCALE = 2

/**
 * Nível de combate: 30 + 0,4 × nível (do 30 no nível 1 ao 50 no nível 50).
 * Um nível a mais dá ~1% em cada atributo em vez de ~3%: crescer conta, mas 2 ou 3 níveis
 * não decidem sozinhos a luta.
 */
export function combatLevel(level: number): number {
  return 30 + level * 0.4
}
const BASIC_POWER = [45, 55, 65, 75]
const STRONG_POWER = [75, 90, 105, 120]
const QUICK_POWER = [30, 35, 40, 45]
const DRAIN_POWER = [45, 55, 65, 75]
const CHILL_POWER = [30, 40, 50, 60]
const COUNTER_BONUS = [0.2, 0.3, 0.4, 0.5]
const HEAL_SHARE = [0.25, 0.3, 0.35, 0.4]
const CLEANSE_SHARE = [0.25, 0.3, 0.35, 0.4]
const MAX_PP: Record<MoveKind, number> = { basico: 20, forte: 5, rapido: 10, cobertura: 10, defesa: 8, apoio: 5 }
const STATUS_CHANCE = 0.2

const STRONG_STATUS: Partial<Record<Element, Exclude<Status, null>>> = {
  fogo: 'queimado',
  trovao: 'paralisado',
  gelo: 'congelado',
  sombra: 'adormecido'
}

const STATUS_NAMES: Record<Exclude<Status, null>, string> = {
  queimado: 'queimado',
  paralisado: 'paralisado',
  congelado: 'congelado',
  adormecido: 'a dormir'
}

const KIND_NAMES: Record<MoveKind, string> = {
  basico: 'Básico',
  forte: 'Forte',
  rapido: 'Rápido',
  cobertura: 'Cobertura',
  defesa: 'Proteção',
  apoio: 'Apoio'
}

export function moveKindName(kind: MoveKind): string {
  return KIND_NAMES[kind]
}

function supportText(eff: SupportEffect, r: number): string {
  switch (eff) {
    case 'atk-up': return r === 3 ? 'Sobe o Ataque dois degraus.' : 'Sobe o Ataque.'
    case 'heal': return `Cura ${Math.round(HEAL_SHARE[r] * 100)}% da Vida.`
    case 'drain': return `Ataque de poder ${DRAIN_POWER[r]} que cura ${r === 3 ? 'tudo' : 'três quartos do'} que tira.`
    case 'spd-up': return r === 3 ? 'Sobe o Ataque e a Velocidade; a Velocidade dois degraus.' : 'Sobe o Ataque e a Velocidade.'
    case 'foe-spd-down': return `Ataque de poder ${CHILL_POWER[r]} que baixa a Velocidade do adversário.`
    case 'def-up': return r === 3 ? 'Sobe a Defesa dois degraus.' : 'Sobe a Defesa.'
    case 'cleanse-heal': return `Tira os estados e cura ${Math.round(CLEANSE_SHARE[r] * 100)}% da Vida.`
    case 'foe-def-down': return r === 3 ? 'Baixa a Defesa do adversário dois degraus.' : 'Baixa a Defesa do adversário.'
    case 'foe-atk-def-down': return r === 3 ? 'Baixa o Ataque e a Defesa do adversário.' : 'Baixa o Ataque do adversário.'
  }
}

/** as curas gastam-se mais depressa: 3 usos; os outros apoios têm 5 */
function supportPp(eff: SupportEffect): number {
  return eff === 'heal' || eff === 'cleanse-heal' ? 3 : MAX_PP.apoio
}

/** golpes que já sabe nesta fase, pela ordem do separador */
export function knownMoves(phase: Phase): MoveKind[] {
  const r = rankOf(phase)
  return MOVE_KINDS.filter((k) => r >= rankOf(LEARN_PHASE[k]))
}

/** os 4 golpes que leva quando não escolheste: os que ganham mais lutas nas simulações */
export function defaultMoves(phase: Phase): MoveKind[] {
  const r = rankOf(phase)
  if (r >= 3) return ['basico', 'forte', 'cobertura', 'apoio']
  if (r === 2) return ['basico', 'forte', 'rapido', 'apoio']
  return ['basico', 'forte', 'defesa', 'apoio']
}

/** Golpes escolhidos válidos para a fase: 1 a 4, sem repetir, só os que já sabe; senão, os de omissão. */
export function cleanMoves(raw: unknown, phase: Phase): MoveKind[] {
  if (!Array.isArray(raw)) return defaultMoves(phase)
  const known = knownMoves(phase)
  const out: MoveKind[] = []
  for (const k of raw) if (known.includes(k as MoveKind) && !out.includes(k as MoveKind)) out.push(k as MoveKind)
  return out.length === 0 ? defaultMoves(phase) : out.slice(0, MAX_EQUIPPED)
}

export interface FighterInput {
  name: string
  speciesId: string
  level: number
  phase: Phase
  genes: Stats
  rare: boolean
  /** golpes escolhidos; sem isto leva os de omissão */
  moves?: readonly MoveKind[] | null
  /** 0.9, 1 ou 1.05 conforme o humor */
  mood?: number
}

export function makeFighter(f: FighterInput): Fighter {
  const sp = speciesById(f.speciesId)
  if (!sp) throw new Error('Espécie desconhecida')
  const raw = statsAt(sp, f.genes, combatLevel(f.level))
  const m = f.mood ?? 1
  const stats = {
    hp: Math.round(raw.hp * HP_SCALE * m),
    atk: Math.round(raw.atk * m),
    def: Math.round(raw.def * m),
    spd: Math.round(raw.spd * m)
  }
  const rank = Math.max(1, rankOf(f.phase)) as 1 | 2 | 3 | 4
  const moves = cleanMoves(f.moves, f.phase === 'ovo' ? 'cria' : f.phase)
  const ppOf = (k: MoveKind): number => (k === 'apoio' ? supportPp(supportOf(sp)) : MAX_PP[k])
  return {
    name: f.name, speciesId: sp.id, element: sp.element, coverage: sp.coverage, level: f.level, rank, rare: f.rare, stats,
    hp: stats.hp, moves, pp: moves.map(ppOf), stages: { atk: 0, def: 0, spd: 0 }, status: null,
    lockTurns: 0, guarding: false, guardedLast: false, counter: 0
  }
}

/** Ficha de um golpe para o pet (rank conforme a fase), mesmo que não o leve para a luta. */
export function moveInfo(f: Pick<Fighter, 'speciesId' | 'element' | 'coverage' | 'rank'>, kind: MoveKind, slot: Slot = 0, pp?: number): MoveInfo {
  const sp = speciesById(f.speciesId)!
  const names = movesOf(sp)
  const r = f.rank - 1
  const maxPp = kind === 'apoio' ? supportPp(supportOf(sp)) : MAX_PP[kind]
  const base = { slot, kind, maxPp, pp: pp ?? maxPp }
  const el = ELEMENT_NAMES[f.element]
  switch (kind) {
    case 'basico':
      return { ...base, name: names[0][r], element: f.element, power: BASIC_POWER[r], accuracy: 100, priority: 0, description: `Ataque de ${el} que nunca falha.` }
    case 'forte': {
      const st = STRONG_STATUS[f.element]
      return {
        ...base, name: names[1][r], element: f.element, power: STRONG_POWER[r], accuracy: st ? 90 : 100, priority: 0,
        description: st ? `Ataque forte de ${el}; ${Math.round(STATUS_CHANCE * 100)}% de deixar ${STATUS_NAMES[st]}.` : `Ataque forte de ${el} que nunca falha.`
      }
    }
    case 'rapido':
      return { ...base, name: quickOf(sp)[r], element: f.element, power: QUICK_POWER[r], accuracy: 100, priority: 1, description: 'Ataque fraco que joga antes do adversário, mesmo que ele seja mais veloz.' }
    case 'cobertura': {
      const other = ELEMENT_NAMES[f.coverage]
      return {
        ...base, name: ELEMENT_MOVES[f.coverage][0][r], element: f.coverage, power: BASIC_POWER[r], accuracy: 100, priority: 0,
        description: `Ataque de ${other}: sem o bónus do teu elemento, mas acerta onde o teu elemento não chega.`
      }
    }
    case 'defesa':
      return {
        ...base, name: names[2][r], element: f.element, power: 0, accuracy: 100, priority: 4,
        description: `Bloqueia o golpe deste turno; se bloquear um ataque, o próximo ataque tem +${Math.round(COUNTER_BONUS[r] * 100)}%. Não dá duas vezes seguidas.`
      }
    case 'apoio':
      return { ...base, name: names[3][r], element: f.element, power: 0, accuracy: 100, priority: 0, description: supportText(supportOf(sp), r) }
  }
}

/** os golpes que o pet leva para a luta, com os usos que restam */
export function movesFor(f: Fighter): MoveInfo[] {
  return f.moves.map((k, i) => moveInfo(f, k, i as Slot, f.pp[i]))
}

export function startBattle(a: Fighter, b: Fighter): Battle {
  return { a, b, turn: 0, log: [`${a.name} contra ${b.name}!`], winner: null }
}

/** multiplicador de um degrau de −6 a +6 */
export function stageMult(stage: number): number {
  return stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage)
}

export function effSpeed(f: Fighter): number {
  return f.stats.spd * stageMult(f.stages.spd) * (f.status === 'paralisado' ? 0.5 : 1)
}

function bump(f: Fighter, key: StageKey, by: number): boolean {
  const next = Math.max(-6, Math.min(6, f.stages[key] + by))
  if (next === f.stages[key]) return false
  f.stages[key] = next
  return true
}

const STAGE_NAMES: Record<StageKey, string> = { atk: 'Ataque', def: 'Defesa', spd: 'Velocidade' }

/** dano antes da sorte (crítico e variação de 85 a 100%) */
export function baseDamage(att: Fighter, def: Fighter, power: number, element: Element = att.element): number {
  const eff = effectiveness(element, def.element)
  const atk = att.stats.atk * stageMult(att.stages.atk) * (att.status === 'queimado' ? 0.5 : 1)
  const dfn = def.stats.def * stageMult(def.stages.def)
  const dmg = Math.floor(Math.floor(((2 * combatLevel(att.level)) / 5 + 2) * power * (atk / dfn)) / 50) + 2
  // golpe do mesmo elemento do pet: +50%
  return dmg * (element === att.element ? 1.5 : 1) * eff * (1 + att.counter)
}

/** crítico: 1 em 16, mais para os velozes (velocidade base / 512, como nos primeiros jogos de criaturas) */
export function critChance(f: Fighter): number {
  return Math.max(1 / 16, speciesById(f.speciesId)!.base.spd / 512)
}

export function damageOf(att: Fighter, def: Fighter, power: number, rng: Rng, log?: string[], element: Element = att.element): number {
  let dmg = baseDamage(att, def, power, element)
  if (rng() < critChance(att)) {
    dmg *= 1.5
    log?.push('Golpe crítico!')
  }
  dmg *= 0.85 + rng() * 0.15
  const eff = effectiveness(element, def.element)
  if (log && eff > 1) log.push('É muito eficaz!')
  if (log && eff < 1) log.push('Não é muito eficaz…')
  return Math.max(1, Math.floor(dmg))
}

function hit(target: Fighter, dmg: number): void {
  target.hp = Math.max(0, target.hp - dmg)
}

function heal(f: Fighter, amount: number): number {
  const before = f.hp
  f.hp = Math.min(f.stats.hp, f.hp + Math.floor(amount))
  return f.hp - before
}

/** antes de agir: estados que tiram o turno */
function canAct(f: Fighter, rng: Rng, log: string[]): boolean {
  if (f.status === 'congelado' || f.status === 'adormecido') {
    if (f.lockTurns <= 0) {
      log.push(f.status === 'congelado' ? `${f.name} descongelou!` : `${f.name} acordou!`)
      f.status = null
      return true
    }
    f.lockTurns -= 1
    log.push(f.status === 'congelado' ? `${f.name} está congelado.` : `${f.name} está a dormir.`)
    return false
  }
  if (f.status === 'paralisado' && rng() < 0.25) {
    log.push(`${f.name} está paralisado e não se mexe!`)
    return false
  }
  return true
}

/** true se o adversário bloqueou o golpe (e ganha o contra-ataque) */
function blocked(me: Fighter, foe: Fighter, log: string[]): boolean {
  if (!foe.guarding) return false
  log.push(`${foe.name} bloqueou o golpe!`)
  foe.counter = COUNTER_BONUS[foe.rank - 1]
  return true
}

function strike(me: Fighter, foe: Fighter, power: number, element: Element, rng: Rng, log: string[]): number {
  const d = damageOf(me, foe, power, rng, log, element)
  hit(foe, d)
  me.counter = 0
  return d
}

function useMove(me: Fighter, foe: Fighter, slot: number, rng: Rng, log: string[]): void {
  const mv = movesFor(me)[slot] ?? movesFor(me)[0]
  if (mv.pp <= 0) {
    // sem usos: faz outro golpe de ataque que ainda tenha, senão debate-se
    const other = movesFor(me).find((m) => m.pp > 0 && m.power > 0)
    if (other) return useMove(me, foe, other.slot, rng, log)
    me.guardedLast = false
    log.push(`${me.name} já não tem forças e debate-se!`)
    hit(foe, Math.max(1, Math.floor(foe.stats.hp / 12)))
    return
  }
  me.pp[mv.slot] -= 1
  log.push(`${me.name} usou ${mv.name}!`)
  const r = me.rank - 1

  if (mv.kind === 'defesa') {
    if (me.guardedLast) {
      me.guardedLast = false
      log.push('Não conseguiu proteger-se duas vezes seguidas.')
      return
    }
    me.guarding = true
    me.guardedLast = true
    log.push(`${me.name} protege-se.`)
    return
  }
  me.guardedLast = false

  if (mv.power > 0) {
    if (blocked(me, foe, log)) return
    if (rng() * 100 >= mv.accuracy) {
      log.push('Falhou!')
      return
    }
    strike(me, foe, mv.power, mv.element, rng, log)
    const st = STRONG_STATUS[me.element]
    if (mv.kind === 'forte' && st && foe.hp > 0 && foe.status === null && rng() < STATUS_CHANCE) {
      foe.status = st
      if (st === 'adormecido') foe.lockTurns = 1 + Math.floor(rng() * 3)
      if (st === 'congelado') foe.lockTurns = 1 + Math.floor(rng() * 2)
      log.push(`${foe.name} ficou ${STATUS_NAMES[st]}!`)
    }
    return
  }

  const up = (f: Fighter, k: StageKey, by: number): void => {
    log.push(bump(f, k, by) ? `${STAGE_NAMES[k]} de ${f.name} ${by > 0 ? 'subiu' : 'desceu'}!` : `${STAGE_NAMES[k]} de ${f.name} não muda mais.`)
  }
  const eff = supportOf(speciesById(me.speciesId)!)
  // apoios que mexem no adversário são bloqueados pela proteção dele
  if ((eff === 'drain' || eff === 'foe-spd-down' || eff === 'foe-def-down' || eff === 'foe-atk-def-down') && blocked(me, foe, log)) return
  switch (eff) {
    case 'atk-up': up(me, 'atk', r === 3 ? 2 : 1); break
    case 'spd-up':
      up(me, 'atk', 1)
      up(me, 'spd', r === 3 ? 2 : 1)
      break
    case 'def-up': up(me, 'def', r === 3 ? 2 : 1); break
    case 'foe-def-down': up(foe, 'def', r === 3 ? -2 : -1); break
    case 'foe-atk-def-down':
      up(foe, 'atk', -1)
      if (r === 3) up(foe, 'def', -1)
      break
    case 'heal': {
      const n = heal(me, me.stats.hp * HEAL_SHARE[r])
      log.push(`${me.name} recuperou ${n} de Vida.`)
      break
    }
    case 'cleanse-heal': {
      if (me.status) log.push(`${me.name} livrou-se do estado.`)
      me.status = null
      me.lockTurns = 0
      const n = heal(me, me.stats.hp * CLEANSE_SHARE[r])
      log.push(`${me.name} recuperou ${n} de Vida.`)
      break
    }
    case 'drain': {
      const d = strike(me, foe, DRAIN_POWER[r], me.element, rng, log)
      const n = heal(me, d * (r === 3 ? 1 : 0.75))
      log.push(`${me.name} sugou ${n} de Vida.`)
      break
    }
    case 'foe-spd-down': {
      strike(me, foe, CHILL_POWER[r], me.element, rng, log)
      if (foe.hp > 0) up(foe, 'spd', -1)
      break
    }
  }
}

function endOfTurn(f: Fighter, log: string[]): void {
  f.guarding = false
  if (f.hp > 0 && f.status === 'queimado') {
    hit(f, Math.max(1, Math.floor(f.stats.hp / 16)))
    log.push(`${f.name} sofre com a queimadura.`)
  }
}

function clone(b: Battle): Battle {
  const cf = (f: Fighter): Fighter => ({ ...f, stats: { ...f.stats }, moves: [...f.moves], pp: [...f.pp], stages: { ...f.stages } })
  return { ...b, a: cf(b.a), b: cf(b.b), log: [] }
}

function priorityOf(f: Fighter, slot: number): number {
  const k = f.moves[slot]
  return k === undefined || f.pp[slot] <= 0 ? 0 : k === 'defesa' ? 4 : k === 'rapido' ? 1 : 0
}

/** Joga um turno: cada lado escolhe um golpe. Devolve a luta nova (o registo só tem este turno). */
export function playTurn(battle: Battle, slotA: number, slotB: number, rng: Rng): Battle {
  if (battle.winner) return battle
  const next = clone(battle)
  next.turn += 1
  const { a, b, log } = next
  const pa = priorityOf(a, slotA)
  const pb = priorityOf(b, slotB)
  const sa = effSpeed(a)
  const sb = effSpeed(b)
  const aFirst = pa !== pb ? pa > pb : sa > sb || (sa === sb && rng() < 0.5)
  const order: ['a' | 'b', number][] = aFirst ? [['a', slotA], ['b', slotB]] : [['b', slotB], ['a', slotA]]
  for (const [who, slot] of order) {
    const me = who === 'a' ? a : b
    const foe = who === 'a' ? b : a
    if (me.hp <= 0 || foe.hp <= 0) continue
    if (canAct(me, rng, log)) useMove(me, foe, slot, rng, log)
    else me.guardedLast = false
  }
  endOfTurn(a, log)
  endOfTurn(b, log)
  if (a.hp <= 0 || b.hp <= 0) {
    // os dois a zero no mesmo turno: ganha quem atacou primeiro
    next.winner = a.hp <= 0 && b.hp <= 0 ? (aFirst ? 'a' : 'b') : a.hp <= 0 ? 'b' : 'a'
    log.push(`${(next.winner === 'a' ? a : b).name} venceu!`)
  } else if (next.turn >= MAX_TURNS) {
    next.winner = a.hp / a.stats.hp >= b.hp / b.stats.hp ? 'a' : 'b'
    log.push(`A luta foi longa demais: ${(next.winner === 'a' ? a : b).name} ganha por ter mais Vida.`)
  }
  return next
}

// ---------- computador ----------

const AVG_LUCK = 0.925 * 1.05

/** dano médio que um golpe faz agora (conta a precisão; 0 nos golpes sem dano) */
export function expectedDamage(me: Fighter, foe: Fighter, mv: MoveInfo): number {
  if (mv.kind === 'apoio') {
    const eff = supportOf(speciesById(me.speciesId)!)
    const r = me.rank - 1
    if (eff === 'drain') return baseDamage(me, foe, DRAIN_POWER[r]) * AVG_LUCK
    if (eff === 'foe-spd-down') return baseDamage(me, foe, CHILL_POWER[r]) * AVG_LUCK
    return 0
  }
  if (mv.power <= 0) return 0
  return baseDamage(me, foe, mv.power, mv.element) * AVG_LUCK * (mv.accuracy / 100)
}

/** o pior que o adversário pode fazer num turno */
function threatOf(foe: Fighter, me: Fighter): number {
  return movesFor(foe).reduce((m, mv) => (mv.pp > 0 ? Math.max(m, expectedDamage(foe, me, mv)) : m), 0)
}

function healShare(me: Fighter): number {
  const eff = supportOf(speciesById(me.speciesId)!)
  const r = me.rank - 1
  if (eff === 'heal') return HEAL_SHARE[r]
  if (eff === 'cleanse-heal') return CLEANSE_SHARE[r]
  return 0
}

/**
 * Escolha do computador: acaba a luta quando pode, protege-se ou cura-se quando está em perigo,
 * prepara-se (subir atributos, baixar os do adversário) quando a luta ainda vai longa e, de resto,
 * usa o golpe com mais dano esperado. Um pouco de sorte para não ser sempre igual.
 */
export function aiChoose(me: Fighter, foe: Fighter, rng: Rng): Slot {
  const list = movesFor(me)
  const usable = list.filter((m) => m.pp > 0)
  if (usable.length === 0) return 0
  const dmg = new Map(usable.map((m) => [m.slot, expectedDamage(me, foe, m)]))
  const threat = threatOf(foe, me)
  const faster = effSpeed(me) > effSpeed(foe)
  const eff = supportOf(speciesById(me.speciesId)!)
  // o que um golpe vale: o dano, mais a Vida que o dreno devolve e o turno que o frio ganha
  const value = (m: MoveInfo): number => {
    const d = dmg.get(m.slot) ?? 0
    if (m.kind !== 'apoio') return d
    if (eff === 'drain') return d + Math.min(me.stats.hp - me.hp, d * (me.rank === 4 ? 1 : 0.75))
    if (eff === 'foe-spd-down' && !faster) return d * 1.3
    return d
  }
  const attacks = usable.filter((m) => (dmg.get(m.slot) ?? 0) > 0).sort((x, y) => value(y) - value(x))
  const find = (k: MoveKind): MoveInfo | undefined => usable.find((m) => m.kind === k)

  // 1) acabar já: um golpe que derruba mesmo com pouca sorte e que joga antes do adversário
  const finisher = attacks.find((m) => m.accuracy === 100 && (dmg.get(m.slot)! / AVG_LUCK) * 0.85 >= foe.hp && (m.priority > 0 || faster || threat < me.hp))
  if (finisher) return finisher.slot

  const guard = find('defesa')
  const support = find('apoio')
  const hpShare = me.hp / me.stats.hp

  // 2) em perigo: o adversário derruba-me neste turno
  if (threat >= me.hp) {
    if (guard && !me.guardedLast && rng() < 0.6) return guard.slot
    const heals = healShare(me)
    if (support && heals > 0 && faster && me.hp + heals * me.stats.hp > threat * 1.2 && rng() < 0.7) return support.slot
  }

  // 3) curar com pouca Vida, se a cura vale mais do que o dano que vem
  if (support && hpShare < 0.45) {
    const heals = healShare(me)
    if (heals * me.stats.hp >= threat * 0.9 && rng() < 0.8) return support.slot
  }

  // 4) preparar quando a luta ainda vai longa (o adversário precisa de 3 ou mais turnos)
  if (support && hpShare > 0.55 && threat * 3 <= me.hp && rng() < 0.75) {
    if (eff === 'atk-up' && me.stages.atk < 2) return support.slot
    if (eff === 'def-up' && me.stages.def < 2) return support.slot
    if (eff === 'foe-def-down' && foe.stages.def > -2) return support.slot
    if (eff === 'foe-atk-def-down' && foe.stages.atk > -2) return support.slot
    if (eff === 'spd-up' && me.stages.atk < 2) return support.slot
  }

  // 5) com o contra-ataque, às vezes protege-se quando espera um golpe forte
  if (guard && !me.guardedLast && me.counter === 0 && threat >= me.stats.hp * 0.2 && rng() < 0.12) return guard.slot

  // 6) o golpe com mais dano esperado (às vezes o segundo)
  if (attacks.length === 0) return (support ?? usable[0]).slot
  if (attacks.length > 1 && rng() < 0.12) return attacks[1].slot
  return attacks[0].slot
}
