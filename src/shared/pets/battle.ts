import { effectiveness, type Element } from './elements'
import { movesOf, speciesById, supportOf, type Stats, type SupportEffect } from './species'
import { rankOf, statsAt, type Phase } from './core'
import type { Rng } from './rng'

/**
 * Motor de luta por turnos. Cada pet tem 4 golpes: básico, forte, defesa e apoio, com rank I a IV
 * conforme a fase. O mais rápido joga primeiro; dano com a fórmula clássica dos jogos de criaturas.
 */

export type Slot = 0 | 1 | 2 | 3
export type Status = 'queimado' | 'paralisado' | 'congelado' | 'adormecido' | null
export type StageKey = 'atk' | 'def' | 'spd'

export interface Fighter {
  name: string
  speciesId: string
  element: Element
  level: number
  rank: 1 | 2 | 3 | 4
  rare: boolean
  stats: Stats
  hp: number
  pp: [number, number, number, number]
  stages: Record<StageKey, number>
  status: Status
  sleepTurns: number
  shieldTurns: number
}

export interface MoveInfo {
  slot: Slot
  name: string
  kind: 'basico' | 'forte' | 'defesa' | 'apoio'
  power: number
  accuracy: number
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
const BASIC_POWER = [40, 55, 70, 85]
const STRONG_POWER = [70, 90, 110, 130]
const MAX_PP: [number, number, number, number] = [25, 5, 5, 8]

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

const SUPPORT_TEXT: Record<SupportEffect, string> = {
  'atk-up': 'Sobe o Ataque.',
  heal: 'Cura 30% da Vida (40% no rank IV).',
  drain: 'Dano pequeno que cura metade do que tira.',
  'spd-up': 'Sobe a Velocidade.',
  'foe-spd-down': 'Baixa a Velocidade do adversário.',
  'def-up': 'Sobe a Defesa.',
  'cleanse-heal': 'Tira os estados e cura 15% da Vida.',
  'foe-def-down': 'Baixa a Defesa do adversário.',
  'foe-atk-def-down': 'Baixa o Ataque e a Defesa do adversário.'
}

export interface FighterInput {
  name: string
  speciesId: string
  level: number
  phase: Phase
  genes: Stats
  rare: boolean
  /** 0.9, 1 ou 1.05 conforme o humor */
  mood?: number
}

export function makeFighter(f: FighterInput): Fighter {
  const sp = speciesById(f.speciesId)
  if (!sp) throw new Error('Espécie desconhecida')
  const raw = statsAt(sp, f.genes, f.level)
  const m = f.mood ?? 1
  const stats = { hp: Math.round(raw.hp * m), atk: Math.round(raw.atk * m), def: Math.round(raw.def * m), spd: Math.round(raw.spd * m) }
  const rank = Math.max(1, rankOf(f.phase)) as 1 | 2 | 3 | 4
  return {
    name: f.name, speciesId: sp.id, element: sp.element, level: f.level, rank, rare: f.rare, stats,
    hp: stats.hp, pp: [...MAX_PP], stages: { atk: 0, def: 0, spd: 0 }, status: null, sleepTurns: 0, shieldTurns: 0
  }
}

export function movesFor(f: Fighter): MoveInfo[] {
  const sp = speciesById(f.speciesId)!
  const names = movesOf(sp)
  const r = f.rank - 1
  const st = STRONG_STATUS[f.element]
  return [
    { slot: 0, name: names[0][r], kind: 'basico', power: BASIC_POWER[r], accuracy: 100, maxPp: MAX_PP[0], pp: f.pp[0], description: 'Ataque do tipo do pet.' },
    { slot: 1, name: names[1][r], kind: 'forte', power: STRONG_POWER[r], accuracy: 90, maxPp: MAX_PP[1], pp: f.pp[1], description: st ? `Ataque forte; 20% de deixar ${STATUS_NAMES[st]}.` : 'Ataque forte.' },
    { slot: 2, name: names[2][r], kind: 'defesa', power: 0, accuracy: 100, maxPp: MAX_PP[2], pp: f.pp[2], description: `Corta o dano a metade durante ${f.rank === 4 ? 3 : 2} turnos.` },
    { slot: 3, name: names[3][r], kind: 'apoio', power: 0, accuracy: 100, maxPp: MAX_PP[3], pp: f.pp[3], description: SUPPORT_TEXT[supportOf(sp)] }
  ]
}

export function startBattle(a: Fighter, b: Fighter): Battle {
  return { a, b, turn: 0, log: [`${a.name} contra ${b.name}!`], winner: null }
}

/** multiplicador de um degrau de −6 a +6 */
export function stageMult(stage: number): number {
  return stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage)
}

