import { clamp, easeIn, easeOut, many, mix, ramp, smooth, spark } from '../desenho'
import { lit } from './palco'

/** Singularidade: o cartão dobra-se à volta de um buraco negro, é engolido e volta com a onda de choque. */
export const buraco = lit(6.3, (set) => {
  const { W, H, K, r } = set
  const dots = many(46, 9, (r) => ({ a: r() * 6.283, q: r(), r: 0.5 + r() * 1.3, v: 0.5 + r(), f: r() * 6 }))
  return (g, t, quality) => {
    set.look(g, 0.4)
    const fim = ramp(t, 4.12, 4.46),
      some = easeIn(fim)
    if (t < 6.1) {
      const S = (smooth(ramp(t, 0.1, 1.7)) * 0.92 + smooth(ramp(t, 1.8, 4.1)) * 0.2) * (1 - some),
        sorve = ramp(t, 0.5, 2.95) ** 2.5
      const v = {
        t,
        c: [149, mix(178, 190, ramp(t, 2, 4))],
        S,
        sorve,
        disco: easeOut(ramp(t, 1.15, 3)) * (1 - easeIn(ramp(t, 4.02, 4.36))),
        escuro: 0.45 * ramp(t, 0.4, 1.8),
        ceu: ramp(t, 2.5, 3.05),
        incl: mix(0.95, 0.15, smooth(ramp(t, 1, 3.5))),
        rola: mix(0.75, 0.3, smooth(ramp(t, 1, 4))),
        giro: t * 1.15 + easeIn(ramp(t, 3.7, 4.4)) * 5,
        jato: easeOut(ramp(t, 3.35, 3.7)) * (1 - ramp(t, 4.12, 4.34)),
        luzes: mix(1, 1.35, easeIn(ramp(t, 3.7, 4.35))),
        clarao: Math.max(ramp(t, 4.3, 4.42) - ramp(t, 4.46, 4.8), 0),
        rev: t > 4.44 ? 0.015 + (1 - (1 - ramp(t, 4.44, 5.75)) ** 1.35) * 1.15 : 0,
        perto: 0
      }
      const o = set.light(g, 'buraco', Math.min(1, 440 / W) * quality, v)
      // o clarão do disco espalha-se à volta
      const f = v.disco * ramp(t, 1.2, 2.2) + v.clarao
      if (f > 0.01) {
        set.bloom(g, o, clamp(0.24 * f), clamp(0.34 * f))
      }
    }
    // fica um buraco negro pequeno, ao longe, a dobrar o cabeçalho e a chamar o pó
    set.look(g, 0)
    const c = ramp(t, 6.05, 7.3)
    if (c > 0)
      set.light(
        g,
        'buraco',
        1,
        {
          t,
          c: [238, 58],
          S: 0.34 * smooth(c),
          sorve: 0,
          disco: easeOut(c),
          escuro: 0,
          ceu: 0,
          incl: 0.2 + Math.sin(t * 0.13) * 0.06,
          rola: -0.36,
          giro: t * 0.8,
          luzes: 0.95,
          jato: 0,
          clarao: 0,
          rev: 0,
          perto: 58
        },
        [178, -2, 122, 122]
      )
    const z = ramp(t, 4.9, 6.4)
    if (z > 0) {
      g.save()
      g.globalCompositeOperation = 'lighter'
      const cx = (238 / 298) * W,
        cy = (58 / 438) * H
      for (const p of dots) {
        const k = (p.q + t * 0.035 * p.v) % 1,
          d = 30 * r + (1 - k) ** 1.25 * 400 * r,
          a = p.a + 2.4 * k * k + t * 0.05
        const x = cx + Math.cos(a) * d,
          y = cy + Math.sin(a) * d
        spark(g, x, y, p.r * 2.3 * r, p.v > 1 ? '#ff9a5a' : '#ff5a2c', z * clamp(k * 6) * clamp((1 - k) * 5) * (0.4 + 0.35 * Math.sin(t * 2.2 + p.f)))
      }
      g.restore()
    }
  }
})
