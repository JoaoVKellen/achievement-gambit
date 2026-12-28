import { useEffect, useState } from 'react'
import { secretSet, type SecretArtKind, type SecretSet } from '../../shared/cosmetics'
import { api } from './data'

/** Imagens da cosmética. Só o PC as usa: a app do telemóvel não importa este ficheiro. */
const files = import.meta.glob('./assets/cosmetica/**/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const file = (dir: string, name: string): string | undefined => files[`./assets/cosmetica/${dir}/${name}.webp`]

export type SceneFile = 'a' | 'b' | 't'
/** a: a mexer; b: parado; t: miniatura */
export const sceneSrc = (key: string, kind: SceneFile): string | undefined => file('cena', `${kind}-${key}`)
/** a moldura do perfil; Eclipses e Caveiras são as mesmas bordas dos temas */
export const outlineSrc = (key: string): string | undefined => file('moldura', key) ?? file('borda', key)
export const borderSrc = (key: string): string | undefined => file('borda', key)
export const fxSrc = (key: string): string | undefined => file('efeito', key)
export const overSrc = (key: string): string | undefined => file('sobre', key)
export const openingSrc = (key: string): string | undefined => file('abertura', key)

export type SecretArt = Partial<Record<SecretArtKind, string>>
export interface SecretInfo { set: SecretSet; art: SecretArt }

const KEEP_MS = 5 * 60_000
const seen = new Map<string, { at: number; info: Promise<SecretInfo | null> }>()
/** depois de usar um código, volta a pedir-se tudo */
export const forgetSecrets = (): void => seen.clear()

/** O conjunto com código de uma chave "x:<conjunto>" (owner: de quem é o perfil; null = meu). */
export function useSecret(key: string, owner: string | null): SecretInfo | null {
  const slug = secretSet(key)
  const [info, setInfo] = useState<SecretInfo | null>(null)
  useEffect(() => {
    let live = true
    setInfo(null)
    if (!slug) return
    const id = `${owner ?? ''}:${slug}`
    let hit = seen.get(id)
    if (!hit || Date.now() - hit.at > KEEP_MS) {
      hit = { at: Date.now(), info: api().getSecretSet(slug, owner).catch(() => null) }
      seen.set(id, hit)
      // sem resposta não fica guardado: a próxima vez volta a pedir
      void hit.info.then((x) => { if (!x) seen.delete(id) })
    }
    void hit.info.then((x) => { if (live) setInfo(x) })
    return () => { live = false }
  }, [slug, owner])
  return info
}
