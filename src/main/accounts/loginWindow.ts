import type { LoginFrame } from '../../shared/api'
import { openLoginView, type LoginHost } from './loginView'
import { AccountOfflineError, hostAllowed, type AccountProvider } from './types'

/** O que a janela de login precisa de saber (uma loja das Contas, ou o login da Steam Family). */
export type LoginTarget = Pick<AccountProvider, 'loginUrl' | 'allowedHosts' | 'partition' | 'afterLogin' | 'captureCode' | 'codePage'> & {
  id: string
  /** Steam Family: o login está feito quando este cookie da loja aparece com um valor que `parse` aceita. */
  sessionCookie?: { url: string; name: string; parse(value: string): string | null }
}

/**
 * Janela de login isolada: só o domínio oficial da loja, numa sessão separada e sem o preload da app
 * (sem acesso ao window.ourox). Lê apenas o código no endereço final (ou, na Epic, na página JSON
 * de redirecionamento da própria loja); nunca o conteúdo das páginas de login.
 * Com `frame` (Big Picture), a página abre dentro da janela do Ourox em vez de numa nova.
 * Devolve o código, ou null se o João fechar a janela.
 */
export async function openLoginWindow(provider: LoginTarget, parent?: unknown, frame?: LoginFrame): Promise<string | null> {
  const { BrowserWindow, session } = await import('electron')
  // Rockstar: sessão guardada (a página do Social Club renova o token sozinha); as outras: temporária
  const keep = provider.partition !== undefined
  const partition = provider.partition ?? `login-${provider.id}-${Date.now()}`
  const ses = session.fromPartition(partition)
  const host: LoginHost = frame && parent ? await openLoginView(parent as Electron.BrowserWindow, frame, partition) : openWindow()
  const web = host.webContents

  function openWindow(): LoginHost {
    const win = new BrowserWindow({
      width: 520,
      height: 760,
      title: 'Ligar conta',
      autoHideMenuBar: true,
      parent: parent as Electron.BrowserWindow | undefined,
      modal: parent !== undefined,
      webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true }
    })
    return { webContents: win.webContents, close: () => win.close(), isDestroyed: () => win.isDestroyed(), onClosed: (cb) => void win.on('closed', cb) }
  }

  return new Promise((resolve, reject) => {
    let done = false
    const finish = (code: string | null): void => {
      if (done) return
      done = true
      if (!keep) void ses.clearStorageData().catch(() => undefined)
      if (!host.isDestroyed()) host.close()
      resolve(code)
    }
    // nunca abre janelas novas; se a loja abrir o endereço final numa (Nintendo), lê só o código
    web.setWindowOpenHandler(({ url }) => {
      const code = provider.captureCode(url)
      if (code) finish(code)
      return { action: 'deny' }
    })
    const check = (event: { preventDefault(): void }, url: string): void => {
      const code = provider.captureCode(url)
      if (code) {
        event.preventDefault()
        finish(code)
        return
      }
      if (!hostAllowed(url, provider.allowedHosts)) event.preventDefault()
    }
    web.on('will-navigate', check)
    web.on('will-redirect', check)
    let jumped = false
    web.on('did-navigate', (_e, url) => {
      const code = provider.captureCode(url)
      if (code) {
        finish(code)
        return
      }
      // PlayStation: com a sessão aberta, abre a página da loja que tem o código
      const after = provider.afterLogin
      if (after && !jumped && !done && after.matches(url)) {
        jumped = true
        void web.loadURL(after.next)
      }
    })
    // Epic: o código vem no texto de uma página JSON da própria loja (só nesse endereço).
    // Ubisoft: a sessão fica no armazenamento local da página da loja depois do login.
    const readPage = (): void => {
      const page = provider.codePage
      if (done || host.isDestroyed() || !page) return
      const url = web.getURL()
      if (!page.matches(url)) return
      void web
        .executeJavaScript(page.script ?? 'document.body ? document.body.innerText : ""')
        .then((text: unknown) => {
          const code = typeof text === 'string' ? page.parse(text) : null
          if (code) finish(code)
        })
        .catch(() => undefined)
    }
    web.on('did-finish-load', readPage)
    const poll = provider.codePage?.script ? setInterval(readPage, 1000) : null
    // Steam: a sessão abre sem mudar de página (Steam Guard, código QR), por isso vê-se o cookie de segundo a segundo
    const target = provider.sessionCookie
    const readCookie = async (): Promise<void> => {
      if (done || !target) return
      const found = (await ses.cookies.get({ url: target.url, name: target.name })).map((c) => target.parse(c.value)).find((v) => v !== null)
      if (!found) return
      await ses.cookies.flushStore()
      finish(found)
    }
    const cookiePoll = target ? setInterval(() => void readCookie().catch(() => undefined), 1000) : null
    if (target || frame) {
      // sem rede a janela ficava em branco: fecha e diz que não há ligação (-3: navegação trocada por outra)
      web.on('did-fail-load', (_e, code, reason, _url, mainFrame) => {
        if (done || !mainFrame || code === -3) return
        done = true
        if (!host.isDestroyed()) host.close()
        reject(new AccountOfflineError(reason))
      })
    }
    host.onClosed(() => {
      if (poll) clearInterval(poll)
      if (cookiePoll) clearInterval(cookiePoll)
    })
    host.onClosed(() => finish(null))
    web.loadURL(provider.loginUrl).catch(() => undefined)
  })
}
