import { describe, expect, it } from 'vitest'
import { contrast } from '../src/shared/ambient'
import { ART_FRAMES, CARD_SCENES } from '../src/shared/cosmetics'
import {
  ACCENT_SWATCHES, AVATAR_FRAMES, DEFAULT_PROFILE_CUSTOM, OPT_IN_SECTIONS, PROFILE_SECTIONS, accentPalette, checkProfileCustom, cleanLook, cleanOrder, parseProfileCustom, sectionLayout, shelfOrder, type SectionKey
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
    expect(c.order).toHaveLength(14)
    expect(c.hidden).toEqual(['rara', ...OPT_IN_SECTIONS])
  })

  it('banner da lista de amigos de outra pessoa: só versões de imagem e banners que existem', () => {
    const v = 'a'.repeat(32)
    expect(cleanLook({ plate: 'minha', plateImage: v })).toEqual({ plate: 'minha', scene: 'nenhum', shape: 'circulo', tint: 'original', plateImage: v })
    expect(cleanLook({ plate: 'cena', banner: 'aurora' })).toMatchObject({ banner: 'aurora' })
    expect(cleanLook({ plate: 'minha', plateImage: '../x', banner: 'mau' })).toEqual({ plate: 'minha', scene: 'nenhum', shape: 'circulo', tint: 'original' })
    expect(cleanLook({ plate: 'desconhecido' })).toMatchObject({ plate: 'nenhuma' })
    expect(cleanLook(null)).toBeNull()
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
    expect(sectionLayout(all, [...OPT_IN_SECTIONS])).toEqual([
      { key: 'numeros', span: 6 }, { key: 'destaque', span: 6 }, { key: 'vitrine', span: 6 },
      { key: 'mapa', span: 6 }, { key: 'rara', span: 2 }, { key: 'lojas', span: 4 }, { key: 'atividade', span: 6 }, { key: 'completos', span: 6 }
    ])
    expect(sectionLayout(all, ['rara', 'atividade', ...OPT_IN_SECTIONS])).toEqual([
      { key: 'numeros', span: 6 }, { key: 'destaque', span: 6 }, { key: 'vitrine', span: 6 },
      { key: 'mapa', span: 6 }, { key: 'lojas', span: 6 }, { key: 'completos', span: 6 }
    ])
    expect(sectionLayout(['rara', 'lojas', 'destaque', 'numeros', 'vitrine', 'mapa', 'atividade', 'completos'], []).slice(0, 3))
      .toEqual([{ key: 'rara', span: 2 }, { key: 'lojas', span: 4 }, { key: 'destaque', span: 6 }])
  })

  it('o cartão de jogador é alto: as duas metades vizinhas empilham-se ao lado dele', () => {
    const only = (...keys: SectionKey[]): ReturnType<typeof sectionLayout> => sectionLayout(keys, PROFILE_SECTIONS.map((s) => s.key).filter((k) => !keys.includes(k)))
    expect(only('cartao', 'linha', 'cinco', 'mapa')).toEqual([{ key: 'cartao', span: 3, rows: 2 }, { key: 'linha', span: 3 }, { key: 'cinco', span: 3 }, { key: 'mapa', span: 6 }])
    expect(only('linha', 'cartao', 'rara')).toEqual([{ key: 'linha', span: 3 }, { key: 'cartao', span: 3, rows: 2 }, { key: 'rara', span: 3 }])
    // sem duas para empilhar, fica como qualquer metade
    expect(only('cartao', 'linha', 'mapa')).toEqual([{ key: 'cartao', span: 3 }, { key: 'linha', span: 3 }, { key: 'mapa', span: 6 }])
    expect(only('cartao', 'mapa')).toEqual([{ key: 'cartao', span: 6 }, { key: 'mapa', span: 6 }])
  })

  it('uma secção nova entra junto da vizinha da ordem original, não no fundo', () => {
    const before = ['numeros', 'destaque', 'vitrine', 'mapa', 'lojas', 'atividade', 'completos']
    expect(cleanOrder(before)).toEqual(['numeros', 'destaque', 'vitrine', 'mapa', 'rara', 'lojas', 'atividade', 'completos', ...OPT_IN_SECTIONS])
  })
  it('o Companheiro (pet) saiu na 0.19.4: perfis guardados com ele abrem sem erro e sem ele', () => {
    expect(PROFILE_SECTIONS.map((x) => x.key as string)).not.toContain('pet')
    expect(DEFAULT_PROFILE_CUSTOM.hidden).toEqual([...OPT_IN_SECTIONS])
    const saved = JSON.stringify({
      order: ['pet', 'numeros', 'destaque', 'rara', 'vitrine', 'mapa', 'lojas', 'atividade', 'completos'], hidden: ['pet', 'rara'], optIn: ['pet']
    })
    const c = parseProfileCustom(saved)
    expect(c.order).toEqual(['numeros', 'destaque', 'rara', 'vitrine', 'mapa', 'lojas', 'atividade', 'completos', ...OPT_IN_SECTIONS])
    expect(c.hidden).toEqual(['rara', ...OPT_IN_SECTIONS])
    expect(c.optIn).toEqual([])
    // guardado antes de haver optIn (0.17.0) e o que vem do ecrã também não o trazem de volta
    expect(parseProfileCustom(JSON.stringify({ hidden: ['pet'] })).hidden).toEqual([...OPT_IN_SECTIONS])
    expect(checkProfileCustom({ ...c, hidden: ['pet', 'rara', ...OPT_IN_SECTIONS] }, 1).hidden).toEqual(['rara', ...OPT_IN_SECTIONS])
  })

  it('quem não mexeu em nada fica com o perfil de sempre e sem secções novas', () => {
    const c = parseProfileCustom(JSON.stringify({ accent: 'violeta', hidden: [], optIn: [] }))
    expect(c).toMatchObject({ header: 'classico', nameFont: 'atual', material: 'atual', stickers: [], entrance: 'nenhuma', song: null })
    expect(sectionLayout(c.order, c.hidden).map((x) => x.key)).toEqual(['numeros', 'destaque', 'vitrine', 'mapa', 'rara', 'lojas', 'atividade', 'completos'])
  })

  it('uma secção nova ligada no ecrã continua ligada depois de guardar', () => {
    const saved = checkProfileCustom({ ...DEFAULT_PROFILE_CUSTOM, hidden: OPT_IN_SECTIONS.filter((k) => k !== 'adn') }, 1)
    expect(parseProfileCustom(JSON.stringify(saved)).hidden).not.toContain('adn')
    expect(saved.hidden).toContain('som')
  })

  it('autocolantes: só desenhos conhecidos, sem repetir, dentro do cabeçalho, e os emblemas só depois de ganhos', () => {
    const c = parseProfileCustom(JSON.stringify({ stickers: [{ key: 'coroa', x: 150, y: -9, size: 999, turn: 200 }, { key: 'coroa', x: 1, y: 1 }, { key: 'x', x: 1, y: 1 }, null] }))
    expect(c.stickers).toEqual([{ key: 'coroa', x: 97, y: 3, size: 160, turn: 180 }])
    expect(() => checkProfileCustom({ ...DEFAULT_PROFILE_CUSTOM, stickers: c.stickers }, 14)).toThrow('nível 15')
    expect(checkProfileCustom({ ...DEFAULT_PROFILE_CUSTOM, stickers: c.stickers }, 15).stickers).toHaveLength(1)
  })

  it('banda sonora: só ligações e capas do Spotify', () => {
    const song = (x: object): unknown => parseProfileCustom(JSON.stringify({ song: { title: 'A', artist: 'B', ...x } })).song
    expect(song({ uri: 'spotify:track:' + 'a'.repeat(22), cover: 'https://i.scdn.co/image/ab67' })).toEqual({ title: 'A', artist: 'B', uri: 'spotify:track:' + 'a'.repeat(22), cover: 'https://i.scdn.co/image/ab67' })
    expect(song({ uri: 'https://mau.exemplo', cover: 'https://mau.exemplo/i.scdn.co/x.png' })).toEqual({ title: 'A', artist: 'B', uri: null, cover: null })
    expect(song({ title: ' ' })).toBeNull()
  })

  it('a estante põe primeiro os jogos com lugar escolhido', () => {
    const items = [1, 2, 3, 4].map((id) => ({ game: { id } }))
    expect(shelfOrder(items, [3, 99, 1]).map((x) => x.game.id)).toEqual([3, 1, 2, 4])
  })
})

