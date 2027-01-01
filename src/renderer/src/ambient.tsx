import { createContext, useContext, useEffect } from 'react'
import type { AmbientPalette } from '../../shared/api'

/**
 * Cores do jogo: os ecrãs dizem qual é a arte do jogo em destaque (banner do Início, página do jogo).
 * Os outros ecrãs ficam com a última arte, para a app não mudar de ambiente a cada clique.
 */
export const AmbientArtContext = createContext<(url: string | null) => void>(() => undefined)

/** undefined = ainda não se sabe (fica a última); null = este jogo não tem imagem */
export function useAmbientArt(url: string | null | undefined): void {
  const set = useContext(AmbientArtContext)
  useEffect(() => { if (url !== undefined) set(url) }, [url, set])
}

/**
 * O perfil (v14) escolhe o seu fundo e a sua cor: enquanto está aberto, manda na imagem por trás
 * da janela, no desfoque, no acento e encolhe a barra lateral quando se edita.
 */
export interface ProfileScene {
  /** imagem por trás da janela; null = fundo liso; undefined = a do resto da app */
  art?: string | null
  /** o fundo foi escolhido para o perfil (não é o de origem): passa à frente do fundo HD da app */
  own?: boolean
  /** desfoque dessa imagem, em px */
  blur?: number
  /** acento do perfil (null = o da app) */
  accent?: AmbientPalette | null
  /** barra lateral só com ícones */
  rail?: boolean
}

export const ProfileSceneContext = createContext<(scene: ProfileScene | null) => void>(() => undefined)

export function useProfileScene(scene: ProfileScene): void {
  const set = useContext(ProfileSceneContext)
  const key = JSON.stringify(scene)
  useEffect(() => { set(scene) }, [key, set]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => set(null), [set])
}