function effSpeed(f: Fighter): number {
  return f.stats.spd * stageMult(f.stages.spd) * (f.status === 'paralisado' ? 0.5 : 1)
}

function bump(f: Fighter, key: StageKey, by: number): boolean {
  const next = Math.max(-6, Math.min(6, f.stages[key] + by))
  if (next === f.stages[key]) return false
  f.stages[key] = next
  return true
}

const STAGE_NAMES: Record<StageKey, string> = { atk: 'Ataque', def: 'Defesa', spd: 'Velocidade' }

export function damageOf(att: Fighter, def: Fighter, power: number, rng: Rng, log?: string[]): number {
  const eff = effectiveness(att.element, def.element)
  if (eff === 0) {
    log?.push(`Não fez efeito em ${def.name}…`)
    return 0
  }
  const atk = att.stats.atk * stageMult(att.stages.atk) * (att.status === 'queimado' ? 0.5 : 1)
  const dfn = def.stats.def * stageMult(def.stages.def)
  let dmg = Math.floor(Math.floor(((2 * att.level) / 5 + 2) * power * (atk / dfn)) / 50) + 2
  // os golpes de ataque são sempre do tipo do pet
  dmg *= 1.5 * eff
  if (rng() < 1 / 16) {
    dmg *= 1.5
    log?.push('Golpe crítico!')
  }
  dmg *= 0.85 + rng() * 0.15
  if (def.shieldTurns > 0) dmg *= 0.5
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
  if (f.status === 'congelado') {
    if (rng() < 0.2) {
      f.status = null
      log.push(`${f.name} descongelou!`)
      return true
    }
    log.push(`${f.name} está congelado.`)
    return false
  }
  if (f.status === 'adormecido') {
    if (f.sleepTurns <= 0) {
      f.status = null
      log.push(`${f.name} acordou!`)
      return true
    }
    f.sleepTurns -= 1
    log.push(`${f.name} está a dormir.`)
    return false
  }
  if (f.status === 'paralisado' && rng() < 0.25) {
    log.push(`${f.name} está paralisado e não se mexe!`)
    return false
  }
  return true
}

