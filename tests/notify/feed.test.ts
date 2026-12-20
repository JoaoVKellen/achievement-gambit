import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import {
  MAX_AGE_SEC, readNotificationSettings, saveNotificationSettings, takeNewUnlocks, testToast, toastBounds, toastsFor, type NewUnlock
} from '../../src/main/notify/feed'

const NOW = 1_900_000_000
let db: Db
let gameId: number
let n = 0

function ach(xp = 50, rarityPct: number | null = 3): number {
  n++
  return repo.upsertAchievement(db, {
    gameId, origin: 'platform', platform: 'steam', apiName: `A${n}`, name: `Conquista ${n}`, description: 'desc', iconUrl: null, rarityPct, xp
  })
}

beforeEach(() => {
  db = openDatabase(':memory:')
  n = 0
  gameId = repo.upsertGame(db, { name: 'Hades', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
})

describe('takeNewUnlocks', () => {
  it('antes da primeira recolha completa não mostra nada, e essa recolha marca tudo como visto', () => {
    repo.unlock(db, ach(), NOW)
    expect(takeNewUnlocks(db, NOW)).toEqual([])
    repo.unlock(db, ach(), NOW)
    expect(takeNewUnlocks(db, NOW, { prime: true })).toEqual([])
    repo.unlock(db, ach(200, 0.5), NOW)
    expect(takeNewUnlocks(db, NOW)).toEqual([
      { gameName: 'Hades', name: 'Conquista 3', description: 'desc', iconUrl: null, xp: 200, rarityTier: 'lendaria', rarityPct: 0.5 }
    ])
    expect(takeNewUnlocks(db, NOW)).toEqual([])
  })

  it('só desbloqueios novos: atualizar o progresso de um antigo não conta', () => {
    takeNewUnlocks(db, NOW, { prime: true })
    const a = ach()
    repo.unlock(db, a, NOW)
    expect(takeNewUnlocks(db, NOW)).toHaveLength(1)
    repo.unlock(db, a, NOW, { current: 5, total: 5 })
    expect(takeNewUnlocks(db, NOW)).toEqual([])
  })

  it('desbloqueios antigos (histórico de uma recolha) não dão pop-up', () => {
    takeNewUnlocks(db, NOW, { prime: true })
    repo.unlock(db, ach(), NOW - MAX_AGE_SEC - 1)
    repo.unlock(db, ach(), NOW - 60)
    expect(takeNewUnlocks(db, NOW).map((u) => u.name)).toEqual(['Conquista 2'])
  })

  it('limpa a fila depois de ler', () => {
    takeNewUnlocks(db, NOW, { prime: true })
    repo.unlock(db, ach(), NOW)
    takeNewUnlocks(db, NOW)
    expect((db.prepare('SELECT COUNT(*) AS c FROM unlock_feed').get() as { c: number }).c).toBe(0)
  })
})

describe('toastsFor', () => {
  const u = (i: number): NewUnlock => ({ gameName: 'G', name: `N${i}`, description: null, iconUrl: null, xp: 10 * i, rarityTier: 'comum', rarityPct: 60 })
  it('até 3: um pop-up para cada', () => {
    expect(toastsFor([u(1), u(2), u(3)], true).map((t) => t.kind)).toEqual(['unlock', 'unlock', 'unlock'])
  })
  it('mais de 3: os 2 primeiros e um resumo com o XP do resto', () => {
    const t = toastsFor([u(1), u(2), u(3), u(4), u(5)], false)
    expect(t).toHaveLength(3)
    expect(t[2]).toEqual({ kind: 'summary', count: 3, xp: 120, dark: false })
  })
})

describe('definições de notificação', () => {
  it('por defeito: ligadas, em baixo à direita; guarda e valida', () => {
    expect(readNotificationSettings(db)).toEqual({ enabled: true, position: 'inferior-direito' })
    saveNotificationSettings(db, { enabled: false, position: 'superior-centro' })
    expect(readNotificationSettings(db)).toEqual({ enabled: false, position: 'superior-centro' })
    expect(() => saveNotificationSettings(db, { enabled: true, position: 'meio' as never })).toThrow()
    expect(() => saveNotificationSettings(db, { enabled: 'sim' as never, position: 'superior-centro' })).toThrow()
  })
})

describe('toastBounds', () => {
  const work = { x: 0, y: 0, width: 1920, height: 1040 }
  const size = { width: 400, height: 96 }
  it('seis posições dentro da área útil', () => {
    expect(toastBounds('superior-esquerdo', work, size)).toEqual({ x: 16, y: 16, width: 400, height: 96 })
    expect(toastBounds('superior-centro', work, size).x).toBe(760)
    expect(toastBounds('superior-direito', work, size).x).toBe(1504)
    expect(toastBounds('inferior-esquerdo', work, size).y).toBe(928)
    expect(toastBounds('inferior-direito', { ...work, x: 1920 }, size)).toEqual({ x: 3424, y: 928, width: 400, height: 96 })
  })
})

describe('testToast', () => {
  it('é um exemplo marcado como teste', () => {
    expect(testToast(true)).toMatchObject({ kind: 'unlock', test: true, dark: true })
  })
})
