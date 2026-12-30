import type { AccountGame, ProviderCache } from './types'

/** Volta a ler as conquistas de um jogo sem horas novas ao fim de 3 dias. */
export const ACH_REFRESH_S = 3 * 24 * 3600
/** Jogos sem conquistas na loja: volta a ver ao fim de 14 dias. */
export const ACH_NONE_RETRY_S = 14 * 24 * 3600
/** Jogos lidos por ciclo, para não sobrecarregar a loja. */
export const ACH_PER_CYCLE = 25

interface Seen {
  /** segundos */
  at: number
  minutes: number | null
  none?: boolean
}

const key = (id: string): string => `achseen_${id}`

/**
 * Que jogos ler neste ciclo: nunca lidos, com horas novas, ou lidos há mais de 3 dias
 * (14 se a loja disse que não têm conquistas). Os mais antigos primeiro, no máximo ACH_PER_CYCLE.
 * Entre os que nunca se leram, primeiro os mais jogados: numa conta com centenas de jogos oferecidos, os que
 * se jogam não podem esperar dias pela vez deles.
 */
export function achievementsDue(games: AccountGame[], cache: ProviderCache, nowSec: number, cap = ACH_PER_CYCLE): AccountGame[] {
  const scored: { g: AccountGame; at: number }[] = []
  for (const g of games) {
    let s: Seen | null = null
    try {
      const raw = cache.get(key(g.platformGameId))
      s = raw ? (JSON.parse(raw) as Seen) : null
    } catch {
      s = null
    }
    if (!s) {
      scored.push({ g, at: 0 })
      continue
    }
    const played = g.playtimeMinutes !== null && g.playtimeMinutes !== s.minutes
    const age = nowSec - s.at
    if (played || age >= (s.none ? ACH_NONE_RETRY_S : ACH_REFRESH_S)) scored.push({ g, at: s.at })
  }
  return scored.sort((a, b) => a.at - b.at || (b.g.playtimeMinutes ?? 0) - (a.g.playtimeMinutes ?? 0)).slice(0, cap).map((x) => x.g)
}

export function markAchievementsSeen(cache: ProviderCache, g: AccountGame, nowSec: number, none = false): void {
  const s: Seen = { at: nowSec, minutes: g.playtimeMinutes, ...(none ? { none: true } : {}) }
  cache.set(key(g.platformGameId), JSON.stringify(s))
}

/** A loja respondeu com um erro: não se sabe se o jogo tem conquistas. Volta a ver ao fim de um dia, sem ocupar todos os ciclos. */
export function retryAchievementsTomorrow(cache: ProviderCache, g: AccountGame, nowSec: number): void {
  markAchievementsSeen(cache, g, nowSec - ACH_REFRESH_S + 24 * 3600)
}

/** A mesma cache, mas como se este jogo nunca tivesse sido lido: serve para o ler já, sem esperar pela vez dele. */
export function readNow(cache: ProviderCache, id: string): ProviderCache {
  return { get: (k) => (k === key(id) ? null : cache.get(k)), set: (k, v) => cache.set(k, v) }
}

/** Data ISO para segundos (null se inválida ou vazia). */
export function isoToSec(v: unknown): number | null {
  if (typeof v !== 'string' || !v) return null
  const t = Date.parse(v)
  return Number.isFinite(t) && t > 0 ? Math.floor(t / 1000) : null
}
