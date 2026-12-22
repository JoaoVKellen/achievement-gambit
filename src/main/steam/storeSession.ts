import { AccountOfflineError } from '../accounts/types'
import { parseSessionCookie, STEAM_SESSION_COOKIE, STEAM_STORE_PARTITION, STEAM_STORE_URL } from './family'

/** A página da Steam que troca a sessão guardada por um acesso novo e volta à loja (o que o navegador faz sozinho). */
export const STEAM_RENEW_URL = `https://login.steampowered.com/jwt/refresh?redir=${encodeURIComponent(`${STEAM_STORE_URL}about/`)}`
const TIMEOUT_MS = 25_000

/**
 * Acesso da sessão da Steam guardada neste PC. Dura cerca de 24 h: se acabou (ou com `renew`), renova-a numa
 * janela escondida, sem pedir nada. null quando a Steam já não aceita a sessão e é preciso entrar outra vez;
 * lança se não houver resposta da Steam.
 */
export async function steamStoreToken(renew = false): Promise<string | null> {
  const { BrowserWindow, session } = await import('electron')
  const ses = session.fromPartition(STEAM_STORE_PARTITION)
  const read = async (): Promise<string | null> => {
    for (const c of await ses.cookies.get({ url: STEAM_STORE_URL, name: STEAM_SESSION_COOKIE })) {
      const token = parseSessionCookie(c.value)
      if (token) return token
    }
    return null
  }
  const current = await read()
  if (current && !renew) return current

  const win = new BrowserWindow({
    show: false,
    webPreferences: { partition: STEAM_STORE_PARTITION, contextIsolation: true, nodeIntegration: false, sandbox: true }
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.setAudioMuted(true)
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await new Promise<void>((resolve, reject) => {
      timer = setTimeout(() => reject(new AccountOfflineError('A Steam não respondeu a tempo')), TIMEOUT_MS)
      win.webContents.on('did-navigate', (_e, _url, status) => {
        if (status >= 500) reject(new AccountOfflineError(`HTTP ${status}`))
      })
      win.webContents.on('did-fail-load', (_e, code, reason, _url, mainFrame) => {
        if (mainFrame && code !== -3) reject(new AccountOfflineError(reason))
      })
      // já na loja (ou no login, se a sessão acabou); a página de passagem é de login.steampowered.com
      win.webContents.on('did-finish-load', () => {
        if (win.webContents.getURL().startsWith(STEAM_STORE_URL)) resolve()
      })
      win.loadURL(STEAM_RENEW_URL).catch(() => undefined)
    })
    const fresh = await read()
    if (fresh) await ses.cookies.flushStore()
    return fresh
  } finally {
    clearTimeout(timer)
    if (!win.isDestroyed()) win.destroy()
  }
}
