import { CUTS, StormLight } from './luz'
import { cover, dot, easeOut, many, random, ramp, ring, sheet, shards, smooth, type ScenePlayer, type Stage } from './desenho'

/** Um cavaleiro corta o cartão, crava o montante no chão e a cena parte-se em lâminas. Os tempos seguem o vídeo. */
const IMPACT = 6.31
/** onde a espada entra no chão */
const GROUND = [172, 424] as const
/** os três primeiros cortes são os golpes que se veem; os outros aparecem enquanto ele está desfeito em fumo */
const MAIN: [x: number, y: number, angle: number, at: number][] = [
  [149, 232, 0.05, 1.82], [149, 226, -0.13, 2.2], [149, 262, 0.1, 2.47], [120, 150, 0.72, 3.2], [205, 290, -1.05, 3.34],
  [90, 240, 1.28, 3.46], [160, 95, -0.3, 3.57], [230, 180, 0.95, 3.67], [110, 372, -0.62, 3.76]
]

export function tempestade({ W, H }: Stage): ScenePlayer | null {
  const light = StormLight.get()
  if (!light) return null
  // no fim a imagem desce com a espada até ao chão; é daí que as lâminas saem
  const v = cover(W, H, 0.9)
  const { k } = v
  const view = (t: number): number[] => { const c = cover(W, H, 0.3 + 0.6 * smooth(ramp(t, 5.3, IMPACT))); return [c.x, c.y, c.w, c.h] }
  const X = (x: number): number => (x - v.x) * k
  const Y = (y: number): number => (y - v.y) * k
  const r = random(4127)

  const place: number[] = []
  const time: number[] = []
  MAIN.forEach(([x, y, a, at], i) => { place.push(x, y, a, 320); time.push(at, i < 3 ? 3 : 1.5 + r() * 1.3, 1.1 + r() * 1.5, 0) })
  const rest = CUTS - MAIN.length
  for (let i = 0; i < rest; i++) {
    place.push(20 + r() * 258, 20 + r() * 398, r() * 3.14, 70 + r() * 190)
    time.push(3.16 + (1 - (1 - i / rest) ** 1.7) * 0.72, 0.7 + r() * 1.5, 0, (r() - 0.5) * 2.4)
  }
  const same = { C: new Float32Array(place), D: new Float32Array(time) }

  const [film, fg] = sheet(W, H)
  const pieces = shards(W, H, MAIN.map(([x, y, a]) => [X(x), Y(y), a])).map((p) => {
    const cx = p.reduce((a, q) => a + q[0], 0) / p.length
    const cy = p.reduce((a, q) => a + q[1], 0) / p.length
    const a = Math.atan2(cy - H * 0.62, cx - W * 0.55) + (r() - 0.5) * 0.5
    // partem-se a partir do sítio onde a espada entra no chão
    const far = Math.hypot(cx - X(GROUND[0]), cy - Y(GROUND[1])) / (440 * k)
    return { p, cx, cy, dx: Math.cos(a), dy: Math.sin(a), fly: (120 + r() * 190) * k, spin: (r() - 0.5) * 3.2, tx: 0.6 + r() * 1.3, ty: 0.5 + r() * 1.2, near: r(), at: far * 0.42 + r() * 0.08 }
  }).sort((a, b) => a.near - b.near)
  const dust = many(44, 88, (n) => ({ x: n(), y: n(), r: 0.5 + n() * 1.5, v: 0.02 + n() * 0.05, f: n() * 6, a: n() * 6.28, d: n() }))

  return {
    length: 8.1, videoAt: 0.35,
    paint(g, t, { video, quality }) {
      const s = t - IMPACT
      const ready = video.readyState >= 2
      if (t > 0.3 && s < 1.6 && ready) light.show(video)
      let cold = smooth(ramp(t, 0, 0.45))
      if (s < 0.07) {
        g.fillStyle = `rgba(8,4,20,${0.45 * cold})`
        g.fillRect(0, 0, W, H)
        let sx = 0, sy = 0, push = 0
        MAIN.forEach(([, , , at], i) => {
          const d = t - at
          if (d <= 0 || d >= 0.35) return
          const f = Math.exp(-d * 14) * (i < 3 ? 9 : 4.5)
          sx += Math.cos(i * 2.4 + d * 90) * f
          sy += Math.sin(i * 1.9 + d * 80) * f * 0.7
          push += Math.exp(-d * 12) * (i < 3 ? 0.035 : 0.014)
        })
        const hit = ramp(t, IMPACT - 0.02, IMPACT + 0.05)
        const wait = smooth(ramp(t, 4.1, 6.2))
        g.drawImage(light.draw(W * quality, H * quality, {
          ...same, V: view(t), t, abre: ready ? ramp(t, 0.35, 0.95) : 0, clique: hit, limpo: 0, treme: [sx, sy],
          zoom: 1 + 0.05 * (1 - easeOut(ramp(t, 0.3, 1.5))) + push + wait * 0.07 + hit * 0.06,
          escuro: 0.35 * ramp(t, 0, 0.6) + 0.35 * wait * (1 - hit), raio: ramp(t, 3.2, 3.5) * (1 - ramp(t, 3.9, 4.3)) * 0.8,
          calma: smooth(ramp(t, 3.95, 4.5)) * (1 - ramp(t, IMPACT - 0.05, IMPACT))
        }), 0, 0, W, H)
      } else {
        // por trás das lâminas está o cartão, frio, a ganhar cor outra vez
        cold = 1 - smooth(ramp(s, 0.35, 1.35))
        if (s < 1.6) {
          g.fillStyle = `rgba(8,4,20,${0.62 * (1 - smooth(ramp(s, 0.1, 1.2)))})`
          g.fillRect(0, 0, W, H)
          fg.drawImage(light.draw(W * quality, H * quality, { ...same, V: view(t), t, limpo: 1 }), 0, 0, W, H)
          for (const p of pieces) {
            const u = s - 0.07 - p.at
            const m = u <= 0 ? 0 : u < 0.9 ? 0.05 * easeOut(ramp(u, 0, 0.1)) + 0.95 * ramp(u, 0.04, 0.9) ** 1.7 : 1
            if (m >= 1) continue
            const big = 1 + p.near * 0.9 * m
            g.save()
            g.translate(p.cx + p.dx * p.fly * m, p.cy + p.dy * p.fly * m + 90 * k * m * m)
            g.rotate(p.spin * m)
            g.scale(big * Math.cos(p.tx * m * 1.5), big * Math.cos(p.ty * m * 1.5))
            g.translate(-p.cx, -p.cy)
            g.globalAlpha = 1 - ramp(m, 0.55, 1)
            g.beginPath()
            p.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
            g.closePath()
            g.save()
            g.clip()
            g.drawImage(film, 0, 0)
            if (m > 0) {
              g.fillStyle = `rgba(${p.near > 0.5 ? '214,200,255' : '10,4,28'},${(0.1 + 0.25 * p.near) * Math.min(1, m * 5)})`
              g.fillRect(0, 0, W, H)
            }
            g.restore()
            g.strokeStyle = u < 0.25 ? '#ffffff' : '#d9ccff'
            g.lineWidth = (0.9 + 2.2 * Math.exp(-Math.max(0, s - 0.07) * 9)) * k
            g.stroke()
            g.restore()
          }
          g.fillStyle = `rgba(241,235,255,${(1 - ramp(s, 0.07, 0.24)) * 0.7})`
          g.fillRect(0, 0, W, H)
          ring(g, X(GROUND[0]), Y(GROUND[1]), easeOut(ramp(s, 0.05, 0.8)) * W * 1.9, 9 * k, '#b08cff', (1 - ramp(s, 0.05, 0.8)) * 0.9)
          g.save()
          g.globalCompositeOperation = 'lighter'
          const q = easeOut(ramp(s, 0.07, 1.4))
          for (const p of dust) dot(g, X(GROUND[0]) + Math.cos(p.a) * p.d * W * 1.4 * q, Y(GROUND[1]) - Math.abs(Math.sin(p.a)) * p.d * H * 1.1 * q, p.r * 2.6 * k, '#b08cff', (1 - ramp(s, 0.7, 1.5)) * 0.85)
          g.restore()
        }
      }
      calm(g, t)
      return cold
    }
  }

  /** depois da cena: brasas violeta a subir e, de vez em quando, um corte sozinho */
  function calm(g: CanvasRenderingContext2D, t: number): void {
    const c = ramp(t, 7.3, 8.5)
    if (c <= 0) return
    g.save()
    g.globalCompositeOperation = 'lighter'
    const mist = g.createLinearGradient(0, H * 0.62, 0, H)
    mist.addColorStop(0, 'rgba(92,48,190,0)')
    mist.addColorStop(1, `rgba(92,48,190,${0.2 * c})`)
    g.fillStyle = mist
    g.fillRect(0, H * 0.62, W, H * 0.38)
    for (const p of dust) dot(g, (p.x + Math.sin(t * 0.5 + p.f) * 0.04) * W, (1 - ((p.y + t * p.v) % 1)) * H, p.r * 2.2 * k, '#a98aff', c * (0.32 + 0.3 * Math.sin(t * 2 + p.f)))
    const n = Math.floor((t - 8.4) / 2.6)
    const u = t - 8.4 - n * 2.6
    if (n >= 0 && u < 0.7) {
      const q = random(n * 97 + 31)
      const long = (0.35 + q() * 0.4) * W
      const cut = ramp(u, 0, 0.09)
      const fade = 1 - ramp(u, 0.12, 0.7)
      g.translate((0.2 + q() * 0.6) * W, (0.15 + q() * 0.7) * H)
      g.rotate((q() - 0.5) * 2.2)
      for (const [h, color, alpha] of [[7, '#7a3cf0', 0.22], [1.5, '#efe4ff', 0.95]] as const) {
        g.globalAlpha = alpha * fade
        g.fillStyle = color
        g.beginPath()
        g.ellipse(-long + long * cut, 0, long * cut + 0.01, h * k * (0.35 + 0.65 * fade), 0, 0, 7)
        g.fill()
      }
    }
    g.restore()
  }
}
