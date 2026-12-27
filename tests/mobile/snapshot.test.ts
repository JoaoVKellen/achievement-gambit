import { describe, it, expect, beforeEach } from 'vitest'
import { randomBytes } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { buildSnapshot, packSnapshot } from '../../src/main/mobile/snapshot'
import type { MobileSnapshot } from '../../src/shared/mobile/snapshot'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'

const NOW = Date.UTC(2026, 11, 27, 18, 0, 0)
const SEC = NOW / 1000
let db: Db

function game(name: string, opts: { steam?: number; cover?: string | null; played?: number } = {}): number {
  const id = repo.upsertGame(db, { name, coverUrl: opts.cover ?? null, preferredPlatform: null, exePath: 'C:\\Jogos\\x.exe', installed: true })
  repo.addPlatformLink(db, id, { platform: opts.steam ? 'steam' : 'native', platformGameId: String(opts.steam ?? `n${id}`), installDir: `C:\\Segredo\\${name}` })
  if (opts.played) repo.endSession(db, repo.startSession(db, id, opts.played), opts.played + 3600)
  return id
}
function ach(gameId: number, name: string, origin: 'platform' | 'app' = 'platform', unlockedAt?: number, iconUrl: string | null = 'https://x.example/i.png'): number {
  const id = repo.upsertAchievement(db, { gameId, origin, platform: origin === 'app' ? null : 'steam', apiName: name, name, description: `desc ${name}`, iconUrl, rarityPct: 4.2, xp: 100 })
  if (unlockedAt) repo.unlock(db, id, unlockedAt)
  return id
}
const build = (): MobileSnapshot => buildSnapshot(db, { now: NOW, appearance: DEFAULT_APPEARANCE, palette: null, thumbs: () => null, linked: ['steam'] })
const unpack = (b: Uint8Array): MobileSnapshot => JSON.parse(gunzipSync(b).toString('utf8')) as MobileSnapshot

beforeEach(() => { db = openDatabase(':memory:') })

describe('resumo para o telemóvel', () => {
  it('leva os jogos, as conquistas oficiais e o tempo por dia', () => {
    const id = game('Hades', { steam: 1145360, played: SEC - 7200 })
    ach(id, 'Fuga', 'platform', SEC - 5000)
    ach(id, 'Em falta')
    ach(id, 'Primeira sessão', 'app', SEC - 5000)
    const s = build()
    expect(s.games).toHaveLength(1)
    expect(s.games[0]).toMatchObject({ id, name: 'Hades', appId: 1145360, stores: ['steam'], installed: true, done: 1, total: 2, last: SEC - 7200 })
    expect(s.achievements.map((a) => [a.name, a.at])).toEqual([['Fuga', SEC - 5000], ['Em falta', null]])
    expect(s.days.reduce((n, d) => n + d.seconds, 0)).toBe(3600)
    expect(s.numbers.achievements).toBe(1)
    expect(s.profile.level).toBeGreaterThan(0)
  })
  it('não leva caminhos, executáveis nem capas que só existem no PC', () => {
    const id = game('Jogo antigo', { cover: 'gambit-capa://7' })
    ach(id, 'A', 'platform', undefined, 'file:///C:/Segredo/i.png')
    const text = JSON.stringify(build())
    expect(text).not.toMatch(/Segredo|\.exe|gambit-capa|file:/)
    expect(build().games[0].cover).toBeNull()
  })
  it('com uma biblioteca enorme corta as conquistas dos jogos parados há mais tempo, e diz quais', () => {
    const old = game('Antigo', { steam: 1, played: SEC - 9_000_000 })
    const recent = game('Recente', { steam: 2, played: SEC - 5000 })
    for (const g of [old, recent]) for (let i = 0; i < 40; i++) ach(g, randomBytes(60).toString('hex'))
    const max = 5500
    expect(packSnapshot(build(), 1e6).length).toBeGreaterThan(max)
    const packed = packSnapshot(build(), max)
    expect(packed.length).toBeLessThanOrEqual(max)
    const s = unpack(packed)
    expect(s.games.map((g) => g.name).sort()).toEqual(['Antigo', 'Recente'])
    expect(s.withoutList).toEqual([old])
    expect(s.achievements.every((a) => a.game === recent)).toBe(true)
  })
})
