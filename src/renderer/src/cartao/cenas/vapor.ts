import { clamp, easeOut, ramp, random, smooth } from '../desenho'
import { lit } from './palco'

/** Vidro embaciado: o vidro embacia, um dedo desenha os chifres do Ourox, uma manga limpa tudo e ficam gotas a escorrer. */
export const vapor = lit(5.4, (set) => {
  const { W, H, K, r } = set

  // o risco do dedo: primeiro os chifres, depois a cabeça
  const finger: [number, number, number][] = [],
    cx = 149,
    k = 0.27,
    U = [128, 76],
    O = [254, 40.5]
  for (let i = 0; i <= 60; i++) {
    const a = Math.PI - (i / 60) * Math.PI
    finger.push([cx + Math.cos(a) * U[1], U[0] + Math.sin(a) * U[1], 0.02 + (i / 60) * 0.5])
  }
  for (let i = 0; i <= 60; i++) {
    const a = -1.75 + (i / 60) * 6.5
    finger.push([cx + Math.cos(a) * O[1], O[0] + Math.sin(a) * O[1], 0.58 + (i / 60) * 0.42])
  }
  const w = 149,
    h = 219,
    d = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 1e9,
        s = 0
      for (const q of finger) {
        const z = (q[0] - x * 2 - 1) ** 2 + (q[1] - y * 2 - 1) ** 2
        if (z < m) {
          m = z
          s = q[2]
        }
      }
      const i = (y * w + x) * 4
      d[i] = Math.min(255, (Math.sqrt(m) / 40) * 255)
      d[i + 1] = s * 255
    }
  const trace = set.painter.keep('dedo', () => set.painter.dataTexture(d, w, h))
  const any = random(63)
  const drops = [
    [88, 172],
    [107, 192],
    [128, 201],
    [149, 204],
    [171, 201],
    [196, 187],
    [213, 168],
    [120, 284],
    [137, 293],
    [155, 294.5],
    [172, 288],
    [184, 274]
  ].map(([x, y], i) => ({ x, y, ini: (i < 7 ? 1.45 + i * 0.09 : 2.2 + (i - 7) * 0.05) + any() * 0.35, L: 26 + any() ** 2 * 120, w: 1.5 + any() * 1.1, f: any() * 6 }))

  return (g, t, quality) => {
    set.look(g, 0.35)
    const risco = t < 1.15 ? 0 : t < 1.72 ? 0.02 + 0.5 * smooth(ramp(t, 1.15, 1.72)) : 0.55 + 0.47 * smooth(ramp(t, 1.84, 2.42)),
      pg = new Float32Array(48)
    drops.forEach((p, i) => {
      const k = ramp(t, p.ini, p.ini + 1.5)
      pg.set([p.x, p.y, k > 0 ? p.L * clamp(easeOut(k) + Math.sin(k * 9 + p.f) * 0.05 * (1 - k)) : 0, p.w], i * 4)
    })
    const v = {
      t,
      traco: trace,
      bafo: 0.6 * easeOut(ramp(t, 0, 0.6)) + 0.55 * easeOut(ramp(t, 0.55, 1.1)),
      risco,
      pingo: pg,
      limpa1: smooth(ramp(t, 2.95, 3.4)),
      limpa2: smooth(ramp(t, 3.36, 3.8)),
      seca: t < 3.8 ? 0 : 1.15 * smooth(ramp(t, 3.8, 5.2)),
      molha: ramp(t, 3.3, 4.6)
    }
    if (t > 2.85 && t < 3.36) v.limpa1 = Math.max(v.limpa1, 0.001)
    set.light(g, 'vapor', quality, v)
    if (t > 1.05 && t < 2.55) {
      const q = finger.reduce((a, b) => (Math.abs(b[2] - risco) < Math.abs(a[2] - risco) ? b : a)),
        a = ramp(t, 1.05, 1.15) * (1 - ramp(t, 2.42, 2.55)) * 0.5,
        x = (q[0] / 298) * W,
        y = (q[1] / 438) * H + 7 * r,
        R = 24 * r,
        l = g.createRadialGradient(x, y, 0, x, y, R)
      l.addColorStop(0, `rgba(34,28,38,${a})`)
      l.addColorStop(0.35, `rgba(34,28,38,${a * 0.75})`)
      l.addColorStop(1, 'rgba(34,28,38,0)')
      g.fillStyle = l
      g.fillRect(x - R, y - R, R * 2, R * 2)
    }
  }
})
