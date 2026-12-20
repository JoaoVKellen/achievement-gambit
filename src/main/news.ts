import type { NewsItem } from '../shared/api'
import type { Fetch } from './accounts/types'

/** Jogo de onde se tiram notícias: só os que têm appid da Steam. */
export interface NewsSource {
  gameId: number
  name: string
  steamAppId: number
}

/** Tira BBCode, HTML e marcadores de imagem da Steam, e corta o resumo. */
export function plainExcerpt(raw: string, max = 160): string {
  const text = raw
    .replace(/\{STEAM_CLAN_IMAGE\}\S*/g, ' ')
    .replace(/\[\/?[a-z0-9*]+(=[^\]]*)?\]/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

interface RawItem {
  gid?: unknown
  title?: unknown
  contents?: unknown
  date?: unknown
  feed_type?: unknown
  feedname?: unknown
}

/**
 * Notícias oficiais (anúncios dos criadores) dos jogos indicados, pela API pública
 * ISteamNews/GetNewsForApp, que não precisa de chave. Um jogo que falhe é ignorado.
 */
export async function steamNews(http: Fetch, games: NewsSource[], perGame = 2, limit = 8): Promise<NewsItem[]> {
  const lists = await Promise.all(
    games.map(async (g): Promise<NewsItem[]> => {
      try {
        const res = await http(`https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${g.steamAppId}&count=6&maxlength=600&format=json`)
        if (!res.ok) return []
        const body = (await res.json()) as { appnews?: { newsitems?: RawItem[] } }
        const items = body.appnews?.newsitems ?? []
        return items
          // só anúncios oficiais (não artigos de imprensa)
          .filter((x) => x.feed_type === 1 || x.feedname === 'steam_community_announcements')
          .filter((x) => typeof x.gid === 'string' && /^\d+$/.test(x.gid) && typeof x.title === 'string' && typeof x.date === 'number')
          .slice(0, perGame)
          .map((x) => ({
            id: x.gid as string,
            gameId: g.gameId,
            gameName: g.name,
            steamAppId: g.steamAppId,
            title: (x.title as string).trim(),
            excerpt: plainExcerpt(typeof x.contents === 'string' ? x.contents : ''),
            date: x.date as number
          }))
      } catch {
        return []
      }
    })
  )
  return lists.flat().sort((a, b) => b.date - a.date).slice(0, limit)
}

/** Endereço da notícia na loja da Steam, feito só com números (nunca com um URL vindo da resposta). */
export function newsUrl(steamAppId: number, id: string): string {
  return `https://store.steampowered.com/news/app/${steamAppId}/view/${id}`
}
