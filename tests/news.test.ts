import { describe, it, expect } from 'vitest'
import { newsUrl, plainExcerpt, steamNews } from '../src/main/news'

const reply = (body: unknown, ok = true) => async () => ({ ok, status: ok ? 200 : 500, json: async () => body })

describe('notícias da Steam', () => {
  it('só anúncios oficiais, os mais recentes primeiro, com resumo limpo', async () => {
    const http = async (url: string) => {
      const appid = /appid=(\d+)/.exec(url)?.[1]
      const items = appid === '10'
        ? [
            { gid: '111', title: 'Patch 1.2', contents: '[h1]Novidades[/h1] {STEAM_CLAN_IMAGE}/x.png Corrigimos <b>bugs</b> &amp; mais. https://x.y', date: 100, feed_type: 1 },
            { gid: '112', title: 'Artigo de imprensa', contents: 'texto', date: 300, feed_type: 0, feedname: 'pcgamer' }
          ]
        : [{ gid: '221', title: 'DLC novo', contents: 'Já saiu', date: 200, feedname: 'steam_community_announcements' }]
      return reply({ appnews: { newsitems: items } })()
    }
    const out = await steamNews(http, [{ gameId: 1, name: 'A', steamAppId: 10 }, { gameId: 2, name: 'B', steamAppId: 20 }])
    expect(out.map((n) => n.id)).toEqual(['221', '111'])
    expect(out[1].excerpt).toBe('Novidades Corrigimos bugs & mais.')
    expect(out[1].gameName).toBe('A')
  })
  it('um jogo que falha (ou sem internet) não estraga os outros', async () => {
    let n = 0
    const http = async () => { if (n++ === 0) throw new Error('offline'); return reply({ appnews: { newsitems: [{ gid: '5', title: 'X', date: 1, feed_type: 1 }] } })() }
    const out = await steamNews(http, [{ gameId: 1, name: 'A', steamAppId: 1 }, { gameId: 2, name: 'B', steamAppId: 2 }])
    expect(out).toHaveLength(1)
  })
  it('ignora gids estranhos e corta resumos longos', async () => {
    const out = await steamNews(reply({ appnews: { newsitems: [{ gid: 'javascript:1', title: 'X', date: 1, feed_type: 1 }] } }), [{ gameId: 1, name: 'A', steamAppId: 1 }])
    expect(out).toEqual([])
    expect(plainExcerpt('a'.repeat(300), 20)).toHaveLength(20)
  })
  it('o endereço da notícia é sempre da loja da Steam', () => {
    expect(newsUrl(570, '123')).toBe('https://store.steampowered.com/news/app/570/view/123')
  })
})
