import { describe, expect, it } from 'vitest'
import { contrast } from '../src/shared/ambient'
import {
  ACCENT_SWATCHES, DEFAULT_PROFILE_CUSTOM, PROFILE_SECTIONS, accentPalette, checkProfileCustom, cleanOrder, parseProfileCustom, sectionLayout
} from '../src/shared/profileCustom'

describe('perfil à medida', () => {
  it('lê o que está guardado sem falhar e repõe o que não percebe', () => {
    expect(parseProfileCustom(null)).toEqual(DEFAULT_PROFILE_CUSTOM)
    expect(parseProfileCustom('{isto não é json')).toEqual(DEFAULT_PROFILE_CUSTOM)
    const c = parseProfileCustom(JSON.stringify({ accent: 'nada', blur: 500, bannerY: -3, frame: 'x', order: ['mapa', 'mapa', 'zzz'], hidden: ['zzz', 'rara'] }))
    expect(c.accent).toBe('jogo')
    expect(c.blur).toBe(80)
    expect(c.bannerY).toBe(0)
    expect(c.frame).toBe('cor')
    expect(c.order[0]).toBe('mapa')
    expect(c.order).toHaveLength(8)
    expect(c.hidden).toEqual(['rara'])
  })

  it('recusa molduras acima do nível', () => {
    expect(() => checkProfileCustom({ ...DEFAULT_PROFILE_CUSTOM, frame: 'metal' }, 9)).toThrow('nível 10')
    expect(checkProfileCustom({ ...DEFAULT_PROFILE_CUSTOM, frame: 'metal' }, 10).frame).toBe('metal')
    expect(() => checkProfileCustom(null, 10)).toThrow()
  })

  it('todas as cores dão botões com texto branco legível e texto legível no escuro', () => {
    for (const s of [...ACCENT_SWATCHES.map((x) => x.key), '#000000', '#FFFFFF', '#FFFF00', '#12AB34', '#0000FF', '#6000C0', '#FF0000', '#800080', '#0A0A40']) {
      const p = accentPalette(s)!
      expect(contrast(p.button, '#FFFFFF')).toBeGreaterThanOrEqual(4.5)
      expect(contrast(p.accentDark, '#1A1C22')).toBeGreaterThanOrEqual(4.5)
      expect(contrast(p.accentLight, '#E4E7ED')).toBeGreaterThanOrEqual(4.5)
    }
    expect(accentPalette('jogo')).toBeNull()
  })

  it('duas metades seguidas ficam lado a lado; uma sozinha ocupa a linha', () => {
    const all = DEFAULT_PROFILE_CUSTOM.order
    expect(sectionLayout(all, [])).toEqual([
      { key: 'numeros', span: 6 }, { key: 'destaque', span: 6 }, { key: 'vitrine', span: 6 },
      { key: 'mapa', span: 6 }, { key: 'rara', span: 2 }, { key: 'lojas', span: 4 }, { key: 'atividade', span: 6 }, { key: 'completos', span: 6 }
    ])
    expect(sectionLayout(all, ['rara', 'atividade'])).toEqual([
      { key: 'numeros', span: 6 }, { key: 'destaque', span: 6 }, { key: 'vitrine', span: 6 },
      { key: 'mapa', span: 6 }, { key: 'lojas', span: 6 }, { key: 'completos', span: 6 }
    ])
    expect(sectionLayout(['rara', 'lojas', 'destaque', 'numeros', 'vitrine', 'mapa', 'atividade', 'completos'], []).slice(0, 3))
      .toEqual([{ key: 'rara', span: 2 }, { key: 'lojas', span: 4 }, { key: 'destaque', span: 6 }])
  })

  it('uma secção nova entra junto da vizinha da ordem original, não no fundo', () => {
    const before = ['numeros', 'destaque', 'vitrine', 'mapa', 'lojas', 'atividade', 'completos']
    expect(cleanOrder(before)).toEqual(['numeros', 'destaque', 'vitrine', 'mapa', 'rara', 'lojas', 'atividade', 'completos'])
  })
  it('o Companheiro (pet) saiu na 0.19.4: perfis guardados com ele abrem sem erro e sem ele', () => {
    expect(PROFILE_SECTIONS.map((x) => x.key as string)).not.toContain('pet')
    expect(DEFAULT_PROFILE_CUSTOM.hidden).toEqual([])
    const saved = JSON.stringify({
      order: ['pet', 'numeros', 'destaque', 'rara', 'vitrine', 'mapa', 'lojas', 'atividade', 'completos'], hidden: ['pet', 'rara'], optIn: ['pet']
    })
    const c = parseProfileCustom(saved)
    expect(c.order).toEqual(['numeros', 'destaque', 'rara', 'vitrine', 'mapa', 'lojas', 'atividade', 'completos'])
    expect(c.hidden).toEqual(['rara'])
    expect(c.optIn).toEqual([])
    // guardado antes de haver optIn (0.17.0) e o que vem do ecrã também não o trazem de volta
    expect(parseProfileCustom(JSON.stringify({ hidden: ['pet'] })).hidden).toEqual([])
    expect(checkProfileCustom({ ...c, hidden: ['pet', 'rara'] }, 1).hidden).toEqual(['rara'])
  })
})
