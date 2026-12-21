import { describe, it, expect, vi } from 'vitest'
import { openDatabase } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { coverCandidates, findCovers, resetCoverChecks, steamHeaderUrl, COVER_RETRY_S } from '../../src/main/library/covers'

const reply = (items: { id: number; name: string }[]) => ({ ok: true, status: 200, json: async () => ({ items }) }) as unknown as Response

function lib() {
  const db = openDatabase(':memory:')
  const wow = repo.upsertGame(db, { name: 'World of Warcraft', coverUrl: null, preferredPlatform: 'battlenet', exePath: null, installed: true })
  repo.addPlatformLink(db, wow, { platform: 'battlenet', platformGameId: 'WoW', installDir: null })
  const d4 = repo.upsertGame(db, { name: 'Diablo IV', coverUrl: null, preferredPlatform: 'battlenet', exePath: null, installed: true })
  repo.addPlatformLink(db, d4, { platform: 'battlenet', platformGameId: 'Fen', installDir: null })
  const hades = repo.upsertGame(db, { name: 'Hades', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, hades, { platform: 'steam', platformGameId: '1145360', installDir: null })
  const epic = repo.upsertGame(db, { name: 'Control', coverUrl: 'https://cdn1.epicgames.com/x.jpg', preferredPlatform: 'epic', exePath: null, installed: true })
  return { db, wow, d4, hades, epic }
}

describe('capas para jogos sem imagem', () => {
  it('só procura os jogos sem capa e sem ligação à Steam', () => {
    const { db, wow, d4 } = lib()
    expect(coverCandidates(db, 1_800_000_000).map((g) => g.id)).toEqual([wow, d4])
  })

  it('usa a imagem da Steam quando o jogo lá está com o mesmo nome; o resto tenta outra vez daqui a uma semana', async () => {
    const { db, wow, d4 } = lib()
    const http = vi.fn(async (url: string) =>
      url.includes('Diablo') ? reply([{ id: 2344520, name: 'Diablo® IV' }]) : reply([{ id: 1, name: 'World of Warships' }])
    )
    const n = await findCovers({ db, http, nowSec: 1_800_000_000, log: () => undefined })
    expect(n).toBe(1)
    const cover = (id: number) => (db.prepare('SELECT cover_url AS c FROM games WHERE id = ?').get(id) as { c: string | null }).c
    expect(cover(d4)).toBe(steamHeaderUrl(2344520))
    expect(cover(wow)).toBeNull()
    expect(coverCandidates(db, 1_800_000_000 + 60)).toEqual([])
    expect(coverCandidates(db, 1_800_000_000 + COVER_RETRY_S).map((g) => g.id)).toEqual([wow])
  })

  it('aproveita o jogo da Steam já encontrado pelas conquistas, sem pedir nada', async () => {
    const { db, wow } = lib()
    repo.setSyncState(db, `fallback_appid_${wow}`, '123')
    const http = vi.fn(async () => reply([]))
    await findCovers({ db, http, nowSec: 1_800_000_000, log: () => undefined, limit: 1 })
    expect(http).not.toHaveBeenCalled()
    expect((db.prepare('SELECT cover_url AS c FROM games WHERE id = ?').get(wow) as { c: string }).c).toBe(steamHeaderUrl(123))
  })

  it('sem rede não marca o jogo: tenta no próximo ciclo', async () => {
    const { db, wow } = lib()
    const http = vi.fn(async () => { throw new Error('offline') })
    const log = vi.fn()
    expect(await findCovers({ db, http, nowSec: 1_800_000_000, log })).toBe(0)
    expect(coverCandidates(db, 1_800_000_000).map((g) => g.id)).toContain(wow)
    expect(log).toHaveBeenCalled()
  })

  it('com a chave da SteamGridDB, o que a Steam não tem vai buscar a imagem lá', async () => {
    const { db, wow, d4 } = lib()
    const sgdb = (data: unknown) => ({ ok: true, status: 200, json: async () => ({ success: true, data }) }) as unknown as Response
    const http = vi.fn(async (url: string) => {
      if (url.includes('steamgriddb.com/api/v2/search/autocomplete/World')) return sgdb([{ id: 77, name: 'World of Warcraft' }])
      if (url.includes('steamgriddb.com/api/v2/search/autocomplete/')) return sgdb([])
      if (url.includes('steamgriddb.com/api/v2/grids/game/77')) return sgdb([{ url: 'https://cdn2.steamgriddb.com/grid/wow.png' }])
      return url.includes('Diablo') ? reply([{ id: 2344520, name: 'Diablo® IV' }]) : reply([])
    })
    expect(await findCovers({ db, http, nowSec: 1_800_000_000, log: () => undefined, sgdbKey: 'a'.repeat(32) })).toBe(2)
    const cover = (id: number) => (db.prepare('SELECT cover_url AS c FROM games WHERE id = ?').get(id) as { c: string | null }).c
    expect(cover(wow)).toBe('https://cdn2.steamgriddb.com/grid/wow.png')
    expect(cover(d4)).toBe(steamHeaderUrl(2344520)) // a Steam continua primeiro
    expect(http.mock.calls.some(([u]) => String(u).includes('steamgriddb') && String(u).includes('Diablo'))).toBe(false)
  })

  it('guardar a chave faz os jogos sem capa voltarem a ser procurados já', async () => {
    const { db, wow, d4 } = lib()
    await findCovers({ db, http: vi.fn(async () => reply([])), nowSec: 1_800_000_000, log: () => undefined })
    expect(coverCandidates(db, 1_800_000_000 + 60)).toEqual([])
    resetCoverChecks(db)
    expect(coverCandidates(db, 1_800_000_000 + 60).map((g) => g.id)).toEqual([wow, d4])
  })
})
