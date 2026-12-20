import { beforeEach, describe, expect, it, vi } from 'vitest'

const shortcuts = new Map<string, () => void>()
const windows: FakeWindow[] = []

class FakeWindow {
  visible = false
  destroyed = false
  handlers = new Map<string, () => void>()
  webContents = {
    setWindowOpenHandler: vi.fn(), on: vi.fn(), send: vi.fn(), isLoading: () => false
  }
  constructor() { windows.push(this) }
  setAlwaysOnTop = vi.fn()
  setVisibleOnAllWorkspaces = vi.fn()
  setBounds = vi.fn()
  loadFile = vi.fn(async () => undefined)
  loadURL = vi.fn(async () => undefined)
  on(ev: string, cb: () => void): this { this.handlers.set(ev, cb); return this }
  once(ev: string, cb: () => void): this { return this.on(ev, cb) }
  show(): void { this.visible = true }
  hide(): void { this.visible = false }
  focus(): void { /* nada */ }
  isVisible(): boolean { return this.visible }
  isDestroyed(): boolean { return this.destroyed }
  destroy(): void { this.destroyed = true; this.visible = false; this.handlers.get('closed')?.() }
}

vi.mock('electron', () => ({
  BrowserWindow: FakeWindow,
  globalShortcut: {
    register: (accel: string, cb: () => void) => { if (shortcuts.has(accel)) return false; shortcuts.set(accel, cb); return true },
    unregister: (accel: string) => { shortcuts.delete(accel) }
  },
  screen: { getCursorScreenPoint: () => ({ x: 0, y: 0 }), getDisplayNearestPoint: () => ({ bounds: { x: 0, y: 0, width: 1920, height: 1080 } }) }
}))

const { createOverlay, overlayHotkey, releaseOverlay } = await import('../../src/main/overlay/window')

beforeEach(() => { shortcuts.clear(); windows.length = 0 })

describe('quick overlay', () => {
  it('o atalho fica registado e abre e fecha o overlay', () => {
    const overlay = createOverlay({ preload: 'x.js' })
    const hk = overlayHotkey(overlay, 'CommandOrControl+Shift+G')
    expect(shortcuts.has('CommandOrControl+Shift+G')).toBe(true)
    shortcuts.get('CommandOrControl+Shift+G')?.()
    expect(overlay.isOpen()).toBe(true)
    shortcuts.get('CommandOrControl+Shift+G')?.()
    expect(overlay.isOpen()).toBe(false)
    expect(hk.current()).toBe('CommandOrControl+Shift+G')
  })

  it('trocar para um atalho ocupado volta ao anterior', () => {
    shortcuts.set('Alt+Z', () => undefined)
    const hk = overlayHotkey(createOverlay({ preload: 'x.js' }), 'CommandOrControl+Shift+G')
    expect(hk.set('Alt+Z')).toBe(false)
    expect(hk.current()).toBe('CommandOrControl+Shift+G')
    expect(hk.set('Alt+O')).toBe(true)
    expect(shortcuts.has('Alt+O')).toBe(true)
    expect(shortcuts.has('CommandOrControl+Shift+G')).toBe(false)
  })

  it('sem janela principal, esconder fecha o overlay de vez (não segura a app aberta)', () => {
    let main = true
    const overlay = createOverlay({ preload: 'x.js', keepWindow: () => main })
    overlay.toggle()
    overlay.toggle()
    expect(windows[0].destroyed).toBe(false)
    // a janela principal fecha com o overlay aberto: fica aberto até ser escondido
    overlay.toggle()
    main = false
    releaseOverlay(overlay)
    expect(windows[0].destroyed).toBe(false)
    overlay.hide()
    expect(windows[0].destroyed).toBe(true)
    // o atalho ainda o abre (numa janela nova)
    overlay.toggle()
    expect(windows).toHaveLength(2)
    expect(overlay.isOpen()).toBe(true)
  })

  it('ao fechar a janela principal, um overlay escondido fecha já', () => {
    const overlay = createOverlay({ preload: 'x.js', keepWindow: () => false })
    overlay.toggle()
    windows[0].hide()
    releaseOverlay(overlay)
    expect(windows[0].destroyed).toBe(true)
  })
})
