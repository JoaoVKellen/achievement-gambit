import { describe, it, expect } from 'vitest'
import { achievementsFor, almostDone, filterGames, storesOf, weekOf } from '../../src/movel/views'
import type { MobileAchievement, MobileGame } from '../../src/shared/mobile/snapshot'

const g = (id: number, name: string, p: Partial<MobileGame> = {}): MobileGame => ({ id, name, stores: ['steam'], appId: null, cover: null, installed: false, hours: 0, last: null, done: 0, total: 0, ...p })
const a = (id: number, p: Partial<MobileAchievement> = {}): MobileAchievement => ({ id, game: 1, name: `A${id}`, text: null, icon: null, rarity: 10, at: null, ...p })

describe('contas do telemóvel', () => {
  it('a semana começa na segunda e só conta os dias dela, mesmo com dados antigos', () => {
    const sunday = new Date(2026, 11, 27, 20)
    const days = [{ day: '2026-12-20', seconds: 9000 }, { day: '2026-12-21', seconds: 3600 }, { day: '2026-12-27', seconds: 1800 }]
    const w = weekOf(days, sunday)
    expect(w.seconds).toBe(5400)
    expect(w.played).toBe(2)
    expect(w.days.map((d) => d.letter).join('')).toBe('STQQSSD')
    expect(w.days.map((d) => d.today)).toEqual([false, false, false, false, false, false, true])
    expect(weekOf(days, new Date(2026, 11, 28, 9))).toMatchObject({ seconds: 0, played: 0 })
  })
  it('procura sem acentos e sem maiúsculas, dentro da loja escolhida', () => {
    const games = [g(1, 'Pokémon Violeta', { stores: ['nintendo'] }), g(2, 'DARK SOULS™ III'), g(3, 'Hades', { stores: ['epic', 'steam'] })]
    expect(filterGames(games, { query: 'pokemon', store: null, order: 'recente' }).map((x) => x.id)).toEqual([1])
    expect(filterGames(games, { query: 'dark souls 3', store: null, order: 'recente' }).map((x) => x.id)).toEqual([2])
    expect(filterGames(games, { query: '', store: 'epic', order: 'recente' }).map((x) => x.id)).toEqual([3])
    expect(filterGames(games, { query: 'hades', store: 'nintendo', order: 'recente' })).toEqual([])
  })
  it('ordena por última sessão, horas ou nome', () => {
    const games = [g(1, 'Zelda', { hours: 5, last: 10 }), g(2, 'Ámen', { hours: 1, last: null }), g(3, 'Braid', { hours: 9, last: 5 })]
    const ids = (order: 'recente' | 'horas' | 'nome'): number[] => filterGames(games, { query: '', store: null, order }).map((x) => x.id)
    expect(ids('recente')).toEqual([1, 3, 2])
    expect(ids('horas')).toEqual([3, 1, 2])
    expect(ids('nome')).toEqual([2, 3, 1])
  })
  it('as lojas aparecem da que tem mais jogos para a que tem menos', () => {
    expect(storesOf([g(1, 'A', { stores: ['epic'] }), g(2, 'B'), g(3, 'C')])).toEqual(['steam', 'epic'])
  })
  it('quase a 100% não inclui os acabados nem os que estão a zero', () => {
    expect(almostDone([g(1, 'A', { done: 5, total: 5 }), g(2, 'B', { done: 0, total: 5 }), g(3, 'C', { done: 1, total: 4 }), g(4, 'D', { done: 9, total: 10 })]).map((x) => x.id)).toEqual([4, 3])
  })
  it('conquistas: recentes por data, raras da mais rara para a menos, em falta só de jogos começados', () => {
    const list = [a(1, { at: 10, rarity: 50 }), a(2, { at: 20, rarity: null }), a(3, { at: 5, rarity: 0.5 }), a(4, { rarity: 3 }), a(5, { rarity: 60 }), a(6, { game: 2, rarity: 90 })]
    const games = [g(1, 'A', { hours: 3 }), g(2, 'B')]
    const ids = (k: 'recentes' | 'raras' | 'falta'): number[] => achievementsFor(list, games, k).map((x) => x.id)
    expect(ids('recentes')).toEqual([2, 1, 3])
    expect(ids('raras')).toEqual([3, 1])
    expect(ids('falta')).toEqual([5, 4])
  })
})
