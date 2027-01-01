import { useEffect, useRef } from 'react'
import type { PetEvent } from '../../../shared/pet/events'
import type { PetId } from '../../../shared/pet/settings'
import { api } from '../data'
import { loadSheet } from './art'
import { drawPet } from './draw'

export type PetPage = 'pet' | 'efeitos'
export function petPage(search: string): PetPage | null {
  const p = new URLSearchParams(search).get('pet')
  return p === 'pet' || p === 'efeitos' ? p : null
}

/** Ajusta a tela ao tamanho da janela e devolve-a limpa, em pontos do ecrã. */
function prepare(c: HTMLCanvasElement, reads = false): CanvasRenderingContext2D | null {
  const r = window.devicePixelRatio || 1, w = Math.round(window.innerWidth * r), h = Math.round(window.innerHeight * r)
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
  const g = c.getContext('2d', { willReadFrequently: reads })
  g?.setTransform(r, 0, 0, r, 0, 0)
  g?.clearRect(0, 0, window.innerWidth, window.innerHeight)
  return g
}
const FILL = { position: 'fixed', inset: 0, width: '100vw', height: '100vh', display: 'block' } as const

/** A janela do pet: só desenha o que a app manda, e diz quando o rato está mesmo em cima do boneco. */
export function PetView(): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let sheet: { id: PetId; img: HTMLImageElement } | null = null
    let wanted: PetId | null = null
    let over = false
    return api().onPetEvent((e) => {
      if (e.k !== 'quadro' || !ref.current) return
      if (e.frame.pet !== wanted) {
        const id = (wanted = e.frame.pet)
        loadSheet(id).then((img) => { if (wanted === id) sheet = { id, img } }).catch(() => { if (wanted === id) wanted = null })
      }
      const g = prepare(ref.current, true)
      if (!g || !sheet) return
      drawPet(g, sheet.img, e.frame, e.ox, e.oy)
      const r = window.devicePixelRatio || 1
      const now = !!e.cursor && g.getImageData(Math.floor(e.cursor.x * r), Math.floor(e.cursor.y * r), 1, 1).data[3] > 60
      // só muda quando o rato entra ou sai do desenho
      if (now !== over || (e.cursor === null && over)) { over = now; void api().petOver(now).catch(() => undefined) }
    })
  }, [])
  const tell = (k: 'agarrar' | 'largar' | 'menu'): void => { void api().petPointer(k).catch(() => undefined) }
  return (
    <canvas
      ref={ref} aria-label="Pet" style={{ ...FILL, cursor: 'grab', touchAction: 'none' }}
      onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture?.(e.pointerId); tell('agarrar') }}
      onPointerUp={(e) => { if (e.button === 0) tell('largar') }}
      onPointerCancel={() => tell('largar')}
      onContextMenu={(e) => { e.preventDefault(); tell('menu') }}
    />
  )
}

type Ice = Extract<PetEvent, { k: 'gelo' }>
type Suck = Extract<PetEvent, { k: 'aspirar' }>
interface Shard { x: number; y: number; vx: number; vy: number; s: number }

