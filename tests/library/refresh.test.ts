import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { syncSteam } from '../../src/main/steam/sync'
import { refreshLibrary } from '../../src/main/library/refresh'
import type { DetectedGame, Detector } from '../../src/main/platform/types'
import { fakeFs, fakeRegistry } from '../platform/fakes'

let db: Db
const logs: string[] = []
const deps = { fs: fakeFs({}), reg: fakeRegistry({}), log: (m: string) => void logs.push(m) }
const g = (o: Partial<DetectedGame> & Pick<DetectedGame, 'platform' | 'name' | 'platformGameId'>): DetectedGame => ({
  installDir: null,
  exePath: null,
  installed: true,
  ...o
})
const det = (...games: DetectedGame[]): Detector => async () => games

beforeEach(() => {
  db = openDatabase(':memory:')
  logs.length = 0
})

describe('refreshLibrary', () => {
  it('Review Focus 4: mesmo jogo em duas plataformas dá uma entrada, preferida = steam', async () => {
    const r = await refreshLibrary(
      db,
      [
        det(g({ platform: 'epic', name: 'Hades', platformGameId: 'e1' })),
        det(g({ platform: 'steam', name: 'Hades', platformGameId: '1145360' }))
      ],
      deps
    )
    expect(r).toEqual({ added: 1, total: 1 })
    const games = repo.listGames(db)
    expect(games).toHaveLength(1)
    expect(games[0].platforms).toHaveLength(2)
    expect(games[0].preferredPlatform).toBe('steam')
  })

  it('um detetor que lança exceção não impede os outros', async () => {
    const bad: Detector = async () => {
      throw new Error('boom')
    }
    const r = await refreshLibrary(
      db,
      [bad, det(g({ platform: 'gog', name: 'X', platformGameId: 'g1', exePath: 'C:\\x.exe' }))],
      deps
    )
    expect(r).toEqual({ added: 1, total: 1 })
    expect(logs.some((l) => l.includes('boom'))).toBe(true)
    expect(repo.listGames(db)[0].exePath).toBe('C:\\x.exe')
  })

  it('preferida do jogo novo é a primeira instalada pela ordem steam, epic, gog, ubisoft, ea', async () => {
    await refreshLibrary(
      db,
      [
        det(
          g({ platform: 'steam', name: 'Y', platformGameId: 's', installed: false }),
          g({ platform: 'ubisoft', name: 'Y', platformGameId: 'u' }),
          g({ platform: 'gog', name: 'Y', platformGameId: 'go' })
        )
      ],
      deps
    )
    expect(repo.listGames(db)[0].preferredPlatform).toBe('gog')
  })

  it('segunda corrida não duplica nem sobrescreve a preferência do utilizador', async () => {
    const d = [det(g({ platform: 'steam', name: 'Z', platformGameId: 's' }), g({ platform: 'epic', name: 'Z', platformGameId: 'e' }))]
    await refreshLibrary(db, d, deps)
    db.prepare("UPDATE games SET preferred_platform='epic'").run()
    const r = await refreshLibrary(db, d, deps)
    expect(r).toEqual({ added: 0, total: 1 })
    expect(repo.listGames(db)[0].preferredPlatform).toBe('epic')
  })

  it('renomear na plataforma não cria duplicado', async () => {
    await refreshLibrary(db, [det(g({ platform: 'steam', name: 'Old', platformGameId: 's' }))], deps)
    const r = await refreshLibrary(db, [det(g({ platform: 'steam', name: 'New', platformGameId: 's' }))], deps)
    expect(r).toEqual({ added: 0, total: 1 })
    expect(repo.listGames(db)).toHaveLength(1)
  })

  it('jogos que já não aparecem ficam installed = false, sem apagar', async () => {
    await refreshLibrary(db, [det(g({ platform: 'steam', name: 'A', platformGameId: 'a' }), g({ platform: 'steam', name: 'B', platformGameId: 'b' }))], deps)
    const r = await refreshLibrary(db, [det(g({ platform: 'steam', name: 'A', platformGameId: 'a' }))], deps)
    expect(r.total).toBe(2)
    const byName = Object.fromEntries(repo.listGames(db).map((x) => [x.name, x.installed]))
    expect(byName).toEqual({ A: true, B: false })
  })

  it('Steam possuído "ELDEN RING™" e Epic detetado "Elden Ring" dão um só jogo', async () => {
    const api = {
      ownedGames: async () => [{ appId: 1245620, name: 'ELDEN RING™', playtimeMinutes: 0 }],
      schema: async () => [], playerAchievements: async () => [], globalPercentages: async () => ({}),
      playerSummary: async () => ({ name: 'J', avatarUrl: '' })
    }
    await syncSteam(db, api, '765', { now: 1 })
    const r = await refreshLibrary(db, [det(g({ platform: 'epic', name: 'Elden Ring', platformGameId: 'er' }))], deps)
    expect(r.added).toBe(0)
    expect(repo.listGames(db)).toHaveLength(1)
    expect(repo.listGames(db)[0].platforms.map((p) => p.platform).sort()).toEqual(['epic', 'steam'])
  })

  it('o inverso: Epic primeiro, Steam possuído depois, continua a ser um só jogo', async () => {
    await refreshLibrary(db, [det(g({ platform: 'epic', name: 'Elden Ring', platformGameId: 'er' }))], deps)
    const api = {
      ownedGames: async () => [{ appId: 1245620, name: 'ELDEN RING™', playtimeMinutes: 0 }],
      schema: async () => [], playerAchievements: async () => [], globalPercentages: async () => ({}),
      playerSummary: async () => ({ name: 'J', avatarUrl: '' })
    }
    await syncSteam(db, api, '765', { now: 1 })
    expect(repo.listGames(db)).toHaveLength(1)
  })

  it('installed = qualquer ligação instalada', async () => {
    await refreshLibrary(
      db,
      [det(g({ platform: 'steam', name: 'Q', platformGameId: 's', installed: false }), g({ platform: 'epic', name: 'Q', platformGameId: 'e' }))],
      deps
    )
    expect(repo.listGames(db)[0].installed).toBe(true)
  })

  it('o executável escolhido à mão não é trocado pela deteção e o jogo fica instalado enquanto o ficheiro existir', async () => {
    const nat = det(g({ platform: 'native', name: 'Velho', platformGameId: 'd:\\velho', installDir: 'D:\\Velho', exePath: 'D:\\Velho\\auto.exe' }))
    await refreshLibrary(db, [nat], deps)
    const id = repo.listGames(db)[0].id
    repo.setManualExe(db, id, 'D:\\Velho\\bin\\certo.exe')
    const withFile = { ...deps, fs: fakeFs({ 'D:\\Velho\\bin\\certo.exe': '' }) }
    await refreshLibrary(db, [nat], withFile)
    expect(repo.listGames(db)[0]).toMatchObject({ exePath: 'D:\\Velho\\bin\\certo.exe', installed: true })
    // a pasta deixou de ser detetada, mas o ficheiro continua lá
    await refreshLibrary(db, [], withFile)
    expect(repo.listGames(db)[0].installed).toBe(true)
    // o ficheiro foi apagado
    await refreshLibrary(db, [], deps)
    expect(repo.listGames(db)[0]).toMatchObject({ exePath: 'D:\\Velho\\bin\\certo.exe', installed: false })
    expect(repo.nativeOptions(db, id).exeManual).toBe(true)
  })
})
