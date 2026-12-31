import { clamp, easeIn, easeOut, flash, many, mix, ramp, random, sheet, smooth, type Point, type ScenePlayer, type Stage } from '../desenho'

/** manchas suaves ao acaso, em três tamanhos */
function blots(w: number, h: number, seed: number): Float32Array {
  const any = random(seed)
  const out = new Float32Array(w * h)
  for (const [n, weight] of [
    [5, 0.5],
    [11, 0.28],
    [26, 0.22]
  ]) {
    const wide = n + 2
    const q = Array.from({ length: wide * (n * 2 + 2) }, any)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = (x / w) * n,
          v = (y / h) * n * 1.4,
          i = Math.floor(u),
          j = Math.floor(v),
          a = smooth(u - i),
          b = smooth(v - j)
        out[y * w + x] += weight * mix(mix(q[j * wide + i], q[j * wide + i + 1], a), mix(q[(j + 1) * wide + i], q[(j + 1) * wide + i + 1], a), b)
      }
  }
  return out
}

/** Corte: a tinta espalha-se pelo cartão, um golpe corta-a ao meio e as duas metades afastam-se. */
export function tinta({ W, H, pictures }: Stage): ScenePlayer {
  const art = pictures.tinta
  const r = W / 300
  const w = 84,
    h = 123
  const noise = blots(w, h, 23)
  const field = noise.map((n, i) => Math.hypot((i % w) / w - 0.34, (Math.floor(i / w) / h - 0.3) * 1.46) * 0.62 + n * 0.6)
  const [maskSheet, m] = sheet(w, h)
  const pixels = m.createImageData(w, h)
  const mask = (limit: number, edge: number): HTMLCanvasElement => {
    for (let i = 0; i < field.length; i++) pixels.data[i * 4 + 3] = clamp((limit - field[i]) / edge) * 255
    m.putImageData(pixels, 0, 0)
    return maskSheet
  }
  const [sheetInk, ink] = sheet(W, H)
  const drops = many(60, 51, (r) => ({ k: r(), d: r(), a: r() * 6.283, r: r(), v: 0.03 + r() * 0.05, x: r(), y: r(), f: r() * 6 }))
  return {
    length: 4.4,
    videoAt: Infinity,
    paint: (g, t) => {
      const corte = 1.9,
        A: Point = [-W * 0.1, H * 0.74],
        B: Point = [W * 1.1, H * 0.24],
        ang = Math.atan2(B[1] - A[1], B[0] - A[0]),
        nx = -Math.sin(ang),
        ny = Math.cos(ang)
      if (t < corte + 1.6) {
        const zoom = 1 + t * 0.022
        ink.globalCompositeOperation = 'copy'
        ink.drawImage(art, (-(zoom - 1) * W) / 2, (-(zoom - 1) * H) / 2, W * zoom, H * zoom)
        const k = ramp(t, 0, 1.35)
        if (k < 1) {
          ink.globalCompositeOperation = 'destination-in'
          ink.drawImage(mask(mix(-0.02, 1.35, smooth(k)), 0.07), 0, 0, W, H)
        }
        const s = t - corte
        if (s < 0.12)
          g.drawImage(sheetInk, -W * 0.04 * ramp(s, 0, 0.12), -H * 0.04 * ramp(s, 0, 0.12), W * (1 + 0.08 * ramp(s, 0, 0.12)), H * (1 + 0.08 * ramp(s, 0, 0.12)))
        else {
          const q = easeIn(ramp(s, 0.12, 1.5)),
            esc = easeOut(ramp(s, 0.12, 0.5)) * 7 * r
          for (const z of [-1, 1]) {
            g.save()
            const d = z * (esc + q * H * 1.05),
              l = z * (esc * 1.2 + q * W * 0.1)
            g.translate(nx * d + Math.cos(ang) * l, ny * d + Math.sin(ang) * l)
            g.translate(W / 2, H / 2)
            g.rotate(z * q * 0.16)
            g.translate(-W / 2, -H / 2)
            g.beginPath()
            g.moveTo(...A)
            g.lineTo(...B)
            g.lineTo(B[0] + nx * z * H * 2, B[1] + ny * z * H * 2)
            g.lineTo(A[0] + nx * z * H * 2, A[1] + ny * z * H * 2)
            g.closePath()
            g.save()
            g.clip()
            g.drawImage(sheetInk, -W * 0.04, -H * 0.04, W * 1.08, H * 1.08)
            g.restore()
            g.strokeStyle = '#d2201f'
            g.lineWidth = 2.4 * r
            g.beginPath()
            g.moveTo(...A)
            g.lineTo(...B)
            g.stroke()
            g.restore()
          }
        }
      }
      const s = t - corte
      if (s > -0.06 && s < 1.2) {
        const k = ramp(s, -0.06, 0.1),
          a = 1 - ramp(s, 0.1, 0.5)
        g.save()
        g.globalCompositeOperation = 'lighter'
        g.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)
        g.rotate(ang)
        const c = W * 1.35 * k
        g.globalAlpha = a
        g.fillStyle = '#fff'
        g.shadowColor = '#ff3b30'
        g.shadowBlur = 26 * r
        g.beginPath()
        g.ellipse(-W * 0.68 + c / 2, 0, c / 2, 5 * r * a + 0.5, 0, 0, 7)
        g.fill()
        g.restore()
        flash(g, W, H, '#fff', (ramp(s, 0.02, 0.08) - ramp(s, 0.08, 0.3)) * 0.8)
        // salpicos de tinta a sair do corte
        if (s > 0.08) {
          g.save()
          for (const p of drops) {
            const q = s - 0.08,
              x = mix(A[0], B[0], p.k) + Math.cos(p.a) * p.d * 190 * r * easeOut(clamp(q)),
              y = mix(A[1], B[1], p.k) + Math.sin(p.a) * p.d * 150 * r * easeOut(clamp(q)) + q * q * 170 * r
            g.globalAlpha = 1 - ramp(q, 0.5, 1.1)
            g.fillStyle = p.r > 0.35 ? '#c81e1e' : '#120c0c'
            g.beginPath()
            g.ellipse(x, y, (1 + p.r * 4) * r, (1 + p.r * 2.2) * r, p.a, 0, 7)
            g.fill()
          }
          g.restore()
        }
      }
      const v = ramp(t, 3, 4.2)
      if (v > 0) {
        g.save()
        for (const p of drops.slice(0, 22)) {
          const y = ((p.y + t * p.v) % 1.1) - 0.05,
            x = (((p.x + t * 0.03 + Math.sin(t * 0.8 + p.f) * 0.04) % 1.1) - 0.05) * W
          g.save()
          g.translate(x, y * H)
          g.rotate(p.a + t * (p.r - 0.5) * 1.6)
          g.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + p.f)))
          g.globalAlpha = v * 0.9
          g.fillStyle = p.r > 0.4 ? '#cf2a26' : '#8f1518'
          const z = (3 + p.d * 4) * r
          g.beginPath()
          g.moveTo(-z, 0)
          g.quadraticCurveTo(0, -z * 0.9, z, 0)
          g.quadraticCurveTo(0, z * 0.9, -z, 0)
          g.fill()
          g.restore()
        }
        g.restore()
      }
      return 0
    }
  }
}
