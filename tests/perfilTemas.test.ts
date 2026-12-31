import { describe, expect, it } from 'vitest'
import { OUTLINES, PARTICLES, SCENES } from '../src/shared/cosmetics'
import {
  CARD_CORNERS, CARD_MATERIALS, DEFAULT_PROFILE_CUSTOM, HEADER_LAYOUTS, MAX_STICKERS, checkProfileCustom, parseProfileCustom, themePatch, type SectionKey
} from '../src/shared/profileCustom'
import { EMBLEMS, MAX_CUSTOM_TITLE, STICKER_ART, TITLE_IDEAS } from '../src/shared/profileLook'
import { TAG_FX } from '../src/shared/profileTags'
import { sheetBars, sheetOf } from '../src/shared/profileSheet'

const parse = (o: object): ReturnType<typeof parseProfileCustom> => parseProfileCustom(JSON.stringify(o))
const keys = (l: readonly { key: string }[]): string[] => l.map((x) => x.key)

describe('temas do perfil', () => {
  it('cada tema só usa peças que existem', () => {
    for (const s of SCENES) {
      const c = parse({ ...DEFAULT_PROFILE_CUSTOM, ...themePatch(s) })
      expect(c).toMatchObject(themePatch(s))
      expect(c.scene).toBe(s.key)
      expect(checkProfileCustom(c, 1)).toEqual(c)
    }
  })

  it('escolher um tema não mexe no que é da pessoa', () => {
    const patch = themePatch(SCENES[0])
    for (const k of ['displayName', 'stickers', 'song', 'order', 'cardPhrase', 'entrance', 'tagFx', 'bannerHeight', 'particlesAmount']) expect(patch).not.toHaveProperty(k)
  })
})

it('a cena do cartão que abriu com código fica quando se muda de tema', () => {
  const mar = SCENES.find((s) => s.key === 'mar')!
  expect(themePatch(mar, { cardScene: 'tempestade' })).not.toHaveProperty('cardScene')
  expect(themePatch(mar, { cardScene: 'tinta' }).cardScene).toBe('abismo')
})

describe('partículas', () => {
  it('o que caía passa para a cena parecida, no cartão', () => {
    const to = (cardFx: string): string => parse({ cardFx }).particles
    expect(['petala', 'outono', 'folha', 'neve', 'bolha', 'chama', 'raio', 'estrela', 'morcego', 'moeda', 'gota', 'pixel'].map(to))
      .toEqual(['petalas', 'folhas', 'folhas', 'neve', 'bolhas', 'brasas', 'arcos', 'cometas', 'morcegos', 'poeira', 'tempestade', 'desfazer'])
    expect(['donut', 'gelado', 'fantasma', 'nenhum'].map(to)).toEqual(['nenhuma', 'nenhuma', 'nenhuma', 'nenhuma'])
    expect(parse({ cardFx: 'neve' }).particlesAt).toBe('cartao')
    // o de um tema com código continua a ser o dele
    expect(to('x:segredo')).toBe('x:segredo')
  })

  it('o efeito do banner também passa, no cabeçalho ou nos dois', () => {
    expect(['neve', 'estrelas', 'chuva', 'brasas', 'ouro'].map((bannerFx) => parse({ bannerFx }).particles)).toEqual(['neve', 'cometas', 'tempestade', 'brasas', 'poeira'])
    expect(parse({ bannerFx: 'neve' }).particlesAt).toBe('cabecalho')
    expect(parse({ bannerFx: 'neve', cardFx: 'petala' })).toMatchObject({ particles: 'petalas', particlesAt: 'ambos' })
    expect(parse({ bannerFx: 'nada', cardFx: 'nenhum' })).toMatchObject({ particles: 'nenhuma', particlesAt: 'ambos' })
  })

  it('uma escolha nova manda sobre as antigas', () => {
    expect(parse({ particles: 'nenhuma', cardFx: 'neve' }).particles).toBe('nenhuma')
    expect(parse({ particles: 'nevoa', particlesAt: 'cabecalho', particlesTint: 'tema', particlesAmount: 900, particlesSpeed: 1 }))
      .toMatchObject({ particles: 'nevoa', particlesAt: 'cabecalho', particlesTint: 'tema', particlesAmount: 200, particlesSpeed: 30 })
    expect(keys(PARTICLES)).toHaveLength(16)
  })
})