function useMove(me: Fighter, foe: Fighter, slot: Slot, rng: Rng, log: string[]): void {
  const mv = movesFor(me)[slot]
  if (me.pp[slot] <= 0) {
    // sem usos: faz o básico se ainda houver, senão debate-se
    if (slot !== 0 && me.pp[0] > 0) return useMove(me, foe, 0, rng, log)
    log.push(`${me.name} já não tem forças e debate-se!`)
    hit(foe, Math.max(1, Math.floor(foe.stats.hp / 16)))
    return
  }
  me.pp[slot] -= 1
  log.push(`${me.name} usou ${mv.name}!`)
  if (mv.kind === 'basico' || mv.kind === 'forte') {
    if (rng() * 100 >= mv.accuracy) {
      log.push('Falhou!')
      return
    }
    hit(foe, damageOf(me, foe, mv.power, rng, log))
    const st = STRONG_STATUS[me.element]
    if (mv.kind === 'forte' && st && foe.hp > 0 && foe.status === null && effectiveness(me.element, foe.element) > 0 && rng() < 0.2) {
      foe.status = st
      if (st === 'adormecido') foe.sleepTurns = 1 + Math.floor(rng() * 3)
      log.push(`${foe.name} ficou ${STATUS_NAMES[st]}!`)
    }
    return
  }
  if (mv.kind === 'defesa') {
    me.shieldTurns = me.rank === 4 ? 3 : 2
    log.push(`${me.name} protege-se.`)
    return
  }
  const eff = supportOf(speciesById(me.speciesId)!)
  const up = (f: Fighter, k: StageKey, by: number): void => {
    log.push(bump(f, k, by) ? `${STAGE_NAMES[k]} de ${f.name} ${by > 0 ? 'subiu' : 'desceu'}!` : `${STAGE_NAMES[k]} de ${f.name} não muda mais.`)
  }
  switch (eff) {
    case 'atk-up': up(me, 'atk', 1); break
    case 'spd-up': up(me, 'spd', 1); break
    case 'def-up': up(me, 'def', 1); break
    case 'foe-spd-down': up(foe, 'spd', -1); break
    case 'foe-def-down': up(foe, 'def', -1); break
    case 'foe-atk-def-down': up(foe, 'atk', -1); up(foe, 'def', -1); break
    case 'heal': {
      const n = heal(me, me.stats.hp * (me.rank === 4 ? 0.4 : 0.3))
      log.push(`${me.name} recuperou ${n} de Vida.`)
      break
    }
    case 'cleanse-heal': {
      if (me.status) log.push(`${me.name} livrou-se do estado.`)
      me.status = null
      const n = heal(me, me.stats.hp * 0.15)
      log.push(`${me.name} recuperou ${n} de Vida.`)
      break
    }
    case 'drain': {
      const d = damageOf(me, foe, 20 + 10 * me.rank, rng, log)
      hit(foe, d)
      const n = heal(me, d / 2)
      log.push(`${me.name} sugou ${n} de Vida.`)
      break
    }
  }
}

function endOfTurn(f: Fighter, log: string[]): void {
  if (f.hp > 0 && f.status === 'queimado') {
    hit(f, Math.max(1, Math.floor(f.stats.hp / 16)))
    log.push(`${f.name} sofre com a queimadura.`)
  }
  if (f.shieldTurns > 0) f.shieldTurns -= 1
}

function clone(b: Battle): Battle {
  const cf = (f: Fighter): Fighter => ({ ...f, stats: { ...f.stats }, pp: [...f.pp] as Fighter['pp'], stages: { ...f.stages } })
  return { ...b, a: cf(b.a), b: cf(b.b), log: [] }
}

/** Joga um turno: cada lado escolhe um golpe. Devolve a luta nova (o registo só tem este turno). */
export function playTurn(battle: Battle, slotA: Slot, slotB: Slot, rng: Rng): Battle {
  if (battle.winner) return battle
  const next = clone(battle)
  next.turn += 1
  const { a, b, log } = next
  const sa = effSpeed(a)
  const sb = effSpeed(b)
  const aFirst = sa > sb || (sa === sb && rng() < 0.5)
  const order: ['a' | 'b', Slot][] = aFirst ? [['a', slotA], ['b', slotB]] : [['b', slotB], ['a', slotA]]
  for (const [who, slot] of order) {
    const me = who === 'a' ? a : b
    const foe = who === 'a' ? b : a
    if (me.hp <= 0 || foe.hp <= 0) continue
    if (canAct(me, rng, log)) useMove(me, foe, slot, rng, log)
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

/** Escolha do computador: cura quando está mal, protege-se às vezes, ataca forte quando compensa. */
export function aiChoose(me: Fighter, foe: Fighter, rng: Rng): Slot {
  const eff = supportOf(speciesById(me.speciesId)!)
  const healer = eff === 'heal' || eff === 'cleanse-heal' || eff === 'drain'
  if (healer && me.pp[3] > 0 && me.hp / me.stats.hp < 0.35 && rng() < 0.7) return 3
  if (me.pp[2] > 0 && me.shieldTurns === 0 && rng() < 0.12) return 2
  if (!healer && me.pp[3] > 0 && MAX_PP[3] - me.pp[3] < 2 && rng() < 0.15) return 3
  const e = effectiveness(me.element, foe.element)
  if (me.pp[1] > 0 && e > 0 && (e > 1 || rng() < 0.4)) return 1
  return me.pp[0] > 0 ? 0 : me.pp[1] > 0 ? 1 : 0
}
