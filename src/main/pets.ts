import type { Db } from './db/database'
import * as repo from './db/repo'
import {
  BATTLE_XP_LOSS, BATTLE_XP_PER_DAY, BATTLE_XP_WIN, BREED_COOLDOWN_SEC, BREED_COST, BREED_MIN_LEVEL, EGG_CHOICES, FEED_COST, HOMES,
  MAX_LEVEL, PHASE_NAMES, PetError, bathe, breed, giveWater, cleanNickname, feed, findPet, homesUnlocked, levelOf, moodFactor, moodOf,
  nameOf, offerEggs, parseState, phaseOf, poolOf, randomGenes, receiveFirstEgg, replacePet, setSleeping, tick, xpForLevel,
  type HomeId, type Pet, type PetState
} from '../shared/pets/core'
import {
  LEARN_PHASE, MAX_EQUIPPED, MOVE_KINDS, aiChoose, cleanMoves, knownMoves, makeFighter, moveInfo, moveKindName, movesFor, playTurn, startBattle,
  type Battle, type Fighter, type MoveInfo, type MoveKind, type Slot
} from '../shared/pets/battle'
import { ELEMENT_NAMES } from '../shared/pets/elements'
import { SPECIES, speciesById } from '../shared/pets/species'
import { pick, randInt, type Rng } from '../shared/pets/rng'
import { parseProfileCustom, type ProfileCustom } from '../shared/profileCustom'
import type { FriendPetView, PetBattleView, PetCardView, PetFighterView, PetMoveView, PetOpponent, PetsView, SharedPet } from '../shared/api'

/** Estado dos pets no sync_state (um só JSON) e a luta em curso (só em memória). */
export const PETS_KEY = 'pets'

export interface PetsDeps {
  db: Db
  now(): number
  rng: Rng
  /** XP total do jogador */
  playerXp(): number
  friendPets(): { friendId: string; friendName: string; pet: SharedPet }[]
}

interface Session {
  battle: Battle
  label: string
  rewarded: number | null
  fairLevel: number | null
}

export function loadPets(db: Db): PetState {
  return parseState(repo.getSyncState(db, PETS_KEY))
}

function savePets(db: Db, s: PetState): void {
  repo.setSyncState(db, PETS_KEY, JSON.stringify(s))
}

