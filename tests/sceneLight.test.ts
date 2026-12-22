import { describe, expect, it } from 'vitest'
import { luminance } from '../src/shared/ambient'
import { colorAround, glassAlpha, glassLook, sceneUsable, sceneIsLight, type SceneLight } from '../src/shared/sceneLight'

const flat = (c: number[], w = 32, h = 18): SceneLight => ({ width: w, height: h, rgb: Array.from({ length: w * h }, () => c).flat() })
const lumRgb = (c: number[]): number => luminance('#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''))
const ratio = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

describe('luz do jogo', () => {
  it('recusa leituras vazias, incompletas ou pretas', () => {
    expect(sceneUsable({ width: 1, height: 1, rgb: [30, 20, 10] })).toBe(true)
    expect(sceneUsable({ width: 2, height: 1, rgb: [0, 0, 0, 1, 1, 1] })).toBe(false)
    expect(sceneUsable({ width: 0, height: 0, rgb: [] })).toBe(false)
    expect(sceneUsable({ width: 1, height: 1, rgb: [90, 90] })).toBe(false)
    expect(sceneUsable(null)).toBe(false)
  })

  it('a cor vem da volta do widget, sem contar o que os widgets tapam', () => {
    const s = flat([200, 40, 40])
    // o próprio overlay, a branco, no meio da miniatura
    for (let y = 6; y < 12; y++) for (let x = 8; x < 24; x++) s.rgb.splice((y * 32 + x) * 3, 3, 255, 255, 255)
    const r = { x: 8 / 32, y: 6 / 18, w: 16 / 32, h: 6 / 18 }
    expect(colorAround(s, r, [r])).toEqual([200, 40, 40])
    // tudo tapado: usa o que houver, sem rebentar
    expect(colorAround(s, r, [{ x: 0, y: 0, w: 1, h: 1 }])).toHaveLength(3)
  })

  it('claro ou escuro com folga, para não piscar', () => {
    const mid = flat([167, 167, 167]) // luminância ~0,39
    expect(sceneIsLight(flat([250, 250, 250]), [], null)).toBe(true)
    expect(sceneIsLight(flat([20, 20, 30]), [], null)).toBe(false)
    expect(sceneIsLight(mid, [], true)).toBe(true)
    expect(sceneIsLight(mid, [], false)).toBe(false)
  })

  it('o texto cumpre 4,5:1 sobre branco e sobre preto, com a opacidade de origem', () => {
    const backs = [[0, 0, 0], [255, 255, 255], [128, 128, 128], [255, 210, 122]]
    const around: [number, number, number][] = [[10, 40, 30], [220, 235, 250], [220, 80, 30], [128, 128, 128]]
    for (const light of [true, false]) for (const opacity of [70, 85, 100]) for (const a of around) for (const accent of ['#8CA9FF', '#1D6B4F', '#FFD27A', '#ED4245']) {
      const g = glassLook(a, accent, light, opacity)
      const [r, gg, b, alpha] = g.glass.match(/[\d.]+/g)!.map(Number)
      for (const back of backs) {
        const l = lumRgb([r, gg, b].map((v, i) => v * alpha + back[i] * (1 - alpha)))
        for (const text of [g.ink, g.sub, g.accent]) expect(ratio(luminance(text), l)).toBeGreaterThanOrEqual(4.5)
      }
      expect(ratio(luminance(g.onAccent), luminance(g.accent))).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('a opacidade escolhida fica no vidro', () => {
    expect(glassAlpha(100)).toBeCloseTo(0.84)
    expect(glassAlpha(70)).toBeCloseTo(0.7)
    expect(glassAlpha(30)).toBeCloseTo(0.3)
  })
})
