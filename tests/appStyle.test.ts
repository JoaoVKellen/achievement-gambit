import { describe, expect, it } from 'vitest'
import { contrast } from '../src/shared/ambient'
import {
  ACCENTS, ACCENT_NAMES, CODE_LISTS, CONSOLES, DEFAULT_APP_STYLE, OPTIONS, PALETTES, PALETTE_NAMES, SCENES, WALLPAPERS, activePalette, activeSkin, applyTheme, applyThemeCode, checkAppStyle, isOwnTheme, optsOf, skinTint, parseAppStyle, parseMyThemes, styleOf, themeCode, toastLook, token, upgradeAppearance
} from '../src/shared/appStyle'
import { DEFAULT_APPEARANCE, makeTheme } from '../src/renderer/src/theme'
import { cleanFriendPage } from '../src/shared/friendPage'
import { styledBounds } from '../src/main/notify/feed'

const over = (fg: string, bg: string): number => contrast(fg, bg)
/** matiz (0 a 360) e saturação (0 a 1) de uma cor #RRGGBB */
const hsl = (hex: string): { h: number; s: number } => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b), l = max - d / 2
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s: d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)) }
}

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
            // no Fanzine o acento só aparece nos painéis: por cima da cor o texto é branco (temas/papel.ts)
            if (p.key !== 'fanzine' || bg === t.surface) expect(over(t.accentText, bg), `acento ${id} em ${bg}`).toBeGreaterThanOrEqual(3.9)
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
    const pink = { ...neon, mode: 'claro' as const, custom: { ...styleOf(neon), accent: 'rosa' as const } }
    expect(makeTheme(pink).accentBtn).toBe(ACCENTS.rosa.light)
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
    expect(themeCode(applyTheme(DEFAULT_APPEARANCE, 'tarot')).endsWith('-TAR')).toBe(true)
    const { border: _, ...old } = DEFAULT_APP_STYLE
    expect(checkAppStyle(old)).toEqual(DEFAULT_APP_STYLE)
    expect(checkAppStyle({ ...DEFAULT_APP_STYLE, border: 'corda' })).toBeNull()
  })

  it('só os temas com disposição própria mandam nela, e a lua/sol tira-a', () => {
    const bd = applyTheme(DEFAULT_APPEARANCE, 'bd')
    expect(activeSkin(bd)).toBe('bd')
    expect(activeSkin({ ...bd, mode: 'escuro' })).toBeNull()
    for (const k of ['sempre', 'cartucho', 'abismo'] as const) expect(activeSkin(applyTheme(DEFAULT_APPEARANCE, k))).toBeNull()
    expect(styleOf(applyTheme(applyTheme(DEFAULT_APPEARANCE, 'tarot'), 'sempre')).border).toBe('nenhuma')
  })

  it('os temas com cenário têm o fundo, a letra e o código que os amigos conseguem ler', () => {
    for (const k of SCENES) {
      const a = applyTheme(DEFAULT_APPEARANCE, k)
      expect(activeSkin(a)).toBe(k)
      expect(styleOf(a)).toMatchObject({ palette: k, backdrop: k, font: k })
      expect(cleanFriendPage({ theme: themeCode(a) })?.theme).toBe(themeCode(a))
    }
  })

  it('os temas de consola mandam na disposição, trazem o seu aviso e o código deles lê-se', () => {
    for (const k of CONSOLES) {
      const a = applyTheme(DEFAULT_APPEARANCE, k)
      expect(activeSkin(a)).toBe(k)
      expect(styleOf(a)).toMatchObject({ palette: k, font: k, toast: 'tema', border: 'nenhuma' })
      expect(toastLook(a).style).toBe(k)
      expect(cleanFriendPage({ theme: themeCode(a) })?.theme).toBe(themeCode(a))
      // ao sair do tema, o aviso volta ao de sempre
      expect(styleOf(applyTheme(a, 'neon')).toast).toBe('ilha')
      expect(toastLook({ ...applyTheme(a, 'neon'), custom: { ...styleOf(applyTheme(a, 'neon')), toast: 'tema' } }).style).toBe('ilha')
    }
  })

  it('um aviso escolhido à mão fica, com qualquer tema', () => {
    const epic = { ...DEFAULT_APPEARANCE, custom: { ...DEFAULT_APP_STYLE, toast: 'epico' as const } }
    expect(styleOf(applyTheme(epic, 'torres')).toast).toBe('epico')
    expect(styleOf(applyThemeCode(epic, themeCode(applyTheme(DEFAULT_APPEARANCE, 'onda')))!).toast).toBe('epico')
    expect(styleOf(applyThemeCode(DEFAULT_APPEARANCE, themeCode(applyTheme(DEFAULT_APPEARANCE, 'onda')))!).toast).toBe('tema')
  })

  it('o Encaixe tem claro e escuro: a lua/sol troca as cores e o tema fica', () => {
    for (const mode of ['claro', 'escuro'] as const) {
      const a = applyTheme({ ...DEFAULT_APPEARANCE, mode }, 'encaixe')
      expect(a.mode).toBe(mode)
      expect(activeSkin(a)).toBe('encaixe')
      expect(makeTheme(a).dark).toBe(mode === 'escuro')
      const got = applyThemeCode({ ...DEFAULT_APPEARANCE, mode: mode === 'claro' ? 'escuro' : 'claro' }, themeCode(a))!
      expect(got.mode).toBe(mode)
      expect(makeTheme(got)).toEqual(makeTheme(a))
    }
    expect(activeSkin({ ...applyTheme(DEFAULT_APPEARANCE, 'torres'), mode: 'claro' })).toBeNull()
  })

  it('a cor viva do tema segue a opção "Cor" e vai com o aviso; fora das consolas não há', () => {
    const a = applyTheme(DEFAULT_APPEARANCE, 'torres')
    expect(skinTint(a)).toBe('#3F7BFF')
    expect(toastLook(a).color).toBe('#3F7BFF')
    const red = { ...a, custom: { ...styleOf(a), opts: ['rubro'] } }
    expect(skinTint(red)).toBe('#FF3F52')
    expect(toastLook(red).color).toBe('#FF3F52')
    expect(toastLook({ ...red, custom: { ...styleOf(red), toast: 'ilha' } }).color).toBe(ACCENTS.ouro.dark)
    expect(skinTint(applyTheme(DEFAULT_APPEARANCE, 'neon'))).toBeNull()
  })

  it('o arranque do tema vem ligado, também num aparelho com uma versão anterior', () => {
    const { boot: _, ...old } = DEFAULT_APP_STYLE
    expect(checkAppStyle(old)?.boot).toBe(true)
    expect(parseAppStyle({ boot: false }).boot).toBe(false)
    expect(parseAppStyle({ boot: 'x' }).boot).toBe(true)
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
    expect(parseAppStyle({ palette: 'neon', font: 'nada', home: ['dia', 'dia', 'x'] })).toEqual({ ...DEFAULT_APP_STYLE, palette: 'neon', home: ['dia'], opts: optsOf({ palette: 'neon', opts: [] }) })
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
    for (const k of CONSOLES) expect(styledBounds(k, 'inferior-direito', work)).toEqual({ x: 1920 - 460 - 16, y: 1040 - 128 - 16, width: 460, height: 128 })
  })
})

