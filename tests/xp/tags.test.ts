import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { recomputeProgress } from '../../src/main/steam/sync'
import { earnedTags, markTagsSeen, measureTags, refreshTags, tagProgress, takeNewTags, unseenTags } from '../../src/main/xp/tags'
import { EARNED_TAGS, isOpen, needText } from '../../src/shared/profileTags'
import { AVATAR_FRAMES, BANNER_EFFECTS } from '../../src/shared/profileCustom'
import { TAGS, TITLE_EFFECTS, isTag } from '../../src/shared/profileLook'

let db: Db
let n = 0
beforeEach(() => { db = openDatabase(':memory:'); n = 0 })

// quarta-feira, 11 de março de 2026, hora do PC
const at = (h = 12, min = 0, day = 11, month = 2, year = 2026): number => Math.floor(new Date(year, month, day, h, min).getTime() / 1000)
const game = (): number => repo.upsertGame(db, { name: `Jogo ${++n}`, coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: false })
function ach(gameId: number, unlockedAt: number | null, o: { pct?: number; platform?: string; fallback?: boolean; hc?: boolean; origin?: 'app' | 'platform' } = {}): number {
  const id = repo.upsertAchievement(db, {
    gameId, origin: o.origin ?? 'platform', platform: (o.platform ?? 'steam') as 'steam', apiName: `a${++n}`, name: 'x', description: null, iconUrl: null,
    rarityPct: o.pct ?? null, xp: 1, fallback: o.fallback
  } as Parameters<typeof repo.upsertAchievement>[1])
  if (unlockedAt !== null) repo.unlock(db, id, unlockedAt, undefined, o.hc)
  return id
}
const session = (g: number, s: number, hours = 1): void =>
  void db.prepare('INSERT INTO sessions (game_id, started_at, ended_at) VALUES (?, ?, ?)').run(g, s, s + hours * 3600)

