import type { ProfileFetch } from '../discord/profileServer'
import { DEVICES_HEADER } from '../../shared/mobile/protocol'

export interface ServerDevice { id: string; hash: string; key: string }
export interface SeenDevice { id: string; name: string | null; seenAt: number | null }

/** Pedidos do PC ao servidor (server/mobile.ts). Tudo o que falha, por rede ou servidor, dá null ou false. */
export interface MobileClient {
  send(account: string, write: string, devices: ServerDevice[], data: Uint8Array<ArrayBuffer>): Promise<boolean>
  seen(account: string, write: string): Promise<SeenDevice[] | null>
  offer(pairingId: string, sealed: string): Promise<boolean>
  withdraw(pairingId: string): Promise<boolean>
}

export function createMobileClient(site: string, http: ProfileFetch): MobileClient {
  const base = `${site.replace(/\/+$/, '')}/v1/movel`
  const ok = async (url: string, init: Parameters<ProfileFetch>[1]): Promise<boolean> => {
    try {
      return (await http(base + url, init)).ok
    } catch {
      return false
    }
  }
  return {
    send: (account, write, devices, data) => ok(`/conta/${account}`, {
      method: 'PUT', body: data,
      headers: { authorization: `Bearer ${write}`, 'content-type': 'application/octet-stream', [DEVICES_HEADER]: JSON.stringify(devices) }
    }),
    async seen(account, write) {
      try {
        const r = await http(`${base}/conta/${account}`, { headers: { authorization: `Bearer ${write}` } })
        if (!r.ok) return null
        const { telemoveis } = (await r.json()) as { telemoveis: { id: string; nome: string | null; visto: number | null }[] }
        return telemoveis.map((d) => ({ id: d.id, name: d.nome, seenAt: d.visto }))
      } catch {
        return null
      }
    },
    offer: (id, sealed) => ok(`/ligar/${id}`, { method: 'PUT', body: sealed, headers: { 'content-type': 'text/plain' } }),
    withdraw: (id) => ok(`/ligar/${id}`, { method: 'DELETE' })
  }
}
