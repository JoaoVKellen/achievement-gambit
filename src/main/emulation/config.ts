import { win32 } from 'node:path'
import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { emulatorInfo, isEmulatorId, isSystemId, parseEmuLinkId, systemInfo, type EmulatorId, type SystemId } from '../../shared/emulation'
import type { FoundEmulator } from './emulators'
import { pickEmulator } from './emulators'

/** Pasta de jogos de um sistema, escolhida em Definições › Emulação. */
export interface RomFolder {
  system: SystemId
  path: string
}

const FOLDERS_KEY = 'emu_folders'
const MANUAL_KEY = 'emu_manual'
const CHOICE_KEY = 'emu_choice'
const FOUND_KEY = 'emu_found'

function readJson(db: Db, key: string): unknown {
  try {
    return JSON.parse(repo.getSyncState(db, key) ?? 'null')
  } catch {
    return null
  }
}

export function readRomFolders(db: Db): RomFolder[] {
  const v = readJson(db, FOLDERS_KEY)
  if (!Array.isArray(v)) return []
  return v
    .filter((f): f is RomFolder => !!f && isSystemId((f as RomFolder).system) && typeof (f as RomFolder).path === 'string')
    .map((f) => ({ system: f.system, path: f.path }))
}

export function saveRomFolders(db: Db, list: RomFolder[]): void {
  repo.setSyncState(db, FOLDERS_KEY, JSON.stringify(list.slice(0, 100)))
}

export function readManualEmulators(db: Db): string[] {
  const v = readJson(db, MANUAL_KEY)
  return Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string').slice(0, 50) : []
}

export function saveManualEmulators(db: Db, list: string[]): void {
  repo.setSyncState(db, MANUAL_KEY, JSON.stringify([...new Set(list)].slice(0, 50)))
}

export function readChoices(db: Db): Partial<Record<SystemId, EmulatorId>> {
  const v = readJson(db, CHOICE_KEY)
  const out: Partial<Record<SystemId, EmulatorId>> = {}
  if (v && typeof v === 'object') {
    for (const [k, e] of Object.entries(v as Record<string, unknown>)) {
      if (isSystemId(k) && isEmulatorId(e)) out[k] = e
    }
  }
  return out
}

export function saveChoice(db: Db, system: SystemId, emulator: EmulatorId | null): void {
  const c = readChoices(db)
  if (emulator) c[system] = emulator
  else delete c[system]
  repo.setSyncState(db, CHOICE_KEY, JSON.stringify(c))
}

/** Últimos emuladores encontrados (para os cartões mostrarem "PS2 · PCSX2" sem procurar outra vez). */
export function readFoundEmulators(db: Db): FoundEmulator[] {
  const v = readJson(db, FOUND_KEY)
  if (!Array.isArray(v)) return []
  return v.filter((e): e is FoundEmulator => !!e && isEmulatorId((e as FoundEmulator).id) && typeof (e as FoundEmulator).exePath === 'string')
}

export function saveFoundEmulators(db: Db, list: FoundEmulator[]): void {
  repo.setSyncState(db, FOUND_KEY, JSON.stringify(list))
}

/** "PS2 · PCSX2" (ou só "PS2" quando há vários emuladores e nenhum escolhido). */
export function emulationLabel(db: Db, system: SystemId): { systemShort: string; emulator: string | null } {
  const pick = pickEmulator(readFoundEmulators(db), system, readChoices(db)[system])
  return { systemShort: systemInfo(system).short, emulator: pick && pick !== 'perguntar' ? emulatorInfo(pick.id).name : null }
}

/** Ligações de emulação de cada jogo: sistema e ficheiro do jogo. */
export function emulationLinks(db: Db): Map<number, { system: SystemId; path: string }[]> {
  const rows = db
    .prepare("SELECT game_id AS id, platform_game_id AS pid FROM game_platforms WHERE platform = 'emulacao' ORDER BY rowid")
    .all() as { id: number; pid: string }[]
  const out = new Map<number, { system: SystemId; path: string }[]>()
  for (const r of rows) {
    const p = parseEmuLinkId(r.pid)
    if (!p) continue
    const list = out.get(r.id)
    if (list) list.push(p)
    else out.set(r.id, [p])
  }
  return out
}

/** A pasta (ou o ficheiro) está dentro de root? Sem distinguir maiúsculas, como no Windows. */
export function isInside(path: string, root: string): boolean {
  const p = win32.normalize(path).toLowerCase()
  const r = win32.normalize(root).toLowerCase().replace(/[\\]+$/, '')
  return p === r || p.startsWith(r + '\\')
}
