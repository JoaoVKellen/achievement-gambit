/**
 * Atalho do quick overlay: guardado no formato do Electron ("CommandOrControl+Shift+G") e mostrado
 * como "Ctrl+Shift+G". Só aceita combinações com Ctrl, Alt ou Shift (ou uma tecla F sozinha),
 * para não roubar teclas que o jogo usa.
 */
export const DEFAULT_OVERLAY_HOTKEY = 'CommandOrControl+Shift+G'

const MODS = ['CommandOrControl', 'Alt', 'Shift'] as const
const NAMED = ['Enter', 'Space', 'Tab', 'Insert', 'Delete', 'Home', 'End', 'PageUp', 'PageDown', 'Up', 'Down', 'Left', 'Right'] as const

function isKey(k: string): boolean {
  return /^[A-Z0-9]$/.test(k) || /^F([1-9]|1[0-9]|2[0-4])$/.test(k) || /^num[0-9]$/.test(k) || (NAMED as readonly string[]).includes(k)
}
const isF = (k: string): boolean => /^F([1-9]|1[0-9]|2[0-4])$/.test(k)

/** Valida um atalho vindo da interface; devolve-o normalizado (modificadores por ordem fixa) ou null. */
export function normalizeHotkey(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 60) return null
  const parts = raw.split('+')
  const key = parts.pop() ?? ''
  if (!isKey(key)) return null
  const mods = new Set<string>()
  for (const p of parts) {
    const m = p === 'Ctrl' || p === 'Control' || p === 'CmdOrCtrl' ? 'CommandOrControl' : p
    if (!(MODS as readonly string[]).includes(m) || mods.has(m)) return null
    mods.add(m)
  }
  if (mods.size === 0 && !isF(key)) return null
  // Shift sozinho com uma letra ou número escreveria maiúsculas no chat do jogo
  if (mods.size === 1 && mods.has('Shift') && !isF(key)) return null
  return [...MODS.filter((m) => mods.has(m)), key].join('+')
}

/** "CommandOrControl+Shift+G" → "Ctrl+Shift+G" */
export function hotkeyLabel(accel: string): string {
  return accel.split('+').map((p) => (p === 'CommandOrControl' ? 'Ctrl' : p === 'Space' ? 'Espaço' : p === 'Up' ? '↑' : p === 'Down' ? '↓' : p === 'Left' ? '←' : p === 'Right' ? '→' : p.startsWith('num') ? `Num ${p.slice(3)}` : p)).join('+')
}

export interface KeyLike { key: string; code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey?: boolean }

/** Tecla carregada no navegador → atalho do Electron; null se faltar a tecla principal ou não servir. */
export function hotkeyFromEvent(e: KeyLike): string | null {
  let key: string | null = null
  const c = e.code
  if (/^Key[A-Z]$/.test(c)) key = c.slice(3)
  else if (/^Digit[0-9]$/.test(c)) key = c.slice(5)
  else if (/^Numpad[0-9]$/.test(c)) key = `num${c.slice(6)}`
  else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(c)) key = c
  else if (c.startsWith('Arrow')) key = c.slice(5)
  else if ((NAMED as readonly string[]).includes(c)) key = c
  if (!key) return null
  const mods = [e.ctrlKey || e.metaKey ? 'CommandOrControl' : null, e.altKey ? 'Alt' : null, e.shiftKey ? 'Shift' : null].filter(Boolean)
  return normalizeHotkey([...mods, key].join('+'))
}
