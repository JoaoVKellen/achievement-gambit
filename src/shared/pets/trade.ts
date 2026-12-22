/**
 * Trocas de pets com amigos: o lado da app (o estado guardado e as regras).
 *
 * Quem propõe põe o pet de parte ("em troca") e publica a proposta. O amigo aceita escolhendo um pet
 * seu, que também fica de parte até o servidor confirmar a resposta; aí recebe o pet proposto. Quem
 * propôs lê a resposta e recebe o pet do amigo. Cancelar tira a proposta do servidor, mas o pet só
 * volta passados 2 minutos sem resposta: se o amigo tiver aceitado mesmo antes, a troca conta.
 */
import type { TradeAck, TradeAnswer, TradePet, TradeProposal, TradePull } from '../petTrade'
import { TRADE_LIMITS } from '../petTrade'
import type { MoveKind } from './battle'
import { MOVE_KINDS } from './battle'
import { HOMES, PetError, homesUnlocked, levelOf, nameOf, type HomeId, type Pet, type PetState } from './core'
import { speciesById } from './species'

export interface OutTrade {
  id: string
  /** ID do Discord do amigo */
  to: string
  toName: string
  /** o pet proposto, de parte enquanto a troca está aberta */
  pet: Pet
  at: number
  /** quando se pediu para cancelar */
  cancelAt: number | null
  /**
   * quando o servidor ficou sem a proposta: o pet só volta 2 min depois disto, sem resposta.
   * Contar só a partir do pedido deixava o pet voltar com a proposta ainda no servidor (sem rede).
   */
  cancelPushedAt?: number | null
}

export interface MyAnswer {
  id: string
  from: string
  fromName: string
  accept: boolean
  /** o pet que dou em troca, como viaja */
  pet: TradePet | null
  /** o meu pet, de parte até o servidor guardar a resposta */
  escrow: Pet | null
  /** o pet que o amigo propôs (chega quando a resposta fica guardada) */
  received: TradePet | null
  at: number
  /** a resposta já ficou guardada no servidor */
  sent: boolean
}

export interface PetTrades {
  out: OutTrade[]
  answers: MyAnswer[]
  /** as últimas trocas acabadas, para mostrar no painel */
  log: { at: number; text: string }[]
  /** respostas dos amigos que já li: anunciam-se para eles as poderem tirar do servidor */
  acks: { id: string; to: string; at: number }[]
}

export type IncomingTrade = TradePull['recebidas'][number]

export const MAX_OPEN_TRADES = TRADE_LIMITS.proposals
/** uma proposta sem resposta numa semana cancela-se sozinha */
export const TRADE_EXPIRE_SEC = 7 * 86400
/** depois de cancelar, quanto tempo se espera por uma resposta que já vinha a caminho */
export const CANCEL_SETTLE_SEC = 120
/**
 * Uma resposta guardada sai do servidor quando a proposta desaparece e passaram 10 min; se for
 * "aceite", só quando quem propôs anunciar que a leu. Sem isso, quem propôs e cancelou podia
 * voltar depois de a resposta sair e ficar com o pet de volta (pet duplicado).
 */
export const ANSWER_KEEP_SEC = 600
/** o servidor apaga tudo ao fim de 30 dias: uma resposta aceite sem confirmação sai um dia antes */
export const ACCEPT_KEEP_MAX_SEC = 29 * 86400
const LOG_SIZE = 5

export function tradesOf(state: PetState): PetTrades {
  const t = state.trades
  return t ? { out: t.out ?? [], answers: t.answers ?? [], log: t.log ?? [], acks: t.acks ?? [] } : { out: [], answers: [], log: [], acks: [] }
}

function withTrades(state: PetState, t: PetTrades): PetState {
  return { ...state, trades: { ...t, log: t.log.slice(-LOG_SIZE) } }
}

/** Quantos pets são meus, contando os que estão de parte numa troca. */
export function ownedCount(state: PetState): number {
  const t = tradesOf(state)
  return state.pets.length + t.out.length + t.answers.filter((a) => a.escrow).length
}