describe('os temas que saíram na 0.33', () => {
  const saved = (palette: string, more: object = {}): object => ({ ...DEFAULT_APP_STYLE, palette, accent: 'azul', backdrop: palette, font: palette, menu: palette, border: palette, home: ['dia'], toast: 'epico', ...more })

  it('quem tinha um passa para o Ourox e não perde o resto', () => {
    for (const k of ['azulejo', 'metro', 'cripta', 'vitral', 'horizonte', 'canais']) {
      const raw = saved(k)
      const was = { ...DEFAULT_APPEARANCE, colors: 'app' as const, look: 'solido' as const, layout: 'continuo' as const, custom: parseAppStyle(raw) }
      const next = upgradeAppearance(was, raw)!
      expect(next, k).toMatchObject({ colors: 'jogo', look: 'vidro', layout: 'continuo', mode: 'escuro' })
      expect(next.custom, k).toEqual({ ...DEFAULT_APP_STYLE, home: ['dia'], toast: 'epico' })
    }
  })

  it('"Ourox" era o "De sempre" em tom dourado: junta-se sem perder a cor', () => {
    const raw = { ...DEFAULT_APP_STYLE, palette: 'ourox', corners: 'suaves' }
    expect(upgradeAppearance({ ...DEFAULT_APPEARANCE, custom: parseAppStyle(raw) }, raw)).toMatchObject({ darkTone: 'dourado', custom: { palette: 'sempre' } })
  })

  it('quem não tinha nenhum desses fica como estava', () => {
    expect(upgradeAppearance(DEFAULT_APPEARANCE, null)).toBeNull()
    const neon = applyTheme(DEFAULT_APPEARANCE, 'neon')
    expect(upgradeAppearance(neon, neon.custom)).toBeNull()
  })

  it('os códigos antigos continuam a entrar', () => {
    const old = applyThemeCode(DEFAULT_APPEARANCE, 'OUROX-MET-SEM-LIN-SIN-SUA-MET-SOL-APP-CON-NEV-MET')!
    expect(old).toMatchObject({ mode: 'claro', layout: 'continuo', colors: 'jogo', look: 'vidro' })
    expect(styleOf(old)).toEqual(DEFAULT_APP_STYLE)
    // uma mistura com peças de um tema que saiu fica com as do Ourox nesse sítio
    expect(styleOf(applyThemeCode(DEFAULT_APPEARANCE, 'OUROX-NEO-ROS-VIT-TEC-RET-LAP-SOL-APP-BLO-GRA-HOR')!)).toMatchObject({ palette: 'neon', backdrop: 'nenhum', font: 'tecnica', menu: 'lado', border: 'nenhuma' })
    expect(applyThemeCode(DEFAULT_APPEARANCE, 'OUROX-OUR-SEM-NEN-ATU-SUA-LAD-VID-JOG-BLO-GRA')).toMatchObject({ darkTone: 'dourado', custom: { palette: 'sempre' } })
  })
})

