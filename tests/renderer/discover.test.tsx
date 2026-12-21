// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { Discover, filterPromos, parseTarget } from '../../src/renderer/src/screens/Discover'
import { Achievements } from '../../src/renderer/src/screens/Achievements'
import { Home } from '../../src/renderer/src/screens/Home'
import { endsLabel } from '../../src/renderer/src/components/Challenges'
import { sortBacklog } from '../../src/renderer/src/components/Backlog'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { discover, installFakeApi } from './fakeApi'
import type { BacklogItem, BacklogView, ChallengesView, DiscoverView, ExploreItem, ExplorePage, ExploreQuery, PromoView, WishlistItemView } from '../../src/shared/api'

const promo = (p: Partial<PromoView> & { appId: number; name: string }): PromoView => {
  const base = { imageUrl: null, price: 9.99, regular: 19.99, cut: 50, currency: 'EUR', endsAt: null, owned: false, wishlistId: null, historyLow: null, atHistoryLow: false, ...p }
  return { ...base, best: p.best ?? { price: base.price, currency: base.currency, shop: 'Steam', kind: 'oficial', cut: base.cut } }
}
const KINGUIN = { price: 19.4, currency: 'EUR', shop: 'Kinguin', kind: 'keys' as const, cut: 68 }
const wish = (w: Partial<WishlistItemView> & { id: number; title: string }): WishlistItemView => ({
  appId: 100, imageUrl: null, source: 'steam', addedAt: 1, target: null, alert: true, official: null, keyshop: null, best: null,
  historyLow: null, atTarget: false, owned: false, allkeyshopUrl: null, ggdealsUrl: null, fetchedAt: null, ...w
})

