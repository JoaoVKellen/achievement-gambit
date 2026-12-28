import { expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { exportData, importData } from '../../src/main/devices/merge'
import { recomputeProgress } from '../../src/main/steam/sync'
import { xpFor } from '../../src/main/xp/rules'

/** Bibliotecas inventadas ao acaso (sempre as mesmas para cada semente): depois da troca, os dois aparelhos têm de dar o mesmo. */
const NOW = 1_798_000_000
const IDS = ['a'.repeat(16), 'b'.repeat(16)]

function random(seed: number): (n: number) => number {
  let s = seed * 7919
  return (n) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n }
}

/** withAccount: a conta Steam está ligada neste aparelho; senão só tem jogos instalados, sem horas nem conquistas da loja */
function machine(r: (n: number) => number, withAccount: boolean, steam: { id: string; name: string; minutes: number; list: number }[]): Db {
  const db = openDatabase(':memory:')
  for (const g of steam) {
    const installed = r(3) === 0
    if (!withAccount && !installed) continue
    const id = repo.upsertGame(db, { name: g.name, coverUrl: null, preferredPlatform: 'steam', exePath: null, installed })
    repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: g.id, installDir: installed ? `/jogos/${g.id}` : null })
    if (withAccount) {
      repo.markInAccount(db, 'steam', g.id)
      repo.setPlaytimeMinutes(db, 'steam', g.id, g.minutes)
      for (let k = 0; g.minutes > 0 && k < g.list; k++) {
        const rarityPct = (k * 13 + Number(g.id)) % 70
        const a = repo.upsertAchievement(db, { gameId: id, origin: 'platform', platform: 'steam', apiName: `k${k}`, name: `k${k}`, description: null, iconUrl: null, rarityPct, xp: xpFor(rarityPct) })
        if (k % 2) repo.unlock(db, a, NOW - 1_000_000 - k * 5000)
      }
    }
    for (let k = r(4); k > 0; k--) {
      const start = NOW - 5_000_000 + r(4_900_000)
      repo.endSession(db, repo.startSession(db, id, start), start + 600 + r(20_000))
    }
  }
  const native = repo.upsertGame(db, { name: `Nativo ${r(3)}`, coverUrl: null, preferredPlatform: null, exePath: null, installed: true })
  repo.addPlatformLink(db, native, { platform: 'native', platformGameId: `/jogos/nativo-${r(99_999)}`, installDir: null })
  const start = NOW - 9_000_000 + r(3_000_000)
  repo.endSession(db, repo.startSession(db, native, start), start + r(30_000))
  recomputeProgress(db, NOW)
  return db
}

it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])('biblioteca %i: o nível e as horas ficam iguais, com a conta Steam em qualquer dos lados', (seed) => {
  const r = random(seed)
  const steam = Array.from({ length: 30 }, (_, i) => ({ id: String(i + 1), name: `Jogo ${i}`, minutes: r(3) ? r(9000) : 0, list: r(4) ? 3 + r(10) : 0 }))
  const dbs = [machine(r, true, steam), machine(r, seed % 4 === 0, steam)]
  if (seed % 2) dbs.reverse()
  const send = (from: number): void => void importData(dbs[1 - from], IDS[1 - from], [{ id: IDS[from], data: JSON.parse(JSON.stringify(exportData(dbs[from], { name: 'x', kind: 'pc' }))) }], NOW + 60)
  for (const from of [0, 1, 0, 1]) send(from)
  const state = (db: Db): unknown => ({ xp: repo.getProfile(db).xpTotal, games: repo.listGames(db).map((g) => [g.name, repo.playTime(db, g.id).seconds]) })
  expect(state(dbs[1])).toEqual(state(dbs[0]))
})
