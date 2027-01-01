import { describe, expect, it } from 'vitest'
import { CARD_IMAGES, MAX_PIECES, MAX_PIECE_TEXT, MAX_SIGN_POINTS, cardFacts, cardImagesOf, cleanCardFree, shareCardFree, usesKnight, type CardFree } from '../src/shared/cardFree'
import { NAME_FONTS, DEFAULT_PROFILE_CUSTOM, checkProfileCustom, parseProfileCustom } from '../src/shared/profileCustom'

const free = (pieces: object[], more: object = {}): CardFree => cleanCardFree({ front: { scene: 'dragao', pieces, ...more }, back: {} }) as CardFree

describe('cartão Novo', () => {
  it('sem cartão feito fica null, e o que não é um objeto também', () => {
    for (const v of [undefined, null, 'x', 3, []]) expect(cleanCardFree(v)).toBeNull()
  })

  it('posições, tamanhos e profundidades ficam dentro dos limites', () => {
    const [p] = free([{ t: 'nome', x: 9999, y: -9999, s: 50, r: 720, d: 1e9, o: 0, al: 'z', id: '<b>' }]).front.pieces
    expect(p).toMatchObject({ x: 340, y: -60, s: 4, r: 180, d: 90, o: 10, al: 'c', id: 'p0' })
    expect(free([{ t: 'nome', x: NaN, y: 'a', s: null }]).front.pieces[0]).toMatchObject({ x: 160, y: 230, s: 1 })
  })

  it('só entram peças, imagens, letras e cores conhecidas', () => {
    const { pieces } = free([
      { t: 'script' }, { t: 'st', img: 'https://mau.example/x.png' }, { t: 'per', img: '../x' }, { t: 'st', img: 'cav-salto' }, { t: 'st', img: 'st-gato' },
      { t: 'nome', font: 'wingdings', color: 'red;background:url(x)', shape: 'quadrado', extra: 1 }
    ]).front
    expect(pieces.map((p) => p.t)).toEqual(['st', 'nome'])
    expect(pieces[1]).toEqual({ id: 'p1', t: 'nome', x: 160, y: 230, s: 1, r: 0, d: 16, al: 'c' })
  })

  it('no máximo 24 peças por face, e uma só de cada dado do perfil', () => {
    expect(free(Array.from({ length: 80 }, () => ({ t: 'texto', text: 'a', id: 'igual' }))).front.pieces).toHaveLength(MAX_PIECES)
    const two = free([{ t: 'nome' }, { t: 'nome' }, { t: 'per', img: 'dr-cima' }, { t: 'per', img: 'st-gato' }]).front.pieces
    expect(two.map((p) => p.t)).toEqual(['nome', 'per'])
    const ids = free(Array.from({ length: 24 }, () => ({ t: 'texto', text: 'a', id: 'p3' }))).front.pieces.map((p) => p.id)
    expect(new Set(ids).size).toBe(24)
  })

  it('o texto e a assinatura são cortados', () => {
    const [a, b] = free([{ t: 'segredo', text: `a\u0000\n${'b'.repeat(500)}` }, { t: 'assin', strokes: [Array(9000).fill(500), ['x', 1, 2, 3], 'mau', [1]] }]).front.pieces
    expect(a.text).toHaveLength(MAX_PIECE_TEXT)
    expect(a.text?.startsWith('a\nb')).toBe(true)
    expect(b.strokes?.flat().length).toBeLessThanOrEqual(MAX_SIGN_POINTS * 2)
    expect(b.strokes?.[0].slice(0, 2)).toEqual([200, 80])
  })

  it('limpar duas vezes dá o mesmo', () => {
    const one = free([{ t: 'nome', x: 10.123, s: 1.337, r: 12.34, font: 'brasao', color: '#ff00aa' }, { t: 'assin', strokes: [[1.26, 2, 3, 4]] }])
    expect(cleanCardFree(JSON.parse(JSON.stringify(one)))).toEqual(one)
  })

  it('o fundo com imagem precisa da imagem', () => {
    expect(free([], { scene: 'imagem' }).front.scene).toBe('banner')
    expect(free([], { scene: 'imagem', img: 'carta2' }).front).toMatchObject({ scene: 'imagem', img: 'carta2' })
    expect(free([], { scene: 'x:segredo' }).front.scene).toBe('banner')
  })

  it('sabe as imagens próprias em uso', () => {
    expect(CARD_IMAGES).toHaveLength(6)
    expect(cardImagesOf(free([{ t: 'st', img: 'carta3' }], { scene: 'imagem', img: 'carta1' }))).toEqual(['carta1', 'carta3'])
    expect(cardImagesOf(null)).toEqual([])
  })

  it('para os amigos não seguem as peças escondidas nem o que se esconde no perfil', () => {
    const c = free([{ t: 'segredo', text: 'não contes', hide: true }, { t: 'nums' }, { t: 'platina' }, { t: 'jogo' }, { t: 'nome' }])
    const out = shareCardFree({ ...c, game: 7 }, ['numeros', 'completos', 'destaque'])
    expect(out.front.pieces.map((p) => p.t)).toEqual(['nome'])
    expect(JSON.stringify(out)).not.toContain('não contes')
    expect(out.game).toBeNull()
  })

  it('a platina é a mais difícil e o jogo é o favorito, até se escolher outro', () => {
    const p = (id: number) => ({ id, name: `J${id}`, cover: null, achievement: 'x', rarityPct: id })
    const g = (id: number) => ({ id, name: `J${id}`, cover: null, hours: 1 })
    const list = { platinums: [p(1), p(2)], games: [g(5), g(6), g(7)], favorite: 6 }
    expect(cardFacts(list, { platinum: null, game: null })).toMatchObject({ platinum: { id: 1 }, game: { id: 6 } })
    expect(cardFacts(list, { platinum: 2, game: 7 })).toMatchObject({ platinum: { id: 2 }, game: { id: 7 } })
    expect(cardFacts({ platinums: [], games: [], favorite: null }, { platinum: 2, game: 7 })).toEqual({ platinum: null, game: null })
  })
})

