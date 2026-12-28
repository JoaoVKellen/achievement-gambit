import type { ProfileFetch } from '../discord/profileServer'
import { ME_HEADER, type MediaSlot } from '../../shared/devices/protocol'

export interface Access { account: string; device: string; token: string }
export interface RemoteDevice { id: string; version: number; seenAt: number }
/** 'acesso' = este aparelho já não está na conta; 'conta' = a conta não existe; 'cheio' = não cabem mais aparelhos */
export type Refusal = 'acesso' | 'conta' | 'cheio' | 'rede'
export type Stored = Partial<Record<MediaSlot, { id: string; total: number }>>
export type Reply<T> = { ok: true; value: T } | { ok: false; why: Refusal }

/** Pedidos ao servidor (server/devices.ts, e /v1/movel/ligar para o código). Nada disto lança. */
export interface DeviceClient {
  /** files: o ficheiro que está em cada lugar */
  list(a: Access): Promise<Reply<{ devices: RemoteDevice[]; files: Stored }>>
  read(a: Access, device: string): Promise<Reply<Uint8Array<ArrayBuffer>>>
  send(a: Access, data: Uint8Array<ArrayBuffer>): Promise<Reply<number>>
  /** uma parte de um ficheiro cifrado: n de total */
  sendPart(a: Access, slot: MediaSlot, id: string, n: number, total: number, data: Uint8Array<ArrayBuffer>): Promise<Reply<null>>
  readPart(a: Access, slot: MediaSlot, id: string, n: number, total: number): Promise<Reply<Uint8Array<ArrayBuffer>>>
  invite(a: Access, hash: string): Promise<Reply<null>>
  remove(a: Access, device: string): Promise<Reply<null>>
  offer(pairingId: string, sealed: string): Promise<boolean>
  withdraw(pairingId: string): Promise<boolean>
  /** leva a ligação cifrada, uma só vez; null = código errado ou fora de prazo */
  claim(pairingId: string): Promise<Reply<string | null>>
}

/** Um pedido preso (a rede mudou, ou o aparelho suspendeu a meio) não pode segurar os que estão na fila atrás dele. */
export const withTimeout = (http: ProfileFetch, ms = 30_000): ProfileFetch => (url, init) => http(url, { ...init, signal: AbortSignal.timeout(ms) })

export function createDeviceClient(site: string, http: ProfileFetch): DeviceClient {
  const base = `${site.replace(/\/+$/, '')}/v1`
  type Got = Awaited<ReturnType<ProfileFetch>>
  async function ask<T>(a: Access, path: string, init: Parameters<ProfileFetch>[1], read: (r: Got) => Promise<T>): Promise<Reply<T>> {
    try {
      const r = await http(`${base}/aparelhos/${a.account}${path}`, { ...init, headers: { ...(init?.headers as Record<string, string> | undefined), authorization: `Bearer ${a.token}`, [ME_HEADER]: a.device } })
      if (r.ok) return { ok: true, value: await read(r) }
      // só conta como recusa o que o nosso servidor diz; uma página de erro de outra coisa é falta de rede
      const why = ((await r.json().catch(() => null)) as { erro?: string } | null)?.erro
      return { ok: false, why: why === 'acesso' || why === 'conta' || why === 'cheio' ? why : 'rede' }
    } catch {
      return { ok: false, why: 'rede' }
    }
  }
  const bytes = async (r: Got): Promise<Uint8Array<ArrayBuffer>> => {
    if (!r.arrayBuffer) throw new Error('sem dados')
    return new Uint8Array(await r.arrayBuffer())
  }
  const nothing = async (): Promise<null> => null
  const link = async (id: string, init: Parameters<ProfileFetch>[1]): Promise<boolean> => {
    try {
      return (await http(`${base}/movel/ligar/${id}`, init)).ok
    } catch {
      return false
    }
  }
  return {
    list: (a) => ask(a, '', {}, async (r) => {
      const v = (await r.json()) as { aparelhos: { id: string; versao: number; visto: number }[]; ficheiros?: Partial<Record<MediaSlot, { id: string; partes: number }>> }
      return { devices: v.aparelhos.map((d) => ({ id: d.id, version: d.versao, seenAt: d.visto })), files: Object.fromEntries(Object.entries(v.ficheiros ?? {}).map(([k, f]) => [k, { id: f.id, total: f.partes }])) }
    }),
    read: (a, device) => ask(a, `/dados/${device}`, {}, bytes),
    sendPart: (a, slot, id, n, total, data) => ask(a, `/ficheiro/${slot}/${id}/${n}-${total}`, { method: 'PUT', body: data, headers: { 'content-type': 'application/octet-stream' } }, nothing),
    readPart: (a, slot, id, n, total) => ask(a, `/ficheiro/${slot}/${id}/${n}-${total}`, {}, bytes),
    send: (a, data) => ask(a, '', { method: 'PUT', body: data, headers: { 'content-type': 'application/octet-stream' } }, async (r) => ((await r.json()) as { versao: number }).versao),
    invite: (a, hash) => ask(a, '/convite', { method: 'PUT', body: hash }, nothing),
    remove: (a, device) => ask(a, `/aparelho/${device}`, { method: 'DELETE' }, nothing),
    offer: (id, sealed) => link(id, { method: 'PUT', body: sealed, headers: { 'content-type': 'text/plain' } }),
    withdraw: (id) => link(id, { method: 'DELETE' }),
    async claim(id) {
      try {
        const r = await http(`${base}/movel/ligar/${id}`, { method: 'POST' })
        if (r.ok && r.arrayBuffer) return { ok: true, value: new TextDecoder().decode(await r.arrayBuffer()) }
        return r.status === 404 ? { ok: true, value: null } : { ok: false, why: 'rede' }
      } catch {
        return { ok: false, why: 'rede' }
      }
    }
  }
}
