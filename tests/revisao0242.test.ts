import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { expect, it } from 'vitest'
import { openDatabase } from '../src/main/db/database'
import * as repo from '../src/main/db/repo'
import { refreshGenres } from '../src/main/genres'
import { mergeDuplicateGames } from '../src/main/library/duplicates'
import { timeline } from '../src/main/profilePage'
import { homeView } from '../src/main/views'
import { DiscordService } from '../src/main/discord/service'

/** Erros encontrados na revisão da 0.24.2. */
it('ADN: uma resposta vazia da Steam não impede um novo pedido', async () => {
  const db = openDatabase(':memory:'); let calls = 0
  const http = async (): Promise<any> => { calls++; return { ok: true, status: 200, json: async () => ({ response: {} }) } }
  await refreshGenres(db, http as any, [1, 2]); await refreshGenres(db, http as any, [1, 2])
  expect(calls).toBe(2)
})
it('estante: ao juntar repetidos, segue o jogo que fica', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rep-')); const db = openDatabase(join(dir, 'g.db'))
  const g = (n: string, p: any, pid: string): number => { const id = Number(db.prepare('INSERT INTO games (name) VALUES (?)').run(n).lastInsertRowid); repo.addPlatformLink(db, id, { platform: p, platformGameId: pid, installDir: null }); return id }
  const a = g('Assassin’s Creed® Origins', 'ubisoft', 'u1'), b = g("Assassin's Creed Origins", 'steam', '582160')
  repo.setSyncState(db, 'profile_custom', JSON.stringify({ shelf: [a, b] }))
  expect(mergeDuplicateGames(db, { backupDir: join(dir, 'c'), nowMs: Date.now(), log: () => undefined })).toBe(1)
  const left = repo.listGames(db).map((x) => x.id)
  const shelf = JSON.parse(repo.getSyncState(db, 'profile_custom')!).shelf
  db.close(); rmSync(dir, { recursive: true })
  expect(shelf).toEqual(left)
})
it('Neste dia: conquistas sem data da loja não contam', () => {
  const db = openDatabase(':memory:'); const at = Math.floor(new Date(2025, 11, 22, 15).getTime() / 1000)
  db.prepare("INSERT INTO games (id, name) VALUES (1, 'Far Cry')").run()
  for (let i = 0; i < 60; i++) repo.unlock(db, repo.upsertAchievement(db, { gameId: 1, origin: 'platform', platform: 'ubisoft', apiName: `a${i}`, name: `a${i}`, description: null, iconUrl: null, rarityPct: 50, xp: 1 }), at)
  expect(homeView(db, Math.floor(new Date(2026, 11, 22, 16).getTime() / 1000)).onThisDay).toEqual([])
})
const setup = (): any => {
  const db = openDatabase(':memory:'); let on = false; const log: string[] = []; const release: (() => void)[] = []
  const social: any = { unavailableReason: () => null, resume: async () => false, connect: async () => { on = true }, disconnect: async () => { on = false }, me: () => on ? { id: '1', name: 'J', avatarUrl: null } : null, accessToken: () => on ? 't' : null, friends: () => on ? [{ id: '2', name: 'D', avatarUrl: null, status: 'online' }] : [], setActivity: async () => undefined, messages: async () => [], send: async () => undefined, onChange: () => () => undefined }
  const server: any = { put: async () => 'ok', putPage: async () => { log.push('putPage'); return 'ok' }, getPage: async () => null, imageVersions: async () => ({}), getImage: async () => null, get: async () => { log.push('getFriends'); return {} }, remove: async () => { log.push('remove'); return true }, putImage: () => { log.push('putImage'); return new Promise((r) => release.push(() => r('ok'))) } }
  const svc = new DiscordService({ db, social, server, now: () => 1e7, log: () => undefined, buildProfile: () => ({}) as any, buildPage: () => ({ images: { banner: 'a'.repeat(32) } }) as any, readImage: () => new Uint8Array(8) })
  return { svc, log, release }
}
const settle = async (): Promise<void> => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)) }
it('Discord: os amigos carregam sem esperar pela imagem do perfil', async () => { const { svc, log } = setup(); void svc.connect(); await settle(); expect(log).toContain('getFriends') })
it('Discord: a mesma imagem não segue duas vezes em paralelo', async () => { const { svc, log } = setup(); void svc.connect(); await settle(); void svc.tick(); await settle(); expect(log.filter((x: string) => x === 'putImage')).toHaveLength(1) })
it('Discord: desligar a partilha a meio do envio apaga tudo e nada volta ao servidor', async () => { const { svc, log, release } = setup(); void svc.connect(); await settle(); await svc.setSettings({ shareProfile: false }); release.forEach((r: () => void) => r()); await settle(); expect(log.slice(log.indexOf('remove') + 1)).not.toContain('putPage'); expect(log.at(-1)).toBe('remove') })
it('Linha da vida: conquistas sem data da loja não são marcos', () => {
  const db = openDatabase(':memory:')
  db.prepare("INSERT INTO games (id, name) VALUES (1, 'Far Cry')").run()
  const add = (n: string, at: number): void => repo.unlock(db, repo.upsertAchievement(db, { gameId: 1, origin: 'platform', platform: 'ubisoft', apiName: n, name: n, description: null, iconUrl: null, rarityPct: 50, xp: 1 }), at) as unknown as void
  for (let i = 0; i < 6; i++) add(`a${i}`, 1000)
  add('com data', 5000)
  expect(timeline(db, []).map((m) => m.at)).toEqual([5000])
})
