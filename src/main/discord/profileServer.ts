import { createHash } from 'node:crypto'
import type { Fetch } from '../accounts/types'
import type { FriendProfile } from '../../shared/api'
import { cleanFriendPage, type FriendPage } from '../../shared/friendPage'

/** O que se envia para o servidor; o nome e o avatar do Discord junta-os o servidor. */
export type ProfilePayload = Omit<FriendProfile, 'discordId' | 'discordName' | 'discordAvatarUrl' | 'updatedAt'>

export type PutResult = 'ok' | 'cedo' | 'sem-sessao' | 'erro'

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
}

/** Cliente do servidor de perfis (server/worker.ts). */
export function createProfileServer(baseUrl: string, http: Fetch): ProfileServer {
  const base = baseUrl.replace(/\/+$/, '')
  const auth = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}`, 'content-type': 'application/json' })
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
        const body = (await r.json()) as { perfis?: Record<string, FriendProfile & { pet?: unknown }> }
        if (!body.perfis || typeof body.perfis !== 'object') return {}
        // amigos com versões até à 0.19.3 ainda mandam o pet no perfil: os pets saíram da app, ignora-se
        return Object.fromEntries(Object.entries(body.perfis).map(([id, p]) => {
          if (!p || typeof p !== 'object') return [id, p]
          const { pet: _pet, ...rest } = p
          return [id, rest]
        }))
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