describe('as duas versões no perfil', () => {
  it('quem já tinha perfil fica na Clássica e sem nada mudado', () => {
    const c = parseProfileCustom(JSON.stringify({ cardPhrase: 'olá', cardFrame: 'gelo' }))
    expect(c).toMatchObject({ cardStyle: 'classica', cardFree: null, cardPhrase: 'olá', cardFrame: 'gelo' })
  })

  it('trocar de versão não perde a outra', () => {
    const cardFree = free([{ t: 'nome' }])
    const back = parseProfileCustom(JSON.stringify({ ...DEFAULT_PROFILE_CUSTOM, cardPhrase: 'olá', cardStyle: 'classica', cardFree }))
    expect(back.cardFree).toEqual(cardFree)
    expect(back.cardPhrase).toBe('olá')
  })

  it('sem um cartão Novo feito vale o Clássico', () => {
    expect(parseProfileCustom('{"cardStyle":"nova"}').cardStyle).toBe('classica')
  })

  it('o cavaleiro só se guarda com a cena dele aberta', () => {
    const c = { ...DEFAULT_PROFILE_CUSTOM, cardStyle: 'nova' as const, cardFree: free([{ t: 'per', img: 'cav-salto' }]) }
    expect(usesKnight(c.cardFree)).toBe(true)
    expect(() => checkProfileCustom(c, 1)).toThrow('código')
    expect(checkProfileCustom(c, 1, [], [], ['tempestade']).cardFree?.front.pieces).toHaveLength(1)
  })

  it('as letras das peças são as do nome', () => {
    for (const f of NAME_FONTS) expect(free([{ t: 'nome', font: f.key }]).front.pieces[0].font).toBe(f.key)
  })
})
