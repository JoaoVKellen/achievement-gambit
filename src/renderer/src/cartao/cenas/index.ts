import type { CardSceneKey } from '../../../../shared/cosmetics'
import type { ScenePlayer, Stage } from '../desenho'
import { abismo } from './abismo'
import { asas } from './asas'
import { buraco } from './buraco'
import { cofre } from './cofre'
import { dragao } from './dragao'
import { eclipse } from './eclipse'
import { selo } from './selo'
import { tinta } from './tinta'
import { vapor } from './vapor'

interface OpenScene {
  play: (s: Stage) => ScenePlayer | null
  /** imagens da app (assets/cosmetica/cartao) */
  pictures: string[]
  /** precisa de uma fotografia do cartão, para o dobrar ou desfocar */
  portrait: boolean
}
/** As cenas de todos: a arte vem com a app. As que abrem com código estão em tempestade.ts e pesca.ts. */
export const OPEN_SCENES: Partial<Record<CardSceneKey, OpenScene>> = {
  buraco: { play: buraco, pictures: [], portrait: true },
  eclipse: { play: eclipse, pictures: [], portrait: true },
  selo: { play: selo, pictures: ['selo'], portrait: true },
  abismo: { play: abismo, pictures: [], portrait: true },
  dragao: { play: dragao, pictures: ['dr-cima', 'dr-maxilar'], portrait: true },
  asas: { play: asas, pictures: ['as-asa', 'as-pena1', 'as-pena2', 'as-pena3'], portrait: true },
  cofre: { play: cofre, pictures: ['co-caixa', 'co-tampa', 'co-moeda', 'co-verde', 'co-azul', 'co-calice', 'co-chave', 'co-anel'], portrait: true },
  vapor: { play: vapor, pictures: [], portrait: true },
  tinta: { play: tinta, pictures: ['tinta'], portrait: false }
}
