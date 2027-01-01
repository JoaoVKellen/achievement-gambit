import type { AchievementView } from '../../../shared/api'
import type { PalcoKey } from '../../../shared/appStyle'

/** As contas dos temas Cristal, Cinema e Convés: medidas num palco com 800 de altura (docs/especificacao-temas-034.md). */

export const PALCO_H = 800

/** w: quadrado; big: o escolhido; h: altura da fila; gap e left: intervalo e margem; keep: o que fica livre à direita */
interface RowSize { w: number; big: number; h: number; gap: number; left: number; keep: number }
const ROWS: Record<PalcoKey, { bp: RowSize; app: RowSize }> = {
  prisma: { bp: { w: 226, big: 226, h: 372, gap: 68, left: 76, keep: 60 }, app: { w: 226, big: 226, h: 372, gap: 26, left: 8, keep: 34 } },
  cinema: { bp: { w: 152, big: 232, h: 232, gap: 21, left: 28, keep: 0 }, app: { w: 140, big: 212, h: 212, gap: 21, left: 36, keep: 0 } },
  conves: { bp: { w: 117, big: 212, h: 212, gap: 17, left: 68, keep: 68 }, app: { w: 110, big: 200, h: 200, gap: 17, left: 24, keep: 40 } }
}
export const rowSize = (kind: PalcoKey, app: boolean): RowSize => ROWS[kind][app ? 'app' : 'bp']

export interface Place { x: number; y: number; w: number }
/** Onde fica cada cartão da fila, com o escolhido em sel, num palco com esta largura. */
export function rowPlaces(kind: PalcoKey, app: boolean, n: number, sel: number, width: number): Place[] {
  const s = rowSize(kind, app)
  const wide = (i: number): number => (i === sel ? s.big : s.w)
  const xs: number[] = []
  for (let i = 0, x = 0; i < n; x += wide(i) + s.gap, i++) xs.push(x)
  // no Cinema a fila corre por baixo do escolhido; nos outros só anda quando ele chega à borda
  const shift = kind === 'cinema' ? xs[sel] ?? 0 : Math.max(0, (xs[sel] ?? 0) - (width - s.left - s.big - s.keep))
  return xs.map((x, i) => {
    const w = wide(i)
    return { x: s.left + x - shift, y: kind === 'prisma' ? 0 : kind === 'cinema' ? (s.h - w) / 2 : s.h - w, w }
  })
}

/** Se o cartão i, ao ser escolhido, continua por baixo de onde está agora: senão, passar o rato por cima dele fazia-o fugir. */
export function staysPut(kind: PalcoKey, n: number, sel: number, i: number, width: number): boolean {
  const now = rowPlaces(kind, false, n, sel, width)[i]
  const then = rowPlaces(kind, false, n, i, width)[i]
  return !!now && then.x <= now.x && then.x + then.w >= Math.min(now.x + now.w, width)
}

/** O teclado da pesquisa, para o comando: dez teclas por fila e duas largas no fim. */
export const KEYS: { id: string; label: string; wide?: boolean }[] = [
  ...[..."1234567890qwertyuiopasdfghjklçzxcvbnm&-'"].map((k) => ({ id: k, label: k.toUpperCase() })),
  { id: ' ', label: 'Espaço', wide: true }, { id: 'apagar', label: 'Apagar', wide: true }
]
const COLS = 10
const LETTERS = KEYS.length - 2

/** A tecla a seguir a i nessa direção; nas bordas fica na mesma. */
export function moveKey(i: number, dir: 'up' | 'down' | 'left' | 'right'): number {
  if (i >= LETTERS) {
    if (dir === 'up') return LETTERS - COLS + (i === LETTERS ? 2 : 7)
    return dir === 'left' ? LETTERS : dir === 'right' ? LETTERS + 1 : i
  }
  const col = i % COLS
  if (dir === 'left') return col === 0 ? i : i - 1
  if (dir === 'right') return col === COLS - 1 ? i : i + 1
  if (dir === 'up') return i < COLS ? i : i - COLS
  return i + COLS < LETTERS ? i + COLS : col < COLS / 2 ? LETTERS : LETTERS + 1
}
export const typeKey = (text: string, key: string): string => (key === 'apagar' ? text.slice(0, -1) : text + key)

/** A conquista desbloqueada que menos jogadores têm. */
export function rarestOf(list: AchievementView[]): AchievementView | null {
  return list.reduce<AchievementView | null>((best, a) => (a.unlockedAt !== null && a.rarityPct !== null && (best === null || a.rarityPct < (best.rarityPct ?? 101)) ? a : best), null)
}
