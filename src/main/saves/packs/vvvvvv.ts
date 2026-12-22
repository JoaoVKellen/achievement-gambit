import type { RegexCheck, SavePack } from '../rules'

/** Troféu n da lista <unlock> (0 ou 1 por posição). */
const unlock = (n: number): RegexCheck => ({ regex: `<unlock>(?:-?\\d+,){${n}}1,` })
/** Contra-relógio n com a melhor classificação (V). */
const rankV = (n: number): RegexCheck => ({ regex: `<bestrank>(?:-?\\d+,){${n}}(-?\\d+)`, op: '>=', value: 3 })
/** Jogo acabado com n mortes ou menos; -1 é "ainda não acabou" e não encaixa na expressão. */
const deaths = (n: number): RegexCheck => ({ regex: '<bestgamedeaths>(\\d+)<', op: '<=', value: n })
const gravitron = (rank: number): RegexCheck => ({ regex: '<swnbestrank>(\\d+)<', op: '>=', value: rank })

/**
 * VVVVVV. As regras são as que o próprio jogo usa ao arrancar para dar as conquistas em falta a partir de
 * unlock.vvv (código público do jogo: desktop_version/src/main.cpp, e Game::savestats em Game.cpp).
 */
export const VVVVVV: SavePack = {
  id: 'vvvvvv',
  names: ['VVVVVV'],
  steamAppId: 70300,
  saves: ['%DOCUMENTS%\\VVVVVV\\saves\\unlock.vvv'],
  format: 'text',
  rules: {
    vvvvvvgamecomplete: unlock(5),
    vvvvvvgamecompleteflip: unlock(19),
    vvvvvvmaster: unlock(20),
    vvvvvvcomplete500: deaths(500),
    vvvvvvcomplete250: deaths(250),
    vvvvvvcomplete100: deaths(100),
    vvvvvvcomplete50: deaths(50),
    vvvvvvtimetrial_station1_fixed: rankV(0),
    vvvvvvtimetrial_lab_fixed: rankV(1),
    vvvvvvtimetrial_tower_fixed: rankV(2),
    vvvvvvtimetrial_station2_fixed: rankV(3),
    vvvvvvtimetrial_warp_fixed: rankV(4),
    vvvvvvtimetrial_final_fixed: rankV(5),
    vvvvvvsupgrav5: gravitron(1),
    vvvvvvsupgrav10: gravitron(2),
    vvvvvvsupgrav15: gravitron(3),
    vvvvvvsupgrav20: gravitron(4),
    vvvvvvsupgrav30: gravitron(5),
    vvvvvvsupgrav60: gravitron(6)
  }
}
