import type { CardFrameKey } from '../../../../shared/cosmetics'
import { CARD_W, cleanCardFree, type CardFace, type CardFree, type CardPiece, type PieceKind } from '../../../../shared/cardFree'
import type { ProfileCustom } from '../../../../shared/profileCustom'
import { particlesOf } from '../../components/Particles'

type Loose = Partial<CardPiece>
const piece = (t: PieceKind, x: number, y: number, more: Loose = {}): Loose => ({ t, x, y, s: 1, r: 0, d: 16, al: 'c', ...more })
const hero = (img: string, x: number, y: number, s: number, more: Loose = {}): Loose => piece('per', x, y, { img, s, d: 34, out: true, ...more })
type FaceParts = Partial<Omit<CardFace, 'pieces'>> & { pieces: Loose[] }

/** uma assinatura de exemplo, para se ver o que faz antes de desenhar a própria */
const SIGN = [
  [8, 20, 30, 12, 56, 14, 48, 40, 36, 66, 18, 70, 16, 56, 40, 46, 70, 40, 66, 54, 76, 58, 88, 44, 84, 56, 96, 56, 110, 40, 102, 54, 112, 58, 128, 42, 124, 54, 138, 56, 190, 34]
]
const back = (scene: string, more: Partial<CardFace> = {}): FaceParts => ({
  scene, full: true, dark: 78, depth: 30,
  pieces: [
    piece('platina', 160, 78, { plate: true }), piece('jogo', 160, 160, { plate: true }),
    piece('texto', 160, 234, { text: 'Se me vires offline, é mentira.', font: 'marcador', s: 1.15, r: -3, d: 26 }),
    piece('segredo', 160, 314, { text: 'Escreve aqui o teu segredo', d: 20 }), piece('assin', 212, 408, { strokes: SIGN, r: -5, d: 30, color: '#FFFFFF' })
  ], ...more
})
const make = (frame: CardFrameKey, front: FaceParts, rear: FaceParts): CardFree => cleanCardFree({ frame, front: { full: true, dark: 60, at: 50, depth: 44, ...front }, back: rear }) as CardFree

