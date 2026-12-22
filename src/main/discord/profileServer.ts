import { createHash } from 'node:crypto'
import type { Fetch } from '../accounts/types'
import type { FriendProfile } from '../../shared/api'
import { cleanFriendPage, type FriendPage } from '../../shared/friendPage'
import { cleanPull, type TradeAck, type TradeAnswer, type TradeProposal, type TradePull } from '../../shared/petTrade'

/** O que se envia para o servidor; o nome e o avatar do Discord junta-os o servidor. */
export type ProfilePayload = Omit<FriendProfile, 'discordId' | 'discordName' | 'discordAvatarUrl' | 'updatedAt'>

export type PutResult = 'ok' | 'cedo' | 'sem-sessao' | 'erro'

/** troca-acabou: a proposta já não existe (id = qual); nao-amigo: proposta a quem não está na lista de amigos */
export type TradePutResult = { ok: true } | { ok: false; error: 'troca-acabou' | 'nao-amigo' | 'erro'; id?: string }

/** o Discord deixa ter até 1000 amigos */
const MAX_FRIENDS = 1000

/**
 * A lista de amigos que segue com o perfil: o servidor só mostra o perfil a quem lá está.
 * Vai cifrada (a mesma conta que friendKey em server/worker.ts), por isso o servidor não fica com os IDs.
 */
export function friendKeys(meId: string, friendIds: string[]): string[] {
  const keys = friendIds.map((id) => createHash('sha256').update(`gambit-amigo:${meId}:${id}`).digest('hex').slice(0, 32))
  return [...new Set(keys)].sort().slice(0, MAX_FRIENDS)
}

export interface ProfileServer {
  /** friends: as chaves de friendKeys; só quem lá está vê o perfil */
  put(token: string, profile: ProfilePayload, friends: string[]): Promise<PutResult>
  remove(token: string): Promise<boolean>
  get(token: string, ids: string[]): Promise<Record<string, FriendProfile>>
  /** a página do perfil (personalização, imagens pequenas e secções) */
  putPage(token: string, page: FriendPage): Promise<PutResult>
  /** a página do perfil de um amigo; null se não houver ou não for amigo */
  getPage(token: string, id: string): Promise<FriendPage | null>
  /** trocas de pets: as propostas dos amigos para mim e as respostas deles às minhas; null se falhar */
  getTrades(token: string, ids: string[]): Promise<TradePull | null>
  /** as minhas propostas abertas e as respostas que já li (substitui o que lá estava) */
  putProposals(token: string, list: TradeProposal[], acks?: TradeAck[]): Promise<TradePutResult>
  /** as minhas respostas (substitui as que lá estavam) */
  putAnswers(token: string, list: TradeAnswer[]): Promise<TradePutResult>
}

/** Cliente do servidor de perfis (server/worker.ts). */
export function createProfileServer(baseUrl: string, http: Fetch): ProfileServer {
  const base = baseUrl.replace(/\/+$/, '')
  const auth = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}`, 'content-type': 'application/json' })
  async function putTrades(token: string, path: string, body: unknown): Promise<TradePutResult> {
    try {
      const r = await http(`${base}${path}`, { method: 'PUT', headers: auth(token), body: JSON.stringify(body) })
      if (r.ok) return { ok: true }
      if (r.status === 409 || r.status === 403) {
        const b = (await r.json().catch(() => ({}))) as { id?: unknown }
        const id = typeof b.id === 'string' ? b.id : undefined
        return { ok: false, error: r.status === 409 ? 'troca-acabou' : 'nao-amigo', id }
      }
      return { ok: false, error: 'erro' }
    } catch {
      return { ok: false, error: 'erro' }
    }
  }
  return {
    async put(token, profile, friends) {
      try {
        const r = await http(`${base}/v1/perfil`, { method: 'PUT', headers: auth(token), body: JSON.stringify({ ...profile, amigos: friends }) })
        if (r.ok) return 'ok'
        if (r.status === 429) return 'cedo'
        if (r.status === 401) return 'sem-sessao'
        return 'erro'
      } catch {
        return 'erro'
      }
    },
    async remove(token) {
      try {
        return (await http(`${base}/v1/perfil`, { method: 'DELETE', headers: auth(token) })).ok
      } catch {
        return false
      }
    },
    async get(token, ids) {
      const clean = ids.filter((id) => /^\d{5,25}$/.test(id)).slice(0, 100)
      if (clean.length === 0) return {}
      try {
        const r = await http(`${base}/v1/perfis?ids=${clean.join(',')}`, { headers: auth(token) })
        if (!r.ok) return {}
        const body = (await r.json()) as { perfis?: Record<string, FriendProfile> }
        return body.perfis && typeof body.perfis === 'object' ? body.perfis : {}
      } catch {
        return {}
      }
    },
    async putPage(token, page) {
      try {
        const r = await http(`${base}/v1/pagina`, { method: 'PUT', headers: auth(token), body: JSON.stringify(page) })
        if (r.ok) return 'ok'
        if (r.status === 429) return 'cedo'
        if (r.status === 401) return 'sem-sessao'
        return 'erro'
      } catch {
        return 'erro'
      }
    },
    async getTrades(token, ids) {
      const clean = [...new Set(ids.filter((id) => /^\d{5,25}$/.test(id)))].slice(0, 100)
      if (clean.length === 0) return { recebidas: [], respostas: [], lidas: [] }
      try {
        const r = await http(`${base}/v1/trocas?ids=${clean.join(',')}`, { headers: auth(token) })
        if (!r.ok) return null
        // vem de outras pessoas: volta a limpar-se aqui
        return cleanPull(await r.json())
      } catch {
        return null
      }
    },
    async putProposals(token, list, acks = []) {
      return putTrades(token, '/v1/trocas', { propostas: list, lidas: acks })
    },
    async putAnswers(token, list) {
      return putTrades(token, '/v1/respostas', { respostas: list })
    },
    async getPage(token, id) {
      if (!/^\d{5,25}$/.test(id)) return null
      try {
        const r = await http(`${base}/v1/pagina?id=${id}`, { headers: auth(token) })
        if (!r.ok) return null
        const body = (await r.json()) as { pagina?: unknown }
        // vem de outra pessoa: volta a limpar-se aqui
        return body.pagina ? cleanFriendPage(body.pagina) : null
      } catch {
        return null
      }
    }
  }
}
