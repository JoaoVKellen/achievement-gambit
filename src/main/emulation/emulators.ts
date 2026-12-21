import { win32 } from 'node:path'
import { EMULATORS, emulatorInfo, type EmulatorId, type SystemId } from '../../shared/emulation'
import { driveRoots } from '../platform/drives'
import type { FileSystem, RegistryReader } from '../platform/types'

/** Um emulador encontrado neste PC (ou juntado à mão em Definições › Emulação). */
export interface FoundEmulator {
  id: EmulatorId
  exePath: string
  manual: boolean
  /** RetroArch: núcleos instalados (nome do ficheiro sem _libretro.dll) */
  cores?: string[]
}

/** Executáveis de cada emulador (as versões Qt, x64 e AVX2 incluídas). */
const EXES: Record<EmulatorId, RegExp> = {
  retroarch: /^retroarch\.exe$/i,
  dolphin: /^dolphin\.exe$/i,
  pcsx2: /^pcsx2(-qt)?(x64)?(-avx2)?\.exe$/i,
  duckstation: /^duckstation-qt(-x64-release(ltcg)?)?\.exe$/i,
  ppsspp: /^ppssppwindows(64)?\.exe$/i,
  rpcs3: /^rpcs3\.exe$/i,
  cemu: /^cemu\.exe$/i,
  ryujinx: /^ryujinx(\.ava)?\.exe$/i,
  xemu: /^xemu\.exe$/i,
  melonds: /^melonds\.exe$/i,
  mgba: /^mgba\.exe$/i
}

/** Pastas com o nome de um emulador ("PCSX2 2.0", "RetroArch-Win64", "Dolphin-x64"…). */
const FOLDER = /^(retroarch|dolphin|pcsx2|duckstation|ppsspp|rpcs3|cemu|ryujinx|xemu|melonds|mgba)/i
/** Entradas de desinstalação dos emuladores (nome mostrado no Windows). */
const UNINSTALL_NAME = /retroarch|dolphin|pcsx2|duckstation|ppsspp|rpcs3|cemu|ryujinx|xemu|melonds|mgba/i
const UNINSTALL_KEYS = [
  'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall'
]
/** Pastas na raiz dos discos onde se costumam guardar emuladores portáteis. */
const DRIVE_FOLDERS = ['', 'Emulators', 'Emuladores', 'Emulation', 'Emulacao', 'Games', 'Jogos']

/** Núcleos do RetroArch para cada sistema, do preferido para o último. */
const CORES: Partial<Record<SystemId, string[]>> = {
  nes: ['mesen', 'nestopia', 'fceumm', 'quicknes'],
  snes: ['snes9x', 'bsnes', 'bsnes_hd_beta', 'mesen-s'],
  n64: ['mupen64plus_next', 'parallel_n64'],
  gb: ['gambatte', 'sameboy', 'gearboy', 'mgba'],
  gbc: ['gambatte', 'sameboy', 'gearboy', 'mgba'],
  gba: ['mgba', 'vba_next', 'vbam', 'gpsp'],
  nds: ['melonds', 'melondsds', 'desmume'],
  md: ['genesis_plus_gx', 'picodrive', 'blastem'],
  ps1: ['swanstation', 'mednafen_psx_hw', 'mednafen_psx', 'pcsx_rearmed'],
  psp: ['ppsspp'],
  gc: ['dolphin'],
  wii: ['dolphin']
}

/** Que emulador é este executável (pelo nome do ficheiro), ou null. */
export function emulatorOfExe(exePath: string): EmulatorId | null {
  const base = win32.basename(exePath)
  return EMULATORS.find((e) => EXES[e.id].test(base))?.id ?? null
}

/** Núcleo do RetroArch a usar para o sistema, ou null se nenhum dos conhecidos estiver instalado. */
export function retroarchCore(e: Pick<FoundEmulator, 'cores'>, system: SystemId): string | null {
  const have = new Set((e.cores ?? []).map((c) => c.toLowerCase()))
  return (CORES[system] ?? []).find((c) => have.has(c)) ?? null
}

