import { win32 } from 'node:path'
import { systemInfo, type SystemId } from '../../shared/emulation'
import { normalizeName } from '../library/normalize'
import { isForbidden } from '../saves/rules'
import type { FileSystem } from '../platform/types'

/** Um jogo encontrado numa pasta do jogador. */
export interface RomGame {
  system: SystemId
  /** ficheiro a abrir (na PS3, o EBOOT.BIN do jogo) */
  path: string
  name: string
  /** pasta de jogos (a raiz escolhida em Definições) onde foi encontrado */
  root: string
}

/**
 * Pastas onde os emuladores guardam BIOS, firmware, chaves e a memória da consola: nunca são lidas,
 * nem como pasta de jogos nem dentro de uma.
 */
const BLOCKED_DIR = /^(bios|system|keys|firmware|nand|dev_flash|sysdata|registered)$/i

/** Níveis de subpastas lidos abaixo da pasta escolhida (a Wii U usa Jogo\code\jogo.rpx). */
const MAX_DEPTH = 2
const MAX_DIRS = 400
const MAX_GAMES = 3000

/** A pasta (ou alguma pasta de cima) é de BIOS, firmware ou chaves, ou de cracks: não se usa. */
export function isBlockedFolder(path: string): boolean {
  if (isForbidden(path)) return true
  return path.split(/[\\/]+/).some((part) => BLOCKED_DIR.test(part))
}

/**
 * Nome do jogo a partir do nome do ficheiro: sem região, versão e etiquetas entre () e [], e com
 * "Legend of Zelda, The - …" passado a "The Legend of Zelda - …".
 */
export function cleanRomName(stem: string): string {
  let s = stem
    // nomes do Open PS2 Loader: SLUS_203.12.Jogo
    .replace(/^[A-Z]{4}[_-]\d{3}\.\d{2}\.\s*/i, '')
    .replace(/\s*[([][^)\]]*[)\]]/g, ' ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const m = /^(.*?), (The|A|An)((?: - |: ).*)?$/i.exec(s)
  if (m) s = `${m[2]} ${m[1]}${m[3] ?? ''}`
  return s || stem.trim()
}

/** Título de um PARAM.SFO (jogos da PS3), lido como texto latin1 byte a byte; null se não for válido. */
export function parseSfoTitle(bin: string): string | null {
  if (bin.length < 20 || bin.slice(0, 4) !== '\0PSF') return null
  const u16 = (o: number): number => bin.charCodeAt(o) | (bin.charCodeAt(o + 1) << 8)
  const u32 = (o: number): number => (u16(o) | (u16(o + 2) << 16)) >>> 0
  const keyStart = u32(8)
  const dataStart = u32(12)
  const count = u32(16)
  for (let i = 0; i < Math.min(count, 64); i++) {
    const at = 20 + i * 16
    if (at + 16 > bin.length) break
    const keyAt = keyStart + u16(at)
    const end = bin.indexOf('\0', keyAt)
    if (bin.slice(keyAt, end < 0 ? undefined : end) !== 'TITLE') continue
    const len = u32(at + 4)
    const dataAt = dataStart + u32(at + 12)
    const raw = bin.slice(dataAt, dataAt + len).replace(/\0+$/, '')
    const title = Buffer.from(raw, 'latin1').toString('utf8').replace(/[\r\n\t]+/g, ' ').trim()
    return title || null
  }
  return null
}

async function entries(fs: FileSystem, dir: string): Promise<{ name: string; dir: boolean }[]> {
  try {
    return fs.listEntries ? await fs.listEntries(dir) : []
  } catch {
    return []
  }
}

const extOf = (name: string): string => win32.extname(name).toLowerCase()
const stemOf = (name: string): string => win32.basename(name, win32.extname(name))

/** Ficheiros da Switch que não são jogos: atualizações e conteúdos extra. */
const SWITCH_EXTRA = /\[[0-9a-f]{13}800\]|\[(upd|update|dlc)\]|\b(update|dlc)\b/i

/** Nome de um jogo da PS3 numa pasta: o título do PARAM.SFO, ou o nome da pasta. */
async function ps3Name(fs: FileSystem, sfo: string, folder: string): Promise<string> {
  if (fs.readBinary) {
    try {
      const t = parseSfoTitle(await fs.readBinary(sfo))
      if (t) return t
    } catch {
      // sem título: fica o nome da pasta
    }
  }
  return cleanRomName(win32.basename(folder))
}

/** Jogo da PS3 nesta pasta (disco: PS3_GAME\USRDIR\EBOOT.BIN; PSN: USRDIR\EBOOT.BIN), ou null. */
async function ps3Game(fs: FileSystem, dir: string, list: { name: string; dir: boolean }[]): Promise<{ path: string; name: string } | null> {
  const has = (n: string, d: boolean): boolean => list.some((e) => e.dir === d && e.name.toLowerCase() === n.toLowerCase())
  if (has('PS3_GAME', true)) {
    const eboot = win32.join(dir, 'PS3_GAME', 'USRDIR', 'EBOOT.BIN')
    if (!(await fs.exists(eboot).catch(() => false))) return null
    return { path: eboot, name: await ps3Name(fs, win32.join(dir, 'PS3_GAME', 'PARAM.SFO'), dir) }
  }
  if (has('USRDIR', true) && has('PARAM.SFO', false)) {
    const eboot = win32.join(dir, 'USRDIR', 'EBOOT.BIN')
    if (!(await fs.exists(eboot).catch(() => false))) return null
    return { path: eboot, name: await ps3Name(fs, win32.join(dir, 'PARAM.SFO'), dir) }
  }
  return null
}

