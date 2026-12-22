import type { Check, SavePack } from '../rules'

/** Conquistas pela ordem em que o jogo as guarda no ficheiro (nomes da Steam). */
const ORDER = [
  'finished_adventure', 'gold_sunflower_trophy', 'izombie_streak', 'vasebreaker_streak', 'potato_mine',
  'cherry_bomb', 'all_plants', 'pea_pool', 'roll_heads', 'grounded',
  'secret_zombie', 'penny_pincher', 'sunny_days', 'popcorn', 'good_morning',
  'no_fungus', 'minigames', 'survival_streak', 'tall_tree', 'mustache_mode'
]

const MAX_PLANTS = 200
const PLANT_BYTES = 88
const hex = (n: number): string => `\\x${n.toString(16).padStart(2, '0')}`

/**
 * As conquistas vêm a seguir às plantas do Zen Garden, por isso a posição depende de quantas há: o número
 * de plantas está em 0x330 e cada uma ocupa 88 bytes a partir de 0x334.
 */
const garden = Array.from({ length: MAX_PLANTS + 1 }, (_, n) => `${hex(n)}\\0{3}[^]{${n * PLANT_BYTES}}`).join('|')

/** Conquista n: dois bytes, 0x0101 quando está ganha. Só ficheiros da versão 12 (a final do jogo). */
const earned = (n: number): Check => ({ regex: `^\\x0c\\0{3}[^]{812}(?:${garden})[^]{${n * 2}}\\x01\\x01` })

/**
 * Plants vs. Zombies GOTY. Formato: tabela "User file format" da wiki do jogo, igual ao PlayerInfo.cpp do
 * PvZ-Portable. A versão original, sem conquistas, não tem esta parte do ficheiro e não confirma nada.
 */
export const PLANTS_VS_ZOMBIES: SavePack = {
  id: 'plants-vs-zombies',
  names: ['Plants vs. Zombies', 'Plants vs. Zombies GOTY Edition', 'Plants vs. Zombies: Game of the Year'],
  steamAppId: 3590,
  saves: ['%PROGRAMDATA%\\PopCap Games\\PlantsVsZombies\\userdata\\user*.dat', '{installDir}\\userdata\\user*.dat'],
  format: 'binary',
  rules: Object.fromEntries(ORDER.map((id, n) => [id, earned(n)])),
  unverifiable: ['hypnotize_dancer']
}