describe('cabeçalho, cartões e molduras', () => {
  it('sete cabeçalhos, doze materiais, cinco cantos e as molduras novas', () => {
    expect(HEADER_LAYOUTS).toHaveLength(7)
    expect(CARD_MATERIALS).toHaveLength(12)
    expect(CARD_CORNERS).toHaveLength(5)
    expect(OUTLINES.filter((o) => o.soft)).toHaveLength(8)
    expect(new Set(keys(OUTLINES)).size).toBe(OUTLINES.length)
    expect(parse({ header: 'ficha', material: 'marmore', corner: 'bilhete', bannerEdge: 'onda', bannerHeight: 1000, medals: false, outline: 'galaxia', outlineForce: 3 }))
      .toMatchObject({ header: 'ficha', material: 'marmore', corner: 'bilhete', bannerEdge: 'onda', bannerHeight: 320, medals: false, outline: 'galaxia', outlineForce: 20 })
    // quem não mexeu fica como estava
    expect(parse({})).toMatchObject({ corner: 'normal', bannerEdge: 'reto', bannerHeight: 170, medals: true, outlineForce: 100 })
  })

  it('as barras da ficha saem dos números verdadeiros, de 0 a 100', () => {
    const zero = { games: 0, hours: 0, legendary: 0, stores: 0, activeDays: 0 }
    expect(sheetBars(zero).map((b) => [b.name, b.value])).toEqual([['Dedicação', 0], ['Raridade', 0], ['Variedade', 0], ['Ritmo', 0], ['Coleção', 0]])
    const full = sheetBars({ games: 5000, hours: 1e5, legendary: 900, stores: 12, activeDays: 365 })
    expect(full.every((b) => b.value === 100)).toBe(true)
    const some = sheetBars({ games: 40, hours: 300, legendary: 3, stores: 2, activeDays: 8 })
    expect(some.every((b) => b.value > 0 && b.value < 100 && Number.isInteger(b.value))).toBe(true)
  })

  it('a ficha não mostra o que a pessoa escondeu no perfil', () => {
    const page = {
      numbers: { games: 40, hours: 300, stores: 2 }, stores: [],
      activity: { today: '2026-12-31', days: [{ day: '2026-12-30', seconds: 60, unlocks: 0 }, { day: '2026-12-29', seconds: 0, unlocks: 0 }, { day: '2026-10-01', seconds: 60, unlocks: 0 }] }
    } as unknown as Parameters<typeof sheetOf>[0]
    const names = (hidden: SectionKey[]): string[] | undefined => sheetOf(page, 3, hidden)?.map((b) => b.name)
    expect(names([])).toEqual(['Dedicação', 'Raridade', 'Variedade', 'Ritmo', 'Coleção'])
    expect(sheetOf(page, 3, [])?.find((b) => b.name === 'Ritmo')?.value).toBe(3)
    expect(names(['mapa'])).toEqual(['Dedicação', 'Raridade', 'Variedade', 'Coleção'])
    expect(names(['numeros'])).toBeUndefined()
  })
})

describe('autocolantes, emblemas, títulos e etiquetas', () => {
  it('autocolantes novos, com tamanho e rotação, até doze', () => {
    expect(MAX_STICKERS).toBe(12)
    expect(STICKER_ART).toHaveLength(18)
    const many = [...STICKER_ART.map((s) => ({ key: s.key, x: 50, y: 50, size: 5, turn: 999 }))]
    const c = parse({ stickers: many })
    expect(c.stickers).toHaveLength(12)
    expect(c.stickers[0]).toEqual({ key: STICKER_ART[0].key, x: 50, y: 50, size: 40, turn: 180 })
    expect(keys(EMBLEMS).filter((k) => keys(STICKER_ART).includes(k))).toEqual([])
  })

  it('os autocolantes antigos ficam no mesmo sítio do cabeçalho', () => {
    // no clássico o banner é a metade de cima; no cartaz ficavam acima do nome; no dividido, à direita
    const old = { key: 'coroa', x: 70, y: 40 }
    const at = (header: string): object => parse({ header, stickers: [old] }).stickers[0]
    expect(at('classico')).toMatchObject({ key: 'coroa', x: 70, y: 20, size: 58 })
    expect(at('cartaz')).toMatchObject({ x: 70, y: 22, size: 76 })
    expect(at('dividido')).toMatchObject({ x: 85, y: 40, size: 76 })
    // lido outra vez, não volta a andar
    const c = parse({ header: 'classico', stickers: [old] })
    expect(parse(c).stickers).toEqual(c.stickers)
  })

  it('36 emblemas: os 16 com o nível de sempre e 20 de todos', () => {
    expect(EMBLEMS).toHaveLength(36)
    expect(new Set(keys(EMBLEMS)).size).toBe(36)
    expect(EMBLEMS.find((e) => e.key === 'infinito')?.level).toBe(30)
    expect(EMBLEMS.find((e) => e.key === 'fenix')?.level).toBe(1)
  })

  it('54 sugestões de título que cabem no título escrito', () => {
    const all = TITLE_IDEAS.flatMap((g) => g.titles)
    expect(TITLE_IDEAS).toHaveLength(6)
    expect(all).toHaveLength(54)
    expect(new Set(all).size).toBe(54)
    expect(all.filter((x) => x.length > MAX_CUSTOM_TITLE)).toEqual([])
  })

  it('um efeito por etiqueta; três abrem com etiquetas ganhas', () => {
    expect(TAG_FX).toHaveLength(12)
    expect(parse({ tagFx: { coruja: 'neon', inventada: 'neon', coroado: 'x', 'lava-chama': 'liso' } }).tagFx).toEqual({ coruja: 'neon' })
    expect(parse({}).tagFx).toEqual({})
    const c = { ...DEFAULT_PROFILE_CUSTOM, tagFx: { 'bronze-folha': 'fogo' } }
    expect(() => checkProfileCustom(c, 99)).toThrow('Etiqueta Semana Cheia')
    expect(checkProfileCustom(c, 1, ['semana-cheia']).tagFx).toEqual({ 'bronze-folha': 'fogo' })
  })
})
