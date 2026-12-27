import { posix } from 'node:path'
import type { FileSystem, RegistryReader } from '../platform/types'

/** Onde a Steam se instala em Linux, por ordem: SteamOS e distribuições, ligações antigas, Flatpak. */
const CANDIDATES = [
  ['.local', 'share', 'Steam'],
  ['.steam', 'steam'],
  ['.steam', 'root'],
  ['.var', 'app', 'com.valvesoftware.Steam', '.local', 'share', 'Steam']
]

const STEAM_KEY = 'hkcu\\software\\valve\\steam'

/**
 * Em Linux não há registo do Windows. Este leitor responde só à pergunta "onde está a Steam?", para o
 * resto da app continuar igual; tudo o que é das outras lojas fica vazio.
 */
export function createLinuxRegistry(fs: Pick<FileSystem, 'exists'>, home: string): RegistryReader {
  return {
    async subkeys() {
      return []
    },
    async values(path): Promise<Record<string, string>> {
      if (path.toLowerCase() !== STEAM_KEY) return {}
      for (const parts of CANDIDATES) {
        const dir = posix.join(home, ...parts)
        if (await fs.exists(posix.join(dir, 'steamapps'))) return { SteamPath: dir }
      }
      return {}
    }
  }
}
