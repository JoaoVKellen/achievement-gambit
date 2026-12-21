import { hostAllowed, type Fetch } from './types'
import { PAGE_BEARER, ROCKSTAR_PARTITION, SOCIAL_CLUB_PAGE } from './rockstar'

/**
 * Página escondida do Social Club, na sessão guardada da Rockstar: os pedidos à API correm dentro dela,
 * com o token de sessão que a própria página renova (cookie BearerToken, que nunca sai da página).
 * Abre-se quando é preciso e fecha-se sozinha ao fim de um minuto sem pedidos.
 */
const API_HOSTS = ['scapi.rockstargames.com', 'socialclub.rockstargames.com']
const IDLE_MS = 60_000
const LOAD_TIMEOUT_MS = 30_000

/** Script do pedido, a correr na página (o URL e a escolha do token vêm do processo principal). */
export function pageRequestScript(url: string, withBearer: boolean): string {
  return `(async () => {
  const h = { 'X-Requested-With': 'XMLHttpRequest' };
  if (${withBearer ? 'true' : 'false'}) {
    const m = document.cookie.match(/(?:^|;\\s*)BearerToken=([^;]+)/);
    if (!m) return { status: 401, text: '' };
    h.Authorization = 'Bearer ' + decodeURIComponent(m[1]);
  }
  try {
    const r = await fetch(${JSON.stringify(url)}, { credentials: 'include', headers: h });
    return { status: r.status, text: await r.text() };
  } catch (e) {
    return { status: 0, text: String(e) };
  }
})()`
}

export function createRockstarPage(): { fetch: Fetch; close(): void } {
  let win: Electron.BrowserWindow | null = null
  let ready: Promise<void> | null = null
  let idle: ReturnType<typeof setTimeout> | null = null

  const close = (): void => {
    if (idle) clearTimeout(idle)
    idle = null
    if (win && !win.isDestroyed()) win.destroy()
    win = null
    ready = null
  }

  async function load(): Promise<Electron.BrowserWindow> {
    const { BrowserWindow } = await import('electron')
    if (!win || win.isDestroyed()) {
      win = new BrowserWindow({
        show: false,
        webPreferences: { partition: ROCKSTAR_PARTITION, contextIsolation: true, nodeIntegration: false, sandbox: true }
      })
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      win.webContents.on('will-navigate', (e, url) => {
        if (!hostAllowed(url, ['rockstargames.com'])) e.preventDefault()
      })
      ready = null
    }
    const w = win
    if (!ready) {
      ready = new Promise<void>((resolve) => {
        const t = setTimeout(resolve, LOAD_TIMEOUT_MS)
        w.webContents.once('did-finish-load', () => {
          clearTimeout(t)
          resolve()
        })
        void w.loadURL(SOCIAL_CLUB_PAGE).catch(() => resolve())
      })
    }
    await ready
    return w
  }

  async function run(url: string, withBearer: boolean): Promise<{ status: number; text: string }> {
    const w = await load()
    const r = (await w.webContents.executeJavaScript(pageRequestScript(url, withBearer))) as { status?: number; text?: string } | null
    return { status: typeof r?.status === 'number' ? r.status : 0, text: typeof r?.text === 'string' ? r.text : '' }
  }

  const fetch: Fetch = async (url, init) => {
    if (!hostAllowed(url, API_HOSTS) || (init?.method && init.method !== 'GET')) throw new Error('Pedido não permitido na página do Social Club')
    if (idle) clearTimeout(idle)
    const withBearer = init?.headers?.Authorization === PAGE_BEARER
    try {
      let r = await run(url, withBearer)
      if (withBearer && (r.status === 401 || r.status === 0)) {
        // o token pode ter caducado: a página volta a iniciar a sessão sozinha ao recarregar
        ready = null
        await load()
        await new Promise((res) => setTimeout(res, 4000))
        r = await run(url, withBearer)
      }
      const { status, text } = r
      if (status === 0) throw new Error(text || 'Sem ligação ao Social Club')
      return { ok: status >= 200 && status < 300, status, json: async () => JSON.parse(text) as unknown }
    } finally {
      // pedidos em paralelo: só fica um temporizador (um esquecido fechava a página a meio de outro pedido)
      if (idle) clearTimeout(idle)
      idle = setTimeout(close, IDLE_MS)
    }
  }

  return { fetch, close }
}
