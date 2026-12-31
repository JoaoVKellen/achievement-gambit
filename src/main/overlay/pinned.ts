import { BrowserWindow, globalShortcut, screen } from 'electron'
import { join } from 'path'
import { OVERLAY_EVENT_CHANNEL, type OverlayEvent } from '../../shared/api'

export interface PinnedState {
  /** há um jogo aberto */
  game: boolean
  /** algum widget está marcado "fixo no jogo" */
  wanted: boolean
  /** o quick overlay está aberto (mostra os mesmos widgets) */
  overlayOpen: boolean
  /** o jogo está à frente (com outra app à frente, os fixos escondem-se) */
  front: boolean
}

/** Os fixos aparecem com um jogo aberto e à frente, e o overlay fechado; a escrever no chat, aparecem sempre. */
export function pinnedShouldShow(s: PinnedState, chatting: boolean): boolean {
  if (s.overlayOpen) return false
  return chatting || (s.game && s.wanted && s.front)
}

export interface Pinned {
  update(s: Partial<PinnedState>): void
  /** atalho do chat: a janela passa a apanhar o teclado para escrever */
  startChat(): void
  /** acabou de escrever: os cliques voltam a passar para o jogo */
  endChat(): void
  send(e: OverlayEvent): void
  /** rato por cima de um widget: apanha os cliques; fora dele, os cliques voltam ao jogo */
  setInteractive(on: boolean): void
  isVisible(): boolean
  destroy(): void
  /** o ecrã onde está à vista, ou null */
  displayId(): number | null
  /** onde estão os widgets à vista, em pontos do ecrã (o pet senta-se neles) */
  widgets(): Promise<{ x: number; y: number; w: number; h: number }[]>
}

/**
 * Widgets fixos por cima do jogo (proposta v13): uma janela transparente quase do tamanho do ecrã, sempre por
 * cima, que nunca fica com o foco nem apanha os cliques (passam para o jogo). Só o atalho do chat a
 * deixa apanhar o teclado, até carregar em Esc ou voltar ao jogo.
 */
