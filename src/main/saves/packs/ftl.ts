import type { Check, SavePack } from '../rules'

/** Ids da lista de conquistas do jogo (achievements.xml), iguais aos nomes usados na Steam. */
const IDS = [
  'ACH_BAD_DODGING', 'ACH_BOARDING_DRONE', 'ACH_BURNING', 'ACH_CRYSTAL_CLASH', 'ACH_CRYSTAL_LOCKDOWN',
  'ACH_CRYSTAL_SHARD', 'ACH_ENERGY_MANPOWER', 'ACH_ENERGY_POWER', 'ACH_ENERGY_SHIELDS', 'ACH_FED_DIPLOMACY',
  'ACH_FED_PATIENCE', 'ACH_FED_UPGRADE', 'ACH_FULL_ARSENAL', 'ACH_INVADE_SHIP', 'ACH_IONED',
  'ACH_LANIUS_ADVANCED', 'ACH_LANIUS_OXYGEN', 'ACH_LANIUS_SCRAP', 'ACH_MANTIS_CREW_DEAD',
  'ACH_MANTIS_SLAUGHTER', 'ACH_MANTIS_SURVIVOR', 'ACH_NO_BUYING', 'ACH_NO_DEATH', 'ACH_NO_DRONES',
  'ACH_NO_MISSILES', 'ACH_NO_REPAIR', 'ACH_NO_UPGRADES', 'ACH_ONE_VOLLEY', 'ACH_ONLY_DRONES', 'ACH_PACIFIST',
  'ACH_ROBOTIC', 'ACH_ROCK_CRYSTAL', 'ACH_ROCK_FIRE', 'ACH_ROCK_MISSILES', 'ACH_SCRAP', 'ACH_SECTOR_5',
  'ACH_SECTOR_8', 'ACH_SHIPS', 'ACH_SLICE_DICE', 'ACH_SLUG_BIO', 'ACH_SLUG_NEBULA', 'ACH_SLUG_VISION',
  'ACH_STEALTH_AVOID', 'ACH_STEALTH_DESTROY', 'ACH_STEALTH_TACTICAL', 'ACH_SUFFOCATE', 'ACH_TOUGH_SHIP',
  'ACH_UNITED_FEDERATION', 'ACH_UNLOCK_ALL', 'ACH_WIN_EASY', 'ACH_WIN_NORMAL'
]

/**
 * O perfil guarda a lista das conquistas ganhas: comprimento do id (4 bytes), id e dificuldade (4 bytes, 0 a 2).
 * O comprimento e a dificuldade fazem parte da regra para um id nunca passar por outro.
 */
const earned = (id: string): Check => ({ regex: `\\x${id.length.toString(16).padStart(2, '0')}\\0\\0\\0${id}[\\0-\\x02]\\0\\0\\0` })

/** FTL. Formato do perfil: ProfileParser do ftl-profile-editor (código público). prof.sav é o anterior à Advanced Edition. */
export const FTL: SavePack = {
  id: 'ftl',
  names: ['FTL: Faster Than Light', 'FTL: Advanced Edition', 'FTL'],
  steamAppId: 212680,
  saves: ['%DOCUMENTS%\\My Games\\FasterThanLight\\ae_prof.sav', '%DOCUMENTS%\\My Games\\FasterThanLight\\prof.sav'],
  format: 'binary',
  rules: Object.fromEntries(IDS.map((id) => [id, earned(id)]))
}