/** Sistemas que este emulador consegue lançar (o RetroArch só os que têm núcleo). */
export function systemsOf(e: FoundEmulator): SystemId[] {
  const all = emulatorInfo(e.id).systems
  return e.id === 'retroarch' ? all.filter((s) => retroarchCore(e, s) !== null) : all
}

export const supports = (e: FoundEmulator, system: SystemId): boolean => systemsOf(e).includes(system)

/** Argumentos para abrir o jogo em ecrã inteiro, ou null se o emulador não lança este sistema. */
export function emulatorArgs(e: FoundEmulator, system: SystemId, game: string): string[] | null {
  if (!supports(e, system)) return null
  switch (e.id) {
    case 'retroarch': {
      const core = retroarchCore(e, system) as string
      return ['-f', '-L', win32.join(win32.dirname(e.exePath), 'cores', `${core}_libretro.dll`), game]
    }
    case 'dolphin':
      return ['-b', '-C', 'Dolphin.Display.Fullscreen=True', '-e', game]
    case 'pcsx2':
      // a versão Qt (1.7 e 2.x) e a antiga (1.6) têm argumentos diferentes
      return /-qt/i.test(win32.basename(e.exePath)) ? ['-batch', '-fullscreen', '--', game] : ['--fullscreen', '--nogui', game]
    case 'duckstation':
      return ['-batch', '-fullscreen', '--', game]
    case 'ppsspp':
      return ['--fullscreen', game]
    case 'rpcs3':
      return ['--no-gui', game]
    case 'cemu':
      return ['-f', '-g', game]
    case 'ryujinx':
      return ['--fullscreen', game]
    case 'xemu':
      return ['-full-screen', '-dvd_path', game]
    case 'melonds':
    case 'mgba':
      return ['-f', game]
  }
}

async function entries(fs: FileSystem, dir: string): Promise<{ name: string; dir: boolean }[]> {
  try {
    return fs.listEntries ? await fs.listEntries(dir) : []
  } catch {
    return []
  }
}

/** Núcleos instalados do RetroArch (pasta cores ao lado do executável). */
async function coresOf(fs: FileSystem, exePath: string): Promise<string[]> {
  const list = await entries(fs, win32.join(win32.dirname(exePath), 'cores'))
  return list
    .filter((e) => !e.dir && /_libretro\.dll$/i.test(e.name))
    .map((e) => e.name.replace(/_libretro\.dll$/i, '').toLowerCase())
    .sort()
}

/** Executável de um emulador numa pasta (só os ficheiros da própria pasta). */
async function exeIn(fs: FileSystem, dir: string): Promise<string | null> {
  for (const e of await entries(fs, dir)) {
    if (!e.dir && emulatorOfExe(e.name)) return win32.join(dir, e.name)
  }
  return null
}

export interface FindDeps {
  fs: FileSystem
  reg: RegistryReader
  env: Record<string, string | undefined>
  /** executáveis juntados à mão em Definições › Emulação */
  manual: string[]
  /** pastas de jogos do jogador (Definições › Pastas de jogos): também se procuram emuladores lá */
  extraRoots?: string[]
  log?(m: string): void
}

/**
 * Emuladores neste PC: os instalados (entradas de desinstalação do Windows), os que estão nas pastas de
 * programas, na raiz dos discos ou em pastas Emulators/Emuladores, e os juntados à mão.
 */
