import { useEffect, useRef, useState } from 'react'
import { defaultOverlayLayout, type OverlayLayout } from '../../shared/overlayLayout'
import { api } from './data'

export interface OverlayEdit {
  layout: OverlayLayout
  /** muda e grava */
  save(p: Partial<OverlayLayout>): void
  /** muda só o que se vê (a arrastar a opacidade, ou o que o núcleo já gravou) */
  show(p: Partial<OverlayLayout>): void
}

/**
 * A disposição do overlay, que se muda em No jogo, em Notificações e em Música e Discord. Há uma só cópia
 * para as Definições inteiras: cada separador grava por cima do que os outros já mudaram.
 */
export function useOverlayEdit(saved?: OverlayLayout): OverlayEdit {
  const [layout, setLayout] = useState<OverlayLayout>(saved ?? defaultOverlayLayout())
  const now = useRef(layout)
  const put = (l: OverlayLayout): void => { now.current = l; setLayout(l) }
  useEffect(() => { if (saved) put(saved) }, [saved])
  return {
    layout,
    show: (p) => put({ ...now.current, ...p }),
    save: (p) => {
      const before = now.current
      const next = { ...before, ...p }
      put(next)
      void api().setOverlayLayout(next).then(
        // se entretanto mudou outra vez, vale a mudança mais nova
        (l) => { if (now.current === next) put(l) },
        () => { if (now.current === next) put(before) }
      )
    }
  }
}
