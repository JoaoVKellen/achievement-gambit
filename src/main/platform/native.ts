import { win32 } from 'node:path'
import { normalizeName } from '../library/normalize'
import { isForbidden } from '../saves/rules'
import { driveRoots } from './drives'
import type { DetectedGame, Detector, FileSystem } from './types'

/** Pastas de jogos procuradas na raiz de cada disco. */
export const AUTO_FOLDERS = ['Games', 'Jogos']

/** Pastas que pertencem a lojas (os detetores delas já tratam desses jogos). */
const STORE_FOLDERS = /^(steamapps|steamlibrary|steam|epic games|epicgames|gog galaxy|gog games|ubisoft|ubisoft game launcher|ea games|ea app|origin games|xboxgames|windowsapps|battle\.net|rockstar games|modifiablewindowsapps)$/i
/** Executáveis que não são o jogo. */
const NOT_GAME = /^(unins\d*|uninstall|setup|install(er)?|vc_?redist.*|dxsetup|dxwebsetup|directx.*|crash.*|unitycrashhandler.*|ue4prereq.*|ueprereq.*|prereq.*|updater|update|patcher|easyanticheat.*|eac_?launcher|be_?service.*|battleye.*|redist.*|dotnet.*|ndp.*|physx.*|oalinst|7z.*|cleanup|notification_helper|quicksfv|config(urator)?|settings|launcher_?setup|cefprocess|.*webhelper|.*crashpad.*|.*handler)\.exe$/i
/** Subpastas onde o executável do jogo costuma estar (a pasta do jogo é a de cima). */
const EXE_DIRS = /^(ship|bin|bin64|bin32|binaries|x64|x86|win64|win32|game|retail|shipping)$/i
/** Subpastas sem o jogo: instaladores, bibliotecas, ferramentas e mods. */
const SKIP_DIRS = /^(_?commonredist|redist(s|ributables?)?|directx|dotnet|vcredist|prereq(s|uisites)?|support|tools?|mods?|engine|crashreport(er|client)?|__installer|installers?|logs?|saves?|screenshots?|easyanticheat|battleye|docs?|manuals?|soundtrack|ost|\$recycle\.bin)$/i
/** níveis abaixo da pasta do jogo onde se procura o executável (o Unreal usa Jogo\Binaries\Win64) */
const MAX_DEPTH = 3
/** pastas lidas no máximo por jogo: pastas enormes não atrasam a procura */
const MAX_DIRS = 200

const SCAN_TTL_MS = 2 * 60 * 1000

export interface NativeOptions {
  /** pastas juntadas em Definições › Pastas de jogos */
  customRoots(): string[]
  /** pastas automáticas encontradas (para mostrar em Definições) */
  onRoots?(roots: string[]): void
  /** pastas de jogos tirados da biblioteca pelo jogador (em minúsculas): não voltam a entrar */
  ignored?(): string[]
  /** atalhos do menu Iniciar e do ambiente de trabalho (nome do atalho e executável a que aponta) */
  shortcuts?(): Promise<{ name: string; target: string }[]>
  /** nome de um jogo conhecido (catálogo das lojas) com este nome, ou null: só esses atalhos contam */
  knownGame?(name: string): string | null
  now(): number
}

export function cleanName(folder: string): string {
  return folder.replace(/[_.]+/g, ' ').replace(/\s+/g, ' ').trim()
}

async function entries(fs: FileSystem, dir: string): Promise<{ name: string; dir: boolean }[]> {
  try {
    return fs.listEntries ? await fs.listEntries(dir) : []
  } catch {
    return []
  }
}

/**
 * Executáveis da pasta de um jogo (até 3 níveis), ou null se a pasta tiver ficheiros de cracks ou de
 * emuladores da Steam. Nas pastas de dados do Unity só se entra em Plugins, para essa verificação.
 */
async function scanFolder(fs: FileSystem, folder: string): Promise<{ path: string; depth: number }[] | null> {
  const files: { path: string; depth: number }[] = []
  const queue: { dir: string; depth: number; checkOnly: boolean }[] = [{ dir: folder, depth: 0, checkOnly: false }]
  let visited = 0
  while (queue.length > 0 && visited < MAX_DIRS) {
    const { dir, depth, checkOnly } = queue.shift() as (typeof queue)[number]
    visited++
    for (const e of await entries(fs, dir)) {
      const p = win32.join(dir, e.name)
      // regra do projeto: nada de jogos com ficheiros de cracks ou emuladores da Steam
      if (isForbidden(e.dir ? p + '\\' : p)) return null
      if (!e.dir) {
        if (!checkOnly) files.push({ path: p, depth })
        continue
      }
      if (depth >= MAX_DEPTH || e.name.startsWith('.') || e.name.startsWith('$')) continue
      if (checkOnly) {
        if (/^(plugins|x86_64|x86)$/i.test(e.name)) queue.push({ dir: p, depth: depth + 1, checkOnly: true })
      } else if (/_data$/i.test(e.name)) {
        queue.push({ dir: p, depth: depth + 1, checkOnly: true })
      } else if (!SKIP_DIRS.test(e.name)) {
        queue.push({ dir: p, depth: depth + 1, checkOnly: false })
      }
    }
  }
  return files
}

