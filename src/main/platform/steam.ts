import { posix, win32 } from 'node:path'
import { parse } from '@node-steam/vdf'
import type { SteamManifestState } from '../activities'
import type { Detector, DetectedGame, RegistryReader } from './types'

const STEAM_KEY = 'HKCU\\Software\\Valve\\Steam'
const REDISTRIBUTABLES_APP_ID = '228980'
/** Em Linux a Steam também instala como "jogos" as ferramentas que correm os jogos de Windows. */
const LINUX_TOOL = /^(Proton (\d|Experimental|Hotfix|Next|EasyAntiCheat|BattlEye)|Steam Linux Runtime)/i
const FLAG_FULLY_INSTALLED = 4

export async function steamPath(reg: RegistryReader): Promise<string | null> {
  const values = await reg.values(STEAM_KEY)
  const raw = values.SteamPath
  if (!raw) return null
  return isPosix(raw) ? raw : raw.replace(/\//g, '\\')
}

/** Uma pasta de Linux (começa na raiz); as do Windows começam pela letra do disco. */
const isPosix = (dir: string): boolean => dir.startsWith('/')
const pathFor = (dir: string): typeof posix => (isPosix(dir) ? posix : win32)

type Vdf = Record<string, unknown>

function isObject(v: unknown): v is Vdf {
  return typeof v === 'object' && v !== null
}

function libraryPaths(vdfText: string): string[] {
  const root = (parse(vdfText) as Vdf).libraryfolders
  if (!isObject(root)) throw new Error('libraryfolders em falta')
  const paths: string[] = []
  for (const entry of Object.values(root)) {
    if (isObject(entry) && typeof entry.path === 'string') {
      // o parser não desfaz o escape de \\ do KeyValues
      const path = entry.path.replace(/\\\\/g, '\\')
      paths.push(isPosix(path) ? path : path.replace(/\//g, '\\'))
    }
  }
  return paths
}

/** Pastas de bibliotecas da Steam (libraryfolders.vdf + a pasta principal). */
export async function steamLibraries(
  fs: Parameters<Detector>[0]['fs'],
  main: string,
  log: (m: string) => void
): Promise<string[]> {
  const libraries: string[] = []
  const add = (p: string): void => {
    const trimmed = p.replace(isPosix(p) ? /\/+$/ : /\\+$/, '')
    if (!libraries.some((l) => l.toLowerCase() === trimmed.toLowerCase())) libraries.push(trimmed)
  }
  const vdfPath = pathFor(main).join(main, 'steamapps', 'libraryfolders.vdf')
  try {
    if (await fs.exists(vdfPath)) libraryPaths(await fs.readText(vdfPath)).forEach(add)
  } catch (e) {
    log(`Steam: libraryfolders.vdf ilegível (${vdfPath}): ${String(e)}`)
  }
  add(main)
  return libraries
}

function num(v: unknown): number {
  const n = Number(typeof v === 'string' || typeof v === 'number' ? v : 0)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/** Estado da instalação de um jogo na Steam, lido do appmanifest (null se ainda não existe). */
export async function readSteamManifest(
  fs: Parameters<Detector>[0]['fs'],
  libraries: string[],
  appId: string
): Promise<SteamManifestState | null> {
  if (!/^\d+$/.test(appId)) return null
  for (const lib of libraries) {
    const file = pathFor(lib).join(lib, 'steamapps', `appmanifest_${appId}.acf`)
    if (!(await fs.exists(file))) continue
    const state = (parse(await fs.readText(file)) as Vdf).AppState
    if (!isObject(state)) continue
    return {
      flags: num(state.StateFlags),
      bytesToDownload: num(state.BytesToDownload),
      bytesDownloaded: num(state.BytesDownloaded),
      bytesToStage: num(state.BytesToStage),
      bytesStaged: num(state.BytesStaged)
    }
  }
  return null
}

export const detectSteam: Detector = async ({ fs, reg, log }) => {
  const main = await steamPath(reg)
  if (main === null) return []
  const libraries = await steamLibraries(fs, main, log)

  const games: DetectedGame[] = []
  for (const lib of libraries) {
    const steamapps = pathFor(lib).join(lib, 'steamapps')
    let files: string[]
    try {
      if (!(await fs.exists(steamapps))) throw new Error('pasta não existe')
      files = await fs.list(steamapps)
    } catch (e) {
      log(`Steam: biblioteca ignorada (${lib}): ${String(e)}`)
      continue
    }
    for (const file of files) {
      const m = /^appmanifest_(\d+)\.acf$/i.exec(file)
      if (!m || m[1] === REDISTRIBUTABLES_APP_ID) continue
      const manifest = pathFor(steamapps).join(steamapps, file)
      try {
        const state = (parse(await fs.readText(manifest)) as Vdf).AppState
        if (!isObject(state)) throw new Error('AppState em falta')
        const appid = String(state.appid ?? m[1])
        const name = state.name
        const installdir = state.installdir
        if (typeof name !== 'string' || typeof installdir !== 'string' || !/^\d+$/.test(appid)) {
          throw new Error('campos em falta')
        }
        if (isPosix(lib) && LINUX_TOOL.test(name)) continue
        const flags = parseInt(String(state.StateFlags ?? '0'), 10)
        games.push({
          platform: 'steam',
          platformGameId: appid,
          steamAppId: Number(appid),
          name,
          installed: Number.isFinite(flags) && (flags & FLAG_FULLY_INSTALLED) !== 0,
          installDir: pathFor(steamapps).join(steamapps, 'common', installdir),
          exePath: null
        })
      } catch (e) {
        log(`Steam: manifesto ignorado (${manifest}): ${String(e)}`)
      }
    }
  }
  return games
}
