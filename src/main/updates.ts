/**
 * Atualizações pelo GitHub Releases (JoaoVKellen/achievement-gambit). Se OWNER/REPO voltarem a ser marcadores de posição
 * (iguais aos de electron-builder.yml), as atualizações ficam desligadas.
 */
export const UPDATE_OWNER = 'JoaoVKellen'
export const UPDATE_REPO = 'achievement-gambit'

const PLACEHOLDERS = new Set(['OWNER', 'REPO', ''])

export function shouldCheckForUpdates(o: { isPackaged: boolean; owner: string; repo: string }): boolean {
  if (!o.isPackaged) return false
  return !PLACEHOLDERS.has(o.owner.trim()) && !PLACEHOLDERS.has(o.repo.trim())
}

/** Nunca lança: um erro de atualização só vai para o registo. */
export async function checkForUpdates(isPackaged: boolean, log: (...a: unknown[]) => void = console.warn): Promise<void> {
  if (!shouldCheckForUpdates({ isPackaged, owner: UPDATE_OWNER, repo: UPDATE_REPO })) return
  try {
    const { autoUpdater } = await import('electron-updater')
    autoUpdater.on('error', (e) => log('Atualizações: erro', e))
    await autoUpdater.checkForUpdatesAndNotify()
  } catch (e) {
    log('Atualizações: não foi possível verificar', e)
  }
}
