/**
 * As cenas do cartão com código (vídeos e a lista com os sha256 dos códigos) estão no repositório, que é público, mas
 * cifradas em server/cenas. O servidor tem um par de chaves (P-256) que ele próprio cria e que nunca sai de lá; cifra-se
 * com a chave pública (GET /v1/cenas/chave) e só ele abre. scripts/cifrar-cenas.mjs faz os ficheiros.
 *
 *   chave.txt      metade pública de um par usado uma só vez, em base64
 *   <nome>.cifra   AES-256-GCM com a chave que sai das duas metades; o nome fica preso ao texto cifrado
 */
import { fromBase64, importKey, openBytes, sealBytes, toBase64 } from '../src/shared/mobile/crypto'

type Bytes = Uint8Array<ArrayBuffer>
const CURVE = { name: 'ECDH', namedCurve: 'P-256' } as const
const INFO = new TextEncoder().encode('ourox-cenas-1')
export const KEY_FILE = 'chave.txt'
export const sealedName = (name: string): string => `${name}.cifra`

/** o que o servidor guarda */
export interface SceneKeys { publica: string; privada: JsonWebKey }

export async function newSceneKeys(): Promise<SceneKeys> {
  const pair = await crypto.subtle.generateKey(CURVE, true, ['deriveBits'])
  return { publica: await rawPublic(pair.publicKey), privada: await crypto.subtle.exportKey('jwk', pair.privateKey) }
}
const rawPublic = async (k: CryptoKey): Promise<string> => toBase64(new Uint8Array(await crypto.subtle.exportKey('raw', k)))

async function shared(mine: CryptoKey, theirs: string, once: string): Promise<Bytes> {
  const their = await crypto.subtle.importKey('raw', fromBase64(theirs), CURVE, false, [])
  const secret = await crypto.subtle.deriveBits({ name: 'ECDH', public: their }, mine, 256)
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: fromBase64(once), info: INFO }, base, 256))
}

/** A chave dos ficheiros, do lado do servidor. */
export async function sceneFileKey(keys: SceneKeys, once: string): Promise<string> {
  const mine = await crypto.subtle.importKey('jwk', keys.privada, CURVE, false, ['deriveBits'])
  return toBase64(await shared(mine, once, once))
}

/** Cifra os ficheiros para um servidor, pela chave pública dele. */
export async function sealScenes(publica: string, files: Record<string, Bytes>): Promise<Record<string, Bytes>> {
  const pair = await crypto.subtle.generateKey(CURVE, false, ['deriveBits'])
  const once = await rawPublic(pair.publicKey)
  const key = await importKey(await shared(pair.privateKey, publica, once))
  const out: Record<string, Bytes> = { [KEY_FILE]: new TextEncoder().encode(once) }
  for (const [name, data] of Object.entries(files)) out[sealedName(name)] = await sealBytes(key, data, name)
  return out
}

export const openScene = async (key: string, name: string, sealed: Bytes): Promise<Bytes> => openBytes(fromBase64(key), sealed, name)