describe('cena do cartão', () => {
  it('uma chave desconhecida fica sem cena', () => {
    expect(parseProfileCustom('{}').cardScene).toBe('nenhuma')
    expect(parseProfileCustom(JSON.stringify({ cardScene: 'tempestade' })).cardScene).toBe('tempestade')
    expect(parseProfileCustom(JSON.stringify({ cardScene: '../x' })).cardScene).toBe('nenhuma')
  })
  it('só se guarda uma cena já aberta com código', () => {
    const c = { ...DEFAULT_PROFILE_CUSTOM, cardScene: 'pesca' as const }
    expect(() => checkProfileCustom(c, 1)).toThrow('código')
    expect(() => checkProfileCustom(c, 1, [], [], ['tempestade'])).toThrow('código')
    expect(checkProfileCustom(c, 1, [], [], ['pesca']).cardScene).toBe('pesca')
  })
  it('as outras cenas são de todos, sem código', () => {
    const open = CARD_SCENES.filter((x) => !x.code && x.key !== 'nenhuma').map((x) => x.key)
    expect(open).toEqual(['buraco', 'eclipse', 'selo', 'abismo', 'dragao', 'asas', 'cofre', 'vapor', 'tinta'])
    for (const cardScene of open) expect(checkProfileCustom({ ...DEFAULT_PROFILE_CUSTOM, cardScene }, 1).cardScene).toBe(cardScene)
  })
  it('quem tinha o eclipse por cima do cartão fica com a Totalidade; os outros desenhos saíram', () => {
    const old = (o: object): string => parseProfileCustom(JSON.stringify(o)).cardScene
    expect(old({ cardOver: 'eclipse' })).toBe('eclipse')
    expect(old({ cardOver: 'eclipse', cardScene: 'tempestade' })).toBe('tempestade')
    expect(old({ cardOver: 'eclipse', cardScene: 'nenhuma' })).toBe('nenhuma')
    expect(old({ cardOver: 'gato' })).toBe('nenhuma')
  })
})

describe('molduras que mexem', () => {
  it('a da foto e a do cartão escolhem-se à parte e abrem no nível 1', () => {
    const c = { ...DEFAULT_PROFILE_CUSTOM, frame: 'arte-dragao' as const, cardFrame: 'ramos' as const }
    expect(checkProfileCustom(c, 1)).toMatchObject({ frame: 'arte-dragao', cardFrame: 'ramos' })
    expect(ART_FRAMES.map((f) => f.key)).toEqual(['chifres', 'dragao', 'tentaculos', 'chamas', 'gelo', 'ramos'])
    for (const f of ART_FRAMES) expect(AVATAR_FRAMES.some((x) => x.key === `arte-${f.key}` && x.level === 1 && !x.tag), f.key).toBe(true)
  })
  it('uma moldura do cartão desconhecida fica sem moldura', () => {
    expect(parseProfileCustom('{}').cardFrame).toBe('nenhuma')
    expect(parseProfileCustom(JSON.stringify({ cardFrame: '../x' })).cardFrame).toBe('nenhuma')
  })
  it('não há duas molduras da foto com o mesmo nome', () => {
    expect(new Set(AVATAR_FRAMES.map((f) => f.name)).size).toBe(AVATAR_FRAMES.length)
  })
})
