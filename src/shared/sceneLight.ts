import { luminance } from './ambient'

/**
 * Luz do jogo (overlay vivo): a partir do ecrã reduzido a poucos pontos, escolhe vidro claro ou
 * escuro e a cor de cada widget, com o texto sempre legível. Sem dependências de Electron.
 */
export const SCENE_SIZE = { width: 32, height: 18 }
/** de quanto em quanto tempo se lê com o overlay aberto */
export const SCENE_OPEN_MS = 700
/** e com só os widgets fixos à vista (e logo que haja novidades) */
export const SCENE_PINNED_MS = 15_000

/** O ecrã em miniatura: cores RGB seguidas, linha a linha. Fica na memória, nunca se guarda. */
export interface SceneLight { width: number; height: number; rgb: number[] }
type RGB = [number, number, number]
/** retângulo em frações do ecrã (0 a 1) */
export interface SceneRect { x: number; y: number; w: number; h: number }

/** Bitmap BGRA do Electron para pontos RGB; null se vier vazio ou todo preto (ecrã inteiro exclusivo, vídeo protegido). */
export function sceneFromBitmap(bgra: ArrayLike<number>, width: number, height: number): SceneLight | null {
  if (width <= 0 || height <= 0 || bgra.length < width * height * 4) return null
  const rgb: number[] = []
  let max = 0
  for (let i = 0; i < width * height; i++) {
    const r = bgra[i * 4 + 2], g = bgra[i * 4 + 1], b = bgra[i * 4]
    rgb.push(r, g, b)
    max = Math.max(max, r, g, b)
  }
  return max < 4 ? null : { width, height, rgb }
}

const hexOf = (c: RGB): string => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
const lum = (c: RGB): number => luminance(hexOf(c))
const ratio = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
const over = (top: RGB, back: RGB, alpha: number): RGB => top.map((v, i) => v * alpha + back[i] * (1 - alpha)) as RGB

function toHsl([r, g, b]: RGB): RGB {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2
  if (d === 0) return [0, 0, l]
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l]
}
function fromHsl([h, s, l]: RGB): RGB {
  const a = s * Math.min(l, 1 - l)
  const f = (n: number): number => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) }
  return [f(0), f(8), f(4)]
}

const inside = (r: SceneRect, x: number, y: number, mx = 0, my = 0): boolean =>
  x >= r.x - mx && x < r.x + r.w + mx && y >= r.y - my && y < r.y + r.h + my

/** Média dos pontos que passam no filtro; null se não sobrar nenhum. */
function average(s: SceneLight, keep: (x: number, y: number) => boolean): RGB | null {
  const sum: RGB = [0, 0, 0]
  let n = 0
  for (let j = 0; j < s.height; j++) {
    for (let i = 0; i < s.width; i++) {
      if (!keep((i + 0.5) / s.width, (j + 0.5) / s.height)) continue
      const k = (j * s.width + i) * 3
      sum[0] += s.rgb[k]; sum[1] += s.rgb[k + 1]; sum[2] += s.rgb[k + 2]
      n++
    }
  }
  return n ? (sum.map((v) => v / n) as RGB) : null
}

/** Cor à volta de um widget, sem contar o que os widgets tapam (o overlay também aparece na miniatura). */
export function colorAround(s: SceneLight, rect: SceneRect, covered: SceneRect[]): RGB {
  const free = (x: number, y: number): boolean => !covered.some((c) => inside(c, x, y))
  const mx = 2.5 / s.width, my = 2.5 / s.height
  return average(s, (x, y) => inside(rect, x, y, mx, my) && free(x, y)) ?? average(s, free) ?? average(s, () => true) ?? [16, 18, 24]
}

/** Jogo claro ou escuro, com folga entre os dois limites para não piscar. */
export function sceneIsLight(s: SceneLight, covered: SceneRect[], before: boolean | null): boolean {
  const c = average(s, (x, y) => !covered.some((r) => inside(r, x, y))) ?? average(s, () => true)
  const l = c ? lum(c) : 0
  return before === null ? l > 0.35 : before ? l > 0.28 : l > 0.42
}

export interface GlassLook {
  light: boolean
  glass: string
  ink: string
  sub: string
  /** destaque: cor do jogo, afinada até se ler sobre o vidro */
  accent: string
  /** texto por cima do destaque */
  onAccent: string
}

/** contraste mínimo do texto, com uma margem sobre os 4,5:1 */
export const MIN_CONTRAST = 4.6
const CLEAR_ALPHA = 0.7

/** Transparência do vidro para a opacidade escolhida: aos 70 % (de origem) ainda garante a leitura. */
export function glassAlpha(opacity = 100): number {
  const o = Math.min(100, Math.max(0, opacity))
  return +(o >= 70 ? CLEAR_ALPHA + ((o - 70) / 30) * 0.14 : (CLEAR_ALPHA * o) / 70).toFixed(3)
}

/** Vidro, texto e destaque de um widget. O texto lê-se mesmo sobre o ponto mais desfavorável da cena. */
export function glassLook(around: RGB, accent: string, light: boolean, opacity = 100): GlassLook {
  const [h, s] = toHsl(around)
  const alpha = glassAlpha(opacity)
  const glass = fromHsl([h, Math.min(s, light ? 0.55 : 0.45), light ? 0.94 : 0.075])
  const worst = lum(over(glass, light ? [0, 0, 0] : [255, 255, 255], alpha))
  const readable = (c: RGB): string => {
    const [ch, cs, cl] = toHsl(c)
    let l = cl, out = c
    while (ratio(lum(out), worst) < MIN_CONTRAST && l > 0 && l < 1) {
      l = light ? Math.max(0, l - 0.02) : Math.min(1, l + 0.02)
      out = fromHsl([ch, cs, l])
    }
    return hexOf(out)
  }
  const n = parseInt(accent.slice(1), 16)
  const acc = readable([(n >> 16) & 255, (n >> 8) & 255, n & 255])
  const accLum = luminance(acc)
  return {
    light,
    glass: `rgba(${glass.map(Math.round).join(',')},${alpha})`,
    ink: readable(light ? fromHsl([h, 0.35, 0.1]) : [245, 248, 248]),
    sub: readable(fromHsl([h, 0.2, light ? 0.26 : 0.84])),
    accent: acc,
    onAccent: ratio(1, accLum) >= ratio(0.005, accLum) ? '#ffffff' : '#0c1212'
  }
}
