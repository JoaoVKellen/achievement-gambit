import { createContext, useContext, useEffect, useState } from 'react'
import { isCardImage, isKnight, type CardImageKind, type KnightPose } from '../../../../shared/cardFree'
import { ArtOwner } from '../../components/Cosmetics'
import { cardArt, stickerSrc } from '../../cosmeticArt'
import { api } from '../../data'

/**
 * As imagens de um cartão Novo: a versão de cada uma que está guardada e, no editor, as que ainda não se guardaram
 * ("nova:<n>", em data: URL).
 */
export interface CardImages { versions: Partial<Record<CardImageKind, string>>; drafts?: Record<string, string> }
export const CardImagesContext = createContext<CardImages>({ versions: {} })

const KEEP = 18
const kept = new Map<string, Promise<string | null>>()
export const forgetCardImages = (): void => kept.clear()
function load(id: string, ask: () => Promise<string | null>): Promise<string | null> {
  const hit = kept.get(id) ?? ask().catch(() => null)
  // a usada há mais tempo é a primeira a sair
  kept.delete(id)
  kept.set(id, hit)
  if (kept.size > KEEP) kept.delete(kept.keys().next().value as string)
  // sem resposta não fica guardado: a próxima vez volta a pedir
  void hit.then((url) => { if (!url && kept.get(id) === hit) kept.delete(id) })
  return hit
}
const knight = async (pose: KnightPose, owner: string | null): Promise<string | null> => {
  const bytes = await api().getCardFigure(pose, owner)
  return bytes ? URL.createObjectURL(new Blob([bytes], { type: 'image/webp' })) : null
}

/** O endereço de uma imagem de uma peça ou do fundo; null enquanto não chega, ou se já não existir. */
export function useCardImage(key: string | undefined): string | null {
  const owner = useContext(ArtOwner)
  const { versions, drafts } = useContext(CardImagesContext)
  const version = isCardImage(key) ? versions[key] : undefined
  const id = version ? `${owner ?? ''}:${key}:${version}` : isKnight(key) ? `${owner ?? ''}:${key}` : ''
  const [got, setGot] = useState<{ id: string; url: string } | null>(null)
  useEffect(() => {
    if (!id) return
    let live = true
    void load(id, () => (isKnight(key) ? knight(key, owner) : api().getCardImage(key as CardImageKind, owner, version as string)))
      .then((url) => { if (live && url) setGot({ id, url }) })
    return () => { live = false }
  }, [id, key, owner, version])
  if (!key) return null
  if (id) return got?.id === id ? got.url : null
  return drafts?.[key] ?? cardArt(key) ?? stickerSrc(key) ?? null
}
