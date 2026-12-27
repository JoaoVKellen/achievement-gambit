import { app, BrowserWindow, ipcMain, screen } from 'electron'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DATA_CHANGED_CHANNEL, INVOKE_METHODS, OVERLAY_EVENT_CHANNEL, channelOf } from '../../shared/api'
import { OVERLAY_LEAVE_MS } from '../../shared/overlayLayout'
import { ROOT_DISPLAY, type FromOverlay, type ToOverlay } from './overlayMessages'
import { createDeckToaster } from './overlayToasts'
import { openOverlayProps, xid } from './x11'

/** Processo da janela do overlay no Modo de Jogo (ver overlayMessages.ts). Não abre a base de dados nem a conta. */
export function runOverlayProcess(): void {
  // pasta própria: a da app já está em uso pelo processo principal
  const dir = mkdtempSync(join(tmpdir(), 'ourox-overlay-'))
  app.setPath('userData', dir)
  app.on('quit', () => rmSync(dir, { recursive: true, force: true }))
  const post = (m: FromOverlay): void => { process.send?.(m) }

  let seq = 0
  const calls = new Map<number, { resolve(v: unknown): void; reject(e: Error): void }>()
  for (const method of INVOKE_METHODS) {
    ipcMain.handle(channelOf(method), (_e, ...args: unknown[]) =>
      new Promise((resolve, reject) => {
        const id = ++seq
        calls.set(id, { resolve, reject })
        post({ t: 'call', id, method, args })
      })
    )
  }
  // a app fechou: o overlay fecha com ela
  process.on('disconnect', () => app.quit())

  void app.whenReady().then(async () => {
    const props = await openOverlayProps(process.env['DISPLAY'] ?? ROOT_DISPLAY)
    const win = new BrowserWindow({
      ...screen.getPrimaryDisplay().bounds,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      show: false,
      title: 'Ourox',
      webPreferences: { preload: join(__dirname, '../preload/index.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
    })
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    const id = xid(win.getNativeWindowHandle())
    // marcada antes de aparecer, para o gamescope nunca a tomar por um jogo
    props.set(id, false)
    const toasts = createDeckToaster(props, join(__dirname, '../preload/index.js'))

    let leaving: ReturnType<typeof setTimeout> | null = null
    const stay = (): void => { if (leaving) clearTimeout(leaving); leaving = null }
    const event = (e: unknown): void => win.webContents.send(OVERLAY_EVENT_CHANNEL, e)
    process.on('message', (m: ToOverlay) => {
      if (win.isDestroyed()) return
      switch (m.t) {
        case 'toast': toasts.show(m.toast); return
        case 'show':
          // o gamescope pode aceitar um overlay de cada vez
          toasts.clear()
          if (leaving) { stay(); event({ kind: 'opening' }); return }
          win.webContents.send(DATA_CHANGED_CHANNEL)
          win.setBounds(screen.getPrimaryDisplay().bounds)
          win.showInactive()
          props.set(id, true)
          return
        case 'hide':
          if (leaving || !win.isVisible()) return
          event({ kind: 'closing' })
          leaving = setTimeout(() => {
            leaving = null
            props.set(id, false)
            win.hide()
          }, OVERLAY_LEAVE_MS)
          return
        case 'event': event(m.event); return
        case 'data': win.webContents.send(DATA_CHANGED_CHANNEL); return
        case 'reply': {
          const c = calls.get(m.id)
          calls.delete(m.id)
          if (m.ok) c?.resolve(m.value)
          else c?.reject(new Error(m.error))
        }
      }
    })
    const dev = process.env['ELECTRON_RENDERER_URL']
    if (dev) await win.loadURL(`${dev}?overlay=1&deck=1`)
    else await win.loadFile(join(__dirname, '../renderer/index.html'), { search: 'overlay=1&deck=1' })
    post({ t: 'ready' })
  }).catch((e) => {
    post({ t: 'failed', error: String(e) })
    app.exit(1)
  })
}
