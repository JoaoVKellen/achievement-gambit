import { describe, expect, it } from 'vitest'
import { contrast } from '../src/shared/ambient'
import {
  ACCENT_SWATCHES, DEFAULT_PROFILE_CUSTOM, accentPalette, checkProfileCustom, cleanOrder, parseProfileCustom, sectionLayout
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
    expect(c.order).toHaveLength(9)
    expect(c.hidden).toEqual(['rara', 'pet'])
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
      { key: 'numeros', span: 6 }, { key: 'destaque', span: 4 }, { key: 'pet', span: 2 }, { key: 'vitrine', span: 6 },
      { key: 'mapa', span: 6 }, { key: 'rara', span: 2 }, { key: 'lojas', span: 4 }, { key: 'atividade', span: 6 }, { key: 'completos', span: 6 }
    ])
    expect(sectionLayout(all, ['pet', 'rara', 'atividade'])).toEqual([
      { key: 'numeros', span: 6 }, { key: 'destaque', span: 6 }, { key: 'vitrine', span: 6 },
      { key: 'mapa', span: 6 }, { key: 'lojas', span: 6 }, { key: 'completos', span: 6 }
    ])
    expect(sectionLayout(['rara', 'lojas', 'destaque', 'numeros', 'pet', 'vitrine', 'mapa', 'atividade', 'completos'], []).slice(0, 3))
      .toEqual([{ key: 'rara', span: 2 }, { key: 'lojas', span: 4 }, { key: 'destaque', span: 6 }])
  })

  it('uma secção nova entra junto da vizinha da ordem original, não no fundo', () => {
    const before = ['numeros', 'destaque', 'rara', 'vitrine', 'mapa', 'lojas', 'atividade', 'completos']
    expect(cleanOrder(before)).toEqual(['numeros', 'destaque', 'pet', 'rara', 'vitrine', 'mapa', 'lojas', 'atividade', 'completos'])
  })
  it('o pet é opcional: só aparece se o ligares, e quem já o tinha começado continua a vê-lo', () => {
    expect(DEFAULT_PROFILE_CUSTOM.hidden).toEqual(['pet'])
    // guardado antes de haver optIn, sem pet começado: fica desligado
    const old = JSON.stringify({ hidden: ['rara'] })
    expect(parseProfileCustom(old).hidden).toEqual(['rara', 'pet'])
    // com o pet já começado: continua ligado, a não ser que já o tivesse escondido
    expect(parseProfileCustom(old, { pet: true }).hidden).toEqual(['rara'])
    expect(parseProfileCustom(JSON.stringify({ hidden: ['pet'] }), { pet: true }).hidden).toEqual(['pet'])
    expect(parseProfileCustom(null, { pet: true }).optIn).toEqual(['pet'])
    // ligar no ecrã (tirar de hidden) fica guardado em optIn, e desligar também
    const on = checkProfileCustom({ ...DEFAULT_PROFILE_CUSTOM, hidden: [] }, 1)
    expect(on.optIn).toEqual(['pet'])
    expect(parseProfileCustom(JSON.stringify(on)).hidden).toEqual([])
    const off = checkProfileCustom({ ...on, hidden: ['pet'] }, 1)
    expect(off.optIn).toEqual([])
    expect(parseProfileCustom(JSON.stringify(off), { pet: true }).hidden).toEqual(['pet'])
  })
})
