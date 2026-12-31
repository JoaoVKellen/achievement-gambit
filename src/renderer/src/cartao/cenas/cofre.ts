import { clamp, easeIn, easeOut, flash, many, mix, ramp, random, ring, sheet, smooth, spark } from '../desenho'
import { lit } from './palco'

/** Cofre lendário: um cofre cai, a chave dá a volta e o tesouro salta cá para fora. */
export const cofre = lit(7.0, (set) => {
  const { W, H, K, r } = set

  const im = (n: string): HTMLImageElement => set.picture(`co-${n}`)
  const lid = set.texture('co-tampa')
  // o lado de dentro da tampa, feito com a madeira e o ouro da própria tampa
  const [d, q] = sheet(512, 300),
    T = im('tampa'),
    f = T.width / 920
  q.drawImage(T, 275 * f, 100 * f, 350 * f, 262 * f, 0, 0, 512, 300)
  const s = q.createLinearGradient(0, 0, 0, 300)
  s.addColorStop(0, 'rgba(20,8,4,.35)')
  s.addColorStop(0.45, 'rgba(14,5,3,.80)')
  s.addColorStop(1, 'rgba(24,10,4,.45)')
  q.fillStyle = s
  q.fillRect(0, 0, 512, 300)
  for (const x of [118, 358]) {
    q.drawImage(T, 214 * f, 120 * f, 44 * f, 180 * f, x, 0, 36, 300)
    q.fillStyle = 'rgba(16,6,3,.45)'
    q.fillRect(x, 0, 36, 300)
  }
  q.drawImage(T, 140 * f, 377 * f, 500 * f, 58 * f, 0, 0, 512, 26)
  for (const x of [0, 488]) {
    q.save()
    q.translate(x + 24, 0)
    q.rotate(Math.PI / 2)
    q.drawImage(T, 270 * f, 377 * f, 380 * f, 58 * f, 0, 0, 300, 24)
    q.restore()
  }
  const inside = set.painter.keep('cofre-dentro', () => set.painter.texture(d))
  // um monte de tesouro que enche a boca do cofre
  const any = random(19),
    [pile, h] = sheet(900, 330)
  const it: [number, number, number, number][] = []
  for (let i = 0; i < 150; i++) {
    const x = any(),
      al = Math.sin(Math.PI * x) ** 0.8,
      y = any()
    it.push([95 + x * 710, 300 - y * al * 215, any(), any()])
  }
  it.sort((a, b) => a[1] - b[1])
  for (const [x, y, a, b] of it) {
    const n = b < 0.86 ? 'moeda' : b < 0.9 ? 'verde' : b < 0.95 ? 'azul' : b < 0.975 ? 'anel' : 'calice',
      I = im(n),
      w = n === 'moeda' ? 92 : n === 'calice' ? 104 : n === 'anel' ? 78 : 64
    h.save()
    h.translate(x, y)
    h.rotate((a - 0.5) * 1.6)
    h.scale(1, n === 'moeda' ? 0.42 + 0.5 * a : 0.95)
    h.shadowColor = 'rgba(40,14,2,.75)'
    h.shadowBlur = 9
    h.shadowOffsetY = 4
    h.drawImage(I, -w / 2, (-w * I.height) / I.width / 2, w, (w * I.height) / I.width)
    h.restore()
  }
  const dots = many(112, 43, (z) => {
    const k = z()
    return {
      n: k < 0.78 ? 'moeda' : k < 0.85 ? 'verde' : k < 0.92 ? 'azul' : k < 0.96 ? 'anel' : 'calice',
      x: (z() - 0.5) * 130,
      vx: (z() - 0.5) * 250,
      vy: 330 + z() * 330,
      a: z() ** 1.4 * 1.55,
      g: 5 + z() * 13,
      f: z() * 6.283,
      r: (z() - 0.5) * 9,
      s: 0.75 + z() * 0.5,
      c: 364 + z() * 58,
      z: z(),
      v: z()
    }
  })
  const dust = many(46, 77, (z) => ({ x: z(), y: z(), v: 0.4 + z(), r: 0.6 + z() * 1.6, f: z() * 6.283 }))
  return (g, t, quality) => {
    set.look(g, 0.6)
    const A = 3.28,
      FIM = 5.25,
      q = 236 / 900,
      CX = 149
    const peca = (n: string, x: number, y: number, w: number, rot: number, fx: number, al = 1, br = 0): void => {
      if (al <= 0) return
      const I = im(n),
        h = (w * I.height) / I.width
      g.save()
      g.translate(x * K, y * K)
      g.rotate(rot)
      g.scale(Math.max(0.12, Math.abs(fx)), 1)
      g.globalAlpha = clamp(al)
      g.drawImage(I, (-w / 2) * K, (-h / 2) * K, w * K, h * K)
      if (br > 0.02) {
        g.globalCompositeOperation = 'lighter'
        g.globalAlpha = clamp(al * br)
        g.drawImage(I, (-w / 2) * K, (-h / 2) * K, w * K, h * K)
      }
      g.restore()
    }
    const brilho = (x: number, y: number, a: number, al: number): void => {
      if (al <= 0.02) return
      spark(g, x * K, y * K, a * 0.8 * K, '#ffe9ad', al)
      g.save()
      g.globalAlpha = clamp(al)
      g.fillStyle = '#fff6d8'
      g.translate(x * K, y * K)
      for (let i = 0; i < 2; i++) {
        g.rotate(Math.PI / 2)
        g.beginPath()
        g.moveTo(-a * K, 0)
        g.quadraticCurveTo(0, 0, 0, -a * 0.09 * K)
        g.quadraticCurveTo(0, 0, a * K, 0)
        g.quadraticCurveTo(0, 0, 0, a * 0.09 * K)
        g.quadraticCurveTo(0, 0, -a * K, 0)
        g.fill()
      }
      g.restore()
    }
    if (t < 6.5) {
      const s = t - A,
        BT = 0.82
      // cai, bate, ressalta duas vezes
      let alto = 0,
        amassa = 0
      if (t < BT) alto = 430 * (1 - ((t - 0.42) / (BT - 0.42)) ** 2) * (t > 0.42 ? 1 : 1.0)
      else {
        const b = t - BT
        if (b < 0.3) {
          alto = 34 * (1 - ((b - 0.15) / 0.15) ** 2)
          amassa = 0.1 * Math.exp(-b * 26)
        } else if (b < 0.46) {
          alto = 7 * (1 - ((b - 0.38) / 0.08) ** 2)
          amassa = 0.05 * Math.exp(-(b - 0.3) * 30)
        }
      }
      const mexe = ramp(t, 1.38, 1.6) * (1 - ramp(t, 1.9, 2.05)) + 0.8 * ramp(t, 2.94, A) * (s < 0 ? 1 : 0),
        tr = mexe * Math.sin(t * 61) * 2.1,
        tomba = mexe * Math.sin(t * 43 + 1) * 0.02 + (t > BT && t < BT + 0.3 ? 0.035 * Math.sin(((t - BT) / 0.3) * Math.PI) : 0)
      const espreita = mexe * (0.06 + 0.075 * Math.abs(Math.sin(t * 23))),
        th = s < 0 ? espreita : mix(espreita, 1.86, 1 - Math.exp(-s * 13) * Math.cos(s * 15)),
        luz = s > 0 ? 1 - 0.35 * ramp(s, 0.5, 2) : 0,
        fre = mexe * 0.8 + 0.9 * ramp(t, 2.86, 3.02) * (s < 0 ? 1 : 0),
        afunda = easeIn(ramp(t, FIM, FIM + 0.95)) * 270,
        treme = (t > BT ? Math.exp(-(t - BT) * 11) * 7 : 0) + (s > 0 ? Math.exp(-s * 8) * 6 : 0),
        jx = Math.sin(t * 97) * treme,
        jy = Math.cos(t * 83) * treme
      g.save()
      g.translate(jx * K, jy * K)
      const o1 = set.light(g, 'cofre', quality, {
        t,
        cb: [CX, 214 - alto + afunda],
        noite: smooth(ramp(t, 0.02, 0.42)),
        luz: luz * (1 - ramp(t, FIM, FIM + 0.8)),
        feixe: s > 0 ? (0.75 + 0.7 * Math.exp(-s * 3)) * (1 - ramp(t, FIM - 0.1, FIM + 0.7)) : 0,
        fresta: fre,
        alt: alto,
        po: t > BT ? Math.max(0, 1 - (t - BT) / 1.15) : 0
      })
      set.catch(o1)
      const CY = 352,
        base = CY - 601 * q,
        yF = 150 * q
      g.save()
      g.translate((CX + tr) * K, (CY - alto + afunda) * K)
      g.rotate(tomba)
      g.scale(1 + amassa, 1 - amassa)
      g.translate(-CX * K, -CY * K)
      const luzc = 0.62 + 0.3 * luz,
        caixa = (y0: number): void => {
          const I = im('caixa'),
            f = I.height / 601
          g.drawImage(I, 0, y0 * f, I.width, I.height - y0 * f, (CX - 118) * K, (base + y0 * q) * K, 236 * K, (601 - y0) * q * K)
        }
      // a tampa roda em 3D na dobradiça de trás
      const yh = 76,
        FD = 427,
        D = 130,
        proj = (x: number, h: number, z: number): [number, number] => {
          const a = z - D,
            zz = D + a * Math.cos(th) + h * Math.sin(th),
            hh = h * Math.cos(th) - a * Math.sin(th),
            k = 1 / (1 + zz / FD)
          return [CX + x * k, yh + (base + yF - yh - hh) * k]
        }
      const tampa = (): void => {
        set.catch(
          set.meshes(g, quality, (p) => {
            p.grid(lid, 6, 22, (i, j) => {
              const u = i / 6,
                y = (j / 22) * 441,
                hT = Math.min(1, (441 - y) / 352),
                h = 92 * hT + Math.max(0, 90 - y) * q,
                z = (D / 2) * (1 - Math.sqrt(Math.max(0, 1 - hT * hT))),
                kz = 1 + z / FD,
                [x2, y2] = proj((u - 0.5) * 241 * kz, h, z),
                b = (0.66 + 0.24 * hT) * (1 - 0.35 * clamp(th / 1.6)) + 0.25 * luz
              return [x2, y2, b * 1.04, b * 0.98, b * 0.94, 1]
            })
            if (proj(0, 0, 0)[1] < proj(0, 0, D)[1])
              p.grid(inside, 8, 8, (i, j) => {
                const u = i / 8,
                  v = j / 8,
                  [x2, y2] = proj((u - 0.5) * 236, -1, v * D),
                  b = 0.35 + (0.75 * luz + 0.9 * fre) * (0.55 + 0.75 * v) * (1 - 0.5 * Math.abs(u - 0.5))
                return [x2, y2, b * 1.25, b * 1.0, b * 0.72, 1]
              })
          }),
          true
        )
      }
      const aberta = proj(0, 0, 0)[1] < proj(0, 0, D)[1]
      if (aberta) tampa()
      caixa(0)

      if (s > 0 || fre > 0) {
        // o ouro lá dentro
        g.save()
        g.beginPath()
        g.moveTo((CX - 96) * K, (base + 6) * K)
        g.lineTo((CX - 96) * K, (base - 120) * K)
        g.lineTo((CX + 96) * K, (base - 120) * K)
        g.lineTo((CX + 96) * K, (base + 6) * K)
        g.lineTo((CX + 113) * K, (base + 35) * K)
        g.lineTo((CX - 113) * K, (base + 35) * K)
        g.clip()
        const sob = mix(20, 0, easeOut(ramp(s, 0, 0.5)))
        g.globalAlpha = clamp(ramp(s, -0.02, 0.05))
        g.drawImage(pile, (CX - 100) * K, (base - 44 + sob) * K, 200 * K, 84 * K)
        g.restore()
        g.globalAlpha = 1
      }
      // o que ainda está a sair fica atrás da frente do cofre
      interface Flying {
        x: number
        y: number
        b: number
        dt: number
        sobe?: boolean
      }
      const voa = (p: (typeof dots)[number]): Flying | null => {
        const dt = s - p.a
        if (dt < 0) return null
        let y = 214,
          v = -p.vy,
          T = 0,
          x = 0,
          vx = p.vx,
          d = dt,
          G = 760
        for (let b = 0; b < 4; b++) {
          const te = (-v + Math.sqrt(v * v + 2 * G * (p.c - y))) / G
          if (d < te) return { x: CX + p.x + x + vx * d, y: y + v * d + 0.5 * G * d * d, b, sobe: b === 0 && v + G * d < 0, dt }
          d -= te
          x += vx * te
          v = -(v + G * te) * 0.34
          vx *= 0.55
          y = p.c
          if (Math.abs(v) < 28) return { x: CX + p.x + x, y: p.c, b: 9, dt }
        }
        return { x: CX + p.x + x, y: p.c, b: 9, dt }
      }
      const mo = (p: (typeof dots)[number], o: Flying): void => {
        const para = o.b === 9,
          gi = p.f + (para ? 0 : o.dt * p.g),
          c = para ? 1 : Math.cos(gi),
          w = (p.n === 'moeda' ? 17 : p.n === 'calice' ? 21 : p.n === 'anel' ? 16 : 14) * p.s * mix(0.85, 1.35, (p.c - 364) / 58),
          so = 1 - ramp(t, FIM + 0.1 + p.v * 0.5, FIM + 0.5 + p.v * 0.5)
        if (para && p.n === 'moeda') {
          g.save()
          g.translate(o.x * K, (o.y + afunda * 0) * K)
          g.scale(1, 0.42)
          peca('moeda', 0, 0, w, p.f, 1, so, 0.1)
          g.restore()
        } else peca(p.n, o.x, o.y, w, o.dt * p.r * (para ? 0 : 1) + p.f, p.n === 'moeda' ? c : mix(0.75, 1, Math.abs(c)), so, 0.55 * Math.max(0, c) ** 14 + 0.12 * luz)
        if (!para && c > 0.985) brilho(o.x + w * 0.25, o.y - w * 0.25, 9 * p.s, 0.9 * so)
      }
      const vs =
        s > 0
          ? dots.flatMap((p) => {
              const o = voa(p)
              return o ? [[p, o] as const] : []
            })
          : []
      for (const [p, o] of vs) if (o.sobe && o.y > base - 20) mo(p, o)
      caixa(134)
      if (!aberta) tampa()
      // luz por cima da madeira
      g.globalCompositeOperation = 'lighter'
      if (fre > 0) {
        const y = base + yF - 5 - 40 * th * (s < 0 ? 1 : 0)
        spark(g, CX * K, y * K, 150 * K * (0.6 + 0.4 * fre), '#ffb648', 0.3 * fre)
        g.save()
        g.translate(CX * K, y * K)
        g.scale(1, 0.035)
        spark(g, 0, 0, 128 * K, '#fff0b8', clamp(1.2 * fre))
        g.restore()
      }
      const lx = CX,
        ly = base + 335 * q,
        ac = Math.max(ramp(t, 2.72, 2.95) * (1 - 0.6 * ramp(s, 0.2, 1.2)), 0)
      if (ac > 0) {
        spark(g, lx * K, ly * K, 50 * K, '#ffcf6a', 0.55 * ac)
        g.save()
        g.translate(lx * K, ly * K)
        g.rotate(t * 0.5)
        for (let i = 0; i < 12; i++) {
          g.rotate(Math.PI / 6)
          g.fillStyle = `rgba(255,214,120,${0.13 * ac})`
          g.beginPath()
          g.moveTo(10 * K, -1.5 * K)
          g.lineTo(mix(26, 64, ac) * K, 0)
          g.lineTo(10 * K, 1.5 * K)
          g.fill()
        }
        g.restore()
      }
      g.globalCompositeOperation = 'source-over'
      // a chave chega a rodar, entra na fechadura e dá a volta
      const ch = ramp(t, 1.72, 2.42)
      if (ch > 0 && s < 0.12) {
        const u = smooth(ch),
          me = smooth(ramp(t, 2.46, 2.6)),
          gira = smooth(ramp(t, 2.66, 2.88)) * Math.PI,
          dir = mix(-3.2, 0.86, easeOut(ch)),
          dd = mix(190, 45, u) - 27 * me,
          ax = Math.cos(0.86 + (1 - u) * 1.5),
          ay = Math.sin(0.86 + (1 - u) * 1.5),
          x = lx + ax * dd,
          y = ly + ay * dd - Math.sin(u * Math.PI) * 34
        for (let i = 5; i > 0 && ch < 1; i--) {
          const v = smooth(clamp(ch - i * 0.035)),
            b = 0.86 + (1 - v) * 1.5,
            z = mix(190, 45, v)
          spark(g, (lx + Math.cos(b) * z) * K, (ly + Math.sin(b) * z - Math.sin(v * Math.PI) * 34) * K, (12 - i) * K, '#ffcf6a', 0.16)
        }
        g.save()
        if (me > 0) {
          g.beginPath()
          const a = 0.86,
            c = Math.cos(a),
            z = Math.sin(a),
            M = 400
          g.moveTo((lx - z * M + c * 1.5) * K, (ly + c * M + z * 1.5) * K)
          g.lineTo((lx + z * M + c * 1.5) * K, (ly - c * M + z * 1.5) * K)
          g.lineTo((lx + z * M + c * M) * K, (ly - c * M + z * M) * K)
          g.lineTo((lx - z * M + c * M) * K, (ly + c * M + z * M) * K)
          g.clip()
        }
        spark(g, x * K, y * K, 42 * K, '#ffc862', 0.35 * (1 - me))
        g.translate(x * K, y * K)
        g.rotate(dir)
        g.scale(1, Math.cos(gira) || 0.05)
        g.rotate(-(-0.8))
        const I = im('chave'),
          w = 58,
          h = (w * I.height) / I.width
        g.globalAlpha = clamp(ch * 6) * (1 - ramp(s, 0, 0.1))
        g.drawImage(I, (-w / 2) * K, (-h / 2) * K, w * K, h * K)
        g.globalCompositeOperation = 'lighter'
        g.globalAlpha *= 0.35 + 0.4 * Math.sin(t * 9) ** 2
        g.drawImage(I, (-w / 2) * K, (-h / 2) * K, w * K, h * K)
        g.restore()
        const cl = t - 2.88
        if (cl > 0) {
          ring(g, lx * K, ly * K, easeOut(clamp(cl / 0.35)) * 70 * K, 3 * r, '#ffe6a0', 0.8 * (1 - clamp(cl / 0.35)))
          brilho(lx, ly, 44 * (1 - clamp(cl / 0.3)), 1 - clamp(cl / 0.3))
        }
      }
      g.restore()
      // moedas pelo ar e pelo chão, e algumas que passam rente à câmara
      for (const [p, o] of vs) if (!(o.sobe && o.y > base - 20)) mo(p, o)
      if (s > 0)
        for (let i = 0; i < 7; i++) {
          const p = dots[i * 9],
            d = s - 0.05 - i * 0.17
          if (d > 0 && d < 1.1) {
            const z = 1 / (1 - Math.min(0.93, d * 1.02)),
              x = CX + (p.vx * 0.35 + (i % 2 ? 46 : -46)) * d * z,
              y = 205 - 150 * d * z * (0.5 + p.v * 0.5) + 210 * d * d * z
            if (z < 13) {
              g.save()
              if (z > 3.5) g.filter = `blur(${Math.min(6, (z - 3.5) * 0.9) * r}px)`
              peca('moeda', x, y, 15 * z, p.f + d * 3, Math.cos(p.f + d * (7 + p.v * 5)), clamp(d * 12) * (1 - ramp(z, 8, 13)), 0.25)
              g.restore()
            }
          }
        }
      g.restore()
      set.catch([g.canvas, 0, 0, g.canvas.width, g.canvas.height], true, 0.5)
      g.save()
      g.globalCompositeOperation = 'lighter'
      const lf = Math.max(luz, 0.3 * fre) * (1 - ramp(t, FIM, FIM + 0.7))
      set.spread(g, 0.16 * lf, 0.26 * lf)
      flash(g, W, H, '#ffe7a8', s > 0 ? 0.5 * Math.exp(-s * 12) : 0)
      for (const p of dust) {
        const k = (p.y + t * p.v * 0.16) % 1
        spark(
          g,
          (CX + (p.x - 0.5) * 230) * K,
          (270 - k * 280) * K,
          p.r * 2 * r,
          '#ffd98a',
          luz * clamp(k * 6) * clamp((1 - k) * 3) * (0.5 + 0.5 * Math.sin(t * 4 + p.f)) * (1 - ramp(t, FIM, FIM + 0.6))
        )
      }
      g.restore()
      // uma cortina de pó de ouro desce e devolve o cartão
      const de = ramp(t, FIM + 0.05, 6.45)
      if (de > 0) {
        const y = mix(-70, 500, smooth(de)) * K,
          h = 70 * K,
          l = g.createLinearGradient(0, y - h, 0, y)
        l.addColorStop(0, '#000f')
        l.addColorStop(1, '#0000')
        g.save()
        g.globalCompositeOperation = 'destination-out'
        g.fillStyle = l
        g.fillRect(0, 0, W, Math.max(0, y))
        g.restore()
        g.save()
        g.globalCompositeOperation = 'lighter'
        const m = g.createLinearGradient(0, y - h * 1.1, 0, y + h * 0.35)
        m.addColorStop(0, 'rgba(255,190,80,0)')
        m.addColorStop(0.72, 'rgba(255,206,110,.42)')
        m.addColorStop(1, 'rgba(255,190,80,0)')
        g.fillStyle = m
        g.fillRect(0, y - h * 1.1, W, h * 1.45)
        for (let i = 0; i < 130; i++) {
          const p = dots[i % 112],
            a = (i * 0.61803) % 1,
            b = (i * 0.3819 + p.v) % 1
          spark(
            g,
            (a * W + Math.sin(t * 3 + p.f) * 6 * K) % W,
            y - b * b * h * 2.1,
            (1 + p.z * 2.6) * r,
            i % 3 ? '#ffd277' : '#fff0c4',
            (1 - b) * (0.45 + 0.55 * Math.sin(t * 13 + i))
          )
        }
        g.restore()
      }
    }
    // ficam brilhos dourados e, de vez em quando, uma moeda
    set.look(g, 0.5)
    const c = ramp(t, 6.2, 7.0)
    if (c > 0) {
      g.save()
      g.globalCompositeOperation = 'lighter'
      for (const p of dust.slice(0, 26)) {
        const k = (p.y + t * p.v * 0.045) % 1
        spark(g, p.x * W, (1 - k) * H, p.r * 1.9 * r, '#ffd98a', c * clamp(k * 6) * clamp((1 - k) * 4) * (0.25 + 0.5 * Math.abs(Math.sin(t * 2 + p.f))))
      }
      g.restore()
      for (let i = 0; i < 5; i++) {
        const p = dust[30 + i],
          z = (t * 0.45 + p.y * 3 + i * 0.6) % 3
        if (z < 0.7) brilho(18 + p.x * 262, 16 + dust[36 + i].x * 400, 11 * Math.sin((z / 0.7) * Math.PI), 0.85 * c * Math.sin((z / 0.7) * Math.PI))
      }
      for (let i = 0; i < 3; i++) {
        const p = dots[i * 5 + 2],
          per = 4.6,
          z = ((t + i * 1.55) % per) / 2.6
        if (z < 1)
          peca(
            'moeda',
            40 + ((p.v * 7.3 + Math.floor((t + i * 1.55) / per) * 0.37 + i * 0.31) % 1) * 218,
            -16 + 470 * z * z * 0.6 + 470 * z * 0.4,
            15 + 5 * p.z,
            0.3 * Math.sin(p.f),
            Math.cos(t * 5 + p.f),
            0.95 * c,
            0.5 * Math.max(0, Math.cos(t * 5 + p.f)) ** 12
          )
      }
    }
  }
})
