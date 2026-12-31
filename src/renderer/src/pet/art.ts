import type { PetId } from '../../../shared/pet/settings'
import kitsu from '../assets/pets/kitsu-i.webp'
import ouro from '../assets/pets/ouro-i.webp'
import fenix from '../assets/pets/fenix-i.webp'
import gelatina from '../assets/pets/gelatina-i.webp'
import sombra from '../assets/pets/sombra-i.webp'
import geada from '../assets/pets/geada-i.webp'
import grifo from '../assets/pets/grifo-i.webp'

export const PET_ICON: Record<PetId, string> = { kitsu, ouro, fenix, gelatina, sombra, geada, grifo }

/** A folha de cada pet, só quando é precisa. Vem dentro do código (data:), porque uma imagem lida de file:// não deixa ver os pontos transparentes. */
const SHEETS: Record<PetId, () => Promise<{ default: string }>> = {
  kitsu: () => import('../assets/pets/kitsu.webp?inline'),
  ouro: () => import('../assets/pets/ouro.webp?inline'),
  fenix: () => import('../assets/pets/fenix.webp?inline'),
  gelatina: () => import('../assets/pets/gelatina.webp?inline'),
  sombra: () => import('../assets/pets/sombra.webp?inline'),
  geada: () => import('../assets/pets/geada.webp?inline'),
  grifo: () => import('../assets/pets/grifo.webp?inline')
}
export async function loadSheet(id: PetId): Promise<HTMLImageElement> {
  const img = new Image()
  img.src = (await SHEETS[id]()).default
  await img.decode()
  return img
}
