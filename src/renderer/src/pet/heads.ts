import type { HatId } from '../../../shared/pet/outfits'
import type { PetId } from '../../../shared/pet/settings'

/** A cabeça em cada quadro da folha: vista (0 de frente, 1 de lado), centro x e y, ângulo em graus e escala. Quatro quadros por linha. */
export type Head = readonly [view: 0 | 1, x: number, y: number, angle: number, scale: number]
export const HEADS: Partial<Record<PetId, readonly Head[]>> = {
  kitsu: [
    [0, 222, 132, 0, 1], [0, 222, 132, 0, 1], [0, 214, 132, 0, 1], [0, 222, 132, 0, 1],
    [0, 240, 248, 28, 0.92], [0, 240, 248, 28, 0.92], [0, 224, 124, 0, 1], [0, 224, 126, 0, 1],
    [1, 235, 129, 0, 1], [1, 235, 129, 0, 1], [1, 235, 129, 0, 1], [1, 235, 129, 0, 1],
    [1, 249, 133, 0, 1], [1, 249, 129, 0, 1], [1, 249, 133, 0, 1], [1, 251, 131, 4, 1],
    [0, 216, 102, 0, 1], [0, 210, 100, 0, 1], [0, 224, 100, 0, 1], [0, 206, 100, 0, 1],
    [0, 240, 182, 0, 0.92], [0, 224, 134, -4, 0.92], [0, 208, 136, -4, 0.92], [0, 208, 160, -8, 0.92],
    [1, 197, 123, -20, 1], [1, 201, 119, -20, 1], [1, 207, 125, -16, 1], [1, 197, 123, -20, 1],
    [1, 197, 123, -20, 1], [1, 201, 119, -20, 1], [1, 207, 125, -16, 1], [1, 197, 123, -20, 1]
  ],
  sombra: [
    [0, 198, 136, 0, 1], [0, 198, 136, 0, 1], [0, 200, 134, 0, 1], [0, 198, 134, 0, 1],
    [1, 243, 229, 20, 0.92], [1, 243, 229, 20, 0.92], [0, 198, 126, 0, 1], [0, 198, 124, 0, 1],
    [1, 239, 127, 0, 1], [1, 239, 127, 0, 1], [1, 237, 127, 0, 1], [1, 239, 127, 0, 1],
    [1, 251, 135, 0, 1], [1, 251, 135, 0, 1], [1, 249, 135, 0, 1], [1, 251, 135, 0, 1],
    [0, 194, 104, 0, 1], [0, 194, 104, 0, 1], [0, 200, 102, 0, 1], [0, 200, 104, 0, 1],
    [1, 245, 191, 0, 1], [1, 197, 139, -8, 1], [1, 237, 255, -4, 0.92], [0, 200, 160, 4, 0.92]
  ]
}

/** Um acessório de frente e de lado: recorte na imagem das peças, e onde fica em relação ao centro da cabeça. */
export interface Stamp { sx: number; w: number; h: number; dx: number; dy: number; width: number; angle: number }
const at = (sx: number, w: number, h: number, dx: number, dy: number, width: number, angle = 0): Stamp => ({ sx, w, h, dx, dy, width, angle })
export const STAMPS: Record<HatId, Partial<Record<PetId, readonly [Stamp, Stamp]>>> = {
  coroa: {
    kitsu: [at(0, 110, 100, 2, -86, 88, 12), at(0, 110, 100, -6, -82, 82, 12)],
    sombra: [at(0, 110, 100, -2, -74, 64, 12), at(0, 110, 100, 2, -66, 60, 12)]
  },
  oculos: {
    kitsu: [at(200, 190, 110, 0, -36, 166), at(400, 170, 110, -4, -22, 150)],
    sombra: [at(200, 190, 110, -4, -8, 160), at(200, 190, 110, 10, -8, 150)]
  }
}
