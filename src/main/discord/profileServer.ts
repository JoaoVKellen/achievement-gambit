import { createHash } from 'node:crypto'
import type { Fetch } from '../accounts/types'
import type { FriendProfile, MediaKind } from '../../shared/api'
import { cleanFriendPage, isImageVersion, PAGE_IMAGES, type FriendPage } from '../../shared/friendPage'
import { cleanLook } from '../../shared/profileCustom'
import { MAX_MEDIA_BYTES } from '../../shared/profileLook'

/** O que se envia para o servidor; o nome e o avatar do Discord junta-os o servidor. */
export type ProfilePayload = Omit<FriendProfile, 'discordId' | 'discordName' | 'discordAvatarUrl' | 'updatedAt' | 'pageAt'>

/** Como o Fetch das lojas, mas também envia e recebe bytes (as imagens do perfil). */
export type ProfileFetch = (
  url: string,
  init?: Omit<NonNullable<Parameters<Fetch>[1]>, 'body'> & { body?: string | Uint8Array<ArrayBuffer>; signal?: AbortSignal }
) => Promise<Awaited<ReturnType<Fetch>> & { arrayBuffer?(): Promise<ArrayBuffer> }>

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

/** Versão de uma imagem do perfil: muda quando os bytes mudam. */
export const imageVersion = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex').slice(0, 32)

export interface ProfileServer {
  /** friends: as chaves de friendKeys; só quem lá está vê o perfil */
  put(token: string, profile: ProfilePayload, friends: string[]): Promise<PutResult>
  remove(token: string): Promise<boolean>
  /** os perfis dos amigos que o partilham; null se o servidor não respondeu */
  get(token: string, ids: string[]): Promise<Record<string, FriendProfile> | null>
  /** a página do perfil (personalização, imagens pequenas e secções) */
  putPage(token: string, page: FriendPage): Promise<PutResult>
  /** a página do perfil de um amigo; null se não houver ou não for amigo. Falha (throw) quando não se sabe: sem rede ou com o servidor em erro */
  getPage(token: string, id: string): Promise<FriendPage | null>
  /** as versões das minhas imagens inteiras que já estão no servidor; null se não respondeu */
  imageVersions(token: string): Promise<Partial<Record<MediaKind, string>> | null>
  /** guarda uma imagem inteira do perfil (GIF e WebP que não cabem na página) */
  putImage(token: string, kind: MediaKind, version: string, bytes: Uint8Array<ArrayBuffer>): Promise<PutResult>
  /** uma imagem inteira de um amigo; null se não houver, não for amigo ou ainda for outra versão */
  getImage(token: string, id: string, kind: MediaKind, version: string): Promise<Uint8Array | null>
}

/** Cliente do servidor de perfis (server/worker.ts). */
export function createProfileServer(baseUrl: string, http: ProfileFetch): ProfileServer {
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
        if (!r.ok) return null
        const body = (await r.json()) as { perfis?: Record<string, FriendProfile & { pet?: unknown }> }
        if (!body.perfis || typeof body.perfis !== 'object') return null
        // amigos com versões até à 0.19.3 ainda mandam o pet no perfil: os pets saíram da app, ignora-se
        return Object.fromEntries(Object.entries(body.perfis).map(([id, p]) => {
          if (!p || typeof p !== 'object') return [id, p]
          const { pet: _pet, ...rest } = p
          return [id, { ...rest, look: cleanLook(rest.look) }]
        }))
      } catch {
        return null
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
      const r = await http(`${base}/v1/pagina?id=${id}`, { headers: auth(token) })
      if (!r.ok) throw new Error(`Página do perfil não lida (${r.status})`)
      const body = (await r.json()) as { pagina?: unknown } | null
      if (body?.pagina === null) return null
      // vem de outra pessoa: volta a limpar-se aqui
      const page = cleanFriendPage(body?.pagina)
      if (!page) throw new Error('Página do perfil ilegível')
      return page
    },
    async imageVersions(token) {
      try {
        const r = await http(`${base}/v1/imagens`, { headers: auth(token) })
        if (!r.ok) return null
        const list = ((await r.json()) as { imagens?: Record<string, unknown> }).imagens ?? {}
        return Object.fromEntries(PAGE_IMAGES.flatMap((k) => (isImageVersion(list[k]) ? [[k, list[k]]] : [])))
      } catch {
        return null
      }
    },
    async putImage(token, kind, version, bytes) {
      try {
        const r = await http(`${base}/v1/imagem?tipo=${kind}&v=${version}`, { method: 'PUT', headers: { ...auth(token), 'content-type': 'application/octet-stream' }, body: bytes })
        if (r.ok) return 'ok'
        if (r.status === 429) return 'cedo'
        if (r.status === 401) return 'sem-sessao'
        return 'erro'
      } catch {
        return 'erro'
      }
    },
    async getImage(token, id, kind, version) {
      if (!/^\d{5,25}$/.test(id)) return null
      try {
        const r = await http(`${base}/v1/imagem?id=${id}&tipo=${kind}&v=${version}`, { headers: auth(token) })
        if (!r.ok || !r.arrayBuffer) return null
        const bytes = new Uint8Array(await r.arrayBuffer())
        // o dono pode já ter outra: só serve a que esta página pede
        return bytes.length <= MAX_MEDIA_BYTES && imageVersion(bytes) === version ? bytes : null
      } catch {
        return null
      }
    }
  }
}
