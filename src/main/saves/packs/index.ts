import type { SavePack } from '../rules'
import { VVVVVV } from './vvvvvv'

/**
 * Pacotes de regras incluídos na app, um por jogo. Cada pacote é escrito a partir do formato real do
 * save desse jogo e tem testes com um save de exemplo. Ver docs/regras-de-save.md.
 */
export const SAVE_PACKS: SavePack[] = [VVVVVV]