export interface Starter { key: string; name: string; how: string; scene: string; figure: string; /** só para quem abriu a cena com o código */ knight?: true; make: () => CardFree }
export const STARTERS: Starter[] = [
  {
    key: 'cavaleiro', name: 'Cavaleiro', how: 'Figura a sair do cartão', scene: 'catedral', figure: 'cav-joelhos', knight: true,
    make: () => make('nenhuma', {
      scene: 'catedral', dark: 88, at: 78, air: 'brasas', pieces: [
        hero('cav-joelhos', 160, 190, 1.62), piece('nivel', 302, 26, { al: 'r', plate: true, s: 0.9 }), piece('nome', 160, 344, { font: 'brasao', s: 1.9, d: 26 }), piece('titulo', 160, 378),
        piece('tags', 160, 406, { s: 0.82 }), piece('nums', 160, 436), piece('foto', 160, 160, { hide: true }), piece('estado', 160, 300, { hide: true })]
    }, back('catedral', { air: 'nevoa' }))
  },
  {
    key: 'dragao', name: 'Ninho do dragão', how: 'Moldura enrolada e números grandes', scene: 'vulcao', figure: 'dr-cima',
    make: () => make('dragao', {
      scene: 'vulcao', dark: 74, at: 36, air: 'brasas', pieces: [
        hero('dr-cima', 160, 162, 1.02, { out: undefined, d: 44 }), piece('nome', 160, 288, { font: 'brasao', s: 1.8, d: 26 }), piece('titulo', 160, 320), piece('nums', 160, 366, { big: true, d: 22 }),
        piece('nivel', 160, 410, { s: 0.9 }), piece('tags', 160, 250, { hide: true }), piece('foto', 160, 250, { hide: true }), piece('estado', 160, 420, { hide: true })]
    }, back('dragao', { air: 'poeira' }))
  },
  {
    key: 'colagem', name: 'Colagem', how: 'Tudo torto, com autocolantes', scene: 'cidade', figure: 'st-gato',
    make: () => make('nenhuma', {
      scene: 'cidade', dark: 82, at: 60, pieces: [
        hero('st-gato', 214, 128, 0.98, { r: 6, d: 40 }), piece('foto', 74, 92, { r: -8, s: 1.25, shape: 'quadrado', d: 26 }), piece('st', 58, 186, { img: 'st-comando', r: -14, s: 1.05, d: 48 }),
        piece('st', 272, 262, { img: 'st-ramen', r: 12, d: 52 }), piece('nome', 146, 276, { font: 'marcador', s: 2.1, r: -6, d: 30, color: '#FFD27A' }), piece('titulo', 150, 314, { r: -6 }),
        piece('tags', 76, 376, { col: true, r: -3 }), piece('nums', 230, 380, { col: true, r: 4, s: 1.2 }), piece('estado', 160, 438, { plate: true, s: 0.9 }), piece('nivel', 40, 30, { hide: true })]
    }, back('cidade', { air: 'tempestade' }))
  },
  {
    key: 'jardim', name: 'Templo em flor', how: 'Ramos à frente, pétalas a cair', scene: 'templo', figure: '',
    make: () => make('nenhuma', {
      scene: 'templo', dark: 64, at: 28, air: 'petalas', front: 'cerejeira', pieces: [
        piece('foto', 160, 178, { s: 1.5, shape: 'hexagono', d: 28 }), piece('nome', 160, 270, { s: 1.9, d: 24 }), piece('titulo', 160, 302), piece('estado', 160, 332, { s: 0.95 }), piece('nums', 160, 366),
        piece('tags', 160, 396, { hide: true }), piece('nivel', 160, 60, { hide: true })]
    }, back('templo', { air: 'petalas', front: 'cerejeira' }))
  },
  {
    key: 'gelo', name: 'Fim do mundo', how: 'Moldura de gelo e nevão', scene: 'aurora', figure: 'cav-costas', knight: true,
    make: () => make('gelo', {
      scene: 'aurora', dark: 84, at: 34, air: 'neve', pieces: [
        hero('cav-costas', 184, 214, 1.34), piece('nome', 24, 338, { font: 'brasao', s: 1.7, al: 'l', d: 26 }), piece('titulo', 26, 368, { al: 'l' }), piece('nums', 26, 400, { al: 'l' }),
        piece('estado', 26, 428, { al: 'l', s: 0.92 }), piece('nivel', 26, 34, { al: 'l', hide: true }), piece('foto', 66, 80, { hide: true }), piece('tags', 160, 300, { hide: true })]
    }, back('aurora', { air: 'neve', front: 'geada' }))
  }
]

/** O cartão Clássico com as peças nos mesmos sítios, para partir dele. */
export function fromClassic(c: ProfileCustom): CardFree {
  const air = particlesOf(c, 'cartao') ?? 'nenhuma'
  const edge = c.cardFrame === 'nenhuma' ? 16 : 26
  const low = c.cardPhrase ? 24 : 0
  return make(c.cardFrame, {
    scene: 'banner', full: false, dark: c.bannerDark, at: 50, depth: 20, air: air as CardFace['air'], pieces: [
      piece('foto', edge + 39, 140, { d: 20 }), piece('nivel', CARD_W - edge, 160, { al: 'r', s: 0.87 }), piece('nome', edge, 204, { al: 'l', s: 0.84 }), piece('titulo', edge, 230, { al: 'l', s: 0.93 }),
      ...(c.cardPhrase ? [piece('texto', edge, 254, { al: 'l', s: 0.81, text: `“${c.cardPhrase}”` })] : []),
      piece('estado', edge, 262 + low, { al: 'l' }), piece('tags', edge, 306 + low, { al: 'l' }), piece('nums', edge, 368 + low, { al: 'l' })]
  }, { ...back('banner') })
}
