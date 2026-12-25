import { beforeEach, describe, expect, it, vi } from 'vitest'

const windows: FakeWindow[] = []
const display = { x: 0, y: 0, width: 1920, height: 1080 }

class FakeWindow {
  visible = false
  destroyed = false
  bounds: typeof display | null = null
  webContents = { setWindowOpenHandler: vi.fn(), on: vi.fn(), send: vi.fn(), focus: vi.fn(), isLoading: () => false }
  constructor() { windows.push(this) }
  setAlwaysOnTop = vi.fn()
  setVisibleOnAllWorkspaces = vi.fn()
  setIgnoreMouseEvents = vi.fn()
  setFocusable = vi.fn()
  focus = vi.fn()
  loadFile = vi.fn(async () => undefined)
  loadURL = vi.fn(async () => undefined)
  on = vi.fn()
  once = vi.fn()
  setBounds(b: typeof display): void { this.bounds = b }
  show(): void { this.visible = true }
  showInactive(): void { this.visible = true }
  hide(): void { this.visible = false }
  isVisible(): boolean { return this.visible }
  isDestroyed(): boolean { return this.destroyed }
  destroy(): void { this.destroyed = true; this.visible = false }
}

vi.mock('electron', () => ({
  BrowserWindow: FakeWindow,
  globalShortcut: {},
  screen: { getCursorScreenPoint: () => ({ x: 0, y: 0 }), getDisplayNearestPoint: () => ({ bounds: display }) }
}))

const { createPinned } = await import('../../src/main/overlay/pinned')
beforeEach(() => { windows.length = 0 })

describe('widgets fixos e a barra de tarefas', () => {
  it('a janela nunca cobre o ecrã todo: o Windows tomava-a por ecrã inteiro e punha a barra atrás', () => {
    const p = createPinned({ preload: 'x.js' })
    p.update({ game: true, wanted: true })
    expect(p.isVisible()).toBe(true)
    expect(windows[0].bounds).toEqual({ x: 0, y: 0, width: 1920, height: 1079 })
  })

  it('esconde-se quando o jogo deixa de estar à frente e volta com ele, na mesma janela', () => {
    const p = createPinned({ preload: 'x.js' })
    p.update({ game: true, wanted: true })
    p.update({ front: false })
    expect(p.isVisible()).toBe(false)
    p.update({ front: true })
    expect(p.isVisible()).toBe(true)
    expect(windows).toHaveLength(1)
  })

  it('sem janela principal, mudar de app só esconde; o fim do jogo fecha de vez', () => {
    const p = createPinned({ preload: 'x.js', keepWindow: () => false })
    p.update({ game: true, wanted: true })
    p.update({ front: false })
    expect(windows[0].destroyed).toBe(false)
    p.update({ game: false })
    expect(windows[0].destroyed).toBe(true)
  })

  it('o atalho do chat abre a caixa mesmo com outra app à frente', () => {
    const p = createPinned({ preload: 'x.js' })
    p.update({ game: true, wanted: true, front: false })
    p.startChat()
    expect(p.isVisible()).toBe(true)
    p.endChat()
    expect(p.isVisible()).toBe(false)
  })
})
