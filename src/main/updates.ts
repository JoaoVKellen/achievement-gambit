import type { ManualCheck } from '../shared/api'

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

/**
 * O electron-updater é CommonJS: num import() dinâmico o autoUpdater só existe em `default`
 * (até à 0.5.4 lia-se só o nome direto, que vinha vazio, e as atualizações automáticas nunca arrancavam).
 */
export function pickAutoUpdater(mod: unknown): Updater {
  const m = mod as { autoUpdater?: Updater; default?: { autoUpdater?: Updater } } | null
  const u = m?.autoUpdater ?? m?.default?.autoUpdater
  if (!u || typeof u.checkForUpdates !== 'function') throw new Error('electron-updater sem autoUpdater')
  return u
}

async function loadElectronUpdater(): Promise<Updater> {
  return pickAutoUpdater(await import('electron-updater'))
}

let readyVersion: string | null = null
/** a app instalada devia ter atualizações (para distinguir "desenvolvimento" de "falhou a arrancar") */
let enabled = false
let found: { version: string; percent: number } | null = null
let updater: Updater | null = null
/** pedido pelo botão "Procurar atualizações": instala logo que acabar de descarregar */
let installWhenReady = false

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
  installWhenReady = false
  enabled = false
}

/** A versão Portátil (electron-builder define esta variável) não se atualiza sozinha. */
export function isPortable(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env['PORTABLE_EXECUTABLE_FILE'])
}

/** Página onde se descarrega a versão nova à mão (Portátil). */
export const RELEASES_URL = `https://github.com/${UPDATE_OWNER}/${UPDATE_REPO}/releases/latest`

/**
 * Botão "Procurar atualizações": procura já e, se houver versão nova, descarrega-a e instala-a
 * logo que acabar (fecha a app, instala e volta a abrir). Se já estiver descarregada, instala agora. Nunca lança.
 */
export async function checkNow(portable = isPortable(), log: (...a: unknown[]) => void = console.warn): Promise<ManualCheck> {
  if (portable) return { status: 'unavailable', reason: 'portable' }
  const u = updater
  if (!u) return enabled ? { status: 'error' } : { status: 'unavailable', reason: 'dev' }
  if (readyVersion) {
    u.quitAndInstall(true, true)
    return { status: 'installing', version: readyVersion }
  }
  installWhenReady = true
  try {
    const r = (await u.checkForUpdates()) as { isUpdateAvailable?: boolean; updateInfo?: { version?: string } } | null | undefined
    if (readyVersion) return { status: 'installing', version: readyVersion }
    const version = found?.version ?? (r?.isUpdateAvailable ? r.updateInfo?.version : undefined)
    if (version) return { status: 'downloading', version }
    installWhenReady = false
    return { status: 'latest' }
  } catch (e) {
    installWhenReady = false
    log('Atualizações: não foi possível verificar', e)
    return publishing(e) ? { status: 'error', reason: 'a-publicar' } : { status: 'error' }
  }
}

/** A release mais recente ainda não tem o latest.yml (está a ser publicada neste momento). */
export function publishing(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e)
  return /latest(-linux)?\.yml|HttpError: 404|status code 404/i.test(msg)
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
  load: () => Promise<Updater> = loadElectronUpdater,
  every: (fn: () => void, ms: number) => unknown = (fn, ms) => setInterval(fn, ms),
  portable = isPortable()
): Promise<void> {
  if (!shouldCheckForUpdates({ isPackaged, owner: UPDATE_OWNER, repo: UPDATE_REPO })) return
  // a Portátil atualiza-se à mão: descarregar o instalador e instalá-lo ao fechar trocava-a pela versão instalada
  if (portable) return
  enabled = true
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
      if (installWhenReady) u.quitAndInstall(true, true)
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
