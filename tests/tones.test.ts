import { describe, expect, it } from 'vitest'
import { DEFAULT_APPEARANCE, makeTheme } from '../src/renderer/src/theme'
import { contrast } from '../src/shared/ambient'
import { DARK_TONES, LIGHT_TONES, type Tone } from '../src/shared/tones'

/** distância entre duas cores em OKLab: abaixo de 0,02 mal se distinguem lado a lado */
function lab(hex: string): number[] {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
const apart = (a: string, b: string): number => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]))

describe('tons do tema Ourox', () => {
  it.each([['escuros', DARK_TONES], ['claros', LIGHT_TONES]] as [string, readonly Tone[]][])('os %s distinguem-se uns dos outros', (_, tones) => {
    for (const a of tones) for (const b of tones) {
      if (a.key < b.key) expect(apart(a.bg, b.bg), `${a.name} e ${b.name}`).toBeGreaterThanOrEqual(0.035)
    }
  })
  it('o texto lê-se em todos', () => {
    const looks = [...DARK_TONES.map((t) => [t, { mode: 'escuro' as const, darkTone: t.key }] as const), ...LIGHT_TONES.map((t) => [t, { mode: 'claro' as const, lightTone: t.key }] as const)]
    for (const [tone, l] of looks) {
      const t = makeTheme({ ...DEFAULT_APPEARANCE, colors: 'app', ...l })
      for (const part of ['bg', 'side', 'surface', 'field'] as const) {
        for (const ink of ['text', 'sub'] as const) expect(contrast(t[ink], tone[part]), `${ink} em ${tone.name}, ${part}`).toBeGreaterThanOrEqual(4.5)
        // as cores aparecem sobretudo nos painéis; fora deles o mínimo é o de texto grande e ícones
        for (const ink of ['accentText', 'goldText', 'green', 'purple', 'warn'] as const) expect(contrast(t[ink], tone[part]), `${ink} em ${tone.name}, ${part}`).toBeGreaterThanOrEqual(part === 'surface' || part === 'field' ? 4.3 : 3)
      }
    }
  })
})
