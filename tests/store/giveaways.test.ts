import { describe, it, expect } from 'vitest'
import { openDatabase } from '../../src/main/db/database'
import { storeCatalog } from '../../src/main/store/allkeyshop'
import { GiveawayService, cleanGiveawayTitle, giveawayStore, parseGiveaways, searchCatalog } from '../../src/main/store/giveaways'
import type { Fetch } from '../../src/main/accounts/types'

const now = Math.floor(Date.UTC(2026, 11, 21) / 1000)
const row = (over: Record<string, unknown> = {}) => ({
  id: 3001, title: 'Hades (Epic Games) Giveaway', worth: '$24.99', thumbnail: 'https://www.gamerpower.com/offers/1/a.jpg', image: 'https://www.gamerpower.com/offers/1b/a.jpg',
  open_giveaway_url: 'https://www.gamerpower.com/open/hades', platforms: 'PC, Epic Games Store', end_date: '2026-12-25 16:00:00', type: 'Game', status: 'Active', ...over
})

describe('Grátis para ficar', () => {
  it('limpa o título, percebe a loja, o valor e a data de fim', () => {
    expect(parseGiveaways([row()], now)).toEqual([{
      id: 3001, title: 'Hades', store: 'epic', worth: 24.99, imageUrl: 'https://www.gamerpower.com/offers/1b/a.jpg',
      endsAt: Math.floor(Date.UTC(2026, 11, 25, 16) / 1000), url: 'https://www.gamerpower.com/open/hades'
    }])
    expect(cleanGiveawayTitle('Unrailed! Free on Steam')).toBe('Unrailed!')
    expect(giveawayStore('PC, GOG')).toBe('gog')
    expect(giveawayStore('PC, Itch.io, DRM-Free')).toBe('itch')
  })

  it('deixa de fora DLC, ofertas acabadas, sem data com "N/A" fica, e links de fora', () => {
    const out = parseGiveaways([
      row({ id: 1, type: 'DLC' }),
      row({ id: 2, end_date: '2026-12-01 00:00:00' }),
      row({ id: 3, end_date: 'N/A', worth: 'N/A' }),
      row({ id: 4, open_giveaway_url: 'https://mau.example/open' }),
      row({ id: 5, status: 'Expired' }),
      'lixo'
    ], now)
    expect(out.map((g) => g.id)).toEqual([3])
    expect(out[0]).toMatchObject({ endsAt: null, worth: null })
  })

  it('guarda 1 h; em erro mostra a última lista e só abre ofertas mostradas', async () => {
    let calls = 0
    let ok = true
    let t = now * 1000
    const http = (async () => {
      calls++
      return ok ? { ok: true, status: 200, json: async () => [row()] } : { ok: false, status: 500, json: async () => ({}) }
    }) as Fetch
    const s = new GiveawayService({ http, now: () => t })
    expect((await s.list()).items).toHaveLength(1)
    await s.list()
    expect(calls).toBe(1)
    t += 61 * 60 * 1000
    ok = false
    expect(await s.list()).toMatchObject({ problem: true, items: [{ id: 3001 }] })
    expect(s.urlOf(3001)).toBe('https://www.gamerpower.com/open/hades')
    expect(s.urlOf(9)).toBeNull()
  })
})

describe('Pesquisa no catálogo da Allkeyshop', () => {
  it('encontra jogos de todas as lojas, primeiro os que começam pelo termo', () => {
    const db = openDatabase(':memory:')
    storeCatalog(db, { status: 'success', games: [{ id: 1, name: 'Peggle Deluxe' }, { id: 2, name: 'Super Peggle Party' }, { id: 3, name: 'World of Warcraft' }] }, now)
    expect(searchCatalog(db, 'peggle').map((m) => m.name)).toEqual(['Peggle Deluxe', 'Super Peggle Party'])
    expect(searchCatalog(db, 'peggle')[0].url).toContain('allkeyshop.com/blog/buy-peggle-deluxe')
    expect(searchCatalog(db, 'p')).toEqual([])
    expect(searchCatalog(db, '100%_')).toEqual([])
  })
})
