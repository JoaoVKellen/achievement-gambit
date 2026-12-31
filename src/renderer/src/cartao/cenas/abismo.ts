import { clamp, many, mix, ramp, smooth } from '../desenho'
import { lit } from './palco'

/** Abismo: a água sobe, o Vorago passa de lado, volta de frente e engole o cartão. */
export const abismo = lit(7.7, (set) => {
  const { W, H, K, r } = set
  const lamps = many(22, 77, (r) => ({ x: r(), y: r(), r: 0.6 + r() * 1.3, v: 0.02 + r() * 0.04, f: r() * 6 }))
  return (g, t, quality) => {
    set.look(g, 0.4)
    if (t < 7.4) {
      // passa de lado, some-se, volta de frente e engole o cartão
      const lado = t < 3.6,
        k = ramp(t, 1.0, 3.6),
        vem = ramp(t, 3.75, 5.62),
        d = lado ? 0 : 10.6 - 11.45 * (0.5 * vem + 0.5 * vem ** 5),
        abre = lado ? 0.07 + 0.06 * Math.sin(t * 2.4) : 0.1 + 0.12 * smooth(ramp(t, 4.2, 4.6)) * Math.abs(Math.sin(t * 3)) + 0.9 * smooth(ramp(t, 4.85, 5.42)),
        tr = ramp(t, 5.58, 5.72) ** 2
      const bp = lado ? [mix(3.5, -14.9, k), mix(0.55, -0.3, k), mix(4.0, 2.75, k)] : [Math.sin(t * 2.1) * 0.3 * (1 - vem), -0.12 - 0.3 * (1 - vem), d],
        cam = [
          Math.sin(t * 1.1) * 0.5 + (tr > 0.8 ? Math.sin(t * 90) * 1.6 * (1 - ramp(t, 5.68, 6.0)) : 0),
          Math.cos(t * 0.9) * 0.4 + (tr > 0.8 ? Math.cos(t * 77) * 1.6 * (1 - ramp(t, 5.68, 6.0)) : 0)
        ]
      const pisca = lado ? 1 - 0.6 * ramp(t, 3.1, 3.6) : ramp(t, 3.72, 3.95) * (0.82 + 0.18 * Math.sin(t * 19)),
        lim = mix(520, -90, smooth(ramp(t, 5.95, 7.3)))
      set.light(g, 'abismo', Math.min(quality, 1) * 0.8, {
        t,
        nivel: mix(462, -36, smooth(ramp(t, 0, 1.0))),
        onda: 1 - ramp(t, 0.9, 1.5),
        fundura: smooth(ramp(t, 0.55, 1.6)),
        boca: abre,
        ang: lado ? -1.5708 + 0.16 : 0,
        vira: lado ? 0.1 : Math.sin(t * 1.3) * 0.12 * (1 - vem),
        trinca: tr,
        luzes: pisca,
        limpa: lim,
        goela: (lado ? 0.1 : ramp(t, 4.7, 5.5)) * (1 - 0.75 * ramp(t, 5.74, 6.2)),
        bp,
        cam
      })
    }
    // no fim, as lanternas dele passam devagar por trás do texto
    set.look(g, 1)
    const z = ramp(t, 7.2, 8.4)
    if (z > 0) {
      g.save()
      const f = g.createLinearGradient(0, H * 0.72, 0, H)
      f.addColorStop(0, 'rgba(4,34,46,0)')
      f.addColorStop(1, 'rgba(6,58,72,.72)')
      g.globalAlpha = z
      g.fillStyle = f
      g.fillRect(0, H * 0.72, W, H * 0.28)
      const u = W / 298,
        x0 = 340 - (((t - 7.2) * 26) % 640)
      const cy = (x: number): number => 404 + Math.sin(x * 0.026 + t * 0.9) * 9
      g.fillStyle = 'rgba(1,14,20,.86)'
      g.beginPath()
      for (let i = 0; i <= 26; i++) {
        const s = i / 26,
          x = x0 + s * 250
        g[i ? 'lineTo' : 'moveTo'](x * u, (cy(x) - 17 * Math.sin(Math.min(1, s * 7) * 1.57) * (1 - s) ** 0.8 - 0.5) * u)
      }
      g.lineTo((x0 + 268) * u, (cy(x0 + 262) - 13) * u)
      g.lineTo((x0 + 260) * u, cy(x0 + 256) * u)
      g.lineTo((x0 + 268) * u, (cy(x0 + 262) + 13) * u)
      for (let i = 26; i >= 0; i--) {
        const s = i / 26,
          x = x0 + s * 250
        g.lineTo(x * u, (cy(x) + 14 * Math.sin(Math.min(1, s * 7) * 1.57) * (1 - s) ** 0.8 + 0.5) * u)
      }
      g.closePath()
      g.fill()
      g.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 17; i++) {
        const s = 0.07 + i * 0.052,
          x = x0 + s * 250,
          a = z * (0.55 + 0.45 * Math.sin(t * 2.4 - i * 0.7)),
          r = (i ? 1.4 - s * 0.8 : 1.9) * u
        g.globalAlpha = a * 0.2
        g.fillStyle = '#ff9a34'
        g.beginPath()
        g.arc(x * u, cy(x) * u, r * 3.6, 0, 7)
        g.fill()
        g.globalAlpha = a
        g.fillStyle = '#ffd896'
        g.beginPath()
        g.arc(x * u, cy(x) * u, r, 0, 7)
        g.fill()
      }
      for (const p of lamps) {
        const q = (p.y + t * p.v) % 1
        g.globalAlpha = z * clamp(q * 6) * clamp((1 - q) * 3) * 0.4
        g.fillStyle = '#9fe6e2'
        g.beginPath()
        g.arc(p.x * W + Math.sin(t + p.f) * 4 * u, H * (1 - q * 0.5), p.r * u, 0, 7)
        g.fill()
      }
      g.restore()
    }
  }
})
