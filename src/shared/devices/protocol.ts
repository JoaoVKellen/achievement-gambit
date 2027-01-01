import { CARD_IMAGES } from '../cardFree'

/** O que os aparelhos com o Ourox (PC e Steam Deck) e o servidor (server/devices.ts) combinam entre si. */
export const MAX_LINKED = 5
/** um valor do Durable Object vai até 2 MB */
export const MAX_DATA_BYTES = 1_800_000
/** Imagens do perfil e som dos avisos: um lugar de cada na conta, em partes que cabem num valor */
export const MEDIA_SLOTS = ['banner', 'avatar', 'fundo', 'placa', 'faixa', 'som', ...CARD_IMAGES] as const
export type MediaSlot = (typeof MEDIA_SLOTS)[number]
export const MAX_PARTS = 5
export const mediaContext = (account: string, slot: MediaSlot): string => `ourox:ficheiro:${account}:${slot}`
/** 16 × 5 = 80 bits: escreve-se à mão na Steam Deck e só serve 5 minutos, uma vez */
export const DEVICE_CODE_LENGTH = 16
/** quem faz o pedido; o acesso (Bearer) prova-o */
export const ME_HEADER = 'x-ourox-eu'

/** prende os dados cifrados à conta e ao aparelho que os escreveu */
export const deviceContext = (account: string, device: string): string => `ourox:aparelho:${account}:${device}`

/** O que segue cifrado com a chave do código. `kind` separa-o de um código do telemóvel. */
export interface DeviceInvite {
  kind: 'aparelho'
  account: string
  /** acesso do aparelho novo */
  token: string
  /** chave da conta, em base64: a mesma em todos os aparelhos */
  key: string
}
