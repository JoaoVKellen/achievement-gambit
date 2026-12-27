/** Botões do comando que, juntos, abrem e fecham o overlay na Steam Deck (0.26). */
export const PAD_BUTTONS = ['view', 'menu', 'l1', 'r1', 'l3', 'r3', 'a', 'b', 'x', 'y'] as const
export type PadButton = (typeof PAD_BUTTONS)[number]
export type PadCombo = [PadButton, PadButton]

export const PAD_BUTTON_LABELS: Record<PadButton, string> = {
  view: 'View', menu: 'Menu', l1: 'L1', r1: 'R1', l3: 'L3 (analógico)', r3: 'R3 (analógico)', a: 'A', b: 'B', x: 'X', y: 'Y'
}

export const DEFAULT_PAD_COMBO: PadCombo = ['view', 'menu']

const isButton = (v: unknown): v is PadButton => (PAD_BUTTONS as readonly unknown[]).includes(v)

/** Dois botões diferentes, ou null. Aceita a lista e o texto guardado ("view+menu"). */
export function normalizePadCombo(raw: unknown): PadCombo | null {
  const list: unknown = typeof raw === 'string' ? raw.split('+') : raw
  if (!Array.isArray(list) || list.length !== 2) return null
  const [a, b] = list as unknown[]
  return isButton(a) && isButton(b) && a !== b ? [a, b] : null
}

/** "View + Menu", "L3 + R3" */
export const padComboLabel = (c: PadCombo): string => c.map((b) => PAD_BUTTON_LABELS[b].split(' (')[0]).join(' + ')
