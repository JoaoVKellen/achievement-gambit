import type { Draw } from '../../cenas/LiveCanvas'

export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
/** a cor de cada mês: a clara, em baixo, e a escura, em cima */
export const TINTS: readonly (readonly [string, string])[] = [
  ['#c9ccd1', '#7f848c'], ['#d9cf86', '#8f8436'], ['#a9d64e', '#56851a'], ['#f0a5bd', '#b04f72'], ['#3f9a55', '#0f4a22'], ['#b9a2e0', '#6a4fa3'],
  ['#59c6c4', '#146f78'], ['#5aaed5', '#3a3088'], ['#9a57c4', '#471a70'], ['#e8b23a', '#96610a'], ['#a5764a', '#4d2c12'], ['#e0413a', '#7d0c10']
]
type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb

/** à noite o fundo fica um pouco mais escuro */
export function daylight(now: Date): number {
  const h = now.getHours() + now.getMinutes() / 60
  return 0.8 + 0.2 * Math.max(0, Math.sin(((h - 6) / 12) * Math.PI))
}

/** altura, balanço, velocidade, fase, força e queda de cada faixa */
const BANDS = [[84, 13, 0.13, 0.4, 0.17, 60], [92, 15, -0.11, 2.9, 0.15, 70], [198, 20, 0.1, 1.6, 0.16, 56], [237, 3.5, -0.14, 4.1, 0.13, 34]] as const
const STEP = 6

/** Fundo: um degradê da cor do mês e quatro faixas compridas, de crista clara, que se desfazem para baixo. Mudar de cor é suave. */
export function wave(tint: () => number): Draw {
  let light = rgb(TINTS[tint()][0])
  let dark = rgb(TINTS[tint()][1])
  return (c, w, h, t) => {
    const to = TINTS[tint()].map(rgb)
    light = light.map((v, i) => v + (to[0][i] - v) * 0.12) as Rgb
    dark = dark.map((v, i) => v + (to[1][i] - v) * 0.12) as Rgb
    const day = daylight(new Date())
    const mix = (p: number, f = 1): string => `rgb(${dark.map((v, i) => Math.min(255, Math.round((v + (light[i] - v) * p) * f * day))).join(',')})`
    // desenhado numa folha de 480 de largura; a altura vai de 272 (16:9) para cima
    const k = w / 480
    const tall = h / k
    c.save()
    c.scale(k, k)
    const g = c.createLinearGradient(0, 0, 0.34 * tall, 1.36 * tall)
    g.addColorStop(0, mix(0, 0.62))
    g.addColorStop(0.3, mix(0.28))
    g.addColorStop(0.55, mix(0.6))
    g.addColorStop(1, mix(1, 1.03))
    c.fillStyle = g
    c.fillRect(0, 0, 480, tall)
    for (const [base, sway, speed, phase, alpha, fall] of BANDS) {
      const y = (x: number): number => (base * tall) / 272 + sway * Math.sin((x / 480) * 4.2 + t * speed * 2 + phase) + sway * 0.3 * Math.sin((x / 480) * 7.6 - t * speed * 2.7 + phase * 1.7)
      for (let x = 0; x < 480; x += STEP) {
        const top = y(x + STEP / 2)
        const f = c.createLinearGradient(0, top, 0, top + fall)
        f.addColorStop(0, `rgba(255,255,255,${alpha * 0.85})`)
        f.addColorStop(1, 'rgba(255,255,255,0)')
        c.fillStyle = f
        c.fillRect(x, top, STEP, fall)
      }
      c.beginPath()
      c.moveTo(0, y(0))
      for (let x = 6; x <= 480; x += 6) c.lineTo(x, y(x))
      for (const [width, force] of [[5, 0.5], [2.4, 0.8], [0.8, 1.1]]) {
        c.lineWidth = width
        c.strokeStyle = `rgba(255,255,255,${alpha * force})`
        c.stroke()
      }
    }
    c.restore()
  }
}

let audio: AudioContext | null = null
/** Sons do menu, feitos na hora: nenhum vem de uma consola. */
export function sound(kind: 'move' | 'ok' | 'back' | 'open'): void {
  try {
    if (typeof AudioContext === 'undefined') return
    const ac = (audio ??= new AudioContext())
    if (ac.state === 'suspended') void ac.resume()
    const note = (freq: number, length: number, volume: number, wait = 0, type: OscillatorType = 'sine'): void => {
      const at = ac.currentTime + wait
      const o = ac.createOscillator()
      const g = ac.createGain()
      o.type = type
      o.frequency.value = freq
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(volume, at + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, at + length)
      o.connect(g).connect(ac.destination)
      o.start(at)
      o.stop(at + length)
    }
    if (kind === 'move') note(1750, 0.045, 0.05, 0, 'triangle')
    else if (kind === 'ok') { note(1320, 0.08, 0.05); note(1980, 0.12, 0.045, 0.04) } else if (kind === 'back') { note(1320, 0.07, 0.045); note(880, 0.1, 0.04, 0.035) } else note(1500, 0.09, 0.04)
  } catch { /* sem saída de som, o menu continua */ }
}
