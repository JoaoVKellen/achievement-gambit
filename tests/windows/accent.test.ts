import { describe, expect, it } from 'vitest'
import { contrast } from '../../src/shared/ambient'
import { DEFAULT_APPEARANCE, makeTheme } from '../../src/renderer/src/theme'
import { DARK_TONES, LIGHT_TONES } from '../../src/shared/tones'

const COLORS = ['#000000', '#FFFFFF', '#0078D4', '#FFB900', '#7A7574', '#E81123', '#00CC6A', '#808080']

describe('cor de destaque do Windows', () => {
  it('os botões ficam com a cor do Windows', () => {
    expect(makeTheme({ ...DEFAULT_APPEARANCE, windowsAccent: '#0078D4' }, { accentDark: '#FF0000', accentLight: '#FF0000', button: '#FF0000', hue: 0 }).accentBtn).toBe('#0078D4')
  })
  it('lê-se em qualquer tom, seja qual for a cor', () => {
    const looks = [...DARK_TONES.map((t) => ({ mode: 'escuro' as const, darkTone: t.key })), ...LIGHT_TONES.map((t) => ({ mode: 'claro' as const, lightTone: t.key }))]
    for (const l of looks) for (const c of COLORS) {
      const t = makeTheme({ ...DEFAULT_APPEARANCE, ...l, windowsAccent: c })
      expect(contrast(t.accentText, t.bg), `${c} em ${JSON.stringify(l)}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.onAccent, t.accentBtn), c).toBeGreaterThanOrEqual(4.3)
      expect(contrast(t.accentBtn, t.bg), `botão ${c} em ${JSON.stringify(l)}`).toBeGreaterThanOrEqual(1.5)
    }
  })
})