export function toTradePet(p: Pet): TradePet {
  return {
    speciesId: p.speciesId, nickname: p.nickname, xp: p.xp, genes: { ...p.genes }, rare: p.rare, hatched: p.hatched,
    moves: p.moves ? [...p.moves] : null, wins: p.wins, losses: p.losses, bornAt: p.bornAt, home: p.home
  }
}

/** Um pet que chega de um amigo: nome, nível, golpes e genes vêm com ele; as barras chegam cheias. */
export function petFromTrade(tp: TradePet, id: string, now: number): Pet | null {
  if (!speciesById(tp.speciesId)) return null
  const moves = tp.moves ? (tp.moves.filter((m) => (MOVE_KINDS as readonly string[]).includes(m)) as MoveKind[]) : []
  const home = (HOMES.some((h) => h.id === tp.home) && homesUnlocked(levelOf(tp.xp)).includes(tp.home as HomeId) ? tp.home : 'ninho') as HomeId
  return {
    id,
    speciesId: tp.speciesId,
    nickname: tp.nickname,
    xp: tp.xp,
    genes: { ...tp.genes },
    rare: tp.rare,
    bornAt: tp.bornAt,
    hatched: tp.hatched,
    needs: { food: 100, water: 100, clean: 100, energy: 100 },
    sleeping: false,
    tickAt: now,
    home,
    lastBredAt: null,
    wins: tp.wins,
    losses: tp.losses,
    moves: moves.length > 0 ? moves : null
  }
}

export function fromTradePet(state: PetState, tp: TradePet, now: number): { state: PetState; pet: Pet } | null {
  const pet = petFromTrade(tp, `p${state.nextId}`, now)
  if (!pet) return null
  return { state: { ...state, nextId: state.nextId + 1, pets: [...state.pets, pet] }, pet }
}

/** um pet de parte volta à coleção como estava (as barras não desceram enquanto esteve fora) */
function giveBack(state: PetState, pet: Pet, now: number): PetState {
  return { ...state, pets: [...state.pets, { ...pet, tickAt: now }] }
}

function takeAway(state: PetState, petId: string): { state: PetState; pet: Pet } {
  const pet = state.pets.find((p) => p.id === petId)
  if (!pet) throw new PetError('Pet não encontrado.')
  if (state.activeId === petId) throw new PetError('Este é o teu pet ativo: escolhe outro como ativo antes de o trocar.')
  return { state: { ...state, pets: state.pets.filter((p) => p.id !== petId) }, pet }
}

const tradeName = (p: Pick<TradePet, 'nickname' | 'speciesId' | 'hatched'>): string => (p.hatched ? nameOf(p) : 'um ovo')

export function proposeTrade(state: PetState, petId: string, to: string, toName: string, id: string, now: number): PetState {
  const t = tradesOf(state)
  if (t.out.filter((o) => o.cancelAt === null).length >= MAX_OPEN_TRADES) throw new PetError(`Já tens ${MAX_OPEN_TRADES} trocas à espera de resposta.`)
  if (t.out.some((o) => o.id === id)) throw new PetError('Esta troca já existe.')
  const taken = takeAway(state, petId)
  return withTrades(taken.state, { ...t, out: [...t.out, { id, to, toName, pet: taken.pet, at: now, cancelAt: null, cancelPushedAt: null }] })
}

/** Pede para cancelar: a proposta sai do servidor e o pet volta quando não houver resposta a caminho. */
export function cancelTrade(state: PetState, id: string, now: number): PetState {
  const t = tradesOf(state)
  const o = t.out.find((x) => x.id === id)
  if (!o) throw new PetError('Troca não encontrada.')
  if (o.cancelAt !== null) return state
  return withTrades(state, { ...t, out: t.out.map((x) => (x.id === id ? { ...x, cancelAt: now } : x)) })
}