export function createPinned(opts: { preload: string; /** false sem janela principal: escondida, a janela fecha de vez */ keepWindow?(): boolean }): Pinned {
  let win: BrowserWindow | null = null
  let chatting = false
  let interactive = false
  /** a janela deixa passar os cliques (com os movimentos do rato, para saber quando entra num widget) */
  const passThrough = (w: BrowserWindow): void => { interactive = false; w.setIgnoreMouseEvents(true, { forward: true }) }
  const state: PinnedState = { game: false, wanted: false, overlayOpen: false, front: true }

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
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      thickFrame: false,
      show: false,
      title: 'Ourox',
      webPreferences: { preload: opts.preload, contextIsolation: true, nodeIntegration: false, sandbox: true, autoplayPolicy: 'no-user-gesture-required' }
    })
    w.setAlwaysOnTop(true, 'screen-saver')
    w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    w.setIgnoreMouseEvents(true, { forward: true })
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    w.webContents.on('will-navigate', (e) => e.preventDefault())
    w.webContents.on('before-input-event', (e, input) => {
      if (chatting && input.type === 'keyDown' && input.key === 'Escape') { e.preventDefault(); endChat() }
    })
    // voltar ao jogo (clicar fora) acaba a escrita
    w.on('blur', () => { if (chatting) endChat() })
    w.on('closed', () => { if (win === w) win = null })
    const dev = process.env['ELECTRON_RENDERER_URL']
    if (dev) void w.loadURL(`${dev}?overlay=pinned`)
    else void w.loadFile(join(__dirname, '../renderer/index.html'), { search: 'overlay=pinned' })
    return w
  }

  function place(w: BrowserWindow): void {
    const { bounds } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    // menos um ponto em baixo: uma janela sempre à frente que cobre o ecrã todo passa por ecrã inteiro,
    // mesmo transparente, e o Windows põe a barra de tarefas atrás das outras janelas
    w.setBounds({ ...bounds, height: bounds.height - 1 })
  }

  function apply(): void {
    const show = pinnedShouldShow(state, chatting)
    if (!show) {
      if (!win || win.isDestroyed()) return
      if (interactive) passThrough(win)
      // com o jogo ainda aberto, só espera escondida que ele volte à frente
      const waiting = state.game && state.wanted && !state.front
      if (!waiting && opts.keepWindow && !opts.keepWindow()) { win.destroy(); win = null; return }
      if (win.isVisible()) win.hide()
      return
    }
    if (!win || win.isDestroyed()) win = make()
    const w = win
    if (w.isVisible()) return
    place(w)
    const reveal = (): void => {
      if (w.isDestroyed() || !pinnedShouldShow(state, chatting)) return
      // sem tirar o foco ao jogo
      w.showInactive()
      place(w)
    }
    if (w.webContents.isLoading()) w.once('ready-to-show', reveal)
    else reveal()
  }

  function startChat(): void {
    chatting = true
    if (!win || win.isDestroyed()) win = make()
    const w = win
    w.setIgnoreMouseEvents(false)
    w.setFocusable(true)
    const go = (): void => {
      if (w.isDestroyed() || !chatting) return
      if (!w.isVisible()) place(w)
      w.show()
      w.focus()
      w.webContents.focus()
      w.webContents.send(OVERLAY_EVENT_CHANNEL, { kind: 'chat' } satisfies OverlayEvent)
    }
    if (w.webContents.isLoading()) w.once('ready-to-show', go)
    else go()
  }

  function endChat(): void {
    if (!chatting) return
    chatting = false
    if (win && !win.isDestroyed()) {
      passThrough(win)
      win.setFocusable(false)
      win.webContents.send(OVERLAY_EVENT_CHANNEL, { kind: 'chat-end' } satisfies OverlayEvent)
    }
    apply()
  }

  return {
    update(s) {
      Object.assign(state, s)
      if (state.overlayOpen && chatting) endChat()
      apply()
    },
    startChat,
    endChat,
    send(e) {
      if (win && !win.isDestroyed()) win.webContents.send(OVERLAY_EVENT_CHANNEL, e)
    },
    setInteractive(on) {
      // a escrever, a janela já apanha tudo; escondida, nada
      if (chatting || !win || win.isDestroyed() || !win.isVisible() || on === interactive) return
      if (on) { interactive = true; win.setIgnoreMouseEvents(false) } else passThrough(win)
    },
    isVisible: () => !!win && !win.isDestroyed() && win.isVisible(),
    destroy() { if (win && !win.isDestroyed()) win.destroy(); win = null },
    async widgets() {
      if (!win || win.isDestroyed() || !win.isVisible()) return []
      const b = win.getBounds()
      const l = (await win.webContents.executeJavaScript("[...document.querySelectorAll('[data-widget]')].map((e) => (e.firstElementChild ?? e).getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height }))")) as { x: number; y: number; w: number; h: number }[]
      return l.map((r) => ({ ...r, x: r.x + b.x, y: r.y + b.y }))
    },
    displayId: () => (win && !win.isDestroyed() && win.isVisible() ? screen.getDisplayMatching(win.getBounds()).id : null)
  }
}

/** Atalho global do chat (Ctrl+Shift+Enter): como o do overlay, volta ao anterior se o novo estiver ocupado. */
export function chatHotkey(onPress: () => void, initial: string): { set(accel: string): boolean; unregister(): void } {
  let current: string | null = null
  const reg = (accel: string): boolean => {
    try { return globalShortcut.register(accel, onPress) } catch { return false }
  }
  const unreg = (accel: string | null): void => { if (accel) { try { globalShortcut.unregister(accel) } catch { /* já saiu */ } } }
  if (reg(initial)) current = initial
  else console.warn('Atalho do chat ocupado por outra app:', initial)
  return {
    set(accel) {
      if (accel === current) return true
      const old = current
      unreg(old)
      if (reg(accel)) { current = accel; return true }
      current = old && reg(old) ? old : null
      return false
    },
    unregister() { unreg(current); current = null }
  }
}
