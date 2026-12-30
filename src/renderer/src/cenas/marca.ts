/**
 * O logótipo do Ourox para desenhar numa cena: um crescente (os chifres) por cima de uma bola, a mesma forma de
 * Logo em consolas/art.tsx. Caixa de 684 por 850, com o canto em (170, 0).
 */
const W = 684, H = 850
/** contorno do crescente, em coordenadas da caixa (serve também para SVG) */
export const HORNS = 'M788.45 181.27A288 288 0 1 1 235.55 181.27A278 278 0 0 0 788.45 181.27Z'
export const BALL = { x: 512, y: 676, r: 170 }

/** O caminho do logótipo, centrado em (x, y) e com `size` de altura. Falta encher ou contornar. */
export function logoPath(c: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const k = size / H, at = (u: number, v: number): [number, number] => [x + (u - 170 - W / 2) * k, y + (v - H / 2) * k]
  c.beginPath()
  c.arc(...at(512, 262), 288 * k, -0.2842, Math.PI + 0.2842)
  c.arc(...at(512, 152), 278 * k, Math.PI - 0.1055, 0.1055, true)
  c.closePath()
  const [bx, by] = at(BALL.x, BALL.y)
  c.moveTo(bx + BALL.r * k, by)
  c.arc(bx, by, BALL.r * k, 0, Math.PI * 2)
}

const inside = (u: number, v: number): boolean =>
  (Math.hypot(u - 512, v - 262) < 288 && Math.hypot(u - 512, v - 152) > 278) || Math.hypot(u - BALL.x, v - BALL.y) < BALL.r

/** Os quadradinhos que cabem no logótipo, com `rows` linhas: coluna e linha a contar do centro, e a linha a contar de cima. */
export function logoCells(rows: number): { x: number; y: number; row: number }[] {
  const s = H / rows, cols = Math.ceil(W / s), out = []
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    if (inside(170 + W / 2 + (q - (cols - 1) / 2) * s, (r + 0.5) * s)) out.push({ x: q - (cols - 1) / 2, y: r - (rows - 1) / 2, row: r })
  }
  return out
}
