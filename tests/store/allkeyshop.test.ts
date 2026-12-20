import { describe, it, expect } from 'vitest'
import { openDatabase } from '../../src/main/db/database'
import { aksNorm, aksPageUrl, aksTime, cheapestPerShop, findAksGame, parseAksPrices, regionWorksInPortugal, storeCatalog, type AksOffer } from '../../src/main/store/allkeyshop'

describe('Allkeyshop', () => {
  it('nomes: símbolos, acentos e pontuação não contam', () => {
    expect(aksNorm('The Witcher® 3: Wild Hunt')).toBe(aksNorm('The Witcher 3 Wild Hunt'))
    expect(aksNorm('Pokémon™ & Friends')).toBe('pokemonandfriends')
    expect(aksPageUrl("Tom Clancy's Rainbow Six® Siege")).toBe('https://www.allkeyshop.com/blog/buy-tom-clancys-rainbow-six-siege-cd-key-compare-prices/')
  })

  it('catálogo: guarda, ignora entradas sem id e o primeiro nome repetido ganha', () => {
    const db = openDatabase(':memory:')
    expect(storeCatalog(db, { status: 'error' }, 1)).toBe(0)
    expect(storeCatalog(db, { status: 'success', games: [{ id: 0, name: 'x' }] }, 1)).toBe(0)
    expect(storeCatalog(db, { status: 'success', games: [{ id: 5, name: 'Hades' }, { id: '6', name: 'HADES' }, { id: 7, name: 'Hades Xbox One' }, { id: -1, name: 'Mau' }] }, 1)).toBe(2)
    expect(findAksGame(db, 'Hades™')).toEqual({ id: 5, name: 'Hades' })
    expect(findAksGame(db, 'Hades 2')).toBeNull()
    expect(findAksGame(db, '™')).toBeNull()
  })

  it('regiões: fora as keys que não ativam em Portugal', () => {
    expect(regionWorksInPortugal('2', 'EU STEAM CD KEY')).toBe(true)
    expect(regionWorksInPortugal('9', 'GLOBAL STEAM CD KEY')).toBe(true)
    expect(regionWorksInPortugal('30', 'GOG CD KEY')).toBe(true)
    expect(regionWorksInPortugal('259', 'EUROPE & NORTH AMERICA')).toBe(true)
    expect(regionWorksInPortugal('25', 'RU STEAM CD KEY')).toBe(false)
    expect(regionWorksInPortugal('7', 'US STEAM CD KEY')).toBe(false)
    expect(regionWorksInPortugal('8', 'ASIA STEAM GIFT')).toBe(false)
    expect(regionWorksInPortugal('steamrow', 'STEAM ROW')).toBe(false)
    expect(regionWorksInPortugal('steamgiftrow', 'Steam Gift')).toBe(false)
  })

  it('respostas estragadas: lança; registos estragados: ficam de fora', () => {
    expect(() => parseAksPrices(null, 0)).toThrow()
    expect(() => parseAksPrices({ history: 'x' }, 0)).toThrow()
    const now = Math.floor(Date.parse('2026-12-20T12:00:00Z') / 1000)
    const r = parseAksPrices(
      {
        officialMerchants: 'abc',
        merchants: { '1': { name: 'Loja' } },
        editions: { '1': { name: 'Standard' } },
        regions: { '2': { name: 'EU' } },
        history: [
          { merchant_id: 1, edition: '1', region: '2', min_discount_price: -3, end: '2026-12-20 10:00:00' },
          { merchant_id: 1, edition: '1', region: '3', min_discount_price: 4, end: '2026-12-20 10:00:00' },
          { merchant_id: 'x', edition: '1', region: '2', min_discount_price: 4, end: '2026-12-20 10:00:00' },
          { merchant_id: 1, edition: '9', region: '2', min_discount_price: 4.555, best_discount_code: ' ', end: '2026-12-20 10:00:00' }
        ],
        lower_official_price: { merchant_id: 1, price: '0', last_update: '' }
      },
      now
    )
    // edição 9 sem nome conhecido: fora; preço negativo e região sem nome: fora
    expect(r.offers).toEqual([])
    expect(r.lowOfficial).toBeNull()
    expect(aksTime('2026-12-20 10:00:00')).toBe(Math.floor(Date.parse('2026-12-20T10:00:00Z') / 1000))
    expect(aksTime('ontem')).toBeNull()
  })

  it('uma linha por loja: a mais barata, e em empate a edição normal', () => {
    const o = (merchant: string, price: number, edition: string | null): AksOffer => ({ merchant, official: false, edition, region: 'EU', price, voucher: null, seen: 0 })
    expect(cheapestPerShop([o('A', 10, 'Deluxe'), o('A', 10, null), o('B', 8, null), o('a', 12, null)]).map((x) => [x.merchant, x.price, x.edition])).toEqual([
      ['B', 8, null],
      ['A', 10, null]
    ])
  })
})
