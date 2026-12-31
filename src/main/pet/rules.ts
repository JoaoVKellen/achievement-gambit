import type { Platform, Rect } from '../../shared/pet/brain'
import type { Mischief } from '../../shared/pet/settings'

/** Em que janelas o pet se senta e em quais pode mexer. Sem Windows nem Electron, para se poder testar. */
export interface DesktopWindow {
  id: string
  pid: number
  /** nome do executável em minúsculas; null se o Windows não deixou ler (corre como administrador) */
  exe: string | null
  title: string
  /** em pontos do ecrã principal */
  rect: Rect
  maximized: boolean
  /** janela sempre à frente */
  topmost: boolean
}
export interface Screen { area: { left: number; top: number; right: number; bottom: number }; full: Rect }

/** uma janela usada há menos disto não é tocada */
export const IN_USE_MS = 30_000
const MIN_LEDGE = 140

export const coversScreen = (r: Rect, s: Rect): boolean => r.x <= s.x + 1 && r.y <= s.y + 1 && r.x + r.w >= s.x + s.w - 1 && r.y + r.h >= s.y + s.h - 1

/** Topos de janelas onde o pet cabe sentado. `windows` vem da frente para trás. */
export function ledges(windows: DesktopWindow[], s: Screen, size: number): Platform[] {
  const out: Platform[] = []
  windows.forEach((w, i) => {
    const { x, y } = w.rect
    if (w.maximized || y < s.area.top + size * 1.1 || y > s.area.bottom - 20) return
    let parts: [number, number][] = [[Math.max(x, s.area.left), Math.min(x + w.rect.w, s.area.right)]]
    for (const { rect: o } of windows.slice(0, i)) {
      // tapa o topo, ou o sítio onde o pet ficava sentado
      if (o.y > y + 4 || o.y + o.h < y - size * 0.5) continue
      parts = parts.flatMap(([a, b]): [number, number][] => (o.x >= b || o.x + o.w <= a ? [[a, b]] : [[a, Math.min(b, o.x)], [Math.max(a, o.x + o.w), b]]))
    }
    const best = parts.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]
    if (best && best[1] - best[0] >= MIN_LEDGE) out.push({ id: w.id, x, y, w: w.rect.w, from: best[0], to: best[1] })
  })
  return out
}

export interface TouchContext {
  screen: Screen
  /** quando foi usada cada janela pela última vez */
  usedAt(id: string): number
  now: number
  safeApps: string[]
  ownPid: number
}

/** O pet pode fazer isto a esta janela? */
export function mayTouch(w: DesktopWindow, m: Mischief, c: TouchContext): boolean {
  const { rect: r } = w, a = c.screen.area
  if (w.pid === c.ownPid || !w.exe || w.topmost || c.safeApps.includes(w.exe)) return false
  if (c.now - c.usedAt(w.id) < IN_USE_MS) return false
  if (coversScreen(r, c.screen.full) && !w.maximized) return false
  if (r.w < 160 || r.h < 100) return false
  // uma janela maximizada só se minimiza: mudá-la de sítio ou tapá-la toda era demais
  if (m === 'minimizar') return true
  if (w.maximized) return false
  // tem de caber e estar mesmo no ecrã principal
  return r.x >= a.left - 8 && r.x + r.w <= a.right + 8 && r.y >= a.top - 8 && r.y + r.h <= a.bottom + 8 && (m === 'congelar' || r.w < (a.right - a.left) * 0.85)
}

/** Alguma parte da janela está à vista? O pet não mexe no que a pessoa não vê. */
export function visibleEnough(i: number, windows: DesktopWindow[]): boolean {
  const { rect: r } = windows[i]
  let free = 0
  for (let k = 0; k < 25; k++) {
    const x = r.x + ((k % 5) + 0.5) * (r.w / 5), y = r.y + (Math.floor(k / 5) + 0.5) * (r.h / 5)
    if (!windows.slice(0, i).some(({ rect: o }) => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h)) free++
  }
  return free >= 13
}
