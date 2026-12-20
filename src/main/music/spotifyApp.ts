import type { RegistryReader } from '../platform/types'

/** Leitor do Spotify no navegador, quando a app não está instalada. */
export const SPOTIFY_WEB = 'https://open.spotify.com/'

/** Pacotes de apps da Microsoft Store do utilizador (a versão da Store do Spotify não regista spotify: no Classes). */
const STORE_PACKAGES = 'HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\Repository\\Packages'

/** A app do Spotify está instalada (do site ou da Microsoft Store) e abre links spotify:. */
export async function hasSpotifyApp(reg: RegistryReader): Promise<boolean> {
  for (const key of ['HKCU\\Software\\Classes\\spotify', 'HKLM\\Software\\Classes\\spotify']) {
    try {
      if ('URL Protocol' in (await reg.values(key))) return true
    } catch {
      // chave ilegível: tenta a seguinte
    }
  }
  try {
    return (await reg.subkeys(STORE_PACKAGES)).some((k) => /^spotifyab\.spotifymusic_/i.test(k))
  } catch {
    return false
  }
}

/**
 * Abre o Spotify: a app, se estiver instalada; senão, o leitor no navegador.
 * A resposta positiva fica guardada (a app raramente é desinstalada com o Gambit aberto).
 */
export function createSpotifyOpener(deps: { reg: RegistryReader; openExternal(url: string): Promise<void> }): { open(): Promise<'app' | 'web'> } {
  let installed = false
  return {
    async open() {
      if (!installed) installed = await hasSpotifyApp(deps.reg)
      if (installed) {
        await deps.openExternal('spotify:')
        return 'app'
      }
      await deps.openExternal(SPOTIFY_WEB)
      return 'web'
    }
  }
}
