import type { Draw } from '../cenas/LiveCanvas'

/** um número entre 0 e 1, sempre o mesmo para o mesmo n */
const rnd = (n: number): number => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }

/** Brilhos do sol na água, no tamanho do rio (3734 × 1112), em quadrados de 4. */
export const brilhos: Draw = (c, _w, _h, s) => {
  const k = Math.floor(s * 10)
  for (let i = 0; i < 90; i++) {
    const fase = (k / 14 + rnd(i) * 9) % 3
    if (fase > 1) continue
    const y = 190 + rnd(i + 400) ** 1.3 * 84, x = Math.round(rnd(i + 200) * 720 + (k / 9) * (0.3 + rnd(i + 7))) % 720
    c.fillStyle = `rgba(255,246,220,${(Math.sin(fase * Math.PI) * 0.55).toFixed(2)})`
    c.fillRect(x * 4, Math.round(y) * 4, (2 + Math.round((rnd(i + 90) * (y - 184)) / 7)) * 4, 4)
  }
}

/** Estrelas, lua e pirilampos. */
export const ceuDaNoite: Draw = (c, w, h, s) => {
  const k = Math.floor(s * 10), q = h / 225, W = w / q
  const px = (x: number, y: number, pw: number, ph: number): void => c.fillRect(Math.round(x) * q, Math.round(y) * q, pw * q, ph * q)
  for (let i = 0; i < 90; i++) {
    c.fillStyle = `rgba(255,250,225,${(0.3 + 0.6 * Math.abs(Math.sin(k / 11 + i))).toFixed(2)})`
    px(rnd(i) * W, 9 + rnd(i + 50) ** 1.5 * 66, 1, 1)
  }
  const m = W - 34
  c.fillStyle = '#fff3cf'
  for (let y = -8; y <= 8; y++) { const r = Math.round(Math.sqrt(68 - y * y)); px(m - r, 30 + y, r * 2, 1) }
  c.fillStyle = '#e8d5a4'
  px(m - 5, 26, 3, 3); px(m + 2, 32, 4, 3); px(m - 2, 35, 2, 1)
  for (let i = 0; i < 20; i++) {
    const a = Math.sin(k / 7 + i * 2.1)
    if (a < 0) continue
    c.fillStyle = `rgba(255,226,110,${a.toFixed(2)})`
    px(W - 145 + rnd(i) * 140 + Math.sin(k / 23 + i) * 7, 128 + rnd(i + 30) * 80 + Math.cos(k / 17 + i) * 5, 1, 1)
  }
}

const MADEIRA = ['#3b2212', '#4a2c17', '#573619']
/** O arranque: a janela está tapada de madeira e abre-se aos quadrados, de baixo para cima. */
export const abrir: Draw = (c, w, h, s) => {
  const t = s / 1.1
  if (t > 1.05) return
  const q = Math.max(24, h / 29), nx = Math.ceil(w / q), ny = Math.ceil(h / q)
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      if (t >= rnd(x * 31 + y * 7) * 0.45 + (1 - y / ny) * 0.55) continue
      c.fillStyle = MADEIRA[Math.floor(rnd(x + y * 53) * 3)]
      c.fillRect(Math.floor(x * q), Math.floor(y * q), Math.ceil(q) + 1, Math.ceil(q) + 1)
    }
  }
}

/** O rio mede 3734 × 1112 e assenta em baixo, à direita. longe: nos ecrãs com mais para ler, o urso fica mais pequeno. */
export const RIO = { w: 3734, h: 1112 }
export const escala = (w: number, h: number, longe: boolean): number => Math.max((h / 900) * (longe ? 0.5 : 0.8094), w / RIO.w)
