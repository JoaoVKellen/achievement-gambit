import { BaseWindow, WebContentsView, screen } from 'electron'
import { join } from 'node:path'
import { styledBounds } from '../notify/feed'
import { SHOW_MS, toastSearch } from '../notify/toaster'
import type { DeckToasts } from './overlayMessages'
import { xid, type OverlayProps } from './x11'

/**
 * Avisos de conquista por cima do jogo, no Modo de Jogo. O gamescope estica cada overlay ao ecrã inteiro,
 * por isso a janela ocupa-o todo, transparente, e o aviso é uma página pequena no canto escolhido.
 */
export function createDeckToaster(props: OverlayProps, preload: string): { show(t: DeckToasts): void; clear(): void } {
  let queue: DeckToasts[] = []
  let close: (() => void) | null = null

  function next(): void {
    const t = close ? undefined : queue.shift()
    if (!t) return
    const area = screen.getPrimaryDisplay().bounds
    const win = new BaseWindow({
      ...area, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, focusable: false,
      skipTaskbar: true, hasShadow: false, show: false, title: 'Ourox'
    })
    const id = xid(win.getNativeWindowHandle())
    props.set(id, false)
    const view = new WebContentsView({
      webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true, autoplayPolicy: 'no-user-gesture-required' }
    })
    view.setBackgroundColor('#00000000')
    view.setBounds(styledBounds(t.style, t.position, { x: 0, y: 0, width: area.width, height: area.height }))
    view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    view.webContents.on('will-navigate', (e) => e.preventDefault())
    win.contentView.addChildView(view)
    const done = (): void => {
      if (close !== done) return
      clearTimeout(timer)
      close = null
      if (!win.isDestroyed()) {
        props.set(id, false)
        // uma WebContentsView não fecha com a janela
        view.webContents.close()
        win.destroy()
      }
      setTimeout(next, 300)
    }
    const timer = setTimeout(done, SHOW_MS)
    close = done
    view.webContents.once('did-finish-load', () => {
      if (close !== done) return
      win.showInactive()
      props.set(id, true)
    })
    const search = toastSearch(t.payload, t.style, t.color, t.position)
    const dev = process.env['ELECTRON_RENDERER_URL']
    const loading = dev ? view.webContents.loadURL(`${dev}?${search}`) : view.webContents.loadFile(join(__dirname, '../renderer/index.html'), { search })
    loading.catch(done)
  }

  return {
    show(t) { queue.push(t); next() },
    clear() { queue = []; close?.() }
  }
}
