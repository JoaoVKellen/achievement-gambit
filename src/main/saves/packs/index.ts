import type { SavePack } from '../rules'
import { FTL } from './ftl'
import { PLANTS_VS_ZOMBIES } from './plantsVsZombies'
import { VVVVVV } from './vvvvvv'

/**
 * Pacotes de regras incluídos na app, um por jogo. Cada pacote é escrito a partir do formato real do
 * save desse jogo e tem testes com um save de exemplo. Ver docs/regras-de-save.md.
 */
export const SAVE_PACKS: SavePack[] = [FTL, PLANTS_VS_ZOMBIES, VVVVVV]
