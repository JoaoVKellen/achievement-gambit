import type { ToastPayload } from './api'

/**
 * O que a ilha conta (overlay vivo): uma novidade de cada vez, com as outras em fila.
 * A conquista passa à frente da mensagem, e a mensagem à frente do resto.
 */
export type IslandItem =
  | { kind: 'toast'; toast: ToastPayload }
  | { kind: 'message'; friendId: string; text: string }
  | { kind: 'progress'; name: string; iconUrl: string | null; current: number; total: number }
  | { kind: 'game'; name: string }
  | { kind: 'track' }
export type IslandNews = IslandItem & { id: number; at: number }
export interface IslandQueue { current: IslandNews | null; waiting: IslandNews[]; seq: number }

export const EMPTY_QUEUE: IslandQueue = { current: null, waiting: [], seq: 0 }
export const NEWS_FOR_MS: Record<IslandItem['kind'], number> = { toast: 4500, message: 9000, progress: 4000, game: 2500, track: 6000 }
/** mais conquistas do que isto à espera juntam-se numa só */
export const MAX_WAITING_UNLOCKS = 3
/** uma novidade que ficou à espera com a janela escondida deixa de o ser */
export const NEWS_EXPIRES_MS = 10 * 60_000

const PRIORITY: Record<IslandItem['kind'], number> = { toast: 3, message: 2, progress: 1, game: 1, track: 0 }
/** quem perde a vez volta à fila; o nome do jogo e a música nova não */
const keeps = (n: IslandNews): boolean => n.kind === 'toast' || n.kind === 'message'

function group(list: IslandNews[]): IslandNews[] {
  const unlocks = list.filter((n) => n.kind === 'toast' && (n.toast.kind === 'unlock' || n.toast.kind === 'summary'))
  if (unlocks.length <= MAX_WAITING_UNLOCKS) return list
  const rest = unlocks.slice(MAX_WAITING_UNLOCKS - 1)
  let count = 0, xp = 0, dark = true
  for (const n of rest) {
    if (n.kind !== 'toast' || (n.toast.kind !== 'unlock' && n.toast.kind !== 'summary')) continue
    count += n.toast.kind === 'summary' ? n.toast.count : 1
    xp += n.toast.xp
    dark = n.toast.dark
  }
  const sum: IslandNews = { kind: 'toast', toast: { kind: 'summary', count, xp, dark }, id: rest[0].id, at: rest[rest.length - 1].at }
  return list.flatMap((n) => (n === rest[0] ? [sum] : rest.includes(n) ? [] : [n]))
}

const arrange = (list: IslandNews[]): IslandNews[] => group([...list].sort((a, b) => PRIORITY[b.kind] - PRIORITY[a.kind]))

export function pushNews(q: IslandQueue, item: IslandItem, at: number): IslandQueue {
  const n: IslandNews = { ...item, id: q.seq + 1, at }
  const seq = n.id
  const cur = q.current
  if (!cur) return { ...q, current: n, seq }
  // o mesmo amigo a escrever outra vez: fica a última mensagem
  if (n.kind === 'message') {
    if (cur.kind === 'message' && cur.friendId === n.friendId) return { ...q, current: n, seq }
    const i = q.waiting.findIndex((w) => w.kind === 'message' && w.friendId === n.friendId)
    if (i >= 0) return { ...q, waiting: q.waiting.map((w, j) => (j === i ? n : w)), seq }
  }
  if (PRIORITY[n.kind] > PRIORITY[cur.kind]) return { current: n, waiting: keeps(cur) ? arrange([cur, ...q.waiting]) : q.waiting, seq }
  if (!keeps(n)) return cur.kind === n.kind ? { ...q, current: n, seq } : { ...q, seq }
  return { ...q, waiting: arrange([...q.waiting, n]), seq }
}

/** A novidade à vista acabou: passa à seguinte que ainda interesse. */
export function nextNews(q: IslandQueue, now: number): IslandQueue {
  const waiting = q.waiting.filter((n) => now - n.at < NEWS_EXPIRES_MS)
  return { ...q, current: waiting[0] ?? null, waiting: waiting.slice(1) }
}

/** Tira as mensagens (o chat abriu e mostra-as): todas, ou só as de um amigo. */
export function dropMessages(q: IslandQueue, now: number, friendId?: string): IslandQueue {
  const seen = (n: IslandNews): boolean => n.kind === 'message' && (friendId === undefined || n.friendId === friendId)
  const r = { ...q, waiting: q.waiting.filter((n) => !seen(n)) }
  return q.current && seen(q.current) ? nextNews(r, now) : r
}
