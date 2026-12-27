import { posix } from 'node:path'
import type { PlatformLink } from '../db/repo'
import type { LaunchTarget } from '../launch/launcher'
import type { DetectedGame, Detector, FileSystem } from '../platform/types'

/**
 * Epic e GOG em Linux passam pelo Heroic, que as instala e abre. O Ourox só lê os ficheiros dele, nunca os altera.
 * https://github.com/Heroic-Games-Launcher/HeroicGamesLauncher
 */
export const HEROIC_FLATPAK = 'com.heroicgameslauncher.hgl'

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : null)
const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

/** Pastas de configuração do Heroic: a do Flatpak (loja Discover, a normal na Deck) e a do AppImage ou pacote. */
export const heroicRoots = (home: string): string[] => [
  posix.join(home, '.var', 'app', HEROIC_FLATPAK, 'config', 'heroic'),
  posix.join(home, '.config', 'heroic')
]

async function readJson(fs: FileSystem, path: string, log: (m: string) => void): Promise<unknown> {
  try {
    if (!(await fs.exists(path))) return null
    return JSON.parse(await fs.readText(path))
  } catch (e) {
    log(`Heroic: ficheiro ilegível (${path}): ${String(e)}`)
    return null
  }
}

/** Os caminhos dos jogos de Windows vêm com barras de Windows. */
const inside = (dir: string, exe: string | null): string | null => (exe ? posix.join(dir, exe.replace(/\\/g, '/')) : null)

/** O mesmo jogo nas duas instalações do Heroic conta uma vez; ganha a que está no disco. */
function unique(games: DetectedGame[]): DetectedGame[] {
  const byId = new Map<string, DetectedGame>()
  for (const g of games) if (!byId.get(g.platformGameId)?.installed) byId.set(g.platformGameId, g)
  return [...byId.values()]
}

export const createHeroicEpic = (home: string): Detector => async ({ fs, log }) => {
  const games: DetectedGame[] = []
  for (const root of heroicRoots(home)) {
    const base = posix.join(root, 'legendaryConfig', 'legendary')
    for (const [appName, raw] of Object.entries(obj(await readJson(fs, posix.join(base, 'installed.json'), log)) ?? {})) {
      const g = obj(raw)
      const dir = str(g?.install_path)
      if (!g || !dir || g.is_dlc === true) continue
      // o id tem de ser o mesmo que a conta Epic dá, para o jogo não aparecer duas vezes
      const inner = obj(obj(await readJson(fs, posix.join(base, 'metadata', `${posix.basename(appName)}.json`), log))?.metadata)
      const ns = str(inner?.namespace)
      const item = str(inner?.id)
      if (!ns || !item) {
        log(`Heroic: jogo da Epic sem dados, ignorado (${appName})`)
        continue
      }
      games.push({
        platform: 'epic',
        platformGameId: `${ns}:${item}:${appName}`,
        name: str(g.title) ?? str(inner?.title) ?? appName,
        installDir: dir,
        exePath: inside(dir, str(g.executable)),
        installed: await fs.exists(dir)
      })
    }
  }
  return unique(games)
}

export const createHeroicGog = (home: string): Detector => async ({ fs, log }) => {
  const games: DetectedGame[] = []
  for (const root of heroicRoots(home)) {
    const list = obj(await readJson(fs, posix.join(root, 'gog_store', 'installed.json'), log))?.installed
    if (!Array.isArray(list) || list.length === 0) continue
    const library = obj(await readJson(fs, posix.join(root, 'store_cache', 'gog_library.json'), log))?.games
    const titles = new Map<string, string>()
    for (const x of Array.isArray(library) ? library.map(obj) : []) {
      const id = str(x?.app_name)
      const title = str(x?.title)
      if (id && title) titles.set(id, title)
    }
    for (const g of list.map(obj)) {
      const id = str(g?.appName)
      const dir = str(g?.install_path)
      if (!g || !id || !dir || g.is_dlc === true) continue
      games.push({
        platform: 'gog',
        platformGameId: id,
        name: titles.get(id) ?? posix.basename(dir),
        installDir: dir,
        exePath: inside(dir, str(g.executable)),
        installed: await fs.exists(dir)
      })
    }
  }
  return unique(games)
}

/** Endereço que pede ao Heroic para abrir o jogo; se não estiver instalado, é ele que pergunta se o queres instalar. */
export function heroicUrl(link: Pick<PlatformLink, 'platform' | 'platformGameId'>, kind: 'play' | 'install'): string | null {
  if (link.platform !== 'epic' && link.platform !== 'gog') return null
  const epic = link.platform === 'epic'
  const appName = epic ? link.platformGameId.split(':').pop() ?? '' : link.platformGameId
  const q = new URLSearchParams({ appName, runner: epic ? 'legendary' : 'gog' })
  // a jogar, a janela do Heroic não aparece à frente do jogo
  if (kind === 'play') q.set('gui', 'false')
  return `heroic://launch?${q}`
}

/** Como abrir um jogo de loja em Linux: null = como no Windows (Steam, consolas, jogos sem loja). */
export async function linuxStoreTarget(
  link: PlatformLink,
  kind: 'play' | 'install',
  heroicInstalled: () => Promise<boolean>
): Promise<LaunchTarget | 'sem-heroic' | 'so-windows' | null> {
  const url = heroicUrl(link, kind)
  if (url) return (await heroicInstalled()) ? { kind: 'uri', value: url } : 'sem-heroic'
  return ['ubisoft', 'ea', 'xbox', 'battlenet', 'rockstar'].includes(link.platform) ? 'so-windows' : null
}

/** O Heroic da loja Discover está instalado (para todos ou só para este utilizador). */
export async function hasHeroicFlatpak(fs: Pick<FileSystem, 'exists'>, home: string): Promise<boolean> {
  for (const base of ['/var/lib/flatpak', posix.join(home, '.local', 'share', 'flatpak')]) {
    if (await fs.exists(posix.join(base, 'app', HEROIC_FLATPAK))) return true
  }
  return false
}

/** Há algum Heroic: o da Discover, ou outro que já tenha sido aberto (deixa a pasta de configuração). */
export async function hasHeroic(fs: Pick<FileSystem, 'exists'>, home: string): Promise<boolean> {
  return (await hasHeroicFlatpak(fs, home)) || fs.exists(heroicRoots(home)[1])
}
