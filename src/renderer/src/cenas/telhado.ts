import type { Draw } from './LiveCanvas'
import { quick, rnd } from './cor'
import { logoCells } from './marca'

/** tamanho de cada píxel do desenho */
const Q = 4
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** do alto para o horizonte */
const SKY = [[18, 14, 52], [38, 26, 86], [78, 42, 118], [138, 62, 134], [206, 92, 140], [250, 142, 140]]

/** Novela 98: anoitecer em píxeis, com a lua a subir, um comboio a passar e as janelas da cidade a acender. */
export const rooftop = (): Draw => {
  let sky: HTMLCanvasElement | null = null, moon: HTMLCanvasElement | null = null
  const low = typeof document === 'undefined' ? null : document.createElement('canvas'), cells = logoCells(19)
  return (out, W, H, t) => {
    if (!low) return
    const w = Math.ceil(W / Q), h = Math.ceil(H / Q), hz = Math.round(h * 0.66), mr = Math.round(h * 0.2)
    if (low.width !== w || low.height !== h || !sky || !moon) {
      low.width = w; low.height = h
      sky = document.createElement('canvas'); sky.width = w; sky.height = h
      const s = sky.getContext('2d'), im = s?.createImageData(w, hz)
      if (!s || !im) return
      for (let y = 0; y < hz; y++) for (let x = 0; x < w; x++) {
        const v = (y / hz) ** 1.25 * (SKY.length - 1), k = Math.min(SKY.length - 1, Math.floor(v) + (v % 1 > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? 1 : 0)), o = (y * w + x) * 4
        im.data.set([...SKY[k], 255], o)
      }
      s.putImageData(im, 0, 0)
      moon = document.createElement('canvas'); moon.width = moon.height = 2 * (mr + 7) + 1
      const m = moon.getContext('2d')
      if (!m) return
      const z = Math.max(1, Math.round((mr * 1.25) / 19))
      m.translate(mr + 7, mr + 7)
      for (let y = -mr - 7; y <= mr + 7; y++) for (let x = -mr - 7; x <= mr + 7; x++) {
        const d = Math.hypot(x, y)
        if (d >= mr && (d >= mr + 7 || (x + y) % 2)) continue
        m.fillStyle = d >= mr ? 'rgba(255,224,170,.42)' : d > mr - 2 || (x + y > mr * 0.95 && (x + y) % 2 === 0) ? '#E9D9A8' : '#FFF3CE'
        m.fillRect(x, y, 1, 1)
      }
      m.fillStyle = '#2D2466'
      for (const q of cells) m.fillRect(Math.round(q.x * z - z / 2), Math.round(q.y * z - z / 2), z, z)
    }
    const c = low.getContext('2d')
    if (!c) return
    const box = (x: number, y: number, a: number, b: number, col: string): void => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(a), Math.round(b)) }
    c.fillStyle = '#0B0820'; c.fillRect(0, 0, w, h); c.drawImage(sky, 0, 0)
    for (let i = 0; i < 70; i++) if (rnd(i, Math.floor(t * 3)) > 0.12) box(rnd(i, 1) * w, rnd(i, 2) * hz * 0.6, 1, 1, i % 4 ? '#BFC9F5' : '#FFFFFF')
    // estrela cadente
    const f = (t - 0.5) / 0.5
    if (f > 0 && f < 1) for (let k = 0; k < 14; k++) box(w * 0.86 - f * w * 0.24 + k * 2, h * 0.07 + f * h * 0.13 - k, 2, 1, k < 5 ? '#FFFFFF' : '#7FE0E8')
    // a lua sobe com o logótipo dentro
    const up = quick(t, 0, 1.5), mx = Math.round(w / 2), my = Math.round(h * 0.33 + (1 - up) * h * 0.55)
    c.drawImage(moon, mx - mr - 7, my - mr - 7)
    // nuvens
    for (let i = 0; i < 6; i++) {
      const x = ((rnd(i, 1) * 1.4 * w - t * (3 + 3 * rnd(i, 2)) + w * 2) % (w * 1.4)) - w * 0.2, y = hz * (0.32 + 0.4 * rnd(i, 3)), l = w * (0.1 + 0.1 * rnd(i, 4))
      for (let r = 0; r < 4; r++) box(x + l * 0.1 * r * (r % 2 ? 1 : 1.7), y - r * 2, l * (1 - 0.26 * r), 2, r < 1 ? '#6A3A82' : '#8A4A92')
    }
    // cidade: duas filas de prédios, mais baixos à frente da lua, com as janelas a acender aos poucos
    for (const [layer, col, edge] of [[0, '#3A2562', '#5B3A86'], [1, '#1B1338', '#33255C']] as const) {
      const step = layer ? 23 : 15
      for (let i = -1; i * step < w + step; i++) {
        const x = i * step, gap = 1 - 0.62 * Math.exp(-(((x + step / 2 - mx) / (mr * 1.05)) ** 4)), H1 = h * (layer ? 0.1 + 0.2 * rnd(i, 21) : 0.14 + 0.2 * rnd(i, 22)) * gap, y = hz - H1 + (layer ? h * 0.1 : 0), a = step - 2
        box(x, y, a, h, col); box(x, y, a, 1, edge)
        if (rnd(i, 23) > 0.6) box(x + a / 2, y - 7, 1, 7, col)
        for (let q = 0; q < 24; q++) { const wx = x + 3 + (q % 4) * (layer ? 5 : 3), wy = y + 4 + Math.floor(q / 4) * 5; if (wy < h * 0.8 && wx < x + a - 2 && rnd(i * 9 + q, layer + 4) < 0.62 && t > 2.4 * rnd(q, i + 3)) box(wx, wy, layer ? 2 : 1, 2, rnd(q, i) > 0.3 ? '#FFE08A' : '#7FE0E8') }
      }
    }
    // comboio
    const ty = Math.round(h * 0.79), tx = w * 1.15 - t * w * 0.62
    box(0, ty + 9, w, 2, '#0B0820'); for (let x = 6; x < w; x += 26) box(x, ty + 11, 3, h, '#0B0820')
    for (let k = 0; k < 5; k++) { const x = tx + k * 47; box(x, ty - 2, 45, 11, '#2D2466'); box(x, ty - 2, 45, 1, '#7F74C8'); box(x, ty + 6, 45, 1, '#FF7FA8'); for (let j = 0; j < 6; j++) box(x + 3 + j * 7, ty, 5, 4, '#FFE9A8') }
    box(0, h * 0.9, w, h, '#0F0B2A'); box(0, h * 0.9, w, 1, '#33255C'); for (let x = 4; x < w; x += 18) box(x, h * 0.845, 1, h * 0.06, '#0F0B2A'); box(0, h * 0.845, w, 1, '#0F0B2A')
    out.imageSmoothingEnabled = false; out.drawImage(low, 0, 0, w * Q, h * Q)
  }
}