/** Executável principal de uma pasta de jogo, ou null se não parece um jogo (ou tem ficheiros de cracks/emuladores). */
export async function gameExe(fs: FileSystem, folder: string, name: string): Promise<string | null> {
  const files = await scanFolder(fs, folder)
  if (!files) return null
  const key = normalizeName(name)
  const exes = files
    .filter((f) => /\.exe$/i.test(f.path) && !NOT_GAME.test(win32.basename(f.path)))
    .map((f) => {
      const base = normalizeName(win32.basename(f.path, '.exe').replace(/[-_](win64|shipping|x64|dx1[12]|vk)/gi, ''))
      const match = base.length > 1 && (key.includes(base) || base.includes(key))
      return { ...f, score: (match ? 10 : 0) + (MAX_DEPTH - f.depth) + (/shipping|win64/i.test(f.path) ? 1 : 0) }
    })
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
  return exes[0]?.path ?? null
}

/** Pasta do jogo a partir do executável (sobe das pastas bin, x64, Binaries\Win64…). */
export function gameFolderOf(exePath: string): string {
  let dir = win32.dirname(exePath)
  for (let i = 0; i < 3 && EXE_DIRS.test(win32.basename(dir)) && win32.dirname(dir) !== dir; i++) dir = win32.dirname(dir)
  return dir
}

export type ExeCheck = 'ok' | 'nao-exe' | 'nao-encontrado' | 'proibido'

/** Executável escolhido pelo jogador: tem de existir e a pasta do jogo não pode ter cracks nem emuladores da Steam. */
export async function checkChosenExe(fs: FileSystem, exePath: string): Promise<ExeCheck> {
  if (!/\.exe$/i.test(exePath) || !win32.isAbsolute(exePath)) return 'nao-exe'
  try {
    if (!(await fs.exists(exePath))) return 'nao-encontrado'
  } catch {
    return 'nao-encontrado'
  }
  if (isForbidden(exePath)) return 'proibido'
  const folder = gameFolderOf(exePath)
  // a pasta do jogo e a do executável (se for outra): uma raiz de disco não se percorre
  for (const dir of new Set([folder, win32.dirname(exePath)])) {
    if (win32.dirname(dir) === dir) continue
    if ((await scanFolder(fs, dir)) === null) return 'proibido'
  }
  return 'ok'
}

const WINDOWS_DIR = /^[a-z]:\\windows\\/i
const STORE_PATH = /\\(steamapps|epic games|gog galaxy|ubisoft game launcher|ea games|origin games|xboxgames|windowsapps|modifiablewindowsapps|rockstar games launcher|battle\.net)\\/i

/**
 * Jogos instalados fora das pastas de jogos, pelos atalhos do menu Iniciar e do ambiente de trabalho.
 * Um atalho só conta se o nome for de um jogo conhecido (o Chrome ou o Office não entram).
 */
async function shortcutGames(fs: FileSystem, opts: NativeOptions, skip: Set<string>, log: (m: string) => void): Promise<DetectedGame[]> {
  if (!opts.shortcuts || !opts.knownGame) return []
  let list: { name: string; target: string }[]
  try {
    list = await opts.shortcuts()
  } catch (e) {
    log(`Jogos sem loja: atalhos ilegíveis (${String(e)})`)
    return []
  }
  const games: DetectedGame[] = []
  for (const s of list) {
    const target = s.target.trim()
    if (!/\.exe$/i.test(target) || WINDOWS_DIR.test(target) || STORE_PATH.test(target) || NOT_GAME.test(win32.basename(target))) continue
    const name = opts.knownGame(s.name.replace(/\.lnk$/i, '').trim())
    if (!name) continue
    const folder = gameFolderOf(target)
    const id = folder.toLowerCase()
    if (skip.has(id) || win32.dirname(folder) === folder) continue
    skip.add(id)
    if ((await checkChosenExe(fs, target)) !== 'ok') continue
    games.push({ platform: 'native', platformGameId: id, name, installDir: folder, exePath: target, installed: true })
  }
  return games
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
    const cacheKey = [...custom, '#', ...(opts.ignored?.() ?? [])].join('|')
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
    const ignored = new Set((opts.ignored?.() ?? []).map((x) => x.toLowerCase()))
    const seen = new Set<string>(ignored)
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
    games.push(...(await shortcutGames(fs, opts, seen, log)))
    cache = { at: opts.now(), key: cacheKey, games }
    return games
  }
}

/** Tira jogos "sem loja" que estão dentro da pasta de um jogo de uma loja (a loja já o conhece). */
export function dropNativeInsideStores(games: DetectedGame[]): DetectedGame[] {
  const dirs = games
    .filter((g) => g.platform !== 'native' && g.platform !== 'emulacao' && g.installDir)
    .map((g) => (g.installDir as string).toLowerCase().replace(/[\\/]+$/, ''))
  return games.filter((g) => {
    if (g.platform !== 'native' || !g.installDir) return true
    const d = g.installDir.toLowerCase().replace(/[\\/]+$/, '')
    return !dirs.some((s) => d === s || d.startsWith(s + '\\') || s.startsWith(d + '\\'))
  })
}
