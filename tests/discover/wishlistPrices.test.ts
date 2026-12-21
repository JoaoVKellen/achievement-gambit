import { describe, expect, it } from 'vitest'
import { mergeFetched } from '../../src/main/store/prices'
import { releaseText } from '../../src/main/discover/steamStore'

describe('preços da lista de desejos', () => {
  it('um pedido lento às keys não apaga o preço da Steam escrito entretanto', () => {
    const steam = { at: 2, price: { final: 55.99, initial: 69.99, cut: 20, currency: 'EUR' } }
    const aks = { at: 3, id: 1, name: 'Crimson Desert', offers: [], lowOfficial: null, lowKeys: null }
    const before = {}
    const after = { allkeyshop: aks }
    // enquanto se esperava pela Allkeyshop, os preços da Steam da lista foram gravados
    const now = { steam }
    expect(mergeFetched(now, before, after)).toEqual({ steam, allkeyshop: aks })
    // o que o pedido não leu fica como está guardado
    expect(mergeFetched({ steam, allkeyshop: aks }, { steam, allkeyshop: aks }, { steam, allkeyshop: aks })).toEqual({ steam, allkeyshop: aks })
  })

  it('jogos por lançar: a data com a precisão que a Steam dá', () => {
    const t = Date.UTC(2027, 2, 12) / 1000
    expect(releaseText({ is_coming_soon: true, steam_release_date: t, coming_soon_display: 'date_full' })).toEqual({ date: '12 mar 2027' })
    expect(releaseText({ is_coming_soon: true, steam_release_date: t, coming_soon_display: 'date_month' })).toEqual({ date: 'mar 2027' })
    expect(releaseText({ is_coming_soon: true, steam_release_date: t, coming_soon_display: 'date_quarter' })).toEqual({ date: 'T1 2027' })
    expect(releaseText({ is_coming_soon: true, steam_release_date: t, coming_soon_display: 'date_year' })).toEqual({ date: '2027' })
    expect(releaseText({ is_coming_soon: true, coming_soon_display: 'text_tba' })).toEqual({ date: null })
    expect(releaseText({ is_coming_soon: true, custom_release_date_message: 'Brevemente' })).toEqual({ date: 'Brevemente' })
    expect(releaseText({ is_coming_soon: false, steam_release_date: t })).toBeNull()
    expect(releaseText(undefined)).toBeNull()
  })
})
