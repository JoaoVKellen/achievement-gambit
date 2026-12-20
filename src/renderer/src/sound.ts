import type { GambitApi, NotificationSoundData } from '../../shared/api'

/** Toca um som de notificação; falhas (som bloqueado, ficheiro estragado) ficam em silêncio. */
export function playSound(sound: NotificationSoundData | null): HTMLAudioElement | null {
  if (!sound) return null
  try {
    const a = new Audio(sound.url)
    a.volume = Math.max(0, Math.min(1, sound.volume))
    void a.play()?.catch(() => undefined)
    return a
  } catch {
    return null
  }
}

/** Pede ao núcleo o som escolhido em Definições › Notificações e toca-o (pop-up de conquista). */
export function playChosenSound(isCancelled: () => boolean = () => false): void {
  const g = (window as unknown as { gambit?: Partial<GambitApi> }).gambit
  if (!g?.getNotificationSound) return
  g.getNotificationSound()
    .then((s) => {
      if (!isCancelled()) playSound(s)
    })
    .catch(() => undefined)
}
