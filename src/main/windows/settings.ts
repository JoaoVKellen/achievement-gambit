import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { normalizeHotkey } from '../../shared/hotkey'
import { DEFAULT_WINDOWS, START_MENU_CHOICES, type WindowsSettings } from '../../shared/windows'

const KEY = 'windows_settings'
const GAMES_KEY = 'windows_start_games'
/** o claro/escuro e a cor do Windows vistos da última vez */
const LOOK_KEY = 'windows_look'

const valid = (k: string, v: unknown): boolean =>
  k === 'quickHotkey' ? normalizeHotkey(v) === v : k === 'startMenu' ? START_MENU_CHOICES.includes(v as never) : k in DEFAULT_WINDOWS && typeof v === 'boolean'

function json(db: Db, key: string): unknown {
  try {
    return JSON.parse(repo.getSyncState(db, key) || 'null')
  } catch {
    return null
  }
}

export function readWindows(db: Db): WindowsSettings {
  const saved = json(db, KEY)
  const good = Object.entries(saved && typeof saved === 'object' ? saved : {}).filter(([k, v]) => valid(k, v))
  return { ...DEFAULT_WINDOWS, ...Object.fromEntries(good) }
}

export function saveWindows(db: Db, patch: Partial<WindowsSettings>): WindowsSettings {
  if (!patch || typeof patch !== 'object' || !Object.entries(patch).every(([k, v]) => valid(k, v))) throw new Error('Valor inválido')
  const next = { ...readWindows(db), ...patch }
  repo.setSyncState(db, KEY, JSON.stringify(next))
  return next
}

export function readStartGames(db: Db): number[] {
  const ids = json(db, GAMES_KEY)
  return Array.isArray(ids) ? ids.filter((x): x is number => Number.isInteger(x)) : []
}

export function saveStartGame(db: Db, gameId: number, on: boolean): void {
  const rest = readStartGames(db).filter((x) => x !== gameId)
  repo.setSyncState(db, GAMES_KEY, JSON.stringify(on ? [...rest, gameId] : rest))
}

export interface SystemLook { dark: boolean; accent: string | null }

export function readSystemLook(db: Db): SystemLook | null {
  const v = json(db, LOOK_KEY) as Partial<SystemLook> | null
  return v && typeof v.dark === 'boolean' ? { dark: v.dark, accent: v.accent ?? null } : null
}

/** Guarda o aspeto do Windows; true se mudou. */
export function setSystemLook(db: Db, look: { dark: boolean; accent: string | null }): boolean {
  const next = JSON.stringify({ dark: look.dark, accent: look.accent && /^#[0-9a-f]{6}$/i.test(look.accent) ? look.accent : null })
  if (next === repo.getSyncState(db, LOOK_KEY)) return false
  repo.setSyncState(db, LOOK_KEY, next)
  return true
}
