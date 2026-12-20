import { win32 } from 'node:path'
import { normalizeName } from '../library/normalize'
import { isForbidden } from '../saves/rules'
import { driveRoots } from './drives'
import type { DetectedGame, Detector, FileSystem } from './types'

/** Pastas de jogos procuradas na raiz de cada disco. */
export const AUTO_FOLDERS = ['Games', 'Jogos']

/** Pastas que pertencem a lojas (os detetores delas já tratam desses jogos). */
const STORE_FOLDERS = /^(steamapps|steamlibrary|steam|epic games|epicgames|gog galaxy|gog games|ubisoft|ubisoft game launcher|ea games|ea app|origin games|xboxgames|windowsapps|battle\.net|rockstar games|modifiablewindowsapps)$/i
/** Ficheiros que mostram que a pasta é de uma loja. */
const STORE_MARKERS = /^(\.egstore|goggame-\d+\.(info|ico|hashdb)|__installer|\.product\.db|microsoftgame\.config|uplay_install\.state|installscript\.vdf)$/i
/** Executáveis que não são o jogo. */
const NOT_GAME = /^(unins\d*|uninstall|setup|install(er)?|vc_?redist.*|dxsetup|dxwebsetup|directx.*|crash.*|unitycrashhandler.*|ue4prereq.*|ueprereq.*|prereq.*|updater|update|patcher|easyanticheat.*|be_?service.*|battleye.*|redist.*|dotnet.*|ndp.*|physx.*|oalinst|7z.*|cleanup|notification_helper|quicksfv|dxwebsetup|config(urator)?|settings|launcher_?setup)\.exe$/i
/** Subpastas onde o executável costuma estar. */
const EXE_DIRS = ['bin', 'bin64', 'binaries', 'x64', 'win64', 'game']

const SCAN_TTL_MS = 2 * 60 * 1000

export interface NativeOptions {
  /** pastas juntadas em Definições › Pastas de jogos */
  customRoots(): string[]
  /** pastas automáticas encontradas (para mostrar em Definições) */
  onRoots?(roots: string[]): void
  now(): number
}

function cleanName(folder: string): string {
  return folder.replace(/[_.]+/g, ' ').replace(/\s+/g, ' ').trim()
}

async function entries(fs: FileSystem, dir: string): Promise<{ name: string; dir: boolean }[]> {
  try {
    return fs.listEntries ? await fs.listEntries(dir) : []
  } catch {
    return []
  }
}

/** Executável principal de uma pasta de jogo, ou null se não parece um jogo (ou tem ficheiros de cracks/emuladores). */
export async function gameExe(fs: FileSystem, folder: string, name: string): Promise<string | null> {
  const top = await entries(fs, folder)
  const files: { path: string; depth: number }[] = []
  for (const e of top) {
    if (!e.dir) {
      files.push({ path: win32.join(folder, e.name), depth: 0 })
      if (STORE_MARKERS.test(e.name)) return null
    }
  }
  for (const e of top) {
    if (!e.dir) continue
    if (STORE_MARKERS.test(e.name)) return null
    const lower = e.name.toLowerCase()
    if (!EXE_DIRS.includes(lower)) {
      // mesmo sem procurar o jogo lá dentro, uma pasta de cracks/emuladores tira a pasta toda
      if (isForbidden(win32.join(folder, e.name) + '\\')) return null
      continue
    }
    const sub = win32.join(folder, e.name)
    for (const f of await entries(fs, sub)) {
      if (!f.dir) files.push({ path: win32.join(sub, f.name), depth: 1 })
      else if (['win64', 'x64'].includes(f.name.toLowerCase())) {
        const deep = win32.join(sub, f.name)
        for (const g of await entries(fs, deep)) if (!g.dir) files.push({ path: win32.join(deep, g.name), depth: 2 })
      }
    }
  }
  // regra do projeto: nada de jogos com ficheiros de cracks ou emuladores da Steam
  if (files.some((f) => isForbidden(f.path))) return null
  const key = normalizeName(name)
  const exes = files
    .filter((f) => /\.exe$/i.test(f.path) && !NOT_GAME.test(win32.basename(f.path)))
    .map((f) => {
      const base = normalizeName(win32.basename(f.path, '.exe').replace(/[-_](win64|shipping|x64|dx1[12]|vk)/gi, ''))
      const match = base.length > 1 && (key.includes(base) || base.includes(key))
      return { ...f, score: (match ? 10 : 0) + (f.depth === 0 ? 2 : 0) + (/shipping|win64/i.test(f.path) ? 1 : 0) }
    })
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
  return exes[0]?.path ?? null
}

/**
 * Jogos sem loja: cada subpasta de D:\Games, E:\Jogos… (e das pastas juntadas pelo jogador)
 * com um executável de jogo. O resultado fica guardado 2 minutos (as instalações em curso
 * voltam a ler os jogos instalados de 30 em 30 s).
 */
export function createNativeDetector(opts: NativeOptions): Detector {
  let cache: { at: number; key: string; games: DetectedGame[] } | null = null
  return async ({ fs, log }) => {
    const custom = opts.customRoots()
    const cacheKey = custom.join('|')
    if (cache && cache.key === cacheKey && opts.now() - cache.at < SCAN_TTL_MS) return cache.games
    const auto: string[] = []
    for (const drive of await driveRoots(fs)) {
      for (const f of AUTO_FOLDERS) {
        const p = win32.join(drive, f)
        try {
          if (await fs.exists(p)) auto.push(p)
        } catch {
          // ignora
        }
      }
    }
    opts.onRoots?.(auto)
    const roots = [...new Set([...auto, ...custom].map((r) => r.replace(/[\\/]+$/, '')))]
    const games: DetectedGame[] = []
    const seen = new Set<string>()
    for (const root of roots) {
      for (const e of await entries(fs, root)) {
        if (!e.dir || STORE_FOLDERS.test(e.name) || e.name.startsWith('.') || e.name.startsWith('$')) continue
        const folder = win32.join(root, e.name)
        const id = folder.toLowerCase()
        if (seen.has(id)) continue
        seen.add(id)
        try {
          const name = cleanName(e.name)
          const exe = await gameExe(fs, folder, name)
          if (!exe) continue
          games.push({ platform: 'native', platformGameId: id, name, installDir: folder, exePath: exe, installed: true })
        } catch (err) {
          log(`Jogos sem loja: pasta ignorada (${folder}): ${String(err)}`)
        }
      }
    }
    cache = { at: opts.now(), key: cacheKey, games }
    return games
  }
}

/** Tira jogos "sem loja" que estão dentro da pasta de um jogo de uma loja (a loja já o conhece). */
export function dropNativeInsideStores(games: DetectedGame[]): DetectedGame[] {
  const dirs = games
    .filter((g) => g.platform !== 'native' && g.installDir)
    .map((g) => (g.installDir as string).toLowerCase().replace(/[\\/]+$/, ''))
  return games.filter((g) => {
    if (g.platform !== 'native' || !g.installDir) return true
    const d = g.installDir.toLowerCase().replace(/[\\/]+$/, '')
    return !dirs.some((s) => d === s || d.startsWith(s + '\\') || s.startsWith(d + '\\'))
  })
}
