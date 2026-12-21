import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import type { Fetch } from '../../src/main/accounts/types'
import { findExtraArt, readExtraArt, resetExtraArtChecks } from '../../src/main/library/extraArt'
import { libraryView } from '../../src/main/views'

let db: Db
let calls: string[]
const http = (async (url: string) => {
  calls.push(url)
  const u = new URL(url)
  if (u.pathname.includes('/search/autocomplete/')) return { ok: true, status: 200, json: async () => ({ success: true, data: [{ id: 99, name: decodeURIComponent(u.pathname.split('/').pop() as string) }] }) }
  if (u.pathname.includes('/grids/game/99')) return { ok: true, status: 200, json: async () => ({ success: true, data: [{ url: 'https://cdn2.steamgriddb.com/grid/alto.png' }] }) }
  if (u.pathname.includes('/logos/game/99')) return { ok: true, status: 200, json: async () => ({ success: true, data: [{ url: 'http://inseguro/logo.png' }, { url: 'https://cdn2.steamgriddb.com/logo/l.png' }] }) }
  return { ok: false, status: 404, json: async () => ({}) }
}) as Fetch

const add = (name: string, platform: 'battlenet' | 'steam' | 'native'): number => {
  const id = repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: platform, exePath: null, installed: true })
  repo.addPlatformLink(db, id, { platform, platformGameId: name, installDir: null })
  return id
}

beforeEach(() => {
  db = openDatabase(':memory:')
  calls = []
})

describe('Arte das vistas da Biblioteca', () => {
  it('jogos sem Steam: capa ao alto e logótipo da SteamGridDB; os da Steam não pedem nada', async () => {
    const wow = add('World of Warcraft', 'battlenet')
    add('Portal', 'steam')
    expect(await findExtraArt({ db, http, nowSec: 2_000_000_000, log: () => undefined, sgdbKey: 'k' })).toBe(1)
    expect(readExtraArt(db).get(wow)).toEqual({ tall: 'https://cdn2.steamgriddb.com/grid/alto.png', logo: 'https://cdn2.steamgriddb.com/logo/l.png' })
    expect(calls.some((c) => c.includes('Portal'))).toBe(false)
    expect(libraryView(db, {}).find((g) => g.id === wow)?.art?.logo).toBe('https://cdn2.steamgriddb.com/logo/l.png')
    // não volta a perguntar na semana seguinte
    calls = []
    await findExtraArt({ db, http, nowSec: 2_000_001_000, log: () => undefined, sgdbKey: 'k' })
    expect(calls).toEqual([])
  })

  it('jogo encontrado na Steam pelo plano de recurso usa a arte de lá; sem chave espera por ela', async () => {
    const a = add('Peggle', 'native')
    const b = add('Jogo Caseiro', 'native')
    repo.setSyncState(db, `fallback_appid_${a}`, '3480')
    await findExtraArt({ db, http, nowSec: 2_000_000_000, log: () => undefined, sgdbKey: null })
    expect(readExtraArt(db).get(a)?.tall).toContain('/3480/library_600x900.jpg')
    expect(readExtraArt(db).get(b)).toBeUndefined()
    expect(calls).toEqual([])
    resetExtraArtChecks(db)
    await findExtraArt({ db, http, nowSec: 2_000_000_001, log: () => undefined, sgdbKey: 'k' })
    expect(readExtraArt(db).get(b)?.tall).toBe('https://cdn2.steamgriddb.com/grid/alto.png')
  })
})
