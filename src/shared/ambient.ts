/**
 * Cores do jogo: a partir dos píxeis da arte do jogo em destaque, tira um acento para a app
 * (texto de acento, fundo dos botões e realce suave). Sem dependências de Electron.
 */

export interface AmbientPalette {
  /** acento para texto sobre fundo escuro */
  accentDark: string
  /** acento para texto sobre fundo claro */
  accentLight: string
  /** fundo dos botões principais (texto branco por cima, contraste ≥ 4,5:1) */
  button: string
  /** matiz em graus (0–360), para tingir outras superfícies */
  hue: number
}

const hex = (r: number, g: number, b: number): string =>
  '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase()

export function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number): number => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return hex(f(5) * 255, f(3) * 255, f(1) * 255)
}

const lin = (c: number): number => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }
export function luminance(h: string): number {
  const n = parseInt(h.slice(1), 16)
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}
export const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/**
 * Escolhe a cor dominante entre os píxeis com mais cor (saturação × brilho). Devolve null quando
 * a imagem é quase toda cinzenta ou escura: aí a app fica com as suas cores.
 * `data` em RGBA ou BGRA (como o nativeImage do Electron), 4 bytes por píxel.
 */
export function ambientFromPixels(data: ArrayLike<number>, order: 'rgba' | 'bgra' = 'rgba'): AmbientPalette | null {
  const n = Math.floor(data.length / 4)
  if (n === 0) return null
  const ri = order === 'rgba' ? 0 : 2
  const bi = order === 'rgba' ? 2 : 0
  const px: { h: number; s: number; v: number; w: number }[] = []
  for (let i = 0; i < n; i++) {
    const r = data[i * 4 + ri] / 255, g = data[i * 4 + 1] / 255, b = data[i * 4 + bi] / 255
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
    if (max === 0 || d === 0) continue
    const s = d / max
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    h = (h * 60 + 360) % 360
    px.push({ h, s, v: max, w: s * max })
  }
  if (px.length < n * 0.05) return null
  px.sort((a, b) => b.w - a.w)
  const top = px.slice(0, Math.max(1, Math.ceil(n * 0.08)))
  const avgW = top.reduce((t, p) => t + p.w, 0) / top.length
  if (avgW < 0.12) return null
  // o matiz que mais pesa (histograma de 24 fatias, suavizado), para uma cena rosa e azul não dar roxo
  const bins = new Array<number>(24).fill(0)
  for (const p of top) bins[Math.floor(p.h / 15) % 24] += p.w
  const smooth = bins.map((v, i) => v + 0.5 * (bins[(i + 23) % 24] + bins[(i + 1) % 24]))
  const peak = smooth.indexOf(Math.max(...smooth)) * 15 + 7.5
  const near = top.filter((p) => Math.abs(((p.h - peak + 540) % 360) - 180) <= 25)
  let x = 0, y = 0, s = 0
  for (const p of near) {
    x += Math.cos((p.h * Math.PI) / 180) * p.w
    y += Math.sin((p.h * Math.PI) / 180) * p.w
    s += p.s
  }
  const hue = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360)
  const sat = s / Math.max(1, near.length)
  const accentDark = hsvToHex(hue, Math.min(0.55, Math.max(0.32, sat * 0.8)), 0.98)
  // botões com cor viva (não cinzentos), escurecidos só o preciso para o texto branco se ler
  const bs = Math.min(0.82, Math.max(0.62, sat * 1.15))
  let v = 0.78
  let button = hsvToHex(hue, bs, v)
  while (contrast(button, '#FFFFFF') < 4.5 && v > 0.2) { v -= 0.03; button = hsvToHex(hue, bs, v) }
  let lv = 0.5
  let accentLight = hsvToHex(hue, 0.75, lv)
  while (contrast(accentLight, '#E4E7ED') < 4.5 && lv > 0.15) { lv -= 0.04; accentLight = hsvToHex(hue, 0.75, lv) }
  return { accentDark, accentLight, button, hue }
}

/** Só se pede a arte por https e com um endereço de tamanho razoável. */
export function isArtUrl(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 600) return false
  try { return new URL(url).protocol === 'https:' } catch { return false }
}
