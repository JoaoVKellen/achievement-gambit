import { posix, win32 } from 'node:path'
import { parse } from '@node-steam/vdf'
import type { FileSystem } from '../platform/types'

type Vdf = Record<string, unknown>

function isObject(v: unknown): v is Vdf {
  return typeof v === 'object' && v !== null
}

/** SteamID64 da conta usada mais recentemente (config\loginusers.vdf; em Linux, config/loginusers.vdf). Nunca lança. */
export async function detectSteamId(fs: FileSystem, steamPath: string): Promise<string | null> {
  try {
    const file = (steamPath.startsWith('/') ? posix : win32).join(steamPath, 'config', 'loginusers.vdf')
    if (!(await fs.exists(file))) return null
    const users = (parse(await fs.readText(file)) as Vdf).users
    if (!isObject(users)) return null
    const ids = Object.keys(users).filter((id) => isObject(users[id]))
    const recent = ids.find((id) => String((users[id] as Vdf).MostRecent) === '1')
    if (recent) return recent
    return ids.length === 1 ? ids[0] : null
  } catch {
    return null
  }
}