describe('Loja', () => {
  it('a barra lateral mostra a Loja no lugar da Descobrir', async () => {
    installFakeApi()
    render(<App />)
    const nav = await screen.findByRole('navigation', { name: 'Navegação principal' })
    expect(nav.textContent).not.toContain('Percurso')
    expect(nav.textContent).not.toContain('Descobrir')
    fireEvent.click(within(nav).getByRole('button', { name: 'Loja' }))
    expect(await screen.findByRole('heading', { name: 'Loja' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Destaques' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('Destaques: o destaque com o preço mais baixo e as promoções da Steam, que abrem a página do jogo', async () => {
    const view: DiscoverView = {
      ...discover,
      featured: { promo: promo({ appId: 100, name: 'Chrono Reach', price: 23.99, regular: 59.99, cut: 60, atHistoryLow: true, wishlistId: 1, best: KINGUIN }), keyshop: { shop: 'Allkeyshop · Kinguin', kind: 'keys', price: 19.4, regular: null, cut: 0, voucher: null, url: 'https://www.allkeyshop.com/x', currency: 'EUR' }, inWishlist: true },
      promos: [promo({ appId: 100, name: 'Chrono Reach', price: 23.99, atHistoryLow: true, wishlistId: 1 }), promo({ appId: 400, name: 'Owned Game', owned: true }), promo({ appId: 5, name: 'Caro', price: 39.99, regular: 59.99 }), promo({ appId: 6, name: 'Keys baratas', price: 29.99, regular: 59.99, best: { price: 12.5, currency: 'EUR', shop: 'Kinguin', kind: 'keys', cut: 79 } })]
    }
    const api = installFakeApi({ getDiscover: async () => view })
    render(<Discover />)
    const hero = await screen.findByTestId('discover-featured')
    expect(hero.textContent).toContain('NA TUA LISTA DE DESEJOS')
    // o destaque mostra sempre o preço mais baixo, com a loja, e o da Steam por baixo
    expect(hero.textContent).toContain('-68%')
    expect(hero.textContent).toContain('19,40 €')
    expect(hero.textContent).toContain('na Kinguin')
    expect(hero.textContent).toContain('KEY')
    expect(hero.textContent).toContain('Na Steam: 23,99 €')
    expect(hero.textContent).toContain('O preço mais baixo de sempre na Steam. Nas lojas de keys está ainda mais barato.')
    // as promoções: o preço mais baixo e a loja; os filtros
    const cards = screen.getAllByTestId('promo-card')
    expect(cards).toHaveLength(4)
    expect(cards[3].textContent).toContain('12,50 €')
    expect(cards[3].textContent).toContain('na Kinguin')
    expect(cards[1].textContent).toContain('Já tens')
    fireEvent.click(screen.getByRole('button', { name: 'Que não tens' }))
    expect(screen.getAllByTestId('promo-card')).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: 'Juntar Caro à lista de desejos' }))
    expect(api.addToWishlist).toHaveBeenCalledWith({ appId: 5, title: 'Caro', imageUrl: null })
    fireEvent.click(screen.getByRole('button', { name: 'Allkeyshop ↗' }))
    expect(api.openDiscoverLink).toHaveBeenCalledWith({ to: 'allkeyshop' })

    // Comparar preços abre a página do jogo, no separador Comprar
    fireEvent.click(within(hero).getByRole('button', { name: 'Comparar preços' }))
    expect(await screen.findByTestId('store-game')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Comprar' }).some((b) => b.getAttribute('aria-pressed') === 'true')).toBe(true)
    await waitFor(() => expect(api.getStorePrices).toHaveBeenCalledWith({ appId: 100, title: 'Chrono Reach' }, undefined))
    // voltar: a Loja está como estava (o filtro das promoções também)
    fireEvent.click(screen.getByRole('button', { name: 'Loja' }))
    expect(screen.queryByTestId('store-game')).toBeNull()
    expect(screen.getAllByTestId('promo-card')).toHaveLength(3)
    // abrir uma promoção
    fireEvent.click(screen.getByRole('button', { name: 'Ver Keys baratas' }))
    await waitFor(() => expect(api.getStoreGame).toHaveBeenCalledWith({ appId: 6, title: 'Keys baratas' }))
    expect(screen.getByRole('heading', { name: 'Keys baratas' })).toBeTruthy()
  })

  it('Lista de desejos: o preço mais baixo, alvo, alerta e ofertas na página do jogo', async () => {
    const view: DiscoverView = {
      ...discover,
      wishlist: [wish({
        id: 1, title: 'Chrono Reach', target: 25, atTarget: true,
        official: { shop: 'Steam', kind: 'oficial', price: 23.99, regular: 59.99, cut: 60, voucher: null, url: 'https://store.steampowered.com/app/100/', currency: 'EUR' },
        best: { shop: 'GG.deals (melhor oferta)', kind: 'keys', price: 19.4, regular: null, cut: 0, voucher: null, url: 'https://gg.deals/game/x/', currency: 'EUR', via: 'ggdeals' }
      }), wish({ id: 2, appId: null, title: 'Sem Steam' })]
    }
    const api = installFakeApi({ getDiscover: async () => view })
    render(<Discover />)
    fireEvent.click(await screen.findByRole('button', { name: 'Lista de desejos (2)' }))
    const row = screen.getAllByTestId('wish-row')[0]
    // a primeira coluna de preços é o melhor preço, com o nome curto da loja e a etiqueta de keys
    expect(row.textContent).toContain('19,40 €na GG.dealsKEY')
    expect(row.textContent).toContain('-60% · Steam')
    expect(row.textContent).toContain('✓ No teu alvo')
    const input = screen.getByRole('textbox', { name: 'Preço alvo de Chrono Reach' }) as HTMLInputElement
    expect(input.value).toBe('25,00')
    fireEvent.change(input, { target: { value: '19,5' } })
    fireEvent.blur(input)
    expect(api.setWishlistTarget).toHaveBeenCalledWith(1, 19.5)
    fireEvent.click(screen.getByRole('button', { name: 'Desligar o alerta de Chrono Reach' }))
    expect(api.setWishlistAlert).toHaveBeenCalledWith(1, false)
    // sem appid da Steam, as ofertas abrem fora
    fireEvent.click(screen.getByRole('button', { name: 'Ver ofertas de Sem Steam' }))
    expect(api.openDiscoverLink).toHaveBeenCalledWith({ to: 'ofertas', wishlistId: 2 })
    // com appid, abrem a página do jogo no Comprar
    fireEvent.click(screen.getByRole('button', { name: 'Ver ofertas de Chrono Reach' }))
    expect(await screen.findByTestId('store-game')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Comprar' }).some((b) => b.getAttribute('aria-pressed') === 'true')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Loja' }))
    expect(screen.getAllByTestId('wish-row')).toHaveLength(2)
  })

  it('Catálogo: predefinições, Mais, loja, ordenar e Ver mais; sempre o preço mais baixo', async () => {
    const item = (x: Partial<ExploreItem> & { key: string; name: string }): ExploreItem => ({
      stores: ['steam'], appId: null, imageUrl: null, released: null, soon: false, preorder: false, isNew: false, deck: null, free: false,
      official: null, best: null, atHistoryLow: false, owned: false, wishlistId: null, ...x
    })
    const page0: ExplorePage = {
      items: [
        item({ key: 'steam:6', appId: 6, name: 'Keys baratas', deck: 'verificado', official: { price: 29.99, regular: 59.99, cut: 50, currency: 'EUR', shop: 'Steam' }, best: { price: 12.5, currency: 'EUR', shop: 'Kinguin', kind: 'keys', cut: 79 } }),
        item({ key: 'epic:free-now', stores: ['epic'], name: 'Free Now', free: true }),
        item({ key: 'gog:1', stores: ['gog'], name: 'Na GOG', official: { price: 4.99, regular: 9.99, cut: 50, currency: 'EUR', shop: 'GOG' }, best: { price: 4.99, currency: 'EUR', shop: 'GOG', kind: 'oficial', cut: 50 }, atHistoryLow: true })
      ],
      total: 1240, hasMore: true, problems: [], note: null
    }
    const page1: ExplorePage = { items: [item({ key: 'steam:7', appId: 7, name: 'Página dois', owned: true })], total: 1240, hasMore: false, problems: ['gog'], note: null }
    const getExplore = vi.fn(async (q: ExploreQuery) => (q.page === 0 ? page0 : page1))
    const api = installFakeApi({ getExplore })
    render(<Discover />)
    await screen.findByRole('heading', { name: 'Loja' })
    // o catálogo só carrega quando se abre
    expect(getExplore).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Catálogo' }))
    const cards = await screen.findAllByTestId('explore-card')
    expect(cards).toHaveLength(3)
    expect(getExplore).toHaveBeenCalledWith({ preset: 'promo', store: 'all', sort: 'pop', genre: null, notOwned: false, withAch: false, page: 0 })
    expect(screen.getByText('A mostrar 3 de 1.240')).toBeTruthy()
    // o preço mais baixo, a loja com KEY e o oficial ao lado
    expect(cards[0].textContent).toContain('-79%')
    expect(cards[0].textContent).toContain('12,50 €')
    expect(cards[0].textContent).toContain('na Kinguin')
    expect(cards[0].textContent).toContain('KEY')
    expect(cards[0].textContent).toContain('Steam 29,99 €')
    expect(cards[0].textContent).toContain('Deck')
    expect(cards[1].textContent).toContain('Grátis')
    expect(cards[2].textContent).toContain('na GOG')
    expect(cards[2].textContent).toContain('▼ Mínimo histórico')
    // coração só nos jogos da Steam; sem appid, o jogo abre na loja dele
    fireEvent.click(screen.getByRole('button', { name: 'Juntar Keys baratas à lista de desejos' }))
    expect(api.addToWishlist).toHaveBeenCalledWith({ appId: 6, title: 'Keys baratas', imageUrl: null })
    expect(screen.queryByRole('button', { name: 'Juntar Na GOG à lista de desejos' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Ver Na GOG na GOG' }))
    expect(api.openDiscoverLink).toHaveBeenCalledWith({ to: 'explorar', key: 'gog:1' })

    // Ver mais: a página seguinte junta-se às outras
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais' }))
    await waitFor(() => expect(screen.getAllByTestId('explore-card')).toHaveLength(4))
    expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }))
    expect(screen.getByText('Chegaste ao fim.')).toBeTruthy()
    expect(screen.getByText(/A GOG não respondeu agora/)).toBeTruthy()

    // com appid da Steam, o jogo abre dentro da app; voltar não perde as páginas lidas
    fireEvent.click(screen.getByRole('button', { name: 'Ver Keys baratas' }))
    expect(await screen.findByTestId('store-game')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Loja' }))
    expect(screen.getAllByTestId('explore-card')).toHaveLength(4)
    const calls = getExplore.mock.calls.length

    // trocar de separador também não perde o catálogo
    fireEvent.click(screen.getByRole('button', { name: 'Destaques' }))
    fireEvent.click(screen.getByRole('button', { name: 'Catálogo' }))
    expect(screen.getAllByTestId('explore-card')).toHaveLength(4)
    expect(getExplore.mock.calls.length).toBe(calls)

    // predefinição, loja e ordem: recomeça da primeira página
    fireEvent.click(screen.getByRole('button', { name: 'Populares' }))
    await waitFor(() => expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ preset: 'pop', page: 0 })))
    fireEvent.click(screen.getByRole('button', { name: 'GOG' }))
    await waitFor(() => expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ store: 'gog', page: 0 })))
    fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar' }), { target: { value: 'price' } })
    await waitFor(() => expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'price' })))

    // Mais: listas e género, com etiquetas para tirar
    fireEvent.click(screen.getByRole('button', { name: 'Mais' }))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Só o que não tens' }))
    await waitFor(() => expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ notOwned: true })))
    fireEvent.click(screen.getByRole('button', { name: 'RPG' }))
    await waitFor(() => expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ genre: 'rpg' })))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Pré-compras' }))
    await waitFor(() => expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ preset: 'pre' })))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tirar o filtro RPG' }))
    await waitFor(() => expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ genre: null, notOwned: true, preset: 'pre' })))
  })

  it('barra de pesquisa: procura em todas as lojas a partir de qualquer separador; Esc volta ao que estava', async () => {
    const hk: ExploreItem = {
      key: 'steam:7', stores: ['steam', 'gog'], appId: 7, name: 'Hollow Knight', imageUrl: null, released: null, soon: false, preorder: false, isNew: false, deck: null, free: false,
      official: { price: 14.79, regular: 14.79, cut: 0, currency: 'EUR', shop: 'Steam' }, best: { price: 9.1, currency: 'EUR', shop: 'Eneba', kind: 'keys', cut: 38 },
      atHistoryLow: false, owned: false, wishlistId: null
    }
    const getExplore = vi.fn(async (q: ExploreQuery): Promise<ExplorePage> => ({ items: q.term ? [hk] : [], total: q.term ? 1 : 0, hasMore: false, problems: [], note: null }))
    const view: DiscoverView = {
      ...discover,
      featured: { promo: promo({ appId: 100, name: 'Chrono Reach', price: 23.99, regular: 59.99, cut: 60 }), keyshop: null, inWishlist: false },
      wishlist: [wish({ id: 1, title: 'Na minha lista' })]
    }
    const api = installFakeApi({ getExplore, getDiscover: async () => view })
    render(<Discover />)
    const box = await screen.findByRole('searchbox', { name: 'Procurar jogos à venda' })
    expect(await screen.findByTestId('discover-featured')).toBeTruthy()
    // escolhe outra predefinição no catálogo antes de procurar
    fireEvent.click(screen.getByRole('button', { name: 'Catálogo' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Até 10 €' }))
    await waitFor(() => expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ preset: 'u10' })))
    fireEvent.click(screen.getByRole('button', { name: 'Lista de desejos (1)' }))
    expect(screen.getByText('Na minha lista')).toBeTruthy()

    fireEvent.change(box, { target: { value: '  hollow ' } })
    await waitFor(() => expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ term: 'hollow', preset: 'pop', page: 0 })), { timeout: 2000 })
    expect(await screen.findByRole('heading', { name: 'Resultados' })).toBeTruthy()
    // a procurar, os separadores e a lista escondem-se
    expect(screen.queryByRole('button', { name: 'Destaques' })).toBeNull()
    expect(screen.queryByText('Na minha lista')).toBeNull()
    const card = await screen.findByTestId('explore-card')
    expect(card.textContent).toContain('9,10 €')
    expect(card.textContent).toContain('na Eneba')
    fireEvent.click(within(card).getByRole('button', { name: 'Juntar Hollow Knight à lista de desejos' }))
    expect(api.addToWishlist).toHaveBeenCalledWith({ appId: 7, title: 'Hollow Knight', imageUrl: null })

    // Esc limpa e volta ao separador e à predefinição de antes
    fireEvent.keyDown(box, { key: 'Escape' })
    expect((box as HTMLInputElement).value).toBe('')
    await waitFor(() => expect(getExplore).toHaveBeenLastCalledWith(expect.not.objectContaining({ term: expect.anything() })))
    expect(getExplore).toHaveBeenLastCalledWith(expect.objectContaining({ preset: 'u10', page: 0 }))
    expect(await screen.findByText('Na minha lista')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Lista de desejos (1)' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('pesquisa sem resultados diz o que procurou', async () => {
    installFakeApi({ getExplore: async () => ({ items: [], total: 0, hasMore: false, problems: [], note: null }) })
    render(<Discover />)
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Procurar jogos à venda' }), { target: { value: 'zzqx' } })
    expect(await screen.findByText('Nenhum jogo com «zzqx» na Steam, Epic ou GOG. Confirma o nome.', undefined, { timeout: 2000 })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Limpar a pesquisa' }))
    expect(await screen.findByRole('button', { name: 'Destaques' })).toBeTruthy()
  })

  it('explica porque a lista da Steam não veio', async () => {
    installFakeApi({ getDiscover: async () => ({ ...discover, wishlistStatus: 'sem-chave' }) })
    render(<Discover />)
    fireEvent.click(await screen.findByRole('button', { name: 'Lista de desejos' }))
    expect((await screen.findByRole('note')).textContent).toContain('guarda a chave da Steam em Definições')
  })

  it('preço alvo aceita vírgula ou ponto; vazio tira o alvo', () => {
    expect(parseTarget('19,99')).toBe(19.99)
    expect(parseTarget(' 20 € ')).toBe(20)
    expect(parseTarget('')).toBeNull()
    expect(parseTarget('abc')).toBeUndefined()
    expect(parseTarget('-1')).toBeUndefined()
    expect(filterPromos([promo({ appId: 1, name: 'a', price: 15 }), promo({ appId: 2, name: 'b', price: 15.01 })], 'ate15').map((p) => p.appId)).toEqual([1])
  })
})

