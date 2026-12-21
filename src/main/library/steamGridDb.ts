import type { Fetch } from '../accounts/types'

/**
 * SteamGridDB: imagens feitas pela comunidade para quase todos os jogos, incluindo os que não estão na
 * Steam (World of Warcraft, jogos da Battle.net, jogos antigos). Precisa da chave gratuita do próprio
 * utilizador, guardada cifrada só no PC.
 */
export const SGDB_API = 'https://www.steamgriddb.com/api/v2'

/** Tamanhos ao alto da Steam (a capa da Biblioteca é uma imagem larga, como a header.jpg). */
const GRID_DIMENSIONS = '920x430,460x215'

type Answer<T> = { success?: boolean; data?: T }
type SgdbGame = { id: number; name: string }
type SgdbImage = { url: string; nsfw?: boolean; humor?: boolean }

/** Nomes comparáveis: sem ™ ®, sem pontuação, minúsculas. */
export function normalName(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[™®©]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** "World of Warcraft: Forever" → "World of Warcraft" (o mesmo jogo, a mesma arte). */
export function baseName(s: string): string | null {
  const m = /^(.+?)\s*(?::|\s[-–—]\s)\s*.+$/.exec(s.trim())
  return m && m[1].trim().length >= 3 ? m[1].trim() : null
}

async function get<T>(http: Fetch, key: string, path: string): Promise<{ status: number; data: T | null }> {
  const res = await http(`${SGDB_API}${path}`, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' } })
  if (!res.ok) return { status: res.status, data: null }
  const body = (await res.json()) as Answer<T>
  return { status: res.status, data: body?.success ? (body.data ?? null) : null }
}

/** Só aceita um jogo com o mesmo nome (ou o nome sem o subtítulo): uma imagem errada é pior do que nenhuma. */
export async function findSgdbGame(http: Fetch, key: string, name: string): Promise<number | null> {
  for (const term of [name, baseName(name)]) {
    if (!term) continue
    const { status, data } = await get<SgdbGame[]>(http, key, `/search/autocomplete/${encodeURIComponent(term)}`)
    if (status === 401 || status === 403) throw new Error('A SteamGridDB recusou a chave')
    const want = normalName(term)
    const hit = (data ?? []).find((g) => typeof g?.id === 'number' && normalName(String(g.name ?? '')) === want)
    if (hit) return hit.id
  }
  return null
}

/** A imagem larga com melhor nota, sem imagens para adultos nem de humor. */
export async function sgdbCover(http: Fetch, key: string, gameId: number): Promise<string | null> {
  const q = `dimensions=${encodeURIComponent(GRID_DIMENSIONS)}&types=static&nsfw=false&humor=false`
  const { data } = await get<SgdbImage[]>(http, key, `/grids/game/${gameId}?${q}`)
  const img = (data ?? []).find((i) => typeof i?.url === 'string' && /^https:\/\//.test(i.url) && !i.nsfw && !i.humor)
  return img?.url ?? null
}

/** Capa ao alto (600x900, como a da biblioteca da Steam), para as vistas Capa, Caixa 3D e Disco. */
export async function sgdbTall(http: Fetch, key: string, gameId: number): Promise<string | null> {
  const q = `dimensions=${encodeURIComponent('600x900,342x482,660x930')}&types=static&nsfw=false&humor=false`
  const { data } = await get<SgdbImage[]>(http, key, `/grids/game/${gameId}?${q}`)
  const img = (data ?? []).find((i) => typeof i?.url === 'string' && /^https:\/\//.test(i.url) && !i.nsfw && !i.humor)
  return img?.url ?? null
}

/** Logótipo do jogo (fundo transparente), para a vista Logótipo. */
export async function sgdbLogo(http: Fetch, key: string, gameId: number): Promise<string | null> {
  const { data } = await get<SgdbImage[]>(http, key, `/logos/game/${gameId}?types=static&nsfw=false&humor=false`)
  const img = (data ?? []).find((i) => typeof i?.url === 'string' && /^https:\/\//.test(i.url) && !i.nsfw && !i.humor)
  return img?.url ?? null
}

/** Confirma a chave com um pedido pequeno. */
export async function checkSgdbKey(http: Fetch, key: string): Promise<'ok' | 'invalida' | 'sem-resposta'> {
  try {
    const { status } = await get<SgdbGame[]>(http, key, `/search/autocomplete/${encodeURIComponent('portal')}`)
    if (status === 401 || status === 403) return 'invalida'
    return status >= 200 && status < 300 ? 'ok' : 'sem-resposta'
  } catch {
    return 'sem-resposta'
  }
}
