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
  on(event: 'update-available', cb: (info: { version?: string }) => void): unknown
  on(event: 'download-progress', cb: (p: { percent?: number }) => void): unknown
  on(event: 'update-downloaded', cb: (info: { version?: string }) => void): unknown
  checkForUpdates(): Promise<unknown>
  quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void
}

let readyVersion: string | null = null
let found: { version: string; percent: number } | null = null
let updater: Updater | null = null

/** Versão já descarregada e pronta a instalar. */
export function updateReady(): string | null {
  return readyVersion
}

/** Atualização encontrada: a descarregar (com a percentagem) ou pronta. */
export function updateState(): { version: string; percent: number; ready: boolean } | null {
  if (readyVersion) return { version: readyVersion, percent: 100, ready: true }
  return found ? { ...found, ready: false } : null
}

export function resetUpdatesForTests(): void {
  readyVersion = null
  found = null
  updater = null
}

/** Fecha a app, instala e volta a abrir. */
export function installUpdate(): void {
  if (updater && readyVersion) updater.quitAndInstall(true, true)
}

/**
 * Procura já e depois de hora a hora; descarrega em segundo plano e avisa a interface quando
 * encontra uma versão, durante o download e quando estiver pronta (onReady). Instala também ao fechar a app. Nunca lança.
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
    u.on('update-available', (info) => {
      found = { version: info?.version ?? 'nova', percent: 0 }
      onReady(found.version)
    })
    let lastStep = -1
    u.on('download-progress', (p) => {
      if (!found) return
      found.percent = Math.max(0, Math.min(100, Math.round(p?.percent ?? 0)))
      // avisa a interface de 10 em 10%
      const step = Math.floor(found.percent / 10)
      if (step !== lastStep) {
        lastStep = step
        onReady(found.version)
      }
    })
    u.on('update-downloaded', (info) => {
      readyVersion = info?.version ?? found?.version ?? 'nova'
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
