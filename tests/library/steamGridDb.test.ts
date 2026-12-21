import { describe, it, expect, vi } from 'vitest'
import { baseName, checkSgdbKey, findSgdbGame, normalName, sgdbCover, SGDB_API } from '../../src/main/library/steamGridDb'
import type { Fetch } from '../../src/main/accounts/types'

const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => ({ success: true, data }) })
const status = (s: number) => ({ ok: false, status: s, json: async () => ({ success: false, errors: ['x'] }) })

describe('SteamGridDB', () => {
  it('compara nomes sem ™, pontuação nem maiúsculas, e tira o subtítulo', () => {
    expect(normalName('Diablo® IV')).toBe('diablo iv')
    expect(normalName('World of Warcraft®: Classic')).toBe('world of warcraft classic')
    expect(normalName('Ratchet & Clank')).toBe('ratchet and clank')
    expect(baseName('World of Warcraft: Forever')).toBe('World of Warcraft')
    expect(baseName('Peggle - Deluxe')).toBe('Peggle')
    expect(baseName('Hades')).toBeNull()
  })

  it('procura com a chave do utilizador e só aceita o jogo com o mesmo nome', async () => {
    const http = vi.fn(async (_url: string, _init?: Parameters<Fetch>[1]) => ok([{ id: 1, name: 'World of Warships' }, { id: 7, name: 'World of Warcraft' }]))
    expect(await findSgdbGame(http as unknown as Fetch, 'k'.repeat(32), 'World of Warcraft')).toBe(7)
    expect(http.mock.calls[0][0]).toBe(`${SGDB_API}/search/autocomplete/World%20of%20Warcraft`)
    expect(http.mock.calls[0][1]?.headers?.Authorization).toBe(`Bearer ${'k'.repeat(32)}`)
  })

  it('sem o nome exato tenta o nome sem o subtítulo; senão não arrisca', async () => {
    const http = vi.fn(async (url: string) =>
      url.endsWith(encodeURIComponent('World of Warcraft: Forever')) ? ok([{ id: 9, name: 'World of Warcraft: Cataclysm' }]) : ok([{ id: 7, name: 'World of Warcraft' }])
    )
    expect(await findSgdbGame(http as unknown as Fetch, 'k', 'World of Warcraft: Forever')).toBe(7)
    const none = vi.fn(async () => ok([{ id: 3, name: 'Peggle Nights' }]))
    expect(await findSgdbGame(none as unknown as Fetch, 'k', 'Peggle')).toBeNull()
  })

  it('uma chave recusada dá erro (o jogo volta a ser tentado no ciclo seguinte)', async () => {
    const http = vi.fn(async () => status(401))
    await expect(findSgdbGame(http as unknown as Fetch, 'k', 'Hades')).rejects.toThrow(/recusou a chave/)
  })

  it('escolhe a imagem larga mais votada, sem adultos nem humor', async () => {
    const http = vi.fn(async (_url: string) => ok([
      { url: 'https://cdn2.steamgriddb.com/grid/nsfw.png', nsfw: true },
      { url: 'http://inseguro/x.png' },
      { url: 'https://cdn2.steamgriddb.com/grid/boa.png', nsfw: false, humor: false },
      { url: 'https://cdn2.steamgriddb.com/grid/outra.png' }
    ]))
    expect(await sgdbCover(http as unknown as Fetch, 'k', 7)).toBe('https://cdn2.steamgriddb.com/grid/boa.png')
    const url = http.mock.calls[0][0]
    expect(url).toContain('/grids/game/7?')
    expect(url).toContain('dimensions=920x430%2C460x215')
    expect(url).toContain('nsfw=false')
    expect(await sgdbCover(vi.fn(async () => ok([])) as unknown as Fetch, 'k', 7)).toBeNull()
  })

  it('confirma a chave: aceite, recusada ou sem resposta', async () => {
    expect(await checkSgdbKey(vi.fn(async () => ok([])) as unknown as Fetch, 'k')).toBe('ok')
    expect(await checkSgdbKey(vi.fn(async () => status(401)) as unknown as Fetch, 'k')).toBe('invalida')
    expect(await checkSgdbKey(vi.fn(async () => status(503)) as unknown as Fetch, 'k')).toBe('sem-resposta')
    expect(await checkSgdbKey(vi.fn(async () => { throw new Error('offline') }) as unknown as Fetch, 'k')).toBe('sem-resposta')
  })
})
