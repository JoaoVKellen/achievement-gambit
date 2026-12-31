import { clamp, easeIn, easeOut, many, overshoot, ramp, smooth, spark } from '../desenho'
import { lit } from './palco'

/** Invocação: cinco círculos sobem numa coluna de luz, encaixam uns nos outros, carregam e disparam. */
export const selo = lit(6.2, (set) => {
  const { W, H, K, r } = set
  const seal = set.texture('selo')
  const dots = many(150, 31, (r) => ({ x: r(), y: r(), v: 0.12 + r() * 0.4, r: 0.6 + r() * 1.9, f: r() * 6, a: r() * 6.283, d: r(), g: r() }))
  return (g, t, quality) => {
    set.look(g, 0.4)
    const cb = [149, 196],
      tiro = 3.86,
      rev = t > tiro + 0.46 ? 0.02 + (1 - (1 - ramp(t, tiro + 0.46, 5.55)) ** 1.4) * 1.15 : 0
    if (t < 5.5) {
      // cada círculo que encaixa dá um safanão; depois a carga treme, há um silêncio, e dispara
      const treme = [0, 0]
      for (const [q, f] of [
        [1.0, 2],
        [1.22, 2.5],
        [1.42, 3],
        [1.6, 3.5],
        [2.5, 3],
        [2.58, 3.5],
        [2.65, 4],
        [2.73, 5],
        [2.8, 8],
        [tiro, 11]
      ]) {
        const d = t - q
        if (d > 0 && d < 0.6) {
          const k = Math.exp(-d * 8) * f
          treme[0] += Math.sin(d * 83 + q) * k
          treme[1] += Math.cos(d * 71 + q) * k
        }
      }
      const ur = ramp(t, 2.9, 3.5) * (1 - ramp(t, 3.56, 3.62))
      treme[0] += Math.sin(t * 97) * 1.7 * ur
      treme[1] += Math.cos(t * 89) * 1.7 * ur
      const cla = Math.max(0, ramp(t, 2.76, 2.8) - ramp(t, 2.8, 3.0)) * 0.12 + Math.max(0, ramp(t, tiro, tiro + 0.05) - ramp(t, tiro + 0.05, tiro + 0.26)) * 0.42
      const v = {
        t,
        selo: seal,
        risca: smooth(ramp(t, 0.1, 0.95)),
        coluna: ramp(t, 0.95, 1.95),
        giro: t * 0.6 + easeIn(ramp(t, 1, 2.2)) * 4 + ramp(t, 2.2, 5) * 3 + easeIn(ramp(t, 2.8, 3.86)) * 7,
        raio: ramp(t, 1.0, 2) * (1 - ramp(t, 3.5, 3.6)),
        vira: ramp(t, 2.0, 2.8),
        nucleo: overshoot(ramp(t, 2.72, 3.15)) * (1 - ramp(t, tiro, tiro + 0.1)),
        carga: smooth(ramp(t, 3.05, 3.8)) * (1 - ramp(t, tiro, tiro + 0.12)),
        dispara: ramp(t, tiro, tiro + 0.85),
        noite: ramp(t, 0, 0.7),
        clarao: cla,
        onda: t > 2.8 ? easeOut(ramp(t, 2.8, 3.4)) * 420 : 0,
        ondaF: 1 - ramp(t, 2.8, 3.35),
        rev,
        treme,
        cb
      }
      const o = set.light(g, 'selo', quality, v),
        f = ramp(t, 0.3, 1.8) * (1 - ramp(t, 4.2, 4.9))
      if (f > 0.01) {
        set.bloom(g, o, 0.22 * f, 0.3 * f)
      }
      // faúlhas: sobem com a coluna, depois são sugadas para o núcleo, e no disparo voam para fora
      g.save()
      g.globalCompositeOperation = 'lighter'
      const a = ramp(t, 0.8, 1.6) * (1 - ramp(t, 2.1, 2.5))
      if (a > 0)
        for (const p of dots.slice(0, 80)) {
          const k = (p.y + t * (0.5 + p.v)) % 1,
            x = 149 + Math.cos(p.a + t * 3 + k * 5) * (14 + p.d * 120) * (1 - k * 0.45),
            y = 396 - k * 400
          spark(g, x * K, y * K, p.r * 2.5 * r, p.g > 0.5 ? '#ffb23a' : '#ffe6a8', a * clamp(k * 6) * clamp((1 - k) * 3))
        }
      const b = ramp(t, 2.75, 3.0) * (1 - ramp(t, 3.72, 3.84))
      if (b > 0)
        for (const p of dots.slice(0, 110)) {
          const k = (p.y + (t - 2.7) * (0.7 + p.v * 2)) % 1,
            d = (1 - k * k) * (120 + p.d * 140),
            an = p.a + k * k * 4.5
          spark(g, (cb[0] + Math.cos(an) * d) * K, (cb[1] + Math.sin(an) * d) * K, p.r * 2.6 * r * (1 - k * 0.5), p.g > 0.5 ? '#ffb23a' : '#fff0c2', b * clamp(k * 5))
        }
      const s = t - tiro - 0.04
      if (s > 0 && s < 1.7)
        for (const p of dots) {
          const d = easeOut(ramp(s, 0, 1.3)) * (70 + p.d * 340),
            x = cb[0] + Math.cos(p.a) * d,
            y = cb[1] + Math.sin(p.a) * d + s * s * 60,
            R = p.r * 4.4 * r * (1 - ramp(s, 0.5, 1.7))
          spark(g, x * K, y * K, R, p.g > 0.4 ? '#ffb23a' : '#fff0c2', 1 - ramp(s, 0.8, 1.7))
        }
      g.restore()
    }
    set.look(g, 1)
    const calmo = ramp(t, 4.9, 6)
    if (calmo > 0) {
      g.save()
      g.globalCompositeOperation = 'lighter'
      g.save()
      g.translate(W / 2, H * 1.0)
      g.scale(1, 0.32)
      g.rotate(t * 0.25)
      g.globalAlpha = 0.42 * calmo
      g.drawImage(set.picture('selo'), -W * 0.62, -W * 0.62, W * 1.24, W * 1.24)
      g.restore()
      for (const p of dots.slice(0, 44)) {
        const k = (p.y + t * p.v * 0.16) % 1
        spark(
          g,
          (p.x + Math.sin(t * 0.9 + p.f) * 0.03) * W,
          k * H,
          p.r * 2.3 * r,
          p.g > 0.5 ? '#ffc04a' : '#ffe2a0',
          calmo * clamp(k * 8) * clamp((1 - k) * 4) * (0.35 + 0.45 * Math.abs(Math.sin(t * 2.4 + p.f)))
        )
      }
      g.restore()
    }
  }
})
