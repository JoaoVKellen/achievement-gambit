import type { Fetch } from '../accounts/types'
import type { FriendProfile } from '../../shared/api'

/** O que se envia para o servidor; o nome e o avatar do Discord junta-os o servidor. */
export type ProfilePayload = Omit<FriendProfile, 'discordId' | 'discordName' | 'discordAvatarUrl' | 'updatedAt'>

export type PutResult = 'ok' | 'cedo' | 'sem-sessao' | 'erro'

export interface ProfileServer {
  put(token: string, profile: ProfilePayload): Promise<PutResult>
  remove(token: string): Promise<boolean>
  get(token: string, ids: string[]): Promise<Record<string, FriendProfile>>
}

/** Cliente do servidor de perfis (server/worker.ts). */
export function createProfileServer(baseUrl: string, http: Fetch): ProfileServer {
  const base = baseUrl.replace(/\/+$/, '')
  const auth = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}`, 'content-type': 'application/json' })
  return {
    async put(token, profile) {
      try {
        const r = await http(`${base}/v1/perfil`, { method: 'PUT', headers: auth(token), body: JSON.stringify(profile) })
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
    }
  }
}
