import { join } from 'node:path'
import { BrowserWindow, globalShortcut, screen } from 'electron'
import { DATA_CHANGED_CHANNEL, OVERLAY_EVENT_CHANNEL } from '../../shared/api'

const WIDTH = 640, HEIGHT = 520
/** escondida há este tempo, a janela sai da memória */
const IDLE_MS = 10 * 60_000

export interface QuickWindow { toggle(): void; hide(): void; destroy(): void }

/** Procura rápida: uma caixa por cima de tudo, no ecrã onde está o rato. Esc ou carregar fora fecha. */
export function createQuickWindow(preload: string): QuickWindow {
  let win: BrowserWindow | null = null
  let idle: NodeJS.Timeout | null = null
  const alive = (): BrowserWindow | null => (win && !win.isDestroyed() ? win : null)

  function make(): BrowserWindow {
    const w = new BrowserWindow({
      width: WIDTH, height: HEIGHT, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, minimizable: false, maximizable: false,
      fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, thickFrame: false, show: false, title: 'Ourox',
      webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true }
    })
    w.setAlwaysOnTop(true, 'screen-saver')
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    w.webContents.on('will-navigate', (e) => e.preventDefault())
    w.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'Escape') { e.preventDefault(); hide() } })
    w.on('blur', hide)
    w.on('closed', () => { if (win === w) win = null })
    const dev = process.env['ELECTRON_RENDERER_URL']
    if (dev) void w.loadURL(`${dev}?rapida=1`)
    else void w.loadFile(join(__dirname, '../renderer/index.html'), { search: 'rapida=1' })
    return w
  }
  function show(): void {
    if (idle) { clearTimeout(idle); idle = null }
    const fresh = !alive()
    const w = alive() ?? (win = make())
    const { workArea: a } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const bounds = { x: Math.round(a.x + (a.width - WIDTH) / 2), y: Math.round(a.y + a.height * 0.18), width: WIDTH, height: Math.min(HEIGHT, a.height) }
    const reveal = (): void => {
      if (w.isDestroyed()) return
      w.setBounds(bounds)
      w.show()
      // com escalas diferentes entre ecrãs, o tamanho dado à janela escondida pode sair errado
      w.setBounds(bounds)
      w.focus()
      w.webContents.send(OVERLAY_EVENT_CHANNEL, { kind: 'opening' })
      w.webContents.send(DATA_CHANGED_CHANNEL, null)
    }
    if (fresh || w.webContents.isLoading()) w.once('ready-to-show', reveal)
    else reveal()
  }
  function hide(): void {
    const w = alive()
    if (!w || !w.isVisible()) return
    w.hide()
    idle = setTimeout(destroy, IDLE_MS)
  }
  function destroy(): void {
    if (idle) { clearTimeout(idle); idle = null }
    alive()?.destroy()
    win = null
  }
  return { toggle: () => (alive()?.isVisible() ? hide() : show()), hide, destroy }
}

export interface QuickHotkey {
  update(p: { on?: boolean; accel?: string; playing?: boolean }): void
  /** troca as teclas; false (e ficam as de antes) se estiverem ocupadas */
  change(accel: string): boolean
  /** outra app está a usar as teclas */
  taken(): boolean
}

/** Teclas da procura rápida. Com um jogo aberto não as usa: ficam para o jogo. */
export function quickHotkey(onPress: () => void): QuickHotkey {
  const want = { on: false, accel: '', playing: false }
  let current: string | null = null
  const reg = (a: string): boolean => { try { return globalShortcut.register(a, onPress) } catch { return false } }
  const free = (): void => { if (current) globalShortcut.unregister(current); current = null }
  const active = (): boolean => want.on && !want.playing && want.accel !== ''
  return {
    update(p) {
      Object.assign(want, p)
      if (current && (!active() || current !== want.accel)) free()
      if (!current && active() && reg(want.accel)) current = want.accel
    },
    change(accel) {
      if (active() && accel !== current) {
        // experimenta primeiro: as de antes só saem quando as novas servem
        if (!reg(accel)) return false
        free()
        current = accel
      }
      want.accel = accel
      return true
    },
    taken: () => active() && current === null
  }
}
