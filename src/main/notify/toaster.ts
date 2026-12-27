import { BrowserWindow, screen } from 'electron'
import { join } from 'path'
import type { ToastPayload, ToastPosition } from '../../shared/api'
import type { ToastLook } from '../../shared/appStyle'
import { styledBounds } from './feed'

export const SHOW_MS = 6000

/** Endereço da página do aviso (lido em Toast.tsx). */
export const toastSearch = (payload: ToastPayload, style: ToastLook['style'], color: string, position: ToastPosition): string =>
  `toast=${encodeURIComponent(JSON.stringify(payload))}&estilo=${style}&cor=${color.slice(1)}&lado=${position.split('-')[1]}`

/** O alerta de preço traz imagem e preço: fica sempre no cartão de sempre. */
export const toastStyleFor = (payload: ToastPayload, look: ToastLook): ToastLook['style'] => (payload.kind === 'price' ? 'ilha' : look.style)

/**
 * Mostra os pop-ups de conquista um a um, numa janela pequena sem moldura, sempre por cima
 * (também de jogos em ecrã inteiro sem bordas), que não rouba o foco nem os cliques ao jogo.
 */
export function createToaster(opts: { position(): ToastPosition; look(): ToastLook; preload?: string }): { show(items: ToastPayload[]): void } {
  const queue: ToastPayload[] = []
  let busy = false

  function next(): void {
    if (busy) return
    const payload = queue.shift()
    if (!payload) return
    busy = true
    let win: BrowserWindow
    try {
      const look = opts.look()
      const position = opts.position()
      const style = toastStyleFor(payload, look)
      const bounds = styledBounds(style, position, screen.getPrimaryDisplay().workArea)
      win = new BrowserWindow({
        ...bounds,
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
        show: false,
        // o preload só serve para o pop-up pedir o som escolhido; o som toca sem clique do utilizador
        webPreferences: {
          preload: opts.preload,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          autoplayPolicy: 'no-user-gesture-required'
        }
      })
      win.setAlwaysOnTop(true, 'screen-saver')
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
      win.setIgnoreMouseEvents(true)
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      win.webContents.on('will-navigate', (e) => e.preventDefault())
      const search = toastSearch(payload, style, look.color, position)
      const dev = process.env['ELECTRON_RENDERER_URL']
      if (dev) void win.loadURL(`${dev}?${search}`)
      else void win.loadFile(join(__dirname, '../renderer/index.html'), { search })
      win.once('ready-to-show', () => {
        if (!win.isDestroyed()) win.showInactive()
      })
    } catch (e) {
      console.warn('Pop-up de conquista falhou', e)
      busy = false
      setTimeout(next, 250)
      return
    }
    const timer = setTimeout(() => {
      if (!win.isDestroyed()) win.close()
    }, SHOW_MS)
    win.on('closed', () => {
      clearTimeout(timer)
      busy = false
      setTimeout(next, 300)
    })
  }

  return {
    show(items) {
      queue.push(...items)
      next()
    }
  }
}
