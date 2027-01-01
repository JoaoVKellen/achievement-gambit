import { describe, expect, it } from 'vitest'
import { contrast } from '../src/shared/ambient'
import { CODE_LISTS, OPTIONS, PALETTE_NAMES, activeSkin, applyTheme, applyThemeCode, flipLight, litAppearance, optsOf, riverLight, styleOf, themeCode, toastLook, parseAppStyle } from '../src/shared/appStyle'
import { DEFAULT_APPEARANCE, makeTheme } from '../src/renderer/src/theme'

const urso = applyTheme(DEFAULT_APPEARANCE, 'urso')
const withOpts = (...opts: string[]): typeof urso => ({ ...urso, custom: { ...styleOf(urso), opts } })

describe('um tema de uma conta só', () => {
  it('não está na lista de todos', () => {
    expect(PALETTE_NAMES.map((p) => p.key)).not.toContain('urso')
  })

  it('o código para os outros é o do Ourox, e o dele não entra noutra app', () => {
    const shared = themeCode(urso)
    expect(activeSkin(applyThemeCode(DEFAULT_APPEARANCE, shared)!)).toBeNull()
    expect(shared).toBe(themeCode(applyTheme(urso, 'sempre')))
    expect(applyThemeCode(DEFAULT_APPEARANCE, themeCode(urso, true))).toBeNull()
  })

  it('guardado, volta com as opções todas', () => {
    const first = optsOf(styleOf(urso))
    OPTIONS.urso!.forEach((o, i) => o.options.forEach((c) => {
      const opts = first.map((x, n) => (n === i ? c.key : x))
      expect(optsOf(styleOf(applyThemeCode(DEFAULT_APPEARANCE, themeCode(withOpts(...opts), true), true)!))).toEqual(opts)
    }))
    const mine = withOpts('placas', 'neon', 'noite', 'nao')
    expect(parseAppStyle(JSON.parse(JSON.stringify(mine.custom)))).toEqual(styleOf(mine))
    expect(CODE_LISTS[0].map((o) => o.key)).toContain('urso')
  })

  it('a luz segue a hora do PC e leva consigo o claro e o escuro', () => {
    expect([6, 7, 10, 11, 16, 17, 19, 20, 23, 0].map((h) => riverLight('pc', h))).toEqual(['noite', 'manha', 'manha', 'tarde', 'tarde', 'por', 'por', 'noite', 'noite', 'noite'])
    expect(litAppearance(urso, 12).mode).toBe('claro')
    expect(litAppearance(urso, 22).mode).toBe('escuro')
    expect(litAppearance(withOpts('icones', 'mel', 'noite', 'sim'), 12).mode).toBe('escuro')
    // nos outros temas não mexe
    const neon = applyTheme(DEFAULT_APPEARANCE, 'neon')
    expect(litAppearance(neon, 12)).toBe(neon)
  })

  it('a lua/sol passa o rio para a noite ou para a tarde e fica no tema', () => {
    const night = flipLight(urso, 12)
    expect(optsOf(styleOf(night))[2]).toBe('noite')
    expect(litAppearance(night, 12).mode).toBe('escuro')
    expect(activeSkin(litAppearance(night, 12))).toBe('urso')
    expect(optsOf(styleOf(flipLight(night, 12)))[2]).toBe('tarde')
  })

  it('lê-se de dia e de noite, e traz o seu aviso', () => {
    for (const hour of [12, 22]) {
      const t = makeTheme(litAppearance(urso, hour))
      expect(contrast(t.onAccent, t.accentBtn)).toBeGreaterThanOrEqual(4.5)
      for (const bg of [t.bg, t.surface]) {
        expect(contrast(t.text, bg)).toBeGreaterThanOrEqual(7)
        expect(contrast(t.sub, bg)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(t.accentText, bg)).toBeGreaterThanOrEqual(3.9)
      }
    }
    expect(toastLook(litAppearance(urso, 12)).style).toBe('urso')
    expect(OPTIONS.urso).toHaveLength(4)
  })
})
