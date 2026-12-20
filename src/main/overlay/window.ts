import { BrowserWindow, globalShortcut, screen } from 'electron'
import { join } from 'path'
import { DATA_CHANGED_CHANNEL } from '../../shared/api'

/** Atalho global do quick overlay (formato do Electron). */
export const OVERLAY_ACCELERATOR = 'CommandOrControl+Shift+G'

export interface Overlay {
  toggle(): void
  hide(): void
  isOpen(): boolean
  /** fecha de vez (a janela principal fechou) */
  destroy(): void
}

/**
 * Quick overlay: uma janela transparente do tamanho do ecrã onde está o rato, sempre por cima
 * (aparece em jogos em janela ou sem moldura; o ecrã inteiro exclusivo não deixa nada por cima).
 * Fica criada e escondida, para abrir logo. Abre e fecha com Ctrl+Shift+G; Esc também fecha.
 */
export function createOverlay(opts: { preload: string; onShow?(): void }): Overlay {
  let win: BrowserWindow | null = null

  function make(): BrowserWindow {
    const w = new BrowserWindow({
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      show: false,
      title: 'Achievement Gambit',
      webPreferences: { preload: opts.preload, contextIsolation: true, nodeIntegration: false, sandbox: true }
    })
    w.setAlwaysOnTop(true, 'screen-saver')
    w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    w.webContents.on('will-navigate', (e) => e.preventDefault())
    w.webContents.on('before-input-event', (e, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape') { e.preventDefault(); hide() }
    })
    // clicar noutra janela (o jogo) fecha o overlay, como no iOS
    w.on('blur', () => hide())
    w.on('closed', () => { if (win === w) win = null })
    const dev = process.env['ELECTRON_RENDERER_URL']
    if (dev) void w.loadURL(`${dev}?overlay=1`)
    else void w.loadFile(join(__dirname, '../renderer/index.html'), { search: 'overlay=1' })
    return w
  }

  function show(): void {
    if (!win || win.isDestroyed()) win = make()
    const w = win
    const { bounds } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    w.setBounds(bounds)
    // os dados (sessão, conquistas) refrescam a cada abertura
    w.webContents.send(DATA_CHANGED_CHANNEL)
    const reveal = (): void => { if (!w.isDestroyed()) { w.show(); w.focus(); opts.onShow?.() } }
    if (w.webContents.isLoading()) w.once('ready-to-show', reveal)
    else reveal()
  }

  function hide(): void {
    if (win && !win.isDestroyed() && win.isVisible()) win.hide()
  }

  return {
    toggle() {
      if (win && !win.isDestroyed() && win.isVisible()) hide()
      else show()
    },
    hide,
    isOpen: () => !!win && !win.isDestroyed() && win.isVisible(),
    destroy() { if (win && !win.isDestroyed()) win.destroy(); win = null }
  }
}

/** Regista o atalho global; devolve false se outra app já o tiver. */
export function registerOverlayHotkey(overlay: Overlay): boolean {
  try {
    return globalShortcut.register(OVERLAY_ACCELERATOR, () => overlay.toggle())
  } catch {
    return false
  }
}
