import type { ScenePart } from '../../../shared/cosmetics'
import { api } from '../data'

/** Endereços dos ficheiros de uma cena do cartão, prontos a usar num <video> ou <img>. */
export type SceneUrls = Partial<Record<ScenePart, string>>

const TYPES: Record<ScenePart, string> = { video: 'video/webm', canto: 'image/webp' }
const kept = new Map<string, Promise<SceneUrls | null>>()
/** depois de usar um código, volta a pedir-se tudo */
export const forgetScenes = (): void => kept.clear()

/** owner: de quem é o cartão; null = meu */
export function loadScene(key: string, owner: string | null): Promise<SceneUrls | null> {
  const id = `${owner ?? ''}:${key}`
  const hit = kept.get(id)
  if (hit) return hit
  const urls = api().getCardScene(key, owner)
    .then((files) => files && (Object.fromEntries(Object.entries(files).map(([part, bytes]) => [part, URL.createObjectURL(new Blob([bytes], { type: TYPES[part as ScenePart] }))])) as SceneUrls))
    .catch(() => null)
  kept.set(id, urls)
  // sem resposta não fica guardado: a próxima vez volta a pedir
  void urls.then((x) => { if (!x) kept.delete(id) })
  return urls
}
