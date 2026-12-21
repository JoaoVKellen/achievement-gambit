// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { GamePricesView, PriceOffer } from '../../src/shared/api'
import { BuyTab, RESALE_NOTE } from '../../src/renderer/src/components/BuyTab'
import { ImageKeySection, PriceKeysSection } from '../../src/renderer/src/screens/PriceKeys'
import { installFakeApi } from './fakeApi'

const AKS = 'https://www.allkeyshop.com/blog/buy-cp-cd-key-compare-prices/'
const offer = (shop: string, price: number, extra: Partial<PriceOffer> = {}): PriceOffer => ({
  shop, kind: 'oficial', price, regular: null, cut: 0, voucher: null, url: AKS, currency: 'EUR', via: 'allkeyshop', ...extra
})
const steam = offer('Steam', 29.99, { regular: 59.99, cut: 50, url: 'https://store.steampowered.com/app/1/', via: undefined })
const kinguin = offer('Kinguin', 18.37, { kind: 'keys', voucher: 'AKSGAME', region: 'GLOBAL STEAM CD KEY' })
const g2a = offer('G2A', 19.5, { kind: 'keys', edition: 'Ultimate Edition', region: 'EU STEAM CD KEY' })
const gg = offer('GG.deals (melhor oferta)', 19.2, { kind: 'keys', url: 'https://gg.deals/game/cp/', via: 'ggdeals' })
const view = (over: Partial<GamePricesView> = {}): GamePricesView => {
  const official = [offer('Fanatical', 22.49, { voucher: 'NATAL10', region: 'EU STEAM CD KEY' }), steam]
  return {
    status: 'ok', fetchedAt: Math.floor(Date.now() / 1000) - 7200, keys: { ggdeals: true },
    cheapest: kinguin, cheapestOfficial: official[0], official, keyshop: kinguin, keyshops: [kinguin, gg, g2a],
    allkeyshopUrl: AKS, ggdealsUrl: gg.url,
    historyLow: { price: 14.99, currency: 'EUR', shop: 'GOG.com', at: Math.floor(new Date(2025, 10, 28).getTime() / 1000) },
    historyLowKeys: { price: 9.8, currency: 'EUR', shop: 'Kinguin', at: null },
    owned: ['steam'], problems: [], ...over
  }
}

describe('separador Comprar', () => {
  it('mostra o mais barato (key, com etiqueta), a alternativa oficial, os mínimos e as lojas', async () => {
    const api = installFakeApi({ getGamePrices: vi.fn(async () => view()) })
    render(<BuyTab gameId={7} />)
    expect(await screen.findByText('Mais barato agora')).toBeTruthy()
    expect(screen.getByRole('note').textContent).toBe('Já tens este jogo na Steam.')
    expect(screen.getAllByText(RESALE_NOTE)).toHaveLength(2)
    expect(screen.getByText(/Na loja oficial mais barata/).textContent).toContain('Fanatical')
    const low = screen.getByText(/Mínimo histórico/).textContent ?? ''
    expect(low).toMatch(/lojas oficiais 14,99\s€ na GOG\.com, a 28 nov 2025/)
    expect(low).toMatch(/lojas de keys 9,80\s€ na Kinguin/)
    expect(screen.getByText(/atualizados há 2 horas/)).toBeTruthy()
    const shops = within(screen.getByRole('list', { name: 'Lojas oficiais' })).getAllByRole('listitem')
    expect(shops.map((li) => li.firstElementChild?.firstElementChild?.textContent)).toEqual(['Fanatical', 'Steam'])
    expect(shops[0].textContent).toContain('ativa em EU STEAM CD KEY')
    const keyshops = within(screen.getByRole('list', { name: 'Lojas de keys' })).getAllByRole('listitem')
    expect(keyshops.map((li) => li.firstElementChild?.firstElementChild?.textContent)).toEqual(['Kinguin', 'GG.deals (melhor oferta)', 'G2A'])
    expect(keyshops[2].textContent).toContain('Ultimate Edition · ativa em EU STEAM CD KEY')
    // a Steam compra-se direto; as outras lojas abrem na Allkeyshop, que tem o link de cada uma
    fireEvent.click(screen.getByRole('button', { name: 'Comprar: Steam' }))
    expect(api.openPriceOffer).toHaveBeenCalledWith(7, 'https://store.steampowered.com/app/1/')
    fireEvent.click(within(screen.getByRole('list', { name: 'Lojas oficiais' })).getByRole('button', { name: 'Ver na Allkeyshop: Fanatical' }))
    expect(api.openPriceOffer).toHaveBeenLastCalledWith(7, AKS)
    fireEvent.click(screen.getByRole('button', { name: 'Ver no GG.deals: GG.deals (melhor oferta)' }))
    expect(api.openPriceOffer).toHaveBeenLastCalledWith(7, 'https://gg.deals/game/cp/')
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas na Allkeyshop' }))
    expect(api.openPriceOffer).toHaveBeenLastCalledWith(7, AKS)
    expect(screen.getByRole('link', { name: 'Allkeyshop' }).getAttribute('href')).toBe('https://www.allkeyshop.com/')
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
      refresh ? view({ fetchedAt: Math.floor(Date.now() / 1000), cheapest: offer('GOG', 9.99), keyshop: null, keyshops: [], official: [offer('GOG', 9.99)] }) : view()
    )
    installFakeApi({ getGamePrices })
    render(<BuyTab gameId={7} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Atualizar preços' }))
    await waitFor(() => expect(screen.getByText(/atualizados agora mesmo/)).toBeTruthy())
    expect(getGamePrices).toHaveBeenLastCalledWith(7, true)
    expect(screen.queryByText('Lojas de keys')).toBeNull()
  })

  it('sem a chave do GG.deals sugere-a no fim; fontes com problemas aparecem; jogo inexistente diz-se', async () => {
    const onOpenSettings = vi.fn()
    installFakeApi({
      getGamePrices: vi.fn(async () =>
        view({ keys: { ggdeals: false }, cheapest: steam, cheapestOfficial: steam, official: [steam], keyshop: null, keyshops: [], ggdealsUrl: null, historyLow: null, historyLowKeys: null, owned: [], problems: [{ source: 'allkeyshop', kind: 'erro' }, { source: 'steam', kind: 'limite' }] })
      )
    })
    const { unmount } = render(<BuyTab gameId={7} onOpenSettings={onOpenSettings} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Definições › Preços e imagens' }))
    expect(onOpenSettings).toHaveBeenCalled()
    expect(screen.getByText(/Allkeyshop não respondeu e Steam pediu para esperar um pouco: mostro os últimos preços guardados/)).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'GG.deals' })).toBeNull()
    unmount()
    installFakeApi({ getGamePrices: vi.fn(async () => view({ status: 'nao-encontrado', cheapest: null, cheapestOfficial: null, official: [], keyshop: null, keyshops: [], historyLow: null, historyLowKeys: null })) })
    render(<BuyTab gameId={8} />)
    expect(await screen.findByText('Não encontrei este jogo nas lojas.')).toBeTruthy()
  })
})