/** Responde a uma proposta; ao aceitar, o pet dado fica de parte até a resposta ficar guardada. */
export function answerTrade(state: PetState, incoming: IncomingTrade, accept: boolean, givePetId: string | null, now: number): PetState {
  const t = tradesOf(state)
  if (t.answers.some((a) => a.id === incoming.id)) throw new PetError('Já respondeste a esta troca.')
  if (!accept) {
    const a: MyAnswer = { id: incoming.id, from: incoming.de, fromName: incoming.deNome, accept: false, pet: null, escrow: null, received: null, at: now, sent: false }
    return withTrades(state, { ...t, answers: [...t.answers, a] })
  }
  if (!givePetId) throw new PetError('Escolhe o pet que dás em troca.')
  if (!speciesById(incoming.pet.speciesId)) throw new PetError('Este pet ainda não existe na tua versão: atualiza a app.')
  if (t.answers.length >= TRADE_LIMITS.answers) throw new PetError('Tens respostas demais à espera: tenta daqui a uns minutos.')
  const taken = takeAway(state, givePetId)
  const a: MyAnswer = {
    id: incoming.id, from: incoming.de, fromName: incoming.deNome, accept: true, pet: toTradePet(taken.pet), escrow: taken.pet,
    received: incoming.pet, at: now, sent: false
  }
  return withTrades(taken.state, { ...t, answers: [...t.answers, a] })
}

/** O servidor guardou estas respostas: as aceites trazem o pet do amigo e o meu segue para ele. */
export function markAnswersSent(state: PetState, ids: string[], now: number): PetState {
  let s = state
  const t = tradesOf(state)
  const log = [...t.log]
  const answers = t.answers.map((a) => {
    if (a.sent || !ids.includes(a.id)) return a
    if (a.accept && a.received) {
      const got = fromTradePet(s, a.received, now)
      if (got) {
        s = got.state
        log.push({ at: now, text: `Trocaste ${a.pet ? tradeName(a.pet) : 'um pet'} por ${tradeName(a.received)} com ${a.fromName}.` })
      }
    }
    return { ...a, sent: true, escrow: null }
  })
  return withTrades(s, { ...t, answers, log })
}

/** A proposta já não existia (cancelada ou expirada): o meu pet volta e a resposta sai. */
export function rejectAnswer(state: PetState, id: string, now: number): PetState {
  const t = tradesOf(state)
  const a = t.answers.find((x) => x.id === id)
  if (!a) return state
  const s = a.escrow ? giveBack(state, a.escrow, now) : state
  return withTrades(s, { ...t, answers: t.answers.filter((x) => x.id !== id), log: [...t.log, { at: now, text: `A troca com ${a.fromName} já tinha acabado.` }] })
}

/** O servidor recusou a proposta (o amigo saiu da lista de amigos): o pet volta. */
export function dropProposal(state: PetState, id: string, now: number): PetState {
  const t = tradesOf(state)
  const o = t.out.find((x) => x.id === id)
  if (!o) return state
  return withTrades(giveBack(state, o.pet, now), { ...t, out: t.out.filter((x) => x.id !== id) })
}

/** O servidor já ficou sem estas propostas canceladas: conta-se daqui o tempo para o pet voltar. */
export function markCancelsPushed(state: PetState, ids: string[], now: number): PetState {
  const t = tradesOf(state)
  if (!t.out.some((o) => ids.includes(o.id) && o.cancelAt !== null && !o.cancelPushedAt)) return state
  return withTrades(state, { ...t, out: t.out.map((o) => (ids.includes(o.id) && o.cancelAt !== null && !o.cancelPushedAt ? { ...o, cancelPushedAt: now } : o)) })
}

/**
 * Lê o que veio do servidor: respostas às minhas propostas (fecham-nas), cancelamentos que já
 * assentaram, propostas antigas que expiram e respostas minhas que já não fazem falta.
 */
