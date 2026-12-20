import { hostAllowed, type AccountProvider } from './types'

/**
 * Janela de login isolada: só o domínio oficial da loja, numa sessão separada e sem o preload da app
 * (sem acesso ao window.gambit). Lê apenas o código no endereço final (ou, na Epic, na página JSON
 * de redirecionamento da própria loja); nunca o conteúdo das páginas de login.
 * Devolve o código, ou null se o João fechar a janela.
 */
export async function openLoginWindow(provider: AccountProvider, parent?: unknown): Promise<string | null> {
  const { BrowserWindow, session } = await import('electron')
  const partition = `login-${provider.id}-${Date.now()}`
  const ses = session.fromPartition(partition)
  const win = new BrowserWindow({
    width: 520,
    height: 760,
    title: 'Ligar conta',
    autoHideMenuBar: true,
    parent: parent as Electron.BrowserWindow | undefined,
    modal: parent !== undefined,
    webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true }
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  return new Promise((resolve) => {
    let done = false
    const finish = (code: string | null): void => {
      if (done) return
      done = true
      void ses.clearStorageData().catch(() => undefined)
      if (!win.isDestroyed()) win.close()
      resolve(code)
    }
    const check = (event: { preventDefault(): void }, url: string): void => {
      const code = provider.captureCode(url)
      if (code) {
        event.preventDefault()
        finish(code)
        return
      }
      if (!hostAllowed(url, provider.allowedHosts)) event.preventDefault()
    }
    win.webContents.on('will-navigate', check)
    win.webContents.on('will-redirect', check)
    win.webContents.on('did-navigate', (_e, url) => {
      const code = provider.captureCode(url)
      if (code) finish(code)
    })
    // Epic: o código vem no texto de uma página JSON da própria loja (só nesse endereço).
    win.webContents.on('did-finish-load', () => {
      const page = provider.codePage
      const url = win.webContents.getURL()
      if (!page || !page.matches(url)) return
      void win.webContents
        .executeJavaScript('document.body ? document.body.innerText : ""')
        .then((text: unknown) => {
          const code = typeof text === 'string' ? page.parse(text) : null
          if (code) finish(code)
        })
        .catch(() => undefined)
    })
    win.on('closed', () => finish(null))
    void win.loadURL(provider.loginUrl)
  })
}
