/**
 * Trocas de pets entre amigos: o formato que passa pelo servidor de perfis (server/worker.ts).
 *
 * Quem propõe guarda as suas propostas (uma lista só dele) e quem responde guarda as suas respostas
 * (outra lista só dele): cada chave do servidor tem um único dono, por isso duas pessoas nunca
 * escrevem na mesma chave ao mesmo tempo. Este ficheiro não depende de mais nada da app, para o
 * servidor o poder usar tal como está.
 */

/** O pet como viaja numa troca: leva o nível (XP), os golpes, os genes e o nome. */
export interface TradePet {
  speciesId: string
  nickname: string | null
  xp: number
  genes: { hp: number; atk: number; def: number; spd: number }
  rare: boolean
  hatched: boolean
  moves: string[] | null
  wins: number
  losses: number
  bornAt: number
  home: string
}

/** Uma proposta: "dou-te este pet em troca de um teu". */
export interface TradeProposal {
  id: string
  /** ID do Discord de quem recebe a proposta */
  para: string
  pet: TradePet
  /** segundos */
  em: number
}

/** A resposta a uma proposta; quem aceita manda o pet que dá em troca. */
export interface TradeAnswer {
  id: string
  /** ID do Discord de quem fez a proposta */
  para: string
  resposta: 'aceite' | 'recusada'
  pet: TradePet | null
  em: number
}

/** "Já li a tua resposta a esta proposta": quem respondeu pode tirá-la do servidor. */
export interface TradeAck {
  id: string
  /** ID do Discord de quem respondeu */
  para: string
}

/** O que o servidor devolve a quem pergunta pelas trocas. */
export interface TradePull {
  /** propostas que os amigos me fizeram */
  recebidas: (TradeProposal & { de: string; deNome: string })[]
  /** respostas dos amigos às minhas propostas */
  respostas: (TradeAnswer & { de: string })[]
  /** respostas minhas que os amigos já leram (de versões antigas pode não vir) */
  lidas: (TradeAck & { de: string })[]
}

export const TRADE_LIMITS = {
  /** propostas abertas de cada pessoa */
  proposals: 5,
  /** respostas guardadas de cada pessoa */
  answers: 20,
  /** respostas lidas que cada pessoa ainda anuncia */
  acks: 20,
  body: 32 * 1024
} as const

const SPECIES_RE = /^[a-z]{2,20}$/
const HOME_IDS = ['ninho', 'floresta', 'recife', 'gruta', 'vulcao', 'observatorio']
const MOVE_IDS = ['basico', 'forte', 'rapido', 'cobertura', 'defesa', 'apoio']
/** XP do nível 50 (20·50²) com folga: o XP continua a contar depois do nível máximo */
const MAX_XP = 10_000_000

export const isTradeId = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9-]{8,40}$/.test(s)
export const isDiscordId = (s: unknown): s is string => typeof s === 'string' && /^\d{5,25}$/.test(s)

const int = (v: unknown, min: number, max: number, fallback = min): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : fallback

/** Só formatos conhecidos e números dentro dos limites; null se não for um pet. */
export function cleanTradePet(raw: unknown): TradePet | null {
  if (!raw || typeof raw !== 'object') return null
  const p = raw as Record<string, unknown>
  if (typeof p.speciesId !== 'string' || !SPECIES_RE.test(p.speciesId)) return null
  const g = (p.genes && typeof p.genes === 'object' ? p.genes : {}) as Record<string, unknown>
  const nick = typeof p.nickname === 'string' ? p.nickname.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) : ''
  const moves = Array.isArray(p.moves) ? MOVE_IDS.filter((k) => (p.moves as unknown[]).includes(k)).slice(0, 4) : []
  return {
    speciesId: p.speciesId,
    nickname: nick || null,
    xp: int(p.xp, 0, MAX_XP),
    genes: { hp: int(g.hp, 0, 31), atk: int(g.atk, 0, 31), def: int(g.def, 0, 31), spd: int(g.spd, 0, 31) },
    rare: p.rare === true,
    hatched: p.hatched === true,
    moves: moves.length > 0 ? moves : null,
    wins: int(p.wins, 0, 1_000_000),
    losses: int(p.losses, 0, 1_000_000),
    bornAt: int(p.bornAt, 0, 1e11),
    home: typeof p.home === 'string' && HOME_IDS.includes(p.home) ? p.home : 'ninho'
  }
}

export function cleanProposal(raw: unknown): TradeProposal | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const pet = cleanTradePet(r.pet)
  if (!isTradeId(r.id) || !isDiscordId(r.para) || !pet) return null
  return { id: r.id, para: r.para, pet, em: int(r.em, 0, 1e11) }
}

export function cleanAnswer(raw: unknown): TradeAnswer | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!isTradeId(r.id) || !isDiscordId(r.para)) return null
  if (r.resposta !== 'aceite' && r.resposta !== 'recusada') return null
  const pet = r.resposta === 'aceite' ? cleanTradePet(r.pet) : null
  if (r.resposta === 'aceite' && !pet) return null
  return { id: r.id, para: r.para, resposta: r.resposta, pet, em: int(r.em, 0, 1e11) }
}

export function cleanAck(raw: unknown): TradeAck | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  return isTradeId(r.id) && isDiscordId(r.para) ? { id: r.id, para: r.para } : null
}

/** O que vem do servidor também se limpa do lado da app (vem de outra pessoa). */
export function cleanPull(raw: unknown): TradePull | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.recebidas) || !Array.isArray(r.respostas)) return null
  const recebidas = r.recebidas.flatMap((x) => {
    const p = cleanProposal(x)
    const o = x as Record<string, unknown>
    if (!p || !isDiscordId(o.de)) return []
    const nome = typeof o.deNome === 'string' && o.deNome.trim() ? o.deNome.trim().slice(0, 64) : 'Amigo'
    return [{ ...p, de: o.de, deNome: nome }]
  })
  const respostas = r.respostas.flatMap((x) => {
    const a = cleanAnswer(x)
    const o = x as Record<string, unknown>
    return a && isDiscordId(o.de) ? [{ ...a, de: o.de }] : []
  })
  const lidas = (Array.isArray(r.lidas) ? r.lidas : []).flatMap((x) => {
    const a = cleanAck(x)
    const o = x as Record<string, unknown>
    return a && isDiscordId(o.de) ? [{ ...a, de: o.de }] : []
  })
  return { recebidas, respostas, lidas }
}
