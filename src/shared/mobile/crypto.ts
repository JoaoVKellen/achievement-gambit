/**
 * Cifra da ligação ao telemóvel, igual no PC e na app do telemóvel (WebCrypto nos dois lados).
 *
 * O código do QR nunca chega ao servidor: dele saem, por HKDF, um identificador (que o servidor vê) e uma
 * chave (que abre os dados da ligação). O resumo da biblioteca vai cifrado com AES-GCM.
 */
type Bytes = Uint8Array<ArrayBuffer>

/** Base32 de Crockford: sem I, L, O e U, que se confundem ao escrever à mão. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
/** 24 × 5 = 120 bits */
export const CODE_LENGTH = 24
const IV = 12

const utf8 = (s: string): Bytes => new TextEncoder().encode(s) as Bytes

export function newCode(length = CODE_LENGTH): string {
  return [...crypto.getRandomValues(new Uint8Array(length))].map((b) => ALPHABET[b & 31]).join('')
}

export const formatCode = (code: string): string => code.match(/.{1,4}/g)?.join('-') ?? ''

/** O código escrito à mão, limpo; null se não puder ser um código. */
export function normalizeCode(raw: string, length = CODE_LENGTH): string | null {
  const s = raw.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  return s.length === length && [...s].every((c) => ALPHABET.includes(c)) ? s : null
}

const LINK_KEY = 'ligar'
export const linkFor = (site: string, code: string): string => `${site.replace(/\/+$/, '')}/#${LINK_KEY}=${code}`

/** O código que vem no endereço do QR (depois do #, que o navegador nunca envia ao servidor). */
export function codeFromLink(link: string): string | null {
  const m = /#ligar=([0-9A-Za-z-]+)$/.exec(link.trim())
  return m ? normalizeCode(m[1]) : null
}

export const hex = (b: Uint8Array): string => [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
export const randomHex = (n: number): string => hex(crypto.getRandomValues(new Uint8Array(n)))
export const randomKey = (): Bytes => crypto.getRandomValues(new Uint8Array(32))

export async function sha256Hex(s: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(s))))
}

export function toBase64(b: Uint8Array): string {
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s)
}
export const fromBase64 = (s: string): Bytes => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export interface PairingKeys { id: string; key: Bytes }

export async function pairingFrom(code: string): Promise<PairingKeys> {
  const base = await crypto.subtle.importKey('raw', utf8(code), 'HKDF', false, ['deriveBits'])
  const derive = async (info: string, bits: number): Promise<Bytes> =>
    new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: utf8('ourox-telemovel'), info: utf8(info) }, base, bits))
  return { id: hex(await derive('id', 128)), key: await derive('chave', 256) }
}

export type SealKey = Bytes | CryptoKey

/** extractable false: a chave guardada no telemóvel não se consegue ler, só usar. */
export const importKey = (raw: Bytes): Promise<CryptoKey> => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
const asKey = async (k: SealKey): Promise<CryptoKey> => (k instanceof Uint8Array ? importKey(k) : k)

/** context (conta, telemóvel) fica preso ao texto cifrado: não se pode trocar por outro. */
export async function sealBytes(key: SealKey, data: Bytes, context: string): Promise<Bytes> {
  const iv = crypto.getRandomValues(new Uint8Array(IV))
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8(context) }, await asKey(key), data))
  const out = new Uint8Array(IV + body.length)
  out.set(iv)
  out.set(body, IV)
  return out
}

export async function openBytes(key: SealKey, sealed: Bytes, context: string): Promise<Bytes> {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.slice(0, IV), additionalData: utf8(context) }, await asKey(key), sealed.slice(IV))
  return new Uint8Array(plain)
}

/** O que segue cifrado com a chave do código: tudo o que o telemóvel precisa para receber os dados. */
export interface LinkPayload {
  account: string
  device: string
  token: string
  /** chave deste telemóvel, em base64 */
  key: string
}