/**
 * Jogos de um sistema numa pasta do jogador: só se leem os nomes dos ficheiros (e, na PS3, o título
 * do PARAM.SFO do jogo). Jogos de vários discos contam uma vez (a lista .m3u, ou o primeiro disco).
 * As pastas de BIOS, firmware e chaves ficam de fora. null se a pasta não estiver acessível.
 */
export async function scanRoms(fs: FileSystem, system: SystemId, root: string): Promise<RomGame[] | null> {
  if (isBlockedFolder(root)) return []
  try {
    if (!(await fs.exists(root))) return null
  } catch {
    return null
  }
  const exts = new Set(systemInfo(system).exts)
  const found: { path: string; name: string; m3u: boolean }[] = []
  const queue: { dir: string; depth: number }[] = [{ dir: root, depth: 0 }]
  let visited = 0
  while (queue.length > 0 && visited < MAX_DIRS && found.length < MAX_GAMES) {
    const { dir, depth } = queue.shift() as { dir: string; depth: number }
    visited++
    const list = await entries(fs, dir)
    if (system === 'ps3') {
      const g = await ps3Game(fs, dir, list)
      if (g) {
        found.push({ ...g, m3u: false })
        continue
      }
    } else {
      const files = list.filter((e) => !e.dir && exts.has(extOf(e.name)) && !isForbidden(win32.join(dir, e.name)))
      const hasM3u = files.some((f) => extOf(f.name) === '.m3u')
      for (const f of files) {
        const ext = extOf(f.name)
        // com uma lista .m3u na pasta, os discos soltos dessa pasta são do mesmo jogo
        if (hasM3u && ext !== '.m3u') continue
        if (system === 'switch' && SWITCH_EXTRA.test(f.name)) continue
        // Wii U descompactada: Jogo\code\jogo.rpx (o nome é o da pasta do jogo)
        if (ext === '.rpx') {
          if (win32.basename(dir).toLowerCase() !== 'code' || depth === 0) continue
          found.push({ path: win32.join(dir, f.name), name: cleanRomName(win32.basename(win32.dirname(dir))), m3u: false })
          continue
        }
        found.push({ path: win32.join(dir, f.name), name: cleanRomName(stemOf(f.name)), m3u: ext === '.m3u' })
      }
    }
    if (depth >= MAX_DEPTH) continue
    for (const e of list) {
      if (!e.dir || e.name.startsWith('.') || e.name.startsWith('$') || BLOCKED_DIR.test(e.name)) continue
      const p = win32.join(dir, e.name)
      if (isForbidden(p + '\\')) continue
      queue.push({ dir: p, depth: depth + 1 })
    }
  }
  // um jogo por nome: a lista .m3u primeiro, depois o primeiro disco por ordem do nome do ficheiro
  found.sort((a, b) => Number(b.m3u) - Number(a.m3u) || a.path.localeCompare(b.path))
  const seen = new Set<string>()
  const out: RomGame[] = []
  for (const f of found) {
    const key = normalizeName(f.name)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push({ system, path: f.path, name: f.name, root })
  }
  return out
}

/**
 * Jogos da lista do próprio RPCS3 (config\games.yml: "BLUS30443: D:/PS3/Jogo/"), para os jogos que o
 * jogador abriu no RPCS3 fora das pastas da app. Só se lê o título do PARAM.SFO de cada jogo; a pasta
 * dev_flash (firmware) nunca é lida.
 */
export async function rpcs3Games(fs: FileSystem, rpcs3Exe: string): Promise<RomGame[]> {
  const dir = win32.dirname(rpcs3Exe)
  let text: string | null = null
  for (const p of [win32.join(dir, 'config', 'games.yml'), win32.join(dir, 'games.yml')]) {
    try {
      if (await fs.exists(p)) {
        text = await fs.readText(p)
        break
      }
    } catch {
      // tenta o seguinte
    }
  }
  if (!text) return []
  const out: RomGame[] = []
  const seen = new Set<string>()
  for (const line of text.split(/\r?\n/).slice(0, 2000)) {
    const m = /^\s*[A-Z]{4}\d{5}\s*:\s*['"]?(.+?)['"]?\s*$/.exec(line)
    if (!m) continue
    let folder = m[1].replace(/\//g, '\\').replace(/[\\]+$/, '')
    // caminhos relativos ($(EmulatorDir)dev_hdd0/game/…) ficam na pasta do RPCS3
    folder = folder.replace(/^\$\(EmulatorDir\)/i, dir + '\\')
    if (!win32.isAbsolute(folder) || /dev_flash/i.test(folder) || isForbidden(folder)) continue
    const g = await ps3Game(fs, folder, await entries(fs, folder))
    if (!g) continue
    const key = normalizeName(g.name)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ system: 'ps3', path: g.path, name: g.name, root: dir })
  }
  return out
}