const item = (b: Partial<BacklogItem> & { gameId: number; name: string }): BacklogItem => ({
  coverUrl: null, steamAppId: null, platforms: ['steam'], unlocked: 5, total: 10, left: 5, leftRare: 0, hoursLeft: 5, hoursPlayed: 10, lastPlayedAt: 1000, ...b
})

describe('Conquistas › Backlog', () => {
  it('mostra os jogos por acabar, ordena e tira do backlog', async () => {
    const view: BacklogView = {
      items: [item({ gameId: 1, name: 'Alfa', left: 9, leftRare: 2, hoursLeft: 3, lastPlayedAt: 5000 }), item({ gameId: 2, name: 'Beta', left: 2, hoursLeft: 12, lastPlayedAt: 100 })],
      hidden: [{ gameId: 3, name: 'Gama' }],
      totals: { games: 2, left: 11, hoursLeft: 15, xpLeft: 550 }
    }
    const api = installFakeApi({ getBacklog: async () => view })
    render(<Achievements initialTab="backlog" />)
    const rows = await screen.findAllByTestId('backlog-row')
    expect(rows.map((r) => r.textContent?.includes('Beta'))).toEqual([true, false])
    expect(rows[1].textContent).toContain('faltam 9 (2 raras)')
    expect(screen.getByText('≈ 15 h')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Mais rápidos' }))
    expect(screen.getAllByTestId('backlog-row')[0].textContent).toContain('Alfa')
    fireEvent.click(screen.getAllByRole('button', { name: 'Tirar do backlog' })[0])
    expect(api.setBacklogHidden).toHaveBeenCalledWith(1, true)
    fireEvent.click(screen.getByRole('button', { name: /1 jogo tirado do backlog/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Voltar a pôr: Gama' }))
    expect(api.setBacklogHidden).toHaveBeenCalledWith(3, false)
  })

  it('abrir um jogo do Backlog e voltar regressa ao Backlog', async () => {
    const view: BacklogView = { items: [item({ gameId: 1, name: 'Alfa' })], hidden: [], totals: { games: 1, left: 5, hoursLeft: 5, xpLeft: 100 } }
    installFakeApi({ getBacklog: async () => view })
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Conquistas' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Backlog' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Alfa' }))
    await screen.findByRole('button', { name: /Jogar|Instalar/ })
    fireEvent.click(within(screen.getByTestId('content')).getAllByRole('button', { name: 'Conquistas' })[0])
    expect(await screen.findByRole('button', { name: 'Abrir Alfa' })).toBeTruthy()
  })

  it('a tab Backlog aparece nas Conquistas', async () => {
    installFakeApi()
    render(<Achievements />)
    fireEvent.click(await screen.findByRole('button', { name: 'Backlog' }))
    expect(await screen.findByText(/Não há jogos a meio/)).toBeTruthy()
  })

  it('ordenações', () => {
    const xs = [item({ gameId: 1, name: 'a', left: 3, hoursLeft: null, lastPlayedAt: null }), item({ gameId: 2, name: 'b', left: 1, hoursLeft: 9, lastPlayedAt: 50 })]
    expect(sortBacklog(xs, 'quase').map((x) => x.gameId)).toEqual([2, 1])
    expect(sortBacklog(xs, 'rapidos').map((x) => x.gameId)).toEqual([2, 1])
    expect(sortBacklog(xs, 'esquecidos').map((x) => x.gameId)).toEqual([1, 2])
  })
})

describe('Início › Desafios', () => {
  const ends = Math.floor(new Date(2026, 11, 27, 23, 59, 59).getTime() / 1000)
  const view: ChallengesView = {
    week: [
      { id: 1, period: 'semana', kind: 'raras', title: '3 conquistas raras', description: 'Desbloqueia 3 conquistas que menos de 10% dos jogadores têm.', progress: 2, target: 3, unit: null, xp: 150, rewardTitle: null, completedAt: null, hintGameId: null, canSwap: true },
      { id: 2, period: 'semana', kind: 'dias-seguidos', title: '5 dias seguidos', description: 'Joga pelo menos 30 min em 5 dias seguidos.', progress: 5, target: 5, unit: null, xp: 150, rewardTitle: null, completedAt: 10, hintGameId: null, canSwap: false },
      { id: 3, period: 'semana', kind: 'acabar-backlog', title: 'Acaba um jogo do backlog', description: 'O Neon está a 4 conquistas dos 100%.', progress: 0, target: 1, unit: null, xp: 150, rewardTitle: null, completedAt: null, hintGameId: 9, canSwap: true }
    ],
    month: { id: 4, period: 'mes', kind: 'mes-backlog', title: 'Mestre do Gambit', description: 'Desbloqueia 20 conquistas em jogos do teu backlog.', progress: 9, target: 20, unit: null, xp: 1000, rewardTitle: 'Grão-Mestre', completedAt: null, hintGameId: null, canSwap: false },
    weekEndsAt: ends,
    monthEndsAt: Math.floor(new Date(2026, 11, 31, 23, 59, 59).getTime() / 1000),
    swapUsed: false
  }

  it('3 da semana e o do mês, com troca e atalho para o backlog', async () => {
    const swapped: ChallengesView = { ...view, swapUsed: true, week: view.week.map((c) => ({ ...c, canSwap: false })) }
    const swap = vi.fn(async () => swapped)
    installFakeApi({ getChallenges: async () => view, swapChallenge: swap })
    let backlog = 0
    render(<LaunchProvider><Home onOpenGame={() => undefined} onNavigate={() => undefined} onOpenBacklog={() => void backlog++} /></LaunchProvider>)
    const cards = await screen.findAllByTestId('challenge')
    expect(cards).toHaveLength(3)
    expect(cards[0].textContent).toContain('67%')
    expect(cards[0].textContent).toContain('2 de 3')
    expect(cards[1].textContent).toContain('Cumprido')
    const month = screen.getByTestId('challenge-month')
    expect(month.textContent).toContain('Desafio de dezembro')
    expect(month.textContent).toContain('Título «Grão-Mestre»')
    expect(month.textContent).toContain('+1.000 XP')
    fireEvent.click(screen.getByRole('button', { name: 'Ver o backlog ›' }))
    expect(backlog).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Trocar o desafio 3 conquistas raras' }))
    expect(swap).toHaveBeenCalledWith(1)
    await waitFor(() => expect(screen.queryAllByRole('button', { name: /Trocar o desafio/ })).toHaveLength(0))
    expect(screen.getByText(/já trocaste um esta semana/)).toBeTruthy()
  })

  it('texto do fim da semana', () => {
    const now = new Date(2026, 11, 21, 10).getTime()
    expect(endsLabel(Math.floor(new Date(2026, 11, 27, 23, 59, 59).getTime() / 1000), now)).toBe('Terminam domingo, 27 dez · faltam 7 dias')
    expect(endsLabel(Math.floor(new Date(2026, 11, 27, 23, 59, 59).getTime() / 1000), new Date(2026, 11, 27, 9).getTime())).toBe('Terminam domingo, 27 dez · último dia')
  })
})

describe('Loja › Grátis para ficar e mais jogos na pesquisa', () => {
  it('mostra as ofertas com a loja e a data, e abre a oferta', async () => {
    const endsAt = Math.floor(Date.now() / 1000) + 3 * 24 * 3600
    const api = installFakeApi({ getGiveaways: vi.fn(async () => ({ problem: false, items: [{ id: 7, title: 'Hades', store: 'epic' as const, worth: 24.99, imageUrl: null, endsAt, url: 'https://www.gamerpower.com/open/hades' }] })) })
    render(<Discover />)
    fireEvent.click(await screen.findByRole('button', { name: 'Grátis para ficar' }))
    expect(await screen.findByText('Hades')).toBeTruthy()
    expect(screen.getByText(/valia 24,99 \$/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Obter na Epic Games ↗' }))
    await waitFor(() => expect(api.openGiveaway).toHaveBeenCalledWith(7))
  })

  it('ao pesquisar, junta os jogos do catálogo da Allkeyshop com o mesmo nome', async () => {
    const api = installFakeApi({ searchCatalog: vi.fn(async () => [{ name: 'Peggle Deluxe', url: 'https://www.allkeyshop.com/blog/buy-peggle-deluxe-cd-key-compare-prices/' }]) })
    render(<Discover />)
    const box = await screen.findByRole('searchbox')
    fireEvent.change(box, { target: { value: 'peggle' } })
    const link = await screen.findByRole('link', { name: 'Peggle Deluxe ↗' }, { timeout: 2000 })
    expect(link.getAttribute('href')).toContain('allkeyshop.com')
    expect(api.searchCatalog).toHaveBeenCalledWith('peggle')
  })
})
