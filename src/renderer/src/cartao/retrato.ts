import { api } from '../data'
import { sheet } from './desenho'


/** A parte da janela a fotografar; null se o cartão não estiver todo à vista. */
export function portraitArea(r: { left: number; top: number; width: number; height: number }, view: { width: number; height: number }): { x: number; y: number; width: number; height: number } | null {
  if (r.width < 1 || r.height < 1 || r.left < 0 || r.top < 0 || r.left + r.width > view.width || r.top + r.height > view.height) return null
  const x = Math.floor(r.left), y = Math.floor(r.top)
  return { x, y, width: Math.ceil(r.left + r.width) - x, height: Math.ceil(r.top + r.height) - y }
}

/** espera que o cartão e o que está à volta dele acabem de entrar */
async function settled(card: HTMLElement): Promise<void> {
  const moving: Promise<unknown>[] = []
  for (let el: HTMLElement | null = card; el; el = el.parentElement) {
    for (const a of el.getAnimations?.() ?? []) if (Number(a.effect?.getComputedTiming().endTime) < 1500) moving.push(a.finished)
  }
  await Promise.race([Promise.allSettled(moving), new Promise((done) => setTimeout(done, 1500))])
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
}

/**
 * Uma fotografia do cartão em W por H píxeis, para a luz da cena o dobrar e desfocar. Tira-a a própria janela e não sai dela.
 * Se não der (cartão meio fora do ecrã), fica só a cor de fundo.
 */
export async function portrait(card: HTMLElement, W: number, H: number): Promise<HTMLCanvasElement> {
  await settled(card)
  const [canvas, g] = sheet(W, H)
  g.fillStyle = getComputedStyle(card).getPropertyValue('--cd').trim() || '#17151B'
  g.fillRect(0, 0, W, H)
  const box = card.getBoundingClientRect()
  const area = portraitArea(box, { width: window.innerWidth, height: window.innerHeight })
  const bytes = area && (await api().capturePart(area).catch(() => null))
  if (!bytes) return canvas
  const image = await createImageBitmap(new Blob([bytes as BlobPart], { type: 'image/png' })).catch(() => null)
  if (!image) return canvas
  // a tela da cena ocupa o cartão por dentro da borda
  const zoom = box.width / card.offsetWidth
  const k = image.width / area.width
  const left = box.left + card.clientLeft * zoom - area.x, top = box.top + card.clientTop * zoom - area.y
  g.imageSmoothingQuality = 'high'
  g.drawImage(image, left * k, top * k, card.clientWidth * zoom * k, card.clientHeight * zoom * k, 0, 0, W, H)
  image.close()
  return canvas
}
