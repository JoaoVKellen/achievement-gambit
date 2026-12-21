/**
 * Emulação: sistemas de consola e emuladores que a app sabe lançar. A app só lança jogos de pastas do
 * próprio jogador, por emuladores que ele já tem; nunca descarrega nem aponta para jogos, BIOS,
 * firmware ou chaves, e não lê as pastas onde os emuladores os guardam.
 */

export type SystemId =
  | 'nes' | 'snes' | 'n64' | 'gb' | 'gbc' | 'gba' | 'nds' | 'gc' | 'wii' | 'wiiu' | 'switch'
  | 'md' | 'ps1' | 'ps2' | 'ps3' | 'psp' | 'xbox'

export type EmulatorId =
  | 'retroarch' | 'dolphin' | 'pcsx2' | 'duckstation' | 'ppsspp' | 'rpcs3' | 'cemu' | 'ryujinx' | 'xemu' | 'melonds' | 'mgba'

export interface SystemInfo {
  id: SystemId
  /** nome completo (Definições) */
  name: string
  /** nome curto (cartões: "PS2 · PCSX2") */
  short: string
  /** extensões dos ficheiros de jogo, em minúsculas e com ponto; a PS3 usa pastas */
  exts: string[]
  /** pasta do sistema nas capas da libretro (thumbnails.libretro.com), ou null se não houver */
  libretro: string | null
}

export const SYSTEMS: SystemInfo[] = [
  { id: 'nes', name: 'NES', short: 'NES', exts: ['.nes'], libretro: 'Nintendo - Nintendo Entertainment System' },
  { id: 'snes', name: 'Super Nintendo', short: 'SNES', exts: ['.sfc', '.smc'], libretro: 'Nintendo - Super Nintendo Entertainment System' },
  { id: 'n64', name: 'Nintendo 64', short: 'N64', exts: ['.z64', '.n64', '.v64'], libretro: 'Nintendo - Nintendo 64' },
  { id: 'gb', name: 'Game Boy', short: 'Game Boy', exts: ['.gb'], libretro: 'Nintendo - Game Boy' },
  { id: 'gbc', name: 'Game Boy Color', short: 'GBC', exts: ['.gbc'], libretro: 'Nintendo - Game Boy Color' },
  { id: 'gba', name: 'Game Boy Advance', short: 'GBA', exts: ['.gba'], libretro: 'Nintendo - Game Boy Advance' },
  { id: 'nds', name: 'Nintendo DS', short: 'DS', exts: ['.nds'], libretro: 'Nintendo - Nintendo DS' },
  { id: 'gc', name: 'GameCube', short: 'GameCube', exts: ['.iso', '.rvz', '.gcm', '.gcz'], libretro: 'Nintendo - GameCube' },
  { id: 'wii', name: 'Wii', short: 'Wii', exts: ['.iso', '.rvz', '.wbfs'], libretro: 'Nintendo - Wii' },
  { id: 'wiiu', name: 'Wii U', short: 'Wii U', exts: ['.wua', '.wux', '.rpx'], libretro: null },
  { id: 'switch', name: 'Nintendo Switch', short: 'Switch', exts: ['.nsp', '.xci'], libretro: null },
  { id: 'md', name: 'Mega Drive', short: 'Mega Drive', exts: ['.md', '.gen', '.smd'], libretro: 'Sega - Mega Drive - Genesis' },
  { id: 'ps1', name: 'PlayStation', short: 'PS1', exts: ['.cue', '.chd', '.pbp', '.m3u'], libretro: 'Sony - PlayStation' },
  { id: 'ps2', name: 'PlayStation 2', short: 'PS2', exts: ['.iso', '.chd', '.cso'], libretro: 'Sony - PlayStation 2' },
  { id: 'ps3', name: 'PlayStation 3', short: 'PS3', exts: [], libretro: 'Sony - PlayStation 3' },
  { id: 'psp', name: 'PSP', short: 'PSP', exts: ['.iso', '.cso'], libretro: 'Sony - PlayStation Portable' },
  { id: 'xbox', name: 'Xbox', short: 'Xbox', exts: ['.iso'], libretro: 'Microsoft - Xbox' }
]

export const SYSTEM_IDS: SystemId[] = SYSTEMS.map((s) => s.id)

export const systemInfo = (id: SystemId): SystemInfo => SYSTEMS.find((s) => s.id === id) as SystemInfo

export const isSystemId = (v: unknown): v is SystemId => typeof v === 'string' && (SYSTEM_IDS as string[]).includes(v)

export interface EmulatorInfo {
  id: EmulatorId
  name: string
  /** sistemas que lança (o RetroArch só os que tiverem um núcleo instalado) */
  systems: SystemId[]
}

export const EMULATORS: EmulatorInfo[] = [
  { id: 'retroarch', name: 'RetroArch', systems: ['nes', 'snes', 'n64', 'gb', 'gbc', 'gba', 'nds', 'md', 'ps1', 'psp', 'gc', 'wii'] },
  { id: 'dolphin', name: 'Dolphin', systems: ['gc', 'wii'] },
  { id: 'pcsx2', name: 'PCSX2', systems: ['ps2'] },
  { id: 'duckstation', name: 'DuckStation', systems: ['ps1'] },
  { id: 'ppsspp', name: 'PPSSPP', systems: ['psp'] },
  { id: 'rpcs3', name: 'RPCS3', systems: ['ps3'] },
  { id: 'cemu', name: 'Cemu', systems: ['wiiu'] },
  { id: 'ryujinx', name: 'Ryujinx', systems: ['switch'] },
  { id: 'xemu', name: 'xemu', systems: ['xbox'] },
  { id: 'melonds', name: 'melonDS', systems: ['nds'] },
  { id: 'mgba', name: 'mGBA', systems: ['gba', 'gb', 'gbc'] }
]

export const EMULATOR_IDS: EmulatorId[] = EMULATORS.map((e) => e.id)

export const emulatorInfo = (id: EmulatorId): EmulatorInfo => EMULATORS.find((e) => e.id === id) as EmulatorInfo

export const isEmulatorId = (v: unknown): v is EmulatorId => typeof v === 'string' && (EMULATOR_IDS as string[]).includes(v)

/** Ligação de um jogo emulado: "<sistema>|<caminho do jogo>". */
export function emuLinkId(system: SystemId, path: string): string {
  return `${system}|${path}`
}

export function parseEmuLinkId(id: string): { system: SystemId; path: string } | null {
  const i = id.indexOf('|')
  if (i < 0) return null
  const system = id.slice(0, i)
  const path = id.slice(i + 1)
  return isSystemId(system) && path ? { system, path } : null
}
