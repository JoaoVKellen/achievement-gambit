/** O telemóvel do outro lado da ligação: troca o código pelos acessos e vai buscar o resumo cifrado. */
import { fromBase64, importKey, openBytes, pairingFrom, type LinkPayload } from '../shared/mobile/crypto'
import { dataContext, keyContext, KEY_HEADER, KIND_HEADER, linkContext } from '../shared/mobile/protocol'
import type { MobileSnapshot } from '../shared/mobile/snapshot'

export interface Link { account: string; device: string; token: string; key: CryptoKey }

/** null: o código já não serve. Sem rede falha (throw). */
export async function claimLink(code: string, http: typeof fetch): Promise<Link | null> {
  const { id, key } = await pairingFrom(code)
  const r = await http(`/v1/movel/ligar/${id}`, { method: 'POST' })
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`servidor: ${r.status}`)
  const plain = await openBytes(key, fromBase64(await r.text()), linkContext(id))
  const p = JSON.parse(new TextDecoder().decode(plain)) as LinkPayload
  return { account: p.account, device: p.device, token: p.token, key: await importKey(fromBase64(p.key)) }
}

export type FetchResult = { kind: 'data'; snapshot: MobileSnapshot; etag: string | null } | { kind: 'same' } | { kind: 'unlinked' } | { kind: 'offline' }

async function gunzip(b: Uint8Array<ArrayBuffer>): Promise<string> {
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
}

/** 'unlinked' só quando o nosso servidor o diz; qualquer outra falha é 'offline' e fica o que estava guardado. */
export async function fetchSnapshot(link: Link, etag: string | null, http: typeof fetch, phone: string): Promise<FetchResult> {
  try {
    const r = await http(`/v1/movel/dados/${link.account}/${link.device}`, {
      cache: 'no-store',
      headers: { authorization: `Bearer ${link.token}`, [KIND_HEADER]: phone, ...(etag ? { 'if-none-match': etag } : {}) }
    })
    if (r.status === 304) return { kind: 'same' }
    if (r.status === 403) return ((await r.json()) as { erro?: string }).erro === 'desligado' ? { kind: 'unlinked' } : { kind: 'offline' }
    const wrapped = r.headers.get(KEY_HEADER)
    if (!r.ok || !wrapped) return { kind: 'offline' }
    const key = await openBytes(link.key, fromBase64(wrapped), keyContext(link.account, link.device))
    const data = await openBytes(key, new Uint8Array(await r.arrayBuffer()), dataContext(link.account))
    return { kind: 'data', snapshot: JSON.parse(await gunzip(data)) as MobileSnapshot, etag: r.headers.get('etag') }
  } catch {
    return { kind: 'offline' }
  }
}