describe('Definições › Preços', () => {
  it('só pede a chave do GG.deals: guarda, diz quando é recusada e tira a guardada', async () => {
    const setPriceKey = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: 'invalida' })
      .mockResolvedValueOnce({ ok: true, checked: true })
    installFakeApi({ setPriceKey })
    const { unmount } = render(<PriceKeysSection keys={{ ggdeals: false }} />)
    expect(screen.queryByText(/IsThereAnyDeal/)).toBeNull()
    expect(screen.getByText(/funcionam sem chave/)).toBeTruthy()
    const input = screen.getByLabelText('Chave do GG.deals')
    fireEvent.change(input, { target: { value: 'abc-1234567890-xyz' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar a chave do GG.deals' }))
    expect(await screen.findByText(/O GG.deals recusou esta chave/)).toBeTruthy()
    fireEvent.change(input, { target: { value: 'abc-1234567890-xyz' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar a chave do GG.deals' }))
    expect(await screen.findByText('Chave guardada e confirmada.')).toBeTruthy()
    expect(setPriceKey).toHaveBeenCalledWith('ggdeals', 'abc-1234567890-xyz')
    unmount()
    const api = installFakeApi()
    render(<PriceKeysSection keys={{ ggdeals: true }} />)
    expect(screen.queryByLabelText('Chave do GG.deals')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tirar a chave do GG.deals' }))
    expect(api.clearPriceKey).toHaveBeenCalledWith('ggdeals')
  })
})

describe('Definições › Imagens dos jogos', () => {
  it('guarda a chave da SteamGridDB e tira-a', async () => {
    const api = installFakeApi()
    const { unmount } = render(<ImageKeySection saved={false} />)
    expect(screen.getByRole('heading', { name: 'Imagens dos jogos' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Preferências › API' }).getAttribute('href')).toBe('https://www.steamgriddb.com/profile/preferences/api')
    fireEvent.change(screen.getByLabelText('Chave da SteamGridDB'), { target: { value: 'a'.repeat(32) } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar a chave da SteamGridDB' }))
    expect(await screen.findByText('Chave guardada e confirmada.')).toBeTruthy()
    expect(api.setImageKey).toHaveBeenCalledWith('a'.repeat(32))
    unmount()
    render(<ImageKeySection saved />)
    fireEvent.click(screen.getByRole('button', { name: 'Tirar a chave da SteamGridDB' }))
    await waitFor(() => expect(api.clearImageKey).toHaveBeenCalled())
  })
})
