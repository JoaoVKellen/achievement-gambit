/** O que o PC, o telemóvel e o servidor (server/mobile.ts) combinam entre si. */
export const PAIRING_MS = 5 * 60_000
export const MAX_DEVICES = 5
/** um valor do Durable Object vai até 2 MB */
export const MAX_SNAPSHOT_BYTES = 1_800_000
/** PC → servidor: JSON com { id, hash, key } de cada telemóvel */
export const DEVICES_HEADER = 'x-ourox-telemoveis'
/** servidor → telemóvel: a chave deste envio, cifrada com a do telemóvel */
export const KEY_HEADER = 'x-ourox-chave'
/** telemóvel → servidor: iPhone, iPad ou Android */
export const KIND_HEADER = 'x-ourox-aparelho'

/** Contextos da cifra (dados autenticados): prendem cada texto cifrado ao seu sítio. */
export const linkContext = (pairingId: string): string => `ourox:ligar:${pairingId}`
export const keyContext = (account: string, device: string): string => `ourox:chave:${account}:${device}`
export const dataContext = (account: string): string => `ourox:dados:${account}`
