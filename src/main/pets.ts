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
import {
  acksWire, answerTrade, answersWire, applyPull, cancelTrade, dropProposal, markAnswersSent, markCancelsPushed, openIncoming, petFromTrade, proposalsWire, proposeTrade,
  rejectAnswer, tradesOf, type IncomingTrade
} from '../shared/pets/trade'
import type { TradeAck, TradeAnswer, TradePull, TradeProposal } from '../shared/petTrade'
import type { FriendPetView, PetBattleView, PetCardView, PetFighterView, PetMoveView, PetOpponent, PetTradesView, PetsView, SharedPet } from '../shared/api'

/** Estado dos pets no sync_state (um só JSON) e a luta em curso (só em memória). */
export const PETS_KEY = 'pets'

export interface PetsDeps {
  db: Db
  now(): number
  rng: Rng
  /** XP total do jogador */
  playerXp(): number
  friendPets(): { friendId: string; friendName: string; pet: SharedPet }[]
  /** ligação para as trocas com amigos; null sem Discord ligado ou sem servidor de perfis */
  tradeLink?(): TradeLink | null
  /** uma troca mudou sem o ecrã pedir (proposta nova, troca feita): o ecrã volta a ler */
  changed?(): void
  /** id novo para uma troca */
  newTradeId?(): string
}

/** O que as trocas precisam do Discord e do servidor de perfis. */
export interface TradeLink {
  token: string
  /** amigos que podem ter propostas ou respostas para mim (os que têm o Gambit) */
  friendIds: string[]
  server: {
    getTrades(token: string, ids: string[]): Promise<TradePull | null>
    putProposals(token: string, list: TradeProposal[], acks?: TradeAck[]): Promise<TradePutResultLike>
    putAnswers(token: string, list: TradeAnswer[]): Promise<TradePutResultLike>
  }
}

type TradePutResultLike = { ok: true } | { ok: false; error: string; id?: string }

/** de quanto em quanto tempo o ecrã aberto volta a perguntar pelas trocas (segundos) */
export const TRADE_SYNC_SEC = 120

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

/** A personalização do perfil; quem já tinha começado o pet antes de ele ser opcional continua a vê-lo. */
export function profileCustomOf(db: Db): ProfileCustom {
  const s = loadPets(db)
  return parseProfileCustom(repo.getSyncState(db, 'profile_custom'), { pet: s.pets.length > 0 || s.resetFromV1 === true })
}

