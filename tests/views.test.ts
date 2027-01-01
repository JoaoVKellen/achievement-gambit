import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../src/main/db/database'
import * as repo from '../src/main/db/repo'
import {
  allAchievementsView,
  gameView,
  homeView,
  libraryView,
  profileView,
  timelineView
} from '../src/main/views'

let db: Db
let ds3: number
let hades: number

function ach(gameId: number, origin: 'platform' | 'app', apiName: string, pct: number | null, xp: number): number {
  return repo.upsertAchievement(db, {
    gameId,
    origin,
    platform: origin === 'platform' ? 'steam' : null,
    apiName,
    name: apiName,
    description: null,
    iconUrl: null,
    rarityPct: pct,
    xp
  })
}

beforeEach(() => {
  db = openDatabase(':memory:')
  ds3 = repo.upsertGame(db, { name: 'Dark Souls III', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, ds3, { platform: 'steam', platformGameId: '374320', installDir: 'C:\\g\\ds3' })
  hades = repo.upsertGame(db, { name: 'Hades', coverUrl: null, preferredPlatform: 'epic', exePath: null, installed: false })
  repo.addPlatformLink(db, hades, { platform: 'epic', platformGameId: 'h', installDir: null })
  repo.unlock(db, ach(ds3, 'platform', 'A1', 0.5, 200), 1000)
  ach(ds3, 'platform', 'A2', 60, 10)
  repo.unlock(db, ach(ds3, 'app', 'primeira-sessao', null, 25), 900)
})

describe('gameView', () => {
  it('separa oficiais e da app com raridade, xp e unlockedAt', () => {
    const g = gameView(db, ds3)
    expect(g.official.map((a) => a.origin)).toEqual(['platform', 'platform'])
    expect(g.app.every((a) => a.origin === 'app')).toBe(true)
    const a1 = g.official.find((a) => a.name === 'A1')!
    expect(a1).toMatchObject({ rarityTier: 'lendaria', xp: 200, unlockedAt: 1000, progress: null, platform: 'steam' })
    expect(g.official.find((a) => a.name === 'A2')!.unlockedAt).toBeNull()
    expect(g.achievementsUnlocked).toBe(1)
    expect(g.achievementsTotal).toBe(2)
  })

  it('calcula na leitura o progresso das conquistas da app por desbloquear', () => {
    ach(ds3, 'app', 'horas-10', null, 25)
    repo.endSession(db, repo.startSession(db, ds3, 0), 3600 * 4)
    const horas = gameView(db, ds3).app.find((a) => a.name === 'horas-10')!
    expect(horas.unlockedAt).toBeNull()
    expect(horas.progress).toEqual({ current: 4, total: 10 })
  })

  it('jogo inexistente lança', () => {
    expect(() => gameView(db, 999)).toThrow()
  })
})

describe('libraryView', () => {
  it('cada cartão traz o steamAppId (ou null sem ligação Steam)', () => {
    const cards = libraryView(db, {})
    expect(cards.find((g) => g.name === 'Dark Souls III')!.steamAppId).toBe(374320)
    expect(cards.find((g) => g.name === 'Hades')!.steamAppId).toBeNull()
  })

  it('filtra por pesquisa, plataforma e instalados', () => {
    expect(libraryView(db, {}).map((g) => g.name)).toEqual(['Dark Souls III', 'Hades'])
    expect(libraryView(db, { search: 'had' }).map((g) => g.name)).toEqual(['Hades'])
    expect(libraryView(db, { platform: 'epic' }).map((g) => g.name)).toEqual(['Hades'])
    expect(libraryView(db, { installedOnly: true }).map((g) => g.name)).toEqual(['Dark Souls III'])
  })
})

describe('homeView', () => {
  it('jogos recentes por última sessão e últimas 10 conquistas', () => {
    repo.endSession(db, repo.startSession(db, hades, 5000), 5100)
    repo.endSession(db, repo.startSession(db, ds3, 6000), 6100)
    const h = homeView(db)
    expect(h.recentGames.map((g) => g.name)).toEqual(['Dark Souls III', 'Hades'])
    expect(h.recentGames[0].lastPlayedAt).toBe(6000)
    for (let i = 0; i < 12; i++) repo.unlock(db, ach(hades, 'platform', `X${i}`, 30, 25), 2000 + i)
    const unlocks = homeView(db).recentUnlocks
    expect(unlocks).toHaveLength(10)
    expect(unlocks[0].unlockedAt).toBe(2011)
  })

  it('traz jogos recentes que cheguem para o destaque e duas filas cheias', () => {
    for (let i = 0; i < 12; i++) {
      const id = repo.upsertGame(db, { name: `Jogo ${i}`, coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
      repo.endSession(db, repo.startSession(db, id, 7000 + i * 100), 7050 + i * 100)
    }
    expect(homeView(db).recentGames.map((g) => g.name)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3].map((i) => `Jogo ${i}`))
  })

  it('neste dia: só anos anteriores, e um jogo completo conta como 100%', () => {
    const at = (y: number, d = 22): number => Math.floor(new Date(y, 11, d, 15).getTime() / 1000)
    repo.endSession(db, repo.startSession(db, hades, at(2024)), at(2024) + 60)
    repo.unlock(db, ach(hades, 'platform', 'DIA', 30, 25), at(2023))
    repo.unlock(db, ach(hades, 'platform', 'OUTRO', 30, 25), at(2023, 21))
    repo.unlock(db, ach(hades, 'platform', 'HOJE', 30, 25), at(2026))
    const got = homeView(db, at(2026) + 3600).onThisDay
    expect(got.map((o) => [o.kind, o.gameName, o.years])).toEqual([['first', 'Hades', 2], ['unlock', 'Hades', 3]])
  })

  describe('o último jogo aberto noutro aparelho', () => {
    const DAY = 86_400
    const NOW = 1_798_000_000
    const names = new Map([['deck1', 'steamdeck'], ['pc2', 'PC-DO-JOAO']])
    const played = (game: number, at: number, device: string | null): void => {
      repo.endSession(db, repo.startSession(db, game, at), at + 600)
      db.prepare('UPDATE sessions SET device = ?, remote_id = id WHERE started_at = ? AND game_id = ?').run(device, at, game)
    }
    const got = (n = names): unknown => {
      const e = homeView(db, NOW, n).elsewhere
      return e && [e.game.name, e.device, e.game.installed]
    }

    it('é o mais recente dos outros aparelhos, com o nome do aparelho e se está instalado neste', () => {
      expect(got()).toBeNull()
      played(ds3, NOW - 3 * DAY, 'deck1')
      expect(got()).toEqual(['Dark Souls III', 'steamdeck', true])
      played(hades, NOW - DAY, 'pc2')
      expect(got()).toEqual(['Hades', 'PC-DO-JOAO', false])
    })
    it('jogar outra coisa neste aparelho não o esconde; continuar o mesmo jogo aqui esconde', () => {
      played(hades, NOW - 2 * DAY, 'deck1')
      played(ds3, NOW - DAY, null)
      expect(got()).toEqual(['Hades', 'steamdeck', false])
      played(hades, NOW - 3600, null)
      expect(got()).toBeNull()
    })
    it('sem o aparelho ligado, ou ao fim de 30 dias, não aparece', () => {
      played(hades, NOW - 29 * DAY, 'deck1')
      expect(got()).toEqual(['Hades', 'steamdeck', false])
      expect(got(new Map())).toBeNull()
      expect(homeView(db, NOW).elsewhere).toBeNull()
      expect(homeView(db, NOW + 2 * DAY, names).elsewhere).toBeNull()
    })
  })

  it('distintivos em progresso: tier < 4, mais perto do próximo primeiro', () => {
    repo.setBadge(db, 'completista', 0, 0) // 0/1
    repo.setBadge(db, 'cacador-lendarias', 1, 4) // 4/5
    repo.setBadge(db, 'maratonista', 4, 40) // platina: fora
    const ids = homeView(db).badgesInProgress.map((b) => b.id)
    expect(ids[0]).toBe('cacador-lendarias')
    expect(ids).not.toContain('maratonista')
  })
})

describe('profileView', () => {
  it('nível, xp, distintivos em destaque, títulos e estatísticas', () => {
    repo.saveProfile(db, { name: 'João', avatarUrl: 'http://a', xpTotal: 250, title: null, featuredBadges: JSON.stringify(['completista']) })
    repo.setBadge(db, 'completista', 3, 10)
    repo.endSession(db, repo.startSession(db, ds3, 0), 7200)
    const p = profileView(db)
    expect(p).toMatchObject({ name: 'João', avatarUrl: 'http://a', level: 2, xpIntoLevel: 150, xpForNext: 200 })
    expect(p.featuredBadges.map((b) => b.id)).toEqual(['completista'])
    expect(p.availableTitles).toEqual(['Completista'])
    // conta só as conquistas oficiais, como o ecrã Conquistas (a primeira-sessao da app fica de fora)
    expect(p.stats).toEqual({ games: 2, hoursPlayed: 2, achievements: 1, legendary: 1 })
  })

  it('soma as horas sem uma leitura por jogo (o Perfil e o Início não abrandam com a biblioteca)', () => {
    const reads = (): number => {
      const prepare = db.prepare.bind(db)
      let n = 0
      db.prepare = ((sql: string) => { n++; return prepare(sql) }) as typeof db.prepare
      try { profileView(db) } finally { db.prepare = prepare as typeof db.prepare }
      return n
    }
    // a primeira vez depois de atualizar faz as contas dos pets; daí em diante estão guardadas
    reads()
    const few = reads()
    for (let i = 0; i < 40; i++) repo.upsertGame(db, { name: `Jogo ${i}`, coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: false })
    expect(reads()).toBe(few)
  })

  it('perfil vazio não falha', () => {
    const p = profileView(openDatabase(':memory:'))
    expect(p).toMatchObject({ level: 1, xpIntoLevel: 0, name: null })
    expect(p.featuredBadges).toEqual([])
  })
})

describe('timelineView e getAllAchievements', () => {
  it('timeline: desbloqueios de todas as origens, mais recentes primeiro, com limite', () => {
    const t = timelineView(db, 2)
    expect(t).toHaveLength(2)
    expect(t[0].at).toBe(1000)
    expect(t[1].achievement.origin).toBe('app')
    expect(t[0].kind).toBe('unlock')
  })

  it('filtra conquistas', () => {
    expect(allAchievementsView(db, { unlockedOnly: true })).toHaveLength(2)
    expect(allAchievementsView(db, { origin: 'app' })).toHaveLength(1)
    expect(allAchievementsView(db, { rarityTier: 'comum' }).map((a) => a.name)).toEqual(['A2'])
    expect(allAchievementsView(db, { gameId: hades })).toEqual([])
  })
})