function dayKey(sec: number): string {
  const d = new Date(sec * 1000)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

function moveView(m: MoveInfo): PetMoveView {
  return {
    kind: m.kind, kindName: moveKindName(m.kind), name: m.name, element: m.element, elementName: ELEMENT_NAMES[m.element],
    power: m.power, accuracy: m.accuracy, priority: m.priority, pp: m.pp, maxPp: m.maxPp, description: m.description
  }
}

export function cardOf(p: Pet, now: number): PetCardView {
  const pet = tick(p, now)
  const sp = speciesById(pet.speciesId)!
  const phase = phaseOf(pet)
  const level = pet.hatched ? levelOf(pet.xp) : 1
  const fighter = phase === 'ovo' ? null : makeFighter({ name: nameOf(pet), speciesId: pet.speciesId, level, phase, genes: pet.genes, rare: pet.rare, moves: pet.moves })
  const known = fighter ? knownMoves(phase) : []
  const readyAt = pet.lastBredAt !== null ? pet.lastBredAt + BREED_COOLDOWN_SEC : null
  return {
    id: pet.id,
    speciesId: sp.id,
    speciesName: sp.name,
    blurb: sp.blurb,
    name: nameOf(pet),
    nickname: pet.nickname,
    element: sp.element,
    elementName: ELEMENT_NAMES[sp.element],
    level,
    phase,
    phaseName: PHASE_NAMES[phase],
    xp: pet.xp,
    xpLevelStart: level <= 1 ? 0 : xpForLevel(level),
    xpNextLevel: level >= MAX_LEVEL ? null : xpForLevel(level + 1),
    rare: pet.rare,
    hatched: pet.hatched,
    needs: { food: Math.round(pet.needs.food), water: Math.round(pet.needs.water), clean: Math.round(pet.needs.clean), energy: Math.round(pet.needs.energy) },
    sleeping: pet.sleeping,
    mood: moodOf(pet.needs),
    home: pet.home,
    stats: fighter ? { ...fighter.stats } : { hp: 0, atk: 0, def: 0, spd: 0 },
    genes: { ...pet.genes },
    moves: fighter ? movesFor(fighter).map(moveView) : [],
    learnset: fighter
      ? MOVE_KINDS.map((k) => ({
          ...moveView(moveInfo(fighter, k)),
          learned: known.includes(k),
          equipped: fighter.moves.includes(k),
          learnPhaseName: PHASE_NAMES[LEARN_PHASE[k]]
        }))
      : [],
    wins: pet.wins,
    losses: pet.losses,
    breedReadyAt: readyAt !== null && readyAt > now ? readyAt : null
  }
}

/** O pet ativo para o perfil partilhado (só quando já chocou). */
/** A personalização do perfil; quem já tinha começado o pet antes de ele ser opcional continua a vê-lo. */
export function profileCustomOf(db: Db): ProfileCustom {
  const s = loadPets(db)
  return parseProfileCustom(repo.getSyncState(db, 'profile_custom'), { pet: s.pets.length > 0 || s.resetFromV1 === true })
}

/** O pet só se partilha com os amigos se o jogador tiver o Companheiro ligado no perfil. */
export function sharedPetOf(db: Db): SharedPet | null {
  if (profileCustomOf(db).hidden.includes('pet')) return null
  const s = loadPets(db)
  const p = s.pets.find((x) => x.id === s.activeId)
  if (!p || !p.hatched) return null
  const phase = phaseOf(p)
  if (phase === 'ovo') return null
  return { speciesId: p.speciesId, nickname: p.nickname, level: levelOf(p.xp), phase, genes: { ...p.genes }, rare: p.rare, moves: cleanMoves(p.moves, phase) }
}

function fighterView(f: Fighter, phase: PetFighterView['phase']): PetFighterView {
  return {
    name: f.name, speciesId: f.speciesId, element: f.element, level: f.level, phase,
    hp: f.hp, maxHp: f.stats.hp, status: f.status, counter: f.counter > 0, stages: { ...f.stages }, rare: f.rare
  }
}

const RANK_PHASE = ['cria', 'cria', 'jovem', 'adulto', 'lenda'] as const

export function createPets(deps: PetsDeps) {
  const { db } = deps
  let session: Session | null = null

  const now = (): number => deps.now()
  const load = (): PetState => loadPets(db)

  function battleView(): PetBattleView | null {
    if (!session) return null
    const b = session.battle
    return {
      you: fighterView(b.a, RANK_PHASE[b.a.rank]),
      foe: fighterView(b.b, RANK_PHASE[b.b.rank]),
      opponentLabel: session.label,
      moves: movesFor(b.a).map(moveView),
      log: b.log,
      turn: b.turn,
      winner: b.winner === null ? null : b.winner === 'a' ? 'you' : 'foe',
      xpGained: session.rewarded,
      fairLevel: session.fairLevel
    }
  }

  function friendList(): FriendPetView[] {
    return deps.friendPets().flatMap((f) => {
      const sp = speciesById(f.pet.speciesId)
      return sp ? [{ ...f, speciesName: sp.name, element: sp.element }] : []
    })
  }

  function view(): PetsView {
    let s = load()
    if (s.pets.length === 0 && !s.eggOffer) {
      // os ovos à escolha sorteiam-se uma vez e ficam guardados, para não mudarem ao reabrir
      s = offerEggs(s, deps.rng)
      savePets(db, s)
    }
    const t = now()
    const pets = s.pets.map((p) => cardOf(p, t))
    const maxLevel = pets.reduce((m, p) => Math.max(m, p.hatched ? p.level : 0), 0)
    const open = new Set(homesUnlocked(maxLevel))
    const today = dayKey(t)
    const used = s.battleDay === today ? s.battleCount : 0
    return {
      started: s.pets.length > 0,
      eggChoices: s.pets.length > 0 ? 0 : EGG_CHOICES,
      pool: poolOf(s, deps.playerXp()),
      feedCost: FEED_COST,
      breedCost: BREED_COST,
      breedMinLevel: BREED_MIN_LEVEL,
      active: pets.find((p) => p.id === s.activeId) ?? null,
      pets,
      homes: HOMES.map((h) => ({ id: h.id, name: h.name, level: h.level, unlocked: open.has(h.id) })),
      battlesWithXpLeft: Math.max(0, BATTLE_XP_PER_DAY - used),
      friends: friendList(),
      battle: battleView()
    }
  }

  function update(fn: (s: PetState) => PetState): PetsView {
    savePets(db, fn(load()))
    return view()
  }

  function requirePet(s: PetState, id: unknown): Pet {
    if (typeof id !== 'string') throw new PetError('Pet inválido.')
    return findPet(s, id)
  }

  /** um pet aleatório perto do nível do teu, para treinar */
  function trainingFoe(level: number, rng: Rng): Fighter {
    const sp = pick(rng, SPECIES)
    const lv = Math.max(1, Math.min(MAX_LEVEL, level + randInt(rng, -2, 1)))
    const phase = lv >= 40 ? 'lenda' : lv >= 25 ? 'adulto' : lv >= 10 ? 'jovem' : 'cria'
    return makeFighter({ name: `${sp.name} selvagem`, speciesId: sp.id, level: lv, phase, genes: randomGenes(rng), rare: false })
  }

  return {
    view,

    receiveEgg(choice: unknown = undefined): PetsView {
      if (choice !== undefined && typeof choice !== 'number') throw new PetError('Esse ovo não existe.')
      return update((s) => receiveFirstEgg(s, deps.playerXp(), now(), deps.rng, choice))
    },

    feed(id: unknown, all: unknown = false): PetsView {
      return update((s) => feed(s, requirePet(s, id).id, deps.playerXp(), now(), all === true ? Infinity : 1))
    },

    bathe(id: unknown): PetsView {
      return update((s) => bathe(s, requirePet(s, id).id, now()))
    },

    water(id: unknown): PetsView {
      return update((s) => giveWater(s, requirePet(s, id).id, now()))
    },

    sleep(id: unknown, sleeping: unknown): PetsView {
      if (typeof sleeping !== 'boolean') throw new PetError('Valor inválido.')
      return update((s) => setSleeping(s, requirePet(s, id).id, sleeping, now()))
    },

    setActive(id: unknown): PetsView {
      if (session && !session.battle.winner) throw new PetError('Acaba a luta primeiro.')
      return update((s) => ({ ...s, activeId: requirePet(s, id).id }))
    },

    setHome(id: unknown, home: unknown): PetsView {
      return update((s) => {
        const p = requirePet(s, id)
        const maxLevel = s.pets.reduce((m, x) => Math.max(m, x.hatched ? levelOf(x.xp) : 0), 0)
        if (typeof home !== 'string' || !homesUnlocked(maxLevel).includes(home as HomeId)) throw new PetError('Casinha ainda fechada.')
        return replacePet(s, { ...tick(p, now()), home: home as HomeId })
      })
    },

    rename(id: unknown, name: unknown): PetsView {
      return update((s) => replacePet(s, { ...requirePet(s, id), nickname: cleanNickname(name) }))
    },

    setMoves(id: unknown, moves: unknown): PetsView {
      return update((s) => {
        const p = requirePet(s, id)
        if (!p.hatched) throw new PetError('Os golpes aparecem quando o ovo chocar.')
        const known = knownMoves(phaseOf(p))
        if (!Array.isArray(moves) || moves.length < 1 || moves.length > MAX_EQUIPPED) throw new PetError(`Escolhe de 1 a ${MAX_EQUIPPED} golpes.`)
        if (moves.some((k) => !known.includes(k as MoveKind)) || new Set(moves).size !== moves.length) throw new PetError('Esse golpe ainda não foi aprendido.')
        const picked = MOVE_KINDS.filter((k) => moves.includes(k))
        return replacePet(s, { ...p, moves: picked })
      })
    },

    breed(a: unknown, b: unknown): PetsView {
      return update((s) => breed(s, requirePet(s, a).id, requirePet(s, b).id, deps.playerXp(), now(), deps.rng))
    },

    startBattle(opponent: PetOpponent): PetBattleView {
      const s = load()
      const mine = s.pets.find((p) => p.id === s.activeId)
      if (!mine || !mine.hatched) throw new PetError('Precisas de um pet já nascido para lutar.')
      const p = tick(mine, now())
      if (p.sleeping) throw new PetError('O teu pet está a dormir.')
      const phase = phaseOf(p)
      if (phase === 'ovo') throw new PetError('Precisas de um pet já nascido para lutar.')
      const level = levelOf(p.xp)
      const yours = (lv: number): Fighter =>
        makeFighter({ name: nameOf(p), speciesId: p.speciesId, level: lv, phase, genes: p.genes, rare: p.rare, moves: p.moves, mood: moodFactor(p.needs) })
      let you: Fighter
      let foe: Fighter
      let label: string
      let fairLevel: number | null = null
      if (opponent && typeof opponent === 'object' && opponent.kind === 'amigo') {
        const f = friendList().find((x) => x.friendId === opponent.friendId)
        if (!f) throw new PetError('Esse amigo ainda não tem pet partilhado.')
        // luta justa: os dois ao nível do mais alto; a fase (golpes e ranks) é a de cada um
        fairLevel = Math.max(level, f.pet.level)
        you = yours(fairLevel)
        foe = makeFighter({
          name: f.pet.nickname || f.speciesName, speciesId: f.pet.speciesId, level: fairLevel, phase: f.pet.phase, genes: f.pet.genes, rare: f.pet.rare,
          moves: cleanMoves(f.pet.moves, f.pet.phase)
        })
        label = `${foe.name} de ${f.friendName}`
      } else {
        you = yours(level)
        foe = trainingFoe(level, deps.rng)
        label = 'Treino'
      }
      session = { battle: startBattle(you, foe), label, rewarded: null, fairLevel }
      return battleView()!
    },

    move(slot: unknown): PetBattleView {
      if (!session) throw new PetError('Não há nenhuma luta.')
      if (session.battle.winner) return battleView()!
      if (slot !== 0 && slot !== 1 && slot !== 2 && slot !== 3) throw new PetError('Golpe inválido.')
      const b = session.battle
      session.battle = playTurn(b, slot as Slot, aiChoose(b.b, b.a, deps.rng), deps.rng)
      if (session.battle.winner && session.rewarded === null) {
        const won = session.battle.winner === 'a'
        const t = now()
        const s = load()
        const today = dayKey(t)
        const used = s.battleDay === today ? s.battleCount : 0
        const gain = used < BATTLE_XP_PER_DAY ? (won ? BATTLE_XP_WIN : BATTLE_XP_LOSS) : 0
        session.rewarded = gain
        const mine = s.pets.find((p) => p.id === s.activeId)
        if (mine) {
          const p = { ...tick(mine, t), xp: mine.xp + gain, wins: mine.wins + (won ? 1 : 0), losses: mine.losses + (won ? 0 : 1) }
          savePets(db, { ...replacePet(s, p), battleDay: today, battleCount: used + 1 })
        }
      }
      return battleView()!
    },

    leaveBattle(): PetsView {
      session = null
      return view()
    }
  }
}

export type PetsService = ReturnType<typeof createPets>