export async function findEmulators(deps: FindDeps): Promise<FoundEmulator[]> {
  const { fs } = deps
  const found = new Map<string, FoundEmulator>()
  const add = async (exePath: string, manual: boolean): Promise<void> => {
    const id = emulatorOfExe(exePath)
    if (!id) return
    const key = win32.normalize(exePath).toLowerCase()
    if (found.has(key)) {
      if (manual) (found.get(key) as FoundEmulator).manual = true
      return
    }
    const e: FoundEmulator = { id, exePath: win32.normalize(exePath), manual }
    if (id === 'retroarch') e.cores = await coresOf(fs, exePath)
    found.set(key, e)
  }

  for (const exe of deps.manual) {
    try {
      if (await fs.exists(exe)) await add(exe, true)
    } catch {
      // disco desligado: fica para a próxima
    }
  }

  // pastas onde procurar subpastas com o nome de um emulador
  const roots = new Set<string>()
  const env = deps.env
  for (const v of [env['ProgramFiles'] ?? env['PROGRAMFILES'], env['ProgramFiles(x86)'] ?? env['PROGRAMFILES(X86)'], env['LOCALAPPDATA'] && win32.join(env['LOCALAPPDATA'], 'Programs'), env['USERPROFILE'] && win32.join(env['USERPROFILE'], 'scoop', 'apps')]) {
    if (v) roots.add(v)
  }
  for (const d of await driveRoots(fs).catch(() => [] as string[])) {
    for (const f of DRIVE_FOLDERS) roots.add(f ? win32.join(d, f) : d)
  }
  for (const r of deps.extraRoots ?? []) roots.add(r)

  const dirs = new Set<string>()
  for (const root of roots) {
    for (const e of await entries(fs, root)) {
      if (e.dir && FOLDER.test(e.name)) dirs.add(win32.join(root, e.name))
    }
  }

  // entradas de desinstalação do Windows (instaladores do Dolphin, PCSX2, DuckStation, PPSSPP…)
  for (const key of UNINSTALL_KEYS) {
    let subs: string[] = []
    try {
      subs = await deps.reg.subkeys(key)
    } catch {
      continue
    }
    for (const sub of subs) {
      try {
        const v = await deps.reg.values(`${key}\\${sub}`)
        if (!UNINSTALL_NAME.test(v.DisplayName ?? '')) continue
        const loc = (v.InstallLocation ?? '').trim().replace(/^"+|"+$/g, '').replace(/[\\/]+$/, '')
        if (loc) dirs.add(loc)
        const icon = (v.DisplayIcon ?? '').trim().replace(/^"+|"+$/g, '').replace(/,\s*-?\d+$/, '').replace(/^"+|"+$/g, '')
        if (icon && emulatorOfExe(icon)) await add(icon, false).catch(() => undefined)
      } catch (e) {
        deps.log?.(`Emulação: entrada ${sub} ilegível (${String(e)})`)
      }
    }
  }

  for (const dir of dirs) {
    // scoop: apps\<nome>\current
    const exe = (await exeIn(fs, dir)) ?? (await exeIn(fs, win32.join(dir, 'current')))
    if (exe) await add(exe, false)
  }

  // só os que ainda existem (uma entrada de desinstalação pode apontar para um ficheiro apagado)
  const out: FoundEmulator[] = []
  for (const e of found.values()) {
    try {
      if (e.manual || (await fs.exists(e.exePath))) out.push(e)
    } catch {
      // ignora
    }
  }
  const order = (id: EmulatorId): number => EMULATORS.findIndex((x) => x.id === id)
  return out.sort((a, b) => order(a.id) - order(b.id) || a.exePath.localeCompare(b.exePath))
}

/**
 * Emulador para um sistema: o escolhido em Definições (se ainda estiver cá), senão o único que o lança.
 * 'perguntar' quando há vários e nenhum foi escolhido; null quando não há nenhum.
 */
export function pickEmulator(
  list: FoundEmulator[],
  system: SystemId,
  chosen: EmulatorId | undefined
): FoundEmulator | 'perguntar' | null {
  const ok = list.filter((e) => supports(e, system))
  if (ok.length === 0) return null
  if (chosen) {
    const hit = ok.find((e) => e.id === chosen)
    if (hit) return hit
  }
  // o mesmo emulador em duas pastas conta como um (o primeiro encontrado)
  const kinds = [...new Set(ok.map((e) => e.id))]
  return kinds.length === 1 ? ok[0] : 'perguntar'
}
