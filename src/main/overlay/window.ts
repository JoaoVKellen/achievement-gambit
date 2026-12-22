import { BrowserWindow, globalShortcut, screen } from 'electron'
import { join } from 'path'
import { OVERLAY_LEAVE_MS } from '../../shared/overlayLayout'
import { DATA_CHANGED_CHANNEL, OVERLAY_EVENT_CHANNEL, type OverlayEvent } from '../../shared/api'

export interface Overlay {
  toggle(): void
  /** abre (se estiver fechado) e manda um aviso à página: arrumar os widgets, escrever no chat */
  open(e?: OverlayEvent): void
  hide(): void
  isOpen(): boolean
  send(e: OverlayEvent): void
  /** fecha de vez (a janela principal fechou) */
  destroy(): void
  /** o ecrã onde está à vista, ou null */
  displayId(): number | null
}

/**
 * Quick overlay: uma janela transparente do tamanho do ecrã onde está o rato, sempre por cima
 * (aparece em jogos em janela ou sem moldura; o ecrã inteiro exclusivo não deixa nada por cima).
 * Fica criada e escondida, para abrir logo. Abre e fecha com Ctrl+Shift+G; Esc também fecha.
 */
export function createOverlay(opts: {
  preload: string
  onShow?(): void
  /** o overlay fechou (os widgets fixos voltam a aparecer) */
  onHide?(): void
  /** false quando a janela principal já fechou: ao esconder, o overlay fecha de vez para não segurar a app aberta */
  keepWindow?(): boolean
}): Overlay {
  let win: BrowserWindow | null = null
  /** a fechar: a janela ainda se vê enquanto os widgets voltam para a ilha, mas já não apanha nada */
  let leaving: ReturnType<typeof setTimeout> | null = null
  const stay = (): boolean => { if (!leaving) return false; clearTimeout(leaving); leaving = null; return true }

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
      // sem moldura invisível do Windows: a janela tem exatamente o tamanho do ecrã
      thickFrame: false,
      show: false,
      title: 'Achievement Gambit',
      webPreferences: { preload: opts.preload, contextIsolation: true, nodeIntegration: false, sandbox: true, autoplayPolicy: 'no-user-gesture-required' }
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
    w.on('closed', () => { if (win === w) { stay(); win = null } })
    const dev = process.env['ELECTRON_RENDERER_URL']
    if (dev) void w.loadURL(`${dev}?overlay=1`)
    else void w.loadFile(join(__dirname, '../renderer/index.html'), { search: 'overlay=1' })
    return w
  }

  function show(then?: () => void): void {
    if (!win || win.isDestroyed()) win = make()
    const w = win
    if (stay()) {
      // voltou a abrir a meio da saída: os widgets dão meia volta, na mesma janela
      w.setIgnoreMouseEvents(false)
      send({ kind: 'opening' })
      w.focus()
      then?.()
      return
    }
    const { bounds } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    w.setBounds(bounds)
    // os dados (sessão, conquistas) refrescam a cada abertura
    w.webContents.send(DATA_CHANGED_CHANNEL)
    const reveal = (): void => {
      if (w.isDestroyed()) return
      w.setIgnoreMouseEvents(false)
      w.show()
      // no Windows, com escalas diferentes entre ecrãs, o tamanho dado à janela escondida pode sair
      // errado (fica maior que o ecrã e o conteúdo sai pelas bordas): volta a pôr depois de mostrar
      w.setBounds(bounds)
      w.focus()
      opts.onShow?.()
      then?.()
    }
    if (w.webContents.isLoading()) w.once('ready-to-show', reveal)
    else reveal()
  }

  function hide(): void {
    if (!win || win.isDestroyed()) return
    if (leaving) return
    if (!win.isVisible()) { gone(); return }
    const w = win
    leaving = setTimeout(gone, OVERLAY_LEAVE_MS)
    send({ kind: 'closing' })
    // o rato e o teclado voltam logo ao jogo, sem esperar pela animação
    w.setIgnoreMouseEvents(true)
    w.blur()
  }

  /** acabou a saída: esconde a janela (ou fecha-a de vez, sem janela principal) */
  function gone(): void {
    leaving = null
    if (!win || win.isDestroyed()) return
    const seen = win.isVisible()
    if (opts.keepWindow && !opts.keepWindow()) { win.destroy(); win = null; opts.onHide?.(); return }
    if (seen) { win.hide(); opts.onHide?.() }
  }

  const send = (e: OverlayEvent): void => { if (win && !win.isDestroyed()) win.webContents.send(OVERLAY_EVENT_CHANNEL, e) }

  return {
    toggle() {
      if (win && !win.isDestroyed() && win.isVisible() && !leaving) hide()
      else show()
    },
    open(e) {
      if (win && !win.isDestroyed() && win.isVisible() && !leaving) { win.focus(); if (e) send(e) }
      else show(e ? () => send(e) : undefined)
    },
    hide,
    isOpen: () => !!win && !win.isDestroyed() && win.isVisible() && !leaving,
    send,
    destroy() { stay(); if (win && !win.isDestroyed()) win.destroy(); win = null },
    displayId: () => (win && !win.isDestroyed() && win.isVisible() ? screen.getDisplayMatching(win.getBounds()).id : null)
  }
}

/** Ao fechar a janela principal: um overlay escondido fecha já; um aberto fecha quando for escondido. */
export function releaseOverlay(overlay: Overlay): void {
  if (!overlay.isOpen()) overlay.destroy()
}

/**
 * Atalho global do overlay. `set` troca-o: se o novo estiver ocupado por outra app, volta ao anterior
 * e devolve false.
 */
export function overlayHotkey(overlay: Overlay, initial: string): { set(accel: string): boolean; current(): string; unregister(): void } {
  let current: string | null = null
  const reg = (accel: string): boolean => {
    try { return globalShortcut.register(accel, () => overlay.toggle()) } catch { return false }
  }
  const unreg = (accel: string | null): void => { if (accel) { try { globalShortcut.unregister(accel) } catch { /* já saiu */ } } }
  if (reg(initial)) current = initial
  else console.warn('Atalho do quick overlay ocupado por outra app:', initial)
  return {
    set(accel) {
      if (accel === current) return true
      const old = current
      unreg(old)
      if (reg(accel)) { current = accel; return true }
      if (old && reg(old)) current = old
      else current = null
      return false
    },
    current: () => current ?? initial,
    unregister() { unreg(current); current = null }
  }
}
