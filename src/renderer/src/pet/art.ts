import { OUTFITS, type OutfitId, type PetWear } from '../../../shared/pet/outfits'
import type { PetId } from '../../../shared/pet/settings'
import kitsu from '../assets/pets/kitsu-i.webp'
import ouro from '../assets/pets/ouro-i.webp'
import fenix from '../assets/pets/fenix-i.webp'
import gelatina from '../assets/pets/gelatina-i.webp'
import sombra from '../assets/pets/sombra-i.webp'
import geada from '../assets/pets/geada-i.webp'
import grifo from '../assets/pets/grifo-i.webp'
import { FH, FW, type Sheet } from './draw'
import { HEADS, STAMPS, type Head, type Stamp } from './heads'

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
const OUTFIT_SHEETS: Record<OutfitId, () => Promise<{ default: string }>> = {
  'kitsu-samurai': () => import('../assets/pets/roupas/kitsu-samurai.webp?inline'),
  'ouro-feiticeiro': () => import('../assets/pets/roupas/ouro-feiticeiro.webp?inline'),
  'fenix-astronauta': () => import('../assets/pets/roupas/fenix-astronauta.webp?inline'),
  'gelatina-pirata': () => import('../assets/pets/roupas/gelatina-pirata.webp?inline'),
  'sombra-cavaleiro': () => import('../assets/pets/roupas/sombra-cavaleiro.webp?inline'),
  'geada-viking': () => import('../assets/pets/roupas/geada-viking.webp?inline'),
  'grifo-detetive': () => import('../assets/pets/roupas/grifo-detetive.webp?inline')
}
async function image(from: Promise<{ default: string }>): Promise<HTMLImageElement> {
  const img = new Image()
  img.src = (await from).default
  await img.decode()
  return img
}

/** espaço a mais por cima de cada quadro, quando há um acessório na cabeça */
const TOP = 100
/** Pinta o acessório em todos os quadros de uma vez: depois disso, desenhar o pet custa o mesmo que sem ele. */
function wearHat(sheet: HTMLImageElement, pieces: HTMLImageElement, heads: readonly Head[], stamps: readonly [Stamp, Stamp]): Sheet {
  const c = document.createElement('canvas'), rows = Math.round(sheet.naturalHeight / FH), H = FH + TOP
  c.width = sheet.naturalWidth
  c.height = rows * H
  const g = c.getContext('2d')
  if (!g) return { img: sheet, top: 0 }
  for (let r = 0; r < rows; r++) g.drawImage(sheet, 0, r * FH, c.width, FH, 0, r * H + TOP, c.width, FH)
  g.imageSmoothingQuality = 'high'
  heads.forEach(([view, x, y, angle, scale], i) => {
    const col = i % 4, row = i >> 2, s = stamps[view], k = s.width / s.w
    // no banho (os dois últimos quadros da segunda linha) tira-o
    if (row >= rows || (row === 1 && col > 1)) return
    g.save()
    g.beginPath(); g.rect(col * FW, row * H, FW, H); g.clip()
    g.translate(col * FW + x, row * H + TOP + y)
    g.rotate((angle * Math.PI) / 180); g.scale(scale, scale)
    g.translate(s.dx, s.dy); g.rotate((s.angle * Math.PI) / 180)
    g.drawImage(pieces, s.sx, 0, s.w, s.h, (-s.w * k) / 2, (-s.h * k) / 2, s.w * k, s.h * k)
    g.restore()
  })
  return { img: c, top: TOP }
}

/** O desenho do pet com o que tem vestido. Uma peça que não é dele não conta. */
export async function loadSheet(id: PetId, wear: PetWear = {}): Promise<Sheet> {
  const { outfit, hat } = wear
  const img = await image(outfit && OUTFITS[outfit]?.pet === id ? OUTFIT_SHEETS[outfit]() : SHEETS[id]())
  const heads = HEADS[id], stamps = hat ? STAMPS[hat]?.[id] : undefined
  return heads && stamps ? wearHat(img, await image(import('../assets/pets/roupas/acessorios.webp?inline')), heads, stamps) : { img, top: 0 }
}
