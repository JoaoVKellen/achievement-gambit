// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { GamePricesView, PriceOffer } from '../../src/shared/api'
import { BuyTab, RESALE_NOTE } from '../../src/renderer/src/components/BuyTab'
import { PriceKeysSection } from '../../src/renderer/src/screens/PriceKeys'
import { installFakeApi } from './fakeApi'

const offer = (shop: string, price: number, extra: Partial<PriceOffer> = {}): PriceOffer => ({
  shop, kind: 'oficial', price, regular: 59.99, cut: Math.round((1 - price / 59.99) * 100), voucher: null, url: `https://itad.link/${shop}/`, currency: 'EUR', ...extra
})
const keys: PriceOffer = { shop: 'Lojas de keys', kind: 'keys', price: 19.2, regular: null, cut: 0, voucher: null, url: 'https://gg.deals/game/cp/', currency: 'EUR' }
const view = (over: Partial<GamePricesView> = {}): GamePricesView => {
  const official = [offer('Fanatical', 24.49, { voucher: 'NATAL10' }), offer('Steam', 29.99)]
  return {
    status: 'ok', fetchedAt: Math.floor(Date.now() / 1000) - 7200, keys: { itad: true, ggdeals: true },
    cheapest: keys, cheapestOfficial: official[0], official, keyshop: keys, ggdealsUrl: keys.url,
    historyLow: { price: 14.99, currency: 'EUR', shop: 'GOG', at: Math.floor(new Date(2025, 10, 28).getTime() / 1000) },
    owned: ['steam'], problems: [], ...over
  }
}

describe('separador Comprar', () => {
  it('mostra o mais barato (key, com etiqueta), a alternativa oficial, o mínimo e as lojas', async () => {
    const api = installFakeApi({ getGamePrices: vi.fn(async () => view()) })
    render(<BuyTab gameId={7} />)
    expect(await screen.findByText('Mais barato agora')).toBeTruthy()
    expect(screen.getByRole('note').textContent).toBe('Já tens este jogo na Steam.')
    expect(screen.getAllByText(RESALE_NOTE)).toHaveLength(2)
    expect(screen.getByText(/Na loja oficial mais barata/).textContent).toContain('Fanatical')
    expect(screen.getByText(/Mínimo histórico/).textContent).toMatch(/14,99\s€ na GOG, a 28 nov 2025/)
    expect(screen.getByText(/atualizados há 2 horas/)).toBeTruthy()
    const shops = within(screen.getByRole('list', { name: 'Lojas oficiais' })).getAllByRole('listitem')
    expect(shops.map((li) => li.textContent?.split(/\d/)[0])).toEqual(['Fanatical', 'Steam'])
    fireEvent.click(screen.getByRole('button', { name: 'Comprar na Steam' }))
    expect(api.openPriceOffer).toHaveBeenCalledWith(7, 'https://itad.link/Steam/')
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas as ofertas' }))
    expect(api.openPriceOffer).toHaveBeenLastCalledWith(7, 'https://gg.deals/game/cp/')
  })

  it('Copiar copia o código de desconto', async () => {
    installFakeApi({ getGamePrices: vi.fn(async () => view()) })
    const writeText = vi.fn(async () => undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    render(<BuyTab gameId={7} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Copiar o código NATAL10' }))
    expect(writeText).toHaveBeenCalledWith('NATAL10')
    expect(await screen.findByRole('button', { name: 'Copiar o código NATAL10' })).toHaveProperty('textContent', 'Copiado')
  })

  it('Atualizar preços pede sem cache e mostra o resultado novo', async () => {
    const getGamePrices = vi.fn(async (_id: number, refresh?: boolean) =>
      refresh ? view({ fetchedAt: Math.floor(Date.now() / 1000), cheapest: offer('GOG', 9.99), keyshop: null, official: [offer('GOG', 9.99)] }) : view()
    )
    installFakeApi({ getGamePrices })
    render(<BuyTab gameId={7} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Atualizar preços' }))
    await waitFor(() => expect(screen.getByText(/atualizados agora mesmo/)).toBeTruthy())
    expect(getGamePrices).toHaveBeenLastCalledWith(7, true)
    expect(screen.queryByText('Lojas de keys')).toBeNull()
  })

  it('sem chaves convida a configurar; fontes com problemas aparecem; jogo inexistente diz-se', async () => {
    const onOpenSettings = vi.fn()
    installFakeApi({
      getGamePrices: vi.fn(async () =>
        view({ keys: { itad: false, ggdeals: false }, cheapest: offer('Steam', 29.99), cheapestOfficial: offer('Steam', 29.99), official: [offer('Steam', 29.99)], keyshop: null, ggdealsUrl: null, historyLow: null, owned: [], problems: [{ source: 'steam', kind: 'erro' }] })
      )
    })
    const { unmount } = render(<BuyTab gameId={7} onOpenSettings={onOpenSettings} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Definições › Preços' }))
    expect(onOpenSettings).toHaveBeenCalled()
    expect(screen.getByText(/Steam não respondeu: mostro os últimos preços guardados/)).toBeTruthy()
    unmount()
    installFakeApi({ getGamePrices: vi.fn(async () => view({ status: 'nao-encontrado', cheapest: null, cheapestOfficial: null, official: [], keyshop: null, historyLow: null })) })
    render(<BuyTab gameId={8} />)
    expect(await screen.findByText('Não encontrei este jogo nas lojas.')).toBeTruthy()
  })
})

describe('Definições › Preços', () => {
  it('guarda uma chave, diz quando a fonte a recusa e tira a chave guardada', async () => {
    const setPriceKey = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: 'invalida' })
      .mockResolvedValueOnce({ ok: true, checked: true })
    const api = installFakeApi({ setPriceKey })
    render(<PriceKeysSection keys={{ itad: false, ggdeals: true }} />)
    const input = screen.getByLabelText('Chave do IsThereAnyDeal')
    fireEvent.change(input, { target: { value: 'abc-1234567890-xyz' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar a chave do IsThereAnyDeal' }))
    expect(await screen.findByText(/O IsThereAnyDeal recusou esta chave/)).toBeTruthy()
    fireEvent.change(input, { target: { value: 'abc-1234567890-xyz' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar a chave do IsThereAnyDeal' }))
    expect(await screen.findByText('Chave guardada e confirmada.')).toBeTruthy()
    expect(setPriceKey).toHaveBeenCalledWith('itad', 'abc-1234567890-xyz')
    // o GG.deals já tem chave: mostra o estado e deixa tirá-la
    expect(screen.queryByLabelText('Chave do GG.deals')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tirar a chave do GG.deals' }))
    expect(api.clearPriceKey).toHaveBeenCalledWith('ggdeals')
  })
})
