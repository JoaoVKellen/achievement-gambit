import { clamp, easeIn, easeOut, flash, many, mix, overshoot, ramp, ring, smooth, spark } from '../desenho'
import type { Painter } from '../../luz/pintor'
import { lit } from './palco'

/** Asas: duas asas fecham-se à frente do cartão, abrem de repente e levantam voo. */
export const asas = lit(7.0, (set) => {
  const { W, H, K, r } = set
  const wing = set.texture('as-asa')
  const dots = many(64, 71, (r) => ({
    x: r(),
    y: r(),
    v: 0.5 + r(),
    r: 0.6 + r() * 1.7,
    f: r() * 6.283,
    a: r() * 6.283,
    d: r(),
    g: r(),
    k: 1 + ((r() * 3) | 0),
    s: 0.55 + r() * 0.6
  }))
  return (g, t, quality) => {
    set.look(g, 0.4)
    const B = 2.12,
      VOO = 5.05,
      cb = [149, 186]
    const pena = (p: (typeof dots)[number], x: number, y: number, z: number, a: number, gi: number): void => {
      if (a <= 0) return
      const im = set.picture(`as-pena${p.k}`),
        fl = Math.cos(gi * 1.7 + p.f)
      g.save()
      g.globalAlpha = clamp(a)
      g.translate(x * K, y * K)
      g.rotate(p.a + gi)
      g.scale(0.28 + 0.72 * Math.abs(fl), 1)
      const q = z * 0.3 * K
      g.drawImage(im, (-im.width / 2) * q, (-im.height / 2) * q, im.width * q, im.height * q)
      g.restore()
    }
    if (t < 6.6) {
      const s = t - B,
        bate = (q: number): number => Math.exp(-(((t - q) / 0.13) ** 2)),
        pulso = 0.75 * bate(1.28) + 1.0 * bate(1.72) + (s > 0 ? Math.exp(-s * 3.4) * 1.5 : 0),
        nuc = Math.max(0.25 * ramp(t, 0.5, 1.1) + 0.35 * ramp(t, 1.1, 1.9), s > 0 ? 1 - 0.25 * ramp(s, 0.3, 2) : 0)
      const o1 = set.light(g, 'asas', quality, {
        t,
        cb,
        noite: smooth(ramp(t, 0.05, 0.75)),
        nucleo: nuc,
        pulso,
        aureola: s > 0 ? easeOut(ramp(s, 0.02, 0.5)) * (1 - ramp(t, VOO + 0.5, VOO + 1.0)) : 0,
        raios: s > 0 ? 1.2 * easeOut(ramp(s, 0, 0.6)) : 0.5 * ramp(t, 1, 1.9),
        abre: 0,
        nuvem: smooth(ramp(t, 0.3, 1.2)),
        incl: 0.92 + 0.06 * Math.sin(t * 0.8)
      })
      set.catch(o1)
      // chegam dos lados e fecham-se à frente do cartão; encolhem; abrem de repente; batem duas vezes; levantam voo
      const fecha = smooth(ramp(t, 0.12, 1.05)),
        aperta = smooth(ramp(t, 1.86, 2.06)) * (1 - ramp(t, B, B + 0.05)),
        ab = s > 0 ? overshoot(ramp(s, 0, 0.62)) : 0,
        bs = Math.max(0, s - 0.55),
        fase = bs * 4.6,
        amp = ramp(bs, 0, 0.35) * (1 - 0.35 * ramp(t, VOO, VOO + 0.2)),
        voo = ramp(t, VOO, VOO + 1.05),
        ba = Math.sin(fase) * amp,
        bl = Math.sin(fase - 0.95) * amp
      const th = mix(mix(1.15, 2.62, fecha) + 0.1 * aperta - 0.05 * pulso * (s < 0 ? 1 : 0), 0.1 + 0.3 * Math.max(0, -bl), ab),
        bend = mix(0.42 + 0.15 * (1 - fecha), 0.12 + 0.5 * bl, ab),
        ro = mix(0.1, 0.36 + 0.3 * ba + 0.5 * easeIn(voo), ab),
        rob = mix(0, 0.05 + 0.34 * bl, ab),
        S = mix(mix(470, 392, fecha) - 12 * aperta, 206, clamp(ab)),
        ox = mix(mix(330, 150, fecha), 15, clamp(ab)),
        oy = mix(222 + 4 * aperta, cb[1] + 14 - 5 * ba - 330 * voo ** 2.2, clamp(ab)),
        alfa = 1 - ramp(voo, 0.55, 1)
      const NX = 26,
        NY = 12,
        asa = (p: Painter, la: number): void => {
          const xs: number[] = [],
            zs: number[] = [],
            ts: number[] = []
          let x = 0,
            z = 0,
            X0 = -0.04
          for (let i = NX; i >= 0; i--) {
            const X = 1.06 - (i / NX) * 1.1,
              a = th + bend * X
            x += Math.cos(a) * (X - X0)
            z += Math.sin(a) * (X - X0)
            X0 = X
            xs[i] = x
            zs[i] = z
            ts[i] = a
          }
          const lag = 0.16 * bl * clamp(ab)
          p.grid(wing, NX, NY, (i, j) => {
            const X = 1.06 - (i / NX) * 1.1,
              Y = (j / NY) * 1.001 - 0.4,
              dy = Math.max(0, Y) * lag,
              x3 = xs[i] - dy * zs[i],
              z3 = zs[i] + dy * xs[i],
              a = ro + rob * X + 0.1 * bl * Y * clamp(ab),
              ca = Math.cos(a),
              sa = Math.sin(a),
              x2 = x3 * ca + Y * sa,
              y2 = Y * ca - x3 * sa,
              k = 1 / (1 - (z3 * S) / 1150)
            const co = Math.cos(ts[i]),
              costas = co < 0,
              dentro = (costas ? 0.34 + 0.22 * -co : 0.42 + 0.36 * co) - 0.1 * Math.max(0, Y),
              xx = 149 + la * (ox + x2 * S * k),
              yy = oy + y2 * S * k,
              dl = Math.hypot(xx - cb[0], yy - cb[1]),
              br = nuc * Math.exp(-dl / (costas ? 80 : 105)) * mix(0.42 + 0.75 * pulso, 0.3 + 0.55 * pulso, clamp(ab)) + pulso * 0.05
            return [xx, yy, dentro + br * 1.25, dentro * 0.95 + br * 0.98, dentro * 0.88 + br * 0.62, alfa]
          })
        }
      set.catch(
        set.meshes(g, quality, (p) => {
          asa(p, -1)
          asa(p, 1)
        }),
        true
      )
      g.save()
      g.globalCompositeOperation = 'lighter'
      const f = 0.4 + 0.6 * nuc
      set.spread(g, 0.07 * f, 0.15 * f)
      // luz a escapar pela fresta entre as asas
      const fr = fecha * (s < 0 ? 0.18 * ramp(t, 0.9, 1.2) + 0.55 * pulso + 0.35 * ramp(t, 1.75, 2.1) : 0.7 * Math.exp(-s * 9))
      if (fr > 0.01) {
        g.save()
        g.translate(cb[0] * K, (cb[1] + 24) * K)
        g.scale(0.07 + 0.08 * pulso, 1)
        spark(g, 0, 0, 210 * K, '#ffdf9a', clamp(0.95 * fr))
        g.restore()
        spark(g, cb[0] * K, (cb[1] + 10) * K, (46 + 46 * pulso) * K, '#ffc766', clamp(0.4 * fr))
      }
      if (s > 0 && s < 0.8) ring(g, cb[0] * K, cb[1] * K, easeOut(ramp(s, 0, 0.75)) * 330 * K, 7 * r, '#ffe3a6', 0.85 * (1 - ramp(s, 0.1, 0.75)))
      flash(g, W, H, '#fff0cf', s > 0 ? 0.5 * Math.exp(-s * 12) : 0)
      for (const p of dots) {
        const k = (p.y + t * p.v * 0.12) % 1
        spark(
          g,
          (149 + (p.x - 0.5) * 330) * K,
          (420 - k * 420) * K,
          p.r * 2.1 * r,
          '#ffdc96',
          (s > 0 ? 0.75 : 0.35) * ramp(t, 0.6, 1.4) * clamp(k * 6) * clamp((1 - k) * 4) * (0.5 + 0.5 * Math.sin(t * 3 + p.f)) * (1 - ramp(t, 5.8, 6.4))
        )
      }
      g.restore()
      // penas atiradas quando abrem
      if (s > 0)
        for (const p of dots.slice(0, 26)) {
          const q = easeOut(clamp(s / 1.5)),
            d = 34 + p.d * 26 + (30 + p.d * 210) * q,
            x = cb[0] + Math.cos(p.a) * d + Math.sin(t * 1.4 + p.f) * 9 * clamp(s),
            y = cb[1] + Math.sin(p.a) * d * 0.95 + Math.max(0, s - 0.45) * (26 + 22 * p.v)
          pena(p, x, y, p.s * (1.15 + p.g * 0.7), clamp((s - p.v * 0.09) * 6) * (1 - ramp(t, 5.2, 6.2)), s * (0.5 + p.v * 0.7) * (p.g > 0.5 ? 1 : -1))
        }
      // o cartão volta de dentro da luz
      const vo = ramp(t, VOO + 0.35, 6.55)
      if (vo > 0) {
        const R = smooth(vo) * 390 * K,
          l = g.createRadialGradient(cb[0] * K, cb[1] * K, Math.max(0, R - 95 * K), cb[0] * K, cb[1] * K, R)
        l.addColorStop(0, '#000f')
        l.addColorStop(1, '#0000')
        g.save()
        g.globalCompositeOperation = 'destination-out'
        g.fillStyle = l
        g.fillRect(0, 0, W, H)
        g.restore()
        ring(g, cb[0] * K, cb[1] * K, Math.max(1, R - 40 * K), 10 * r, '#ffdc96', 0.5 * (1 - vo))
      }
    }
    // ficam penas a cair devagar e uma luz dourada no topo
    set.look(g, 0)
    const c = ramp(t, 5.7, 7.0)
    if (c > 0) {
      g.save()
      const l = g.createLinearGradient(0, 0, 0, H * 0.5)
      l.addColorStop(0, `rgba(255,214,130,${0.2 * c})`)
      l.addColorStop(1, 'rgba(255,214,130,0)')
      g.globalCompositeOperation = 'lighter'
      g.fillStyle = l
      g.fillRect(0, 0, W, H * 0.5)
      for (const p of dots.slice(26, 50)) {
        const k = (p.y + t * p.v * 0.05) % 1
        spark(g, p.x * W, k * H, p.r * 2 * r, '#ffe0a0', c * clamp(k * 6) * clamp((1 - k) * 4) * (0.25 + 0.5 * Math.abs(Math.sin(t * 2 + p.f))))
      }
      g.restore()
      for (const p of dots.slice(0, 8)) {
        const k = (p.y + t * (0.035 + p.v * 0.022)) % 1
        pena(
          p,
          149 + (p.x - 0.5) * 290 + Math.sin(t * 0.9 + p.f) * 20,
          -24 + k * 486,
          0.5 + p.s * 0.35,
          0.8 * c * clamp(k * 9) * clamp((1 - k) * 7),
          Math.sin(t * 0.9 + p.f + 0.8) * 0.75 + t * 0.12
        )
      }
    }
  }
})