export function applyPull(state: PetState, pull: TradePull, now: number): { state: PetState; changed: boolean } {
  let s = state
  const t = tradesOf(state)
  const log = [...t.log]
  const out: OutTrade[] = []
  const acks = [...t.acks]
  let changed = false
  for (const o of t.out) {
    const ans = pull.respostas.find((r) => r.id === o.id && r.de === o.to)
    // resposta aplicada: anuncia-se que foi lida, para o amigo a poder tirar do servidor.
    // Só depois de aplicada: uma aceite com um pet que esta versão não conhece fica à espera.
    const ack = (): void => {
      if (!acks.some((a) => a.id === o.id)) acks.push({ id: o.id, to: o.to, at: now })
    }
    if (ans?.resposta === 'aceite' && ans.pet) {
      const got = fromTradePet(s, ans.pet, now)
      if (!got) {
        // espécie que esta versão não conhece: fica à espera de uma atualização
        out.push(o)
        continue
      }
      s = got.state
      ack()
      log.push({ at: now, text: `${o.toName} aceitou: trocaste ${tradeName(o.pet)} por ${tradeName(ans.pet)}.` })
      changed = true
      continue
    }
    if (ans?.resposta === 'recusada') {
      ack()
      s = giveBack(s, o.pet, now)
      log.push({ at: now, text: `${o.toName} recusou a troca: ${tradeName(o.pet)} voltou.` })
      changed = true
      continue
    }
    if (o.cancelAt !== null && o.cancelPushedAt && now - o.cancelPushedAt >= CANCEL_SETTLE_SEC) {
      s = giveBack(s, o.pet, now)
      changed = true
      continue
    }
    if (o.cancelAt === null && now - o.at >= TRADE_EXPIRE_SEC) {
      out.push({ ...o, cancelAt: now, cancelPushedAt: null })
      changed = true
      continue
    }
    out.push(o)
  }
  // as minhas respostas saem quando a proposta já não está no servidor; as aceites, só quando
  // quem propôs anunciar que as leu (ou ao fim de 29 dias, antes de o servidor as apagar)
  const open = new Set(pull.recebidas.map((r) => r.id))
  const read = new Set(pull.lidas.map((l) => `${l.de}:${l.id}`))
  const answers = t.answers.filter((a) => {
    if (!a.sent || open.has(a.id) || now - a.at < ANSWER_KEEP_SEC) return true
    return a.accept && !read.has(`${a.from}:${a.id}`) && now - a.at < ACCEPT_KEEP_MAX_SEC
  })
  if (answers.length !== t.answers.length) changed = true
  // o anúncio de "li" sai quando a resposta do amigo já saiu do servidor
  const answered = new Set(pull.respostas.map((r) => `${r.de}:${r.id}`))
  const keptAcks = acks.filter((a) => (answered.has(`${a.to}:${a.id}`) || now - a.at < ANSWER_KEEP_SEC) && now - a.at < ACCEPT_KEEP_MAX_SEC)
  if (keptAcks.length !== t.acks.length) changed = true
  return { state: changed ? withTrades(s, { out, answers, log, acks: keptAcks }) : state, changed }
}

/** As respostas dos amigos que já li, como seguem para o servidor. */
export function acksWire(state: PetState): TradeAck[] {
  return tradesOf(state).acks.slice(-TRADE_LIMITS.acks).map((a) => ({ id: a.id, para: a.to }))
}

/** As minhas propostas abertas, como seguem para o servidor (as que estão a cancelar já não vão). */
export function proposalsWire(state: PetState): TradeProposal[] {
  return tradesOf(state)
    .out.filter((o) => o.cancelAt === null)
    .map((o) => ({ id: o.id, para: o.to, pet: toTradePet(o.pet), em: o.at }))
}

export function answersWire(state: PetState): TradeAnswer[] {
  return tradesOf(state).answers.map((a) => ({ id: a.id, para: a.from, resposta: a.accept ? 'aceite' : 'recusada', pet: a.accept ? a.pet : null, em: a.at }))
}

/** Propostas recebidas a que ainda não respondi. */
export function openIncoming(state: PetState, recebidas: IncomingTrade[]): IncomingTrade[] {
  const answered = new Set(tradesOf(state).answers.map((a) => a.id))
  return recebidas.filter((r) => !answered.has(r.id))
}