describe('etiquetas ganhas a jogar', () => {
  it('são 28, sem chaves repetidas, e tudo o que abre com uma etiqueta aponta para uma que existe', () => {
    expect(EARNED_TAGS).toHaveLength(28)
    expect(new Set([...EARNED_TAGS, ...TAGS].map((t) => t.key)).size).toBe(40)
    for (const x of [...TITLE_EFFECTS, ...AVATAR_FRAMES, ...BANNER_EFFECTS]) if (x.tag) expect(EARNED_TAGS.some((t) => t.key === x.tag)).toBe(true)
    expect(isTag('coruja')).toBe(true)
    expect(isTag('nada')).toBe(false)
  })

  it('sem nada feito mede tudo a zero', () => {
    expect(Object.values(measureTags(db)).every((v) => v === 0)).toBe(true)
  })

  it('jogos a 100%: conta os completos, os rápidos, os lendários e os que estão por uma', () => {
    const fast = game()
    for (let i = 0; i < 5; i++) ach(fast, at(12, i), { pct: i === 0 ? 0.4 : 40 })
    const slow = game()
    for (let i = 0; i < 5; i++) ach(slow, at(13, 0, 1 + i * 3))
    const almost = game()
    for (let i = 0; i < 5; i++) ach(almost, i === 0 ? null : at(14, i))
    const tiny = game()
    ach(tiny, at(15)); ach(tiny, null)
    expect(measureTags(db)).toMatchObject({ completos: 2, rajada: 1, 'completo-lendario': 1, 'falta-uma': 1, lendarias: 1, raras: 1 })
  })

  it('as "por confirmar" e as da app não contam; as confirmadas pelo save contam', () => {
    const g = game()
    ach(g, at(), { fallback: true })
    ach(g, at(), { origin: 'app' })
    expect(measureTags(db).conquistas).toBe(0)
    const ok = ach(g, at(), { fallback: true })
    db.prepare("UPDATE achievements SET save_state = 'confirmed' WHERE id = ?").run(ok)
    expect(measureTags(db)).toMatchObject({ conquistas: 1, completos: 0, 'melhor-dia': 0 })
  })

  it('horas do dia, fim de semana, meia-noite e ano novo', () => {
    const g = game()
    ach(g, at(0, 0)); ach(g, at(4, 59)); ach(g, at(5, 0)); ach(g, at(7, 59)); ach(g, at(8, 0))
    ach(g, at(12, 0, 14)) // sábado
    ach(g, at(12, 0, 1, 0))
    expect(measureTags(db)).toMatchObject({ 'meia-noite': 1, madrugada: 2, manha: 2, 'fim-de-semana': 1, 'ano-novo': 1, 'melhor-dia': 5 })
  })

  it('sem data da loja (tudo no mesmo segundo) não conta para o que depende da hora', () => {
    const a = game(), b = game()
    for (let i = 0; i < 12; i++) ach(a, at(0, 0))
    ach(b, at(3)); ach(a, at(3))
    expect(measureTags(db)).toMatchObject({ conquistas: 14, 'melhor-dia': 0, 'meia-noite': 0, madrugada: 0, rajada: 0, completos: 2 })
  })

  it('horas, dias seguidos e regresso', () => {
    const g = game()
    repo.addPlatformLink(db, g, { platform: 'steam', platformGameId: '1', installDir: null })
    repo.setPlaytimeMinutes(db, 'steam', '1', 1503 * 60)
    for (let i = 0; i < 6; i++) session(g, at(20, 0, 5 + i))
    ach(g, at(20, 0, 11)) // o sétimo dia vem de uma conquista
    expect(measureTags(db)).toMatchObject({ 'horas-jogo': 1503, 'dias-seguidos': 7, regresso: 0 })
    session(g, at(20, 0, 1, 0, 2025))
    expect(measureTags(db).regresso).toBe(1)
  })

  it('lojas diferentes (a emulação não é loja), hardcore e desafios', () => {
    for (const p of ['steam', 'gog', 'xbox', 'emulacao']) ach(game(), at(12, n), { platform: p, hc: p === 'emulacao' })
    const add = db.prepare("INSERT INTO challenges (period, period_key, slot, kind, target, baseline, created_at, xp, ends_at, completed_at, replaced) VALUES (?, ?, ?, 'horas', 1, '{}', 0, 1, 1, ?, ?)")
    add.run('semana', '2026-W10', 0, 5, 0); add.run('semana', '2026-W10', 1, 5, 0); add.run('semana', '2026-W10', 2, 5, 0)
    add.run('semana', '2026-W11', 0, 5, 0); add.run('semana', '2026-W11', 1, 5, 1); add.run('semana', '2026-W11', 2, null, 0)
    add.run('mes', '2026-03', 0, 5, 0)
    expect(measureTags(db)).toMatchObject({ lojas: 3, jogos: 4, hardcore: 1, 'semana-limpa': 3, meses: 1 })
  })

  it('o que se ganha fica ganho, e o progresso para no alvo', () => {
    const g = game()
    const a = ach(g, at())
    recomputeProgress(db, at())
    expect(earnedTags(db)).toEqual(['primeira-coroa'])
    expect(tagProgress(db)).toMatchObject({ 'primeira-coroa': 1, coroado: 1, 'mil-e-uma': 1 })
    db.prepare('DELETE FROM unlocks WHERE achievement_id = ?').run(a)
    refreshTags(db)
    expect(earnedTags(db)).toEqual(['primeira-coroa'])
    expect(tagProgress(db)['primeira-coroa']).toBe(0)
  })

  it('avisa uma vez, só depois de a primeira recolha acabar', () => {
    ach(game(), at(), { pct: 0.5 })
    refreshTags(db)
    expect(takeNewTags(db)).toEqual([])
    repo.setSyncState(db, 'notif_primed', '1')
    expect(takeNewTags(db)).toEqual(['primeira-coroa', 'um-em-cem', 'contra-todos'])
    expect(takeNewTags(db)).toEqual([])
    expect(unseenTags(db)).toHaveLength(3)
    markTagsSeen(db)
    expect(unseenTags(db)).toEqual([])
    refreshTags(db)
    expect(unseenTags(db)).toEqual([])
  })

  it('o que abre com uma etiqueta não abre com o nível, e as secretas não se dizem', () => {
    const gold = TITLE_EFFECTS.find((e) => e.key === 'ouro')!
    expect(isOpen(gold, 100, [])).toBe(false)
    expect(isOpen(gold, 1, ['fora-de-serie'])).toBe(true)
    expect(needText(gold)).toBe('Etiqueta Fora de Série')
    expect(needText(TITLE_EFFECTS.find((e) => e.key === 'falha')!)).toBe('Etiqueta secreta')
    expect(needText(TITLE_EFFECTS.find((e) => e.key === 'neon')!)).toBe('Nível 15')
  })
})
