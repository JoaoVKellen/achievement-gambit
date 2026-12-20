/**
 * Atualizações pelo GitHub Releases (JoaoVKellen/achievement-gambit). Se OWNER/REPO voltarem a ser marcadores de posição
 * (iguais aos de electron-builder.yml), as atualizações ficam desligadas.
 */
export const UPDATE_OWNER = 'JoaoVKellen'
export const UPDATE_REPO = 'achievement-gambit'

/** Procura de hora a hora, para quem deixa a app aberta. */
export const UPDATE_INTERVAL_MS = 60 * 60 * 1000

const PLACEHOLDERS = new Set(['OWNER', 'REPO', ''])

export function shouldCheckForUpdates(o: { isPackaged: boolean; owner: string; repo: string }): boolean {
  if (!o.isPackaged) return false
  return !PLACEHOLDERS.has(o.owner.trim()) && !PLACEHOLDERS.has(o.repo.trim())
}

interface Updater {
  autoInstallOnAppQuit: boolean
  on(event: 'error', cb: (e: unknown) => void): unknown
  on(event: 'update-downloaded', cb: (info: { version?: string }) => void): unknown
  checkForUpdates(): Promise<unknown>
  quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void
}

let readyVersion: string | null = null
let updater: Updater | null = null

/** Versão já descarregada e pronta a instalar. */
export function updateReady(): string | null {
  return readyVersion
}

/** Fecha a app, instala e volta a abrir. */
export function installUpdate(): void {
  if (updater && readyVersion) updater.quitAndInstall(true, true)
}

/**
 * Procura já e depois de hora a hora; descarrega em segundo plano e avisa a interface quando
 * estiver pronta (onReady). Instala também ao fechar a app. Nunca lança.
 */
export async function startUpdates(
  isPackaged: boolean,
  onReady: (version: string) => void,
  log: (...a: unknown[]) => void = console.warn,
  load: () => Promise<Updater> = async () => (await import('electron-updater')).autoUpdater as unknown as Updater,
  every: (fn: () => void, ms: number) => unknown = (fn, ms) => setInterval(fn, ms)
): Promise<void> {
  if (!shouldCheckForUpdates({ isPackaged, owner: UPDATE_OWNER, repo: UPDATE_REPO })) return
  try {
    const u = await load()
    updater = u
    u.autoInstallOnAppQuit = true
    u.on('error', (e) => log('Atualizações: erro', e))
    u.on('update-downloaded', (info) => {
      readyVersion = info?.version ?? 'nova'
      onReady(readyVersion)
    })
    const check = (): void => {
      if (readyVersion) return
      u.checkForUpdates().catch((e) => log('Atualizações: não foi possível verificar', e))
    }
    check()
    every(check, UPDATE_INTERVAL_MS)
  } catch (e) {
    log('Atualizações: não foi possível verificar', e)
  }
}
