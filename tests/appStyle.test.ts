import { describe, expect, it } from 'vitest'
import { contrast } from '../src/shared/ambient'
import {
  ACCENTS, ACCENT_NAMES, CODE_LISTS, DEFAULT_APP_STYLE, PALETTES, PALETTE_NAMES, SCENES, activePalette, activeSkin, applyTheme, applyThemeCode, checkAppStyle, parseAppStyle, parseMyThemes, styleOf, themeCode, token
} from '../src/shared/appStyle'
import { DEFAULT_APPEARANCE, makeTheme } from '../src/renderer/src/theme'
import { cleanFriendPage } from '../src/shared/friendPage'
import { styledBounds } from '../src/main/notify/feed'

const over = (fg: string, bg: string): number => contrast(fg, bg)

describe('personalização da app', () => {
  it('sem personalização, a app fica igual', () => {
    expect(styleOf(DEFAULT_APPEARANCE)).toEqual(DEFAULT_APP_STYLE)
    expect(makeTheme({ ...DEFAULT_APPEARANCE, custom: DEFAULT_APP_STYLE })).toEqual(makeTheme(DEFAULT_APPEARANCE))
  })

  it('cada tema com cada cor lê-se: texto, texto secundário, acento e botões', () => {
    for (const p of PALETTE_NAMES) {
      for (const mode of ['escuro', 'claro'] as const) {
        for (const a of ACCENT_NAMES) {
          const base = applyTheme({ ...DEFAULT_APPEARANCE, mode }, p.key)
          const t = makeTheme({ ...base, colors: 'app', custom: { ...styleOf(base), accent: a.key } })
          const id = `${p.key}/${mode}/${a.key}`
          expect(over(t.onAccent, t.accentBtn), `botão ${id}`).toBeGreaterThanOrEqual(4.5)
          for (const bg of [t.bg, t.surface]) {
            expect(over(t.text, bg), `texto ${id}`).toBeGreaterThanOrEqual(7)
            expect(over(t.sub, bg), `secundário ${id}`).toBeGreaterThanOrEqual(4.5)
            expect(over(t.accentText, bg), `acento ${id} em ${bg}`).toBeGreaterThanOrEqual(3.9)
          }
        }
      }
    }
  })

  it('a lua/sol troca o tema pelos tons normais e o tema volta', () => {
    const neon = applyTheme(DEFAULT_APPEARANCE, 'neon')
    expect(makeTheme(neon).bg).toBe(PALETTES.neon.bg)
    expect(activePalette({ ...neon, mode: 'claro' })).toBeNull()
    expect(makeTheme({ ...neon, mode: 'claro' }).dark).toBe(false)
    expect(makeTheme({ ...neon, mode: 'claro' }).accentBtn).toBe(ACCENTS.rosa.light)
  })

  it('o código do tema vai e volta, sem mexer no que não é do tema', () => {
    for (const list of CODE_LISTS) expect(new Set(list.map((o) => token(o.key))).size).toBe(list.length)
    const mine = { ...DEFAULT_APPEARANCE, platformLabels: 'icone' as const, custom: { ...DEFAULT_APP_STYLE, home: ['dia' as const], toast: 'epico' as const } }
    for (const p of PALETTE_NAMES) {
      const theirs = applyTheme(DEFAULT_APPEARANCE, p.key)
      const got = applyThemeCode(mine, ` ${themeCode(theirs).toLowerCase()} `)!
      expect(makeTheme(got)).toEqual(makeTheme(theirs))
      expect(got.custom).toEqual({ ...styleOf(theirs), home: ['dia'], toast: 'epico' })
      expect(got.platformLabels).toBe('icone')
    }
    const claro = { ...DEFAULT_APPEARANCE, mode: 'claro' as const, lightTone: 'pedra' }
    expect(applyThemeCode(DEFAULT_APPEARANCE, themeCode(claro))).toMatchObject({ mode: 'claro', lightTone: 'pedra' })
  })

  it('sem borda o código fica como nas versões anteriores, e um perfil antigo sem bordas continua a servir', () => {
    expect(themeCode(DEFAULT_APPEARANCE).split('-')).toHaveLength(11)
    expect(themeCode(applyTheme(DEFAULT_APPEARANCE, 'metro')).endsWith('-MET')).toBe(true)
    const { border: _, ...old } = DEFAULT_APP_STYLE
    expect(checkAppStyle(old)).toEqual(DEFAULT_APP_STYLE)
    expect(checkAppStyle({ ...DEFAULT_APP_STYLE, border: 'corda' })).toBeNull()
  })

  it('só os temas radicais mandam na disposição, e a lua/sol tira-a', () => {
    const metro = applyTheme(DEFAULT_APPEARANCE, 'metro')
    expect(activeSkin(metro)).toBe('metro')
    expect(activeSkin({ ...metro, mode: 'escuro' })).toBeNull()
    expect(activeSkin(applyTheme(DEFAULT_APPEARANCE, 'neon'))).toBeNull()
    expect(styleOf(applyTheme(metro, 'neon')).border).toBe('nenhuma')
  })

  it('os temas com cenário têm o fundo, a letra e o código que os amigos conseguem ler', () => {
    for (const k of SCENES) {
      const a = applyTheme(DEFAULT_APPEARANCE, k)
      expect(activeSkin(a)).toBe(k)
      expect(styleOf(a)).toMatchObject({ palette: k, backdrop: k, font: k })
      expect(cleanFriendPage({ theme: themeCode(a) })?.theme).toBe(themeCode(a))
    }
  })

  it('os meus temas: limpa nomes, tira repetidos e códigos que não existem', () => {
    const code = themeCode(applyTheme(DEFAULT_APPEARANCE, 'eclipse'))
    expect(parseMyThemes([{ name: '  A   b ', code: code.toLowerCase() }, { name: 'A b', code }, { name: 'x', code: 'OUROX-NADA' }, { name: ' ', code }, null], DEFAULT_APPEARANCE)).toEqual([{ name: 'A b', code }])
    expect(parseMyThemes(Array.from({ length: 40 }, (_, i) => ({ name: `t${i}`, code })), DEFAULT_APPEARANCE)).toHaveLength(24)
    expect(parseMyThemes('nada', DEFAULT_APPEARANCE)).toEqual([])
  })

  it('códigos estragados são recusados inteiros', () => {
    const code = themeCode(applyTheme(DEFAULT_APPEARANCE, 'neon'))
    for (const bad of ['', 'OUROX', code.slice(0, -4), code.replace('NEO', 'XXX'), `${code}-ABC`, code.replace('OUROX', 'GAMBIT')]) expect(applyThemeCode(DEFAULT_APPEARANCE, bad)).toBeNull()
  })

  it('lê o guardado com tolerância e valida o que vem da janela', () => {
    expect(parseAppStyle({ palette: 'neon', font: 'nada', home: ['dia', 'dia', 'x'] })).toEqual({ ...DEFAULT_APP_STYLE, palette: 'neon', home: ['dia'] })
    expect(checkAppStyle({ ...DEFAULT_APP_STYLE, menu: 'baixo' })?.menu).toBe('baixo')
    expect(checkAppStyle({ ...DEFAULT_APP_STYLE, menu: 'cima' })).toBeNull()
    expect(checkAppStyle(null)).toBeNull()
  })

  it('janela de cada estilo de aviso', () => {
    const work = { x: 0, y: 0, width: 1920, height: 1040 }
    expect(styledBounds('ilha', 'inferior-direito', work)).toEqual({ x: 1504, y: 928, width: 400, height: 96 })
    expect(styledBounds('epico', 'superior-esquerdo', work)).toMatchObject({ x: 0, width: 1920 })
    expect(styledBounds('minimo', 'inferior-direito', work).x).toBe(1600)
    expect(styledBounds('minimo', 'superior-esquerdo', work).x).toBe(0)
  })
})
