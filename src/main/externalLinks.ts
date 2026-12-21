/** Só estes sites podem abrir-se (no navegador do sistema, nunca dentro da app). */
export const EXTERNAL_HOSTS = [
  'steamcommunity.com',
  'store.steampowered.com',
  'help.steampowered.com',
  'steamdb.info',
  'www.gog.com',
  'www.epicgames.com',
  'store.epicgames.com',
  'account.live.com',
  'account.ubisoft.com',
  'myaccount.ea.com',
  'github.com',
  'www.playstation.com',
  'accounts.nintendo.com',
  'www.nintendo.com',
  'developer.spotify.com',
  'gg.deals',
  'www.allkeyshop.com'
]

export function isAllowedExternal(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && EXTERNAL_HOSTS.includes(u.hostname)
  } catch {
    return false
  }
}

/**
 * A janela só pode navegar para a própria página da app. Em desenvolvimento é a origem do
 * servidor do Vite; no instalado é o ficheiro index.html exato (com ou sem ?query/#hash).
 * Qualquer outro file:// (por exemplo um ficheiro largado em cima da janela) fica de fora,
 * senão essa página ganhava acesso à API da app.
 */
export function isOwnPage(url: string, devUrl: string | undefined, indexUrl: string): boolean {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return false
  }
  if (devUrl) {
    try {
      return u.origin === new URL(devUrl).origin
    } catch {
      return false
    }
  }
  try {
    const own = new URL(indexUrl)
    return u.protocol === 'file:' && decodeURIComponent(u.pathname).toLowerCase() === decodeURIComponent(own.pathname).toLowerCase()
  } catch {
    return false
  }
}
