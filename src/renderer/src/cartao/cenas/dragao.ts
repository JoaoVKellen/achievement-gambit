import { clamp, easeIn, easeOut, many, mix, ramp, smooth, spark } from '../desenho'
import { lit } from './palco'

/** Sopro de dragão: o dragão sai do fumo, enche o peito e sopra; ficam brasas a subir. */
export const dragao = lit(7.4, (set) => {
  const { W, H, K, r } = set
  const upper = set.texture('dr-cima')
  const jaw = set.texture('dr-maxilar')
  const dots = many(170, 53, (r) => ({ x: r(), y: r(), v: 0.4 + r(), r: 0.6 + r() * 1.7, f: r() * 6, a: r() * 6.283, d: r(), g: r() }))
  return (g, t, quality) => {
    set.look(g, 0.45)
    const S = 3.02,
      X = 5.15
    // avança do fumo, rosna, recua a encher o peito e atira a cabeça para a frente ao soprar
    const vem = smooth(ramp(t, 0.7, 2.15)),
      rosna = ramp(t, 1.75, 1.95) * (1 - ramp(t, 2.2, 2.4)),
      enche = smooth(ramp(t, 2.2, 2.92)),
      atira = easeOut(ramp(t, S - 0.06, S + 0.2)),
      varre = Math.sin((t - S) * 2.3) * ramp(t, S + 0.2, S + 0.6)
    const hs = mix(236, 306, vem) + 10 * Math.sin(t * 1.7) * 0.25 - 20 * enche * (1 - atira) + 52 * atira,
      hp = [149 + Math.sin(t * 0.8) * 3 + varre * 13 * atira, mix(236, 214, vem) - 20 * enche * (1 - atira) + 6 * atira + Math.sin(t * 1.7) * 1.6],
      rola = Math.sin(t * 0.9) * 0.018 + rosna * Math.sin(t * 46) * 0.008 - varre * 0.07 * atira,
      inc = -0.05 - 0.2 * enche * (1 - atira) + 0.16 * atira
    const abre = Math.max(0.1 * rosna + 0.05 * Math.sin(t * 1.7) * vem, mix(0.05, 0.8, enche) * ramp(t, 2.2, 2.3), ramp(t, S - 0.05, S + 0.12)),
      boca = [hp[0], hp[1] + (0.29 + 0.11 * abre) * hs * (1 + inc * 0.3)]
    const treme = [0, 0]
    if (rosna > 0) {
      treme[0] += Math.sin(t * 91) * 1.1 * rosna
      treme[1] += Math.cos(t * 83) * 1.1 * rosna
    }
    const so = ramp(t, S, S + 0.08) * (1 - ramp(t, X - 0.7, X + 0.1))
    treme[0] += Math.sin(t * 103) * 2.6 * so
    treme[1] += Math.cos(t * 97) * 2.6 * so
    const ch = t - S
    if (ch > 0 && ch < 0.5) treme[1] += Math.sin(ch * 70) * Math.exp(-ch * 8) * 9
    const v = {
      t,
      cima: upper,
      baixo: jaw,
      hs,
      hp,
      boca,
      treme,
      inc,
      rola,
      abre,
      noite: smooth(ramp(t, 0.05, 0.8)),
      olhos: smooth(ramp(t, 0.45, 0.62)) * (ramp(t, 0.45, 0.62) - 0.95 * Math.max(0, 1 - Math.abs(t - 0.86) / 0.07)),
      vulto: vem,
      lava: 0.3 * vem + 0.45 * rosna + 0.75 * enche,
      goela: Math.max(0.1 * rosna, easeIn(ramp(t, 2.25, 3.0))),
      calor: smooth(ramp(t, 2.3, 3)),
      fogo: ramp(t, S, S + 0.1),
      frente: 20 + 620 * ramp(t, S, S + 0.62) ** 1.6,
      volta: t < X - 0.55 ? 0 : 0.02 + 1.05 * (1 - (1 - ramp(t, X - 0.55, 7.0)) ** 1.35)
    }
    if (t < 7.0) {
      const o = set.light(g, 'dragao', quality, v),
        f = Math.max(v.goela * 0.8, v.fogo * (1 - ramp(t, X, 6.7)), v.olhos * 0.35 * (1 - vem))
      if (f > 0.01) {
        set.bloom(g, o, clamp(0.2 * f), clamp(0.3 * f))
      }
      g.save()
      g.globalCompositeOperation = 'lighter'
      const px = (x: number): number => x * K
      // brasas puxadas para a goela enquanto enche o peito
      const a = ramp(t, 2.15, 2.4) * (1 - ramp(t, S - 0.08, S))
      if (a > 0)
        for (const p of dots.slice(0, 110)) {
          const k = (p.y + (t - 2.1) * (0.8 + p.v * 0.7)) % 1,
            d = (1 - k * k) * (90 + p.d * 170),
            an = p.a + k * 1.7
          spark(g, px(boca[0] + Math.cos(an) * d), px(boca[1] + Math.sin(an) * d), p.r * 2.4 * r * (1 - k * 0.4), p.g > 0.5 ? '#ff7a2a' : '#ffd08a', a * clamp(k * 5))
        }
      // e atiradas para fora com o sopro
      const s = t - S
      if (s > 0)
        for (const p of dots) {
          const q = s - p.y * 1.7
          if (q < 0 || q > 1.1) continue
          const d = 14 + q * (170 + p.d * 330),
            x = boca[0] + Math.cos(p.a) * d,
            y = boca[1] + Math.sin(p.a) * d + q * q * 40
          spark(g, px(x), px(y), p.r * (2 + q * 4.4) * r, p.g > 0.4 ? '#ff8a34' : '#ffe2a6', clamp(q * 9) * (1 - ramp(q, 0.6, 1.1)))
        }
      g.restore()
    }
    // ficam brasas a subir e o fundo do cartão ainda quente
    set.look(g, 1)
    const c = ramp(t, 5.6, 7.2)
    if (c > 0) {
      g.save()
      const pu = 0.85 + 0.15 * Math.sin(t * 1.9),
        l = g.createLinearGradient(0, H * 0.62, 0, H)
      l.addColorStop(0, 'rgba(255,90,20,0)')
      l.addColorStop(1, `rgba(255,96,24,${0.3 * c * pu})`)
      g.fillStyle = l
      g.fillRect(0, H * 0.62, W, H * 0.38)
      g.globalCompositeOperation = 'lighter'
      for (const p of dots.slice(0, 54)) {
        const y = 1 - ((p.y + t * p.v * 0.085) % 1),
          pi = 0.45 + 0.55 * Math.sin(t * (3 + p.g * 3) + p.f)
        spark(
          g,
          (p.x + Math.sin(t * 0.8 + p.f + y * 5) * 0.045) * W,
          y * H,
          p.r * 2.2 * r,
          p.g > 0.45 ? '#ff7a2a' : '#ffc67a',
          c * clamp(y * 1.7) * clamp((1 - y) * 9) * (0.35 + 0.4 * pi)
        )
      }
      g.restore()
    }
  }
})
