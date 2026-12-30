import { existsSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { join, posix } from 'node:path'
import type { PlatformLink } from '../db/repo'
import type { Base, Context } from './places'

/** Pastas deste aparelho. */
export interface Machine {
  linux: boolean
  home: string
  documents: string
  appData: string
  localAppData: string
  programData: string
  publicDir: string
  winDir: string
  /** pasta da Steam e a conta deste PC (SteamID64) */
  steam(): Promise<{ path: string; steamId: string | null } | null>
  /** pasta do Ubisoft Connect, que guarda lá os saves */
  ubisoftDir(): Promise<string | null>
  /** Linux: pastas do Heroic */
  heroicRoots?: string[]
}

/** Os dois nomes que a mesma conta Steam tem nas pastas. */
export function steamUserIds(steamId64: string): string[] {
  return [steamId64, String(BigInt(steamId64) & 0xffffffffn)]
}

const shared = (dirs: Record<string, string>, scope: string): Partial<Record<string, Base>> =>
  Object.fromEntries(Object.entries(dirs).map(([k, dir]) => [k, { dir, scope }]))

/** As pastas de um utilizador do Windows dentro de um "drive_c" do Proton ou do Wine. */
function insideDrive(drive: string, user: string): Record<string, string> {
  const home = join(drive, 'users', user)
  const data = join(home, 'AppData')
  return {
    home, winDocuments: join(home, 'Documents'), winAppData: join(data, 'Roaming'), winLocalAppData: join(data, 'Local'), winLocalAppDataLow: join(data, 'LocalLow'),
    winPublic: join(drive, 'users', 'Public'), winProgramData: join(drive, 'ProgramData'), winDir: join(drive, 'windows')
  }
}

/** O drive_c que o Heroic usa para este jogo. */
async function heroicDrive(roots: string[], appName: string): Promise<string | null> {
  if (!/^[\w.-]+$/.test(appName)) return null
  for (const root of roots) {
    try {
      const all = JSON.parse(await readFile(join(root, 'GamesConfig', `${appName}.json`), 'utf8')) as Record<string, { winePrefix?: unknown } | undefined>
      const prefix = all[appName]?.winePrefix
      if (typeof prefix !== 'string' || !posix.isAbsolute(prefix)) continue
      const drive = [join(prefix, 'pfx', 'drive_c'), join(prefix, 'drive_c')].find((d) => existsSync(d))
      if (drive) return drive
    } catch { /* este Heroic não tem o jogo */ }
  }
  return null
}

/** Onde os saves de um jogo podem estar neste aparelho, uma entrada por loja onde o tem. */
export async function contextsOf(links: PlatformLink[], m: Machine): Promise<Context[]> {
  const out: Context[] = []
  const steam = links.some((l) => l.platform === 'steam') ? await m.steam() : null
  for (const l of links) {
    const scope = l.platform
    const own: Partial<Record<string, Base>> = l.installDir ? { base: { dir: l.installDir, scope } } : {}
    const userIds = l.platform === 'steam' && steam?.steamId ? steamUserIds(steam.steamId) : null
    if (l.platform === 'steam' && steam) own.root = { dir: steam.path, scope }
    if (l.platform === 'ubisoft') {
      const dir = await m.ubisoftDir()
      if (dir) own.root = { dir, scope }
    }
    if (!m.linux) {
      out.push({
        os: 'windows', platform: l.platform, userIds,
        bases: {
          ...own,
          ...shared({
            home: m.home, winDocuments: m.documents, winAppData: m.appData, winLocalAppData: m.localAppData,
            winLocalAppDataLow: join(m.home, 'AppData', 'LocalLow'), winPublic: m.publicDir, winProgramData: m.programData, winDir: m.winDir
          }, '')
        }
      })
      continue
    }
    out.push({
      os: 'linux', platform: l.platform, userIds,
      bases: { ...own, ...shared({ home: m.home, xdgData: join(m.home, '.local', 'share'), xdgConfig: join(m.home, '.config') }, '') }
    })
    let drive: string | null = null
    if (l.platform === 'steam') {
      // <biblioteca>/steamapps/common/<jogo> → <biblioteca>/steamapps/compatdata/<appid>
      const apps = [l.installDir && join(l.installDir, '..', '..'), steam && join(steam.path, 'steamapps')].filter((d): d is string => !!d)
      drive = apps.map((d) => join(d, 'compatdata', l.platformGameId, 'pfx', 'drive_c')).find((d) => existsSync(d)) ?? null
    } else if (l.platform === 'epic' || l.platform === 'gog') drive = await heroicDrive(m.heroicRoots ?? [], l.platformGameId.split(':').pop() ?? '')
    if (!drive) continue
    const users = (await readdir(join(drive, 'users')).catch(() => [] as string[])).filter((u) => u !== 'Public')
    const user = users.includes('steamuser') ? 'steamuser' : users.length === 1 ? users[0] : null
    // cada jogo tem o seu Windows de faz de conta: as pastas são só desta loja
    if (user) out.push({ os: 'windows', platform: l.platform, userIds, bases: { ...own, ...shared(insideDrive(drive, user), scope) } })
  }
  return out
}
