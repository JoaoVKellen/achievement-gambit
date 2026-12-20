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