/**
 * O pet ativo para o perfil partilhado (só quando já chocou).
 * Só se partilha com os amigos se o jogador tiver o Companheiro ligado no perfil.
 */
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
      battle: battleView(),
      trades: tradesView(s, t)
    }
  }

  // ---------- trocas com amigos ----------

  /** propostas recebidas na última leitura do servidor */
  let incoming: IncomingTrade[] = []
  let lastSync = 0
  let syncing: Promise<string | null> | null = null
  let pushedProposals = ''
  let pushedAnswers = ''

  function tradesView(s: PetState, t: number): PetTradesView {
    const tr = tradesOf(s)
    const link = deps.tradeLink?.() ?? null
    // o ecrã aberto pergunta pelas trocas de 2 em 2 minutos, sem esperar pela resposta
    if (link && t - lastSync >= TRADE_SYNC_SEC && !syncing) void syncTrades().catch(() => undefined)
    return {
      available: !!link,
      incoming: openIncoming(s, incoming).flatMap((r) => {
        const pet = petFromTrade(r.pet, `troca-${r.id}`, t)
        return pet ? [{ id: r.id, fromName: r.deNome, pet: cardOf(pet, t), at: r.em }] : []
      }),
      outgoing: tr.out.map((o) => ({ id: o.id, toName: o.toName, pet: cardOf(o.pet, t), cancelling: o.cancelAt !== null, at: o.at })),
      pending: tr.answers.filter((a) => !a.sent).map((a) => ({ id: a.id, fromName: a.fromName })),
      log: [...tr.log].reverse()
    }
  }

  function syncTrades(): Promise<string | null> {
    if (!syncing) syncing = doSync().finally(() => { syncing = null })
    return syncing
  }

  /** depois de uma ação: espera pela leitura em curso e faz outra, para a ação seguir já */
  async function syncAfterAction(): Promise<string | null> {
    if (syncing) await syncing.catch(() => null)
    return syncTrades()
  }

  /**
   * Guarda as respostas e as propostas no servidor e lê o que os amigos mandaram.
   * Devolve uma mensagem para mostrar quando uma resposta minha já não serviu.
   */
  async function doSync(): Promise<string | null> {
    const link = deps.tradeLink?.() ?? null
    if (!link) return null
    let notify = false
    let message: string | null = null
    /** ok: tudo guardado; outra: uma resposta ou proposta saiu, tenta-se o resto; falhou: sem rede */
    const push = async (): Promise<'ok' | 'outra' | 'falhou'> => {
      // 1) respostas: as que estão por guardar ficam guardadas e trazem o pet do amigo
      const answers = answersWire(load())
      const unsent = tradesOf(load()).answers.filter((a) => !a.sent).map((a) => a.id)
      const aJson = JSON.stringify(answers)
      if (unsent.length > 0 || aJson !== pushedAnswers) {
        const r = await link.server.putAnswers(link.token, answers)
        if (r.ok) {
          pushedAnswers = aJson
          if (unsent.length > 0) {
            savePets(db, markAnswersSent(load(), unsent, now()))
            notify = true
          }
        } else if (r.error === 'troca-acabou' && r.id) {
          const a = tradesOf(load()).answers.find((x) => x.id === r.id)
          savePets(db, rejectAnswer(load(), r.id, now()))
          message = `A troca com ${a?.fromName ?? 'o teu amigo'} já tinha sido cancelada.`
          notify = true
          return 'outra'
        } else return 'falhou'
      }
      // 2) propostas abertas (as que estão a cancelar saem daqui) e as respostas que já li
      const st = load()
      const proposals = proposalsWire(st)
      const acks = acksWire(st)
      const cancelling = tradesOf(st).out.filter((o) => o.cancelAt !== null && !o.cancelPushedAt).map((o) => o.id)
      const pJson = JSON.stringify([proposals, acks])
      if (pJson !== pushedProposals || cancelling.length > 0) {
        const r = await link.server.putProposals(link.token, proposals, acks)
        if (r.ok) {
          pushedProposals = pJson
          // o servidor já não tem estas propostas: o tempo para o pet voltar conta daqui
          if (cancelling.length > 0) savePets(db, markCancelsPushed(load(), cancelling, now()))
        } else if (r.error === 'nao-amigo' && r.id) {
          savePets(db, dropProposal(load(), r.id, now()))
          message = 'Essa pessoa já não está na tua lista de amigos do Discord.'
          notify = true
          return 'outra'
        } else return 'falhou'
      }
      return 'ok'
    }
    try {
      // uma resposta recusada pelo servidor sai e tenta-se outra vez com o resto
      let r = await push()
      for (let i = 0; i < 3 && r === 'outra'; i++) r = await push()
      if (r !== 'ok') return message
      const t = tradesOf(load())
      const ids = [...new Set([...link.friendIds, ...t.out.map((o) => o.to), ...t.answers.map((a) => a.from)])]
      const pull = await link.server.getTrades(link.token, ids)
      if (!pull) return message
      lastSync = now()
      const res = applyPull(load(), pull, now())
      if (res.changed) {
        savePets(db, res.state)
        notify = true
        await push()
      }
      const before = incoming.map((r) => r.id).join()
      incoming = pull.recebidas
      if (incoming.map((r) => r.id).join() !== before) notify = true
      return message
    } finally {
      if (notify) deps.changed?.()
    }
  }

  function tradeFriend(friendId: unknown): FriendPetView {
    const f = typeof friendId === 'string' ? friendList().find((x) => x.friendId === friendId) : undefined
    if (!f) throw new PetError('Esse amigo não tem um pet partilhado no Gambit.')
    return f
  }

  function requireLink(): TradeLink {
    const link = deps.tradeLink?.() ?? null
    if (!link) throw new PetError('Liga o Discord em Definições para trocar pets com amigos.')
    return link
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

    async proposeTrade(petId: unknown, friendId: unknown): Promise<PetsView> {
      requireLink()
      const f = tradeFriend(friendId)
      if (typeof petId !== 'string') throw new PetError('Pet inválido.')
      const id = deps.newTradeId?.() ?? `t${now().toString(36)}${Math.floor(deps.rng() * 1e9).toString(36)}`
      savePets(db, proposeTrade(load(), petId, f.friendId, f.friendName, id, now()))
      const msg = await syncAfterAction()
      if (msg) throw new PetError(msg)
      return view()
    },

    async answerTrade(tradeId: unknown, accept: unknown, petId: unknown = undefined): Promise<PetsView> {
      requireLink()
      const inc = incoming.find((r) => r.id === tradeId)
      if (!inc) throw new PetError('Esta troca já não está disponível.')
      if (typeof accept !== 'boolean') throw new PetError('Resposta inválida.')
      if (accept && typeof petId !== 'string') throw new PetError('Escolhe o pet que dás em troca.')
      savePets(db, answerTrade(load(), inc, accept, accept ? (petId as string) : null, now()))
      const msg = await syncAfterAction()
      if (msg) throw new PetError(msg)
      return view()
    },

    async cancelTrade(tradeId: unknown): Promise<PetsView> {
      if (typeof tradeId !== 'string') throw new PetError('Troca inválida.')
      savePets(db, cancelTrade(load(), tradeId, now()))
      await syncAfterAction()
      return view()
    },

    /** pergunta já pelas trocas (o ecrã abriu o separador) */
    async syncTrades(): Promise<PetsView> {
      await syncTrades()
      return view()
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
