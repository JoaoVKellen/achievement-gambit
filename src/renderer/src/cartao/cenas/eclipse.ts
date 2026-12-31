import { clamp, easeOut, many, mix, ramp, smooth, spark } from '../desenho'
import { lit } from './palco'

/** Totalidade: a lua tapa o sol, a coroa rebenta em labaredas e a luz volta. */
export const eclipse = lit(6.4, (set) => {
  const { W, H, K, r } = set
  const dots = many(70, 41, (r) => ({ x: r(), y: r(), v: 0.03 + r() * 0.07, r: 0.6 + r() * 1.8, f: r() * 6, s: r(), a: r() * 6.283, d: r() }))
  return (g, t, quality) => {
    set.look(g, 0.3)
    const T1 = 2.0,
      T2 = 4.75,
      R0 = 58 * (1 + 0.06 * smooth(ramp(t, 2.2, 4.6))),
      c = [149, 168]
    if (t < 6.15) {
      const f1 = 1 - (1 - ramp(t, 0, T1)) ** 1,
        fase = t < T1 ? 2.25 * (1 - f1) ** 1.12 : t < T2 ? mix(0.012, -0.03, ramp(t, T1, T2)) : -0.03 - 2.3 * ramp(t, T2, 6.3) ** 1.5,
        vis = clamp(Math.abs(fase) / 2),
        ent = ramp(t, 0, 0.35),
        tot = ramp(t, T1 - 0.12, T1 + 0.25) * (1 - ramp(t, T2 - 0.1, T2 + 0.15))
      const fogo = smooth(ramp(t, 3.0, 3.6)) * (1 - smooth(ramp(t, 4.3, 4.75))),
        an1 = Math.max(0, ramp(t, T1 - 0.2, T1 - 0.02) - ramp(t, T1 + 0.08, T1 + 0.62)),
        an2 = Math.max(0, ramp(t, T2 - 0.12, T2 + 0.12) - ramp(t, T2 + 0.25, T2 + 0.9)),
        an = Math.max(an1, an2 * 1.35)
      const v = {
        t,
        gt: t,
        c,
        R0,
        fase,
        expo: t < T1 ? ent * (0.25 + 0.75 * vis) * (1 - ramp(t, T1 - 0.3, T1)) : 0,
        coroa: easeOut(ramp(t, T1 - 0.05, T1 + 0.9)) * (1 - ramp(t, T2, T2 + 0.35)),
        fogo,
        dia: t < T1 ? Math.max(0, 1 - smooth(ramp(t, 0.1, T1 - 0.05))) : ramp(t, T2, T2 + 0.6),
        ceu: smooth(ramp(t, T1 - 0.75, T1 + 0.1)) * (1 - ramp(t, T2, T2 + 0.3)),
        anel: an,
        anelA: t < 3.4 ? Math.PI * 1.06 - 0.28 : 0.3 - 0.55,
        faixas: ramp(t, 1.2, 1.5) * (1 - ramp(t, T1 - 0.2, T1)),
        volta: t > T2 + 0.05 ? (1 - (1 - ramp(t, T2 + 0.05, 6.1)) ** 1.5) * 1.12 : 0,
        perto: 0,
        lume: 1 + 0.32 * fogo + 0.05 * Math.sin(t * 5)
      }
      const o = set.light(g, 'eclipse', quality, v),
        f = Math.max(ent * (1 - ramp(t, T1 - 0.3, T1)) * 0.7, tot) * (1 - ramp(t, T2, T2 + 0.5)) + an * 0.4
      if (f > 0.01) {
        set.bloom(g, o, clamp(0.2 * f), clamp(0.3 * f))
      }
      // brasas atiradas pela erupção
      const s = t - 3.05
      if (s > 0 && s < 2.4) {
        g.save()
        g.globalCompositeOperation = 'lighter'
        for (const p of dots) {
          const q = s - p.s * 0.9
          if (q < 0) continue
          const d = R0 + easeOut(clamp(q / 1.5)) * (30 + p.d * 190),
            a = p.a + q * 0.25
          spark(
            g,
            (c[0] + Math.cos(a) * d) * K,
            (c[1] + Math.sin(a) * d - q * q * 14) * K,
            p.r * 3 * r * (1 - ramp(q, 0.7, 1.5)),
            p.d > 0.5 ? '#ff6a2a' : '#ffc27a',
            1 - ramp(q, 0.7, 1.5)
          )
        }
        g.restore()
      }
    }
    // fica um sol negro pequeno no céu do cabeçalho, com a coroa viva
    set.look(g, 0)
    const m = ramp(t, 5.9, 7.1)
    if (m > 0)
      set.light(
        g,
        'eclipse',
        1,
        {
          t,
          gt: t * 0.6,
          c: [240, 44],
          R0: 13.5,
          fase: 0,
          expo: 0,
          coroa: smooth(m),
          fogo: 0.32 + 0.12 * Math.sin(t * 0.7),
          dia: 1,
          ceu: 0,
          anel: 0.16 + 0.06 * Math.sin(t * 1.3),
          anelA: -2.4,
          faixas: 0,
          volta: 0,
          perto: 60,
          lume: 0.95
        },
        [180, -16, 120, 120]
      )
    set.look(g, 1)
    const v = ramp(t, 5.2, 6.4)
    if (v > 0) {
      g.save()
      const l = g.createLinearGradient(0, H * 0.55, 0, H)
      l.addColorStop(0, 'rgba(190,40,20,0)')
      l.addColorStop(1, `rgba(200,50,24,${0.24 * v})`)
      g.fillStyle = l
      g.fillRect(0, H * 0.55, W, H * 0.45)
      g.globalCompositeOperation = 'lighter'
      for (const p of dots) {
        const y = 1 - ((p.y + t * p.v) % 1)
        spark(
          g,
          (p.x + Math.sin(t * 0.7 + p.f) * 0.05) * W,
          y * H,
          p.r * 2.3 * r,
          p.s > 0.4 ? '#ff6a3a' : '#ffc08a',
          v * clamp(y * 2) * (0.35 + 0.35 * Math.sin(t * 2.6 + p.f))
        )
      }
      g.restore()
    }
  }
})