/** O gelo por cima de uma janela e a imagem da janela aspirada a encolher até à boca. */
export function PetEffects(): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let ice: Ice | null = null, flakes: { x: number; y: number; tx: number; ty: number; t: number; s: number }[] = []
    let raf = 0
    const clear = (): void => { cancelAnimationFrame(raf); ice = null; flakes = []; if (ref.current) prepare(ref.current) }

    const paintIce = (g: CanvasRenderingContext2D, r: Ice['rect'], level: number): void => {
      g.save()
      g.globalAlpha = level
      g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 8); g.clip()
      const bg = g.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h)
      bg.addColorStop(0, 'rgba(226,247,255,.86)'); bg.addColorStop(0.5, 'rgba(150,214,240,.62)'); bg.addColorStop(1, 'rgba(214,242,255,.84)')
      g.fillStyle = bg; g.fillRect(r.x, r.y, r.w, r.h)
      // facetas sempre nos mesmos sítios, para o gelo não tremer
      let n = 11
      const rnd = (): number => { n = (n * 16807) % 2147483647; return n / 2147483647 }
      for (let i = 0; i < 16; i++) {
        const x = r.x + rnd() * r.w, y = r.y + rnd() * r.h, a = rnd() * 6.3, l = (0.12 + rnd() * 0.3) * Math.max(r.w, r.h)
        g.fillStyle = `rgba(255,255,255,${0.05 + rnd() * 0.13})`
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineTo(x + Math.cos(a + 0.6) * l * 0.8, y + Math.sin(a + 0.6) * l * 0.8); g.fill()
      }
      g.lineWidth = 14; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 8); g.stroke()
      g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke()
      g.restore()
    }

    const suck = (e: Suck): void => {
      const run = (img: HTMLImageElement | null): void => {
        const t0 = performance.now()
        const step = (now: number): void => {
          if (!ref.current) return
          const k = Math.min(1, (now - t0) / e.ms), s = k * k * (3 - 2 * k), g = prepare(ref.current)
          if (!g || k >= 1) return
          const { x, y, w, h } = e.rect, cx = x + w / 2 + (e.mouth.x - x - w / 2) * s, cy = y + h / 2 + (e.mouth.y - y - h / 2) * s
          g.translate(cx, cy); g.rotate((e.dir * s * 38 * Math.PI) / 180)
          g.scale(Math.max(0.02, 1 - s * 0.97), Math.max(0.02, 1 - Math.min(1, s * 1.12) * 0.97))
          if (img) g.drawImage(img, -w / 2, -h / 2, w, h)
          else { g.fillStyle = 'rgba(210,214,226,.9)'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 8); g.fill() }
          raf = requestAnimationFrame(step)
        }
        raf = requestAnimationFrame(step)
      }
      if (!e.image) return run(null)
      const img = new Image()
      img.src = e.image
      img.decode().then(() => run(img)).catch(() => run(null))
    }

    const breakIce = (melt: boolean): void => {
      const from = ice
      if (!from) return clear()
      ice = null
      const { x, y, w, h } = from.rect
      const shards: Shard[] = melt ? [] : Array.from({ length: 34 }, () => ({ x: x + Math.random() * w, y: y + Math.random() * h, vx: (Math.random() - 0.5) * 380, vy: Math.random() * -280, s: 8 + Math.random() * 22 }))
      const t0 = performance.now()
      let last = t0
      const step = (now: number): void => {
        const k = (now - t0) / 650, dt = (now - last) / 1000, g = ref.current && prepare(ref.current)
        last = now
        if (!g || k >= 1) return
        if (melt) paintIce(g, from.rect, from.level * (1 - k))
        g.fillStyle = '#dff5ff'; g.strokeStyle = '#ffffff'; g.globalAlpha = 1 - k
        for (const p of shards) {
          p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt
          g.beginPath(); g.moveTo(p.x, p.y - p.s); g.lineTo(p.x + p.s * 0.7, p.y); g.lineTo(p.x - p.s * 0.2, p.y + p.s * 0.8); g.closePath(); g.fill(); g.stroke()
        }
        raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }

    const blow = (e: Ice): void => {
      const g = ref.current && prepare(ref.current)
      if (!g) return
      paintIce(g, e.rect, e.level)
      if (!e.mouth) { flakes = []; return }
      for (let i = 0; i < 3; i++) flakes.push({ x: e.mouth.x, y: e.mouth.y, tx: e.rect.x + Math.random() * e.rect.w, ty: e.rect.y + Math.random() * e.rect.h, t: 0, s: 2 + Math.random() * 4 })
      flakes = flakes.filter((f) => (f.t += 0.055) < 1)
      g.fillStyle = '#f2fcff'
      for (const f of flakes) { g.globalAlpha = Math.min(1, (1 - f.t) * 3); g.beginPath(); g.arc(f.x + (f.tx - f.x) * f.t, f.y + (f.ty - f.y) * f.t, f.s * (0.6 + f.t), 0, 6.3); g.fill() }
    }
    // a janela muda de tamanho quando o gelo fica inteiro, e a tela limpa-se
    const resized = (): void => { if (ice) blow(ice) }
    window.addEventListener('resize', resized)
    const off = api().onPetEvent((e) => {
      if (e.k === 'quadro') return
      cancelAnimationFrame(raf)
      if (e.k === 'gelo') { ice = e; blow(e) } else if (e.k === 'partir') breakIce(e.melt)
      else { clear(); if (e.k === 'aspirar') suck(e) }
    })
    return () => { off(); clear(); window.removeEventListener('resize', resized) }
  }, [])
  return <canvas ref={ref} aria-hidden style={{ ...FILL, cursor: 'pointer' }} onPointerDown={() => void api().petPointer('gelo').catch(() => undefined)} />
}