describe('opções de cada tema e fundos', () => {
  const neon = applyTheme(DEFAULT_APPEARANCE, 'neon')

  it('cada opção de cada tema vai no código, volta e o servidor aceita-a', () => {
    for (const [k, list] of Object.entries(OPTIONS)) {
      // os temas de uma conta só não se partilham (temaProprio.test.ts)
      if (isOwnTheme(k)) continue
      const base = applyTheme(DEFAULT_APPEARANCE, k as never)
      expect(themeCode(base).split('-').at(-1), k).not.toMatch(/^\d/)
      list!.forEach((o, i) => o.options.slice(1).forEach((c) => {
        const opts = optsOf(styleOf(base)).map((x, n) => (n === i ? c.key : x))
        const a = { ...base, custom: { ...styleOf(base), opts } }
        expect(optsOf(styleOf(applyThemeCode(DEFAULT_APPEARANCE, themeCode(a))!)), `${k}: ${c.key}`).toEqual(opts)
        expect(cleanFriendPage({ theme: themeCode(a) })?.theme).toBe(themeCode(a))
        // uma aparência guardada ou vinda da janela também as mantém
        expect(checkAppStyle(a.custom)?.opts).toEqual(opts)
        expect(makeTheme(a).dark).toBe(makeTheme(base).dark)
      }))
    }
  })

  it('as opções são do tema: outro tema começa com as dele, e voltar a carregar no mesmo não as apaga', () => {
    const mine = { ...neon, custom: { ...styleOf(neon), opts: optsOf(styleOf(neon)).map((_, i) => OPTIONS.neon![i].options[1].key) } }
    expect(styleOf(applyTheme(mine, 'neon')).opts).toEqual(styleOf(mine).opts)
    expect(styleOf(applyTheme(mine, 'torres')).opts).toEqual([OPTIONS.torres![0].options[0].key])
    expect(checkAppStyle({ ...styleOf(neon), opts: ['nada'] })?.opts).toEqual(styleOf(neon).opts)
    expect(parseAppStyle({ ...styleOf(neon), opts: ['nada'] }).opts).toEqual(styleOf(neon).opts)
  })

  it('cada cor de cada tema lê-se', () => {
    for (const [k, list] of Object.entries(OPTIONS)) {
      list!.forEach((o, i) => o.options.forEach((c) => {
        for (const mode of ['escuro', 'claro'] as const) {
          const base = applyTheme({ ...DEFAULT_APPEARANCE, mode }, k as never)
          const t = makeTheme({ ...base, custom: { ...styleOf(base), opts: optsOf(styleOf(base)).map((x, n) => (n === i ? c.key : x)) } })
          const id = `${k}/${mode}/${c.key}`
          expect(over(t.onAccent, t.accentBtn), `botão ${id}`).toBeGreaterThanOrEqual(4.5)
          for (const bg of [t.bg, t.surface]) {
            expect(over(t.text, bg), `texto ${id}`).toBeGreaterThanOrEqual(7)
            expect(over(t.sub, bg), `secundário ${id}`).toBeGreaterThanOrEqual(4.5)
            if (k !== 'fanzine' || bg === t.surface) expect(over(t.accentText, bg), `acento ${id}`).toBeGreaterThanOrEqual(3.9)
          }
        }
      }))
    }
  })

  it('as cores da BD não se confundem, e o texto lê-se mesmo em cima da parede', () => {
    const base = applyTheme(DEFAULT_APPEARANCE, 'bd')
    const walls = OPTIONS.bd![0].options.map((c) => {
      const t = makeTheme({ ...base, custom: { ...styleOf(base), opts: optsOf(styleOf(base)).map((x, n) => (n === 0 ? c.key : x)) } })
      expect(over(t.text, t.wall), `texto na parede ${c.key}`).toBeGreaterThanOrEqual(4.5)
      expect(over(t.sub, t.wall), `secundário na parede ${c.key}`).toBeGreaterThanOrEqual(4.5)
      return { key: c.key, ...hsl(t.wall) }
    })
    expect(walls.find((w) => w.key === 'vermelho')!.h).toBeLessThan(6)
    const strong = walls.filter((w) => w.key !== 'manga')
    for (const a of strong) for (const b of strong) {
      if (a === b) continue
      const d = Math.abs(a.h - b.h)
      expect(Math.min(d, 360 - d), `${a.key} e ${b.key}`).toBeGreaterThan(25)
      expect(a.s, a.key).toBeGreaterThan(0.75)
    }
  })

  it('um fundo HD vai no código com o véu e o desfoque', () => {
    for (const w of WALLPAPERS) {
      const a = { ...neon, custom: { ...styleOf(neon), backdrop: w.key, dim: 'muito' as const, soft: 'leve' as const } }
      expect(styleOf(applyThemeCode(DEFAULT_APPEARANCE, themeCode(a))!)).toMatchObject({ backdrop: w.key, dim: 'muito', soft: 'leve' })
      expect(cleanFriendPage({ theme: themeCode(a) })?.theme).toBe(themeCode(a))
    }
  })

  it('a fotografia nunca sai no código que os amigos recebem, nem a cor tirada dela', () => {
    for (const p of PALETTE_NAMES) {
      const base = applyTheme(DEFAULT_APPEARANCE, p.key)
      const a = { ...base, colors: 'fundo' as const, custom: { ...styleOf(base), backdrop: 'foto' as const, dim: 'pouco' as const } }
      const code = themeCode(a)
      expect(code, p.key).not.toContain('FOT')
      expect(code.split('-')[8], p.key).not.toBe('FUN')
      expect(styleOf(applyThemeCode(DEFAULT_APPEARANCE, code)!).backdrop).toBe(styleOf(base).backdrop)
      // em "os meus temas", que só servem para o próprio, fica
      const own = themeCode(a, true)
      expect(applyThemeCode(DEFAULT_APPEARANCE, own)).toBeNull()
      expect(applyThemeCode(DEFAULT_APPEARANCE, own, true)).toMatchObject({ colors: 'fundo', custom: { backdrop: 'foto', dim: 'pouco' } })
    }
  })
})
