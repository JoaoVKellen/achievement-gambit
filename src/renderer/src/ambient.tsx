import { createContext, useContext, useEffect } from 'react'

/**
 * Cores do jogo: os ecrãs dizem qual é a arte do jogo em destaque (banner do Início, página do jogo).
 * Os outros ecrãs ficam com a última arte, para a app não mudar de ambiente a cada clique.
 */
export const AmbientArtContext = createContext<(url: string | null) => void>(() => undefined)

export function useAmbientArt(url: string | null | undefined): void {
  const set = useContext(AmbientArtContext)
  useEffect(() => { if (url) set(url) }, [url, set])
}
