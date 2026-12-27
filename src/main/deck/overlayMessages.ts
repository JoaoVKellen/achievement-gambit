import type { OverlayEvent, ToastPayload, ToastPosition } from '../../shared/api'
import type { ToastLook } from '../../shared/appStyle'

/**
 * No Modo de Jogo a Steam abre o Ourox num ecrã X só dos jogos, e o gamescope só aceita overlays no ecrã
 * principal. Por isso o overlay corre noutro processo, ligado a esse ecrã, e pede os dados à app.
 */
export const OVERLAY_FLAG = '--janela-do-overlay'

/** O ecrã X principal do gamescope (o da Steam); os jogos ficam nos seguintes. */
export const ROOT_DISPLAY = ':0'

/** Um aviso de conquista, com o aspeto escolhido em Aparência. */
export interface DeckToasts {
  payload: ToastPayload
  style: ToastLook['style']
  color: string
  position: ToastPosition
}

export type ToOverlay =
  | { t: 'toast'; toast: DeckToasts }
  | { t: 'show' }
  | { t: 'hide' }
  | { t: 'event'; event: OverlayEvent }
  | { t: 'data' }
  | { t: 'reply'; id: number; ok: true; value: unknown }
  | { t: 'reply'; id: number; ok: false; error: string }

export type FromOverlay =
  | { t: 'ready' }
  | { t: 'failed'; error: string }
  | { t: 'call'; id: number; method: string; args: unknown[] }
