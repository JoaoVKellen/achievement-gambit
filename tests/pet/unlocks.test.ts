import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { isPetOpen, isWearOpen, openItems, pieceUnlocks, openWithCode, petUnlocks, refreshItems, takeNewItems } from '../../src/main/pet/unlocks'
import { savePet } from '../../src/main/pet/settings'
import { refreshTags } from '../../src/main/xp/tags'
import { checkProfileCustom, DEFAULT_PROFILE_CUSTOM, petIn } from '../../src/shared/profileCustom'
import { goalsOf, itemName, ITEM_KEYS, ITEMS } from '../../src/shared/pet/unlocks'

let db: Db, n = 0
beforeEach(() => { db = openDatabase(':memory:'); n = 0; repo.setSyncState(db, 'notif_primed', '1') })
const at = (day: number, h: number, min = 0): number => Math.floor(new Date(2026, 2, day, h, min).getTime() / 1000)
const game = (): number => repo.upsertGame(db, { name: `Jogo ${++n}`, coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: false })
function ach(gameId: number, when: number, pct = 50): void {
  const id = repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName: `a${++n}`, name: 'x', description: null, iconUrl: null, rarityPct: pct, xp: 1 } as Parameters<typeof repo.upsertAchievement>[1])
  repo.unlock(db, id, when)
}
const refresh = (): void => { refreshTags(db); refreshItems(db) }

describe('pets que se abrem', () => {
  it('no princípio só o Kitsu; todos os outros dizem o que falta, ou pedem código', () => {
    expect(openItems(db)).toEqual(['pet:kitsu', 'roupa:oculos'])
    for (const k of ITEM_KEYS) expect(goalsOf(k).length > 0).toBe(ITEMS[k].by === 'etiqueta' || ITEMS[k].by === 'metas')
    expect(petUnlocks(db).find((u) => u.pet === 'sombra')?.goals.map((g) => [g.now, g.target])).toEqual([[0, 10], [0, 1]])
  })
  it('a Sombra pede dez de madrugada e uma delas na hora da meia-noite', () => {
    const g = game()
    for (let i = 0; i < 10; i++) ach(g, at(2 + i, 3))
    refresh()
    expect(isPetOpen(db, 'sombra')).toBe(false)
    expect(petUnlocks(db).find((u) => u.pet === 'sombra')?.goals.map((x) => x.now)).toEqual([10, 0])
    ach(g, at(20, 0, 59))
    refresh()
    expect(isPetOpen(db, 'sombra')).toBe(true)
    expect(takeNewItems(db).filter((k) => k.startsWith('pet:'))).toEqual(['pet:sombra'])
    expect(takeNewItems(db)).toEqual([])
  })
  it('dez num dia abrem a Gelatina, e não volta a fechar', () => {
    const g = game()
    for (let i = 0; i < 10; i++) ach(g, at(5, 15, i))
    refresh()
    expect(isPetOpen(db, 'gelatina')).toBe(true)
    db.prepare('DELETE FROM unlocks').run()
    refresh()
    expect(isPetOpen(db, 'gelatina')).toBe(true)
  })
  it('quem já usava um pet fica com ele, e só com esse', () => {
    savePet(db, { pet: 'grifo' })
    expect(openItems(db)).toEqual(['pet:kitsu', 'pet:grifo', 'roupa:oculos'])
    savePet(db, { pet: 'kitsu' })
    expect(isPetOpen(db, 'grifo')).toBe(true)
  })
  it('um código abre uma vez e ignora o que esta versão não conhece', () => {
    expect(openWithCode(db, ['pet:grifo', 'roupa:futura'])).toBe(true)
    expect(openWithCode(db, ['pet:grifo'])).toBe(false)
    expect(isPetOpen(db, 'grifo')).toBe(true)
  })
  it('uma roupa abre com a etiqueta dela ou com um código, e até lá não se veste nem entra no perfil', () => {
    const wear = { outfit: 'kitsu-samurai' as const, hat: 'oculos' as const }, c = { ...DEFAULT_PROFILE_CUSTOM, pet: 'kitsu' as const, petWear: wear }
    expect(isWearOpen(db, { kitsu: wear })).toBe(false)
    expect(pieceUnlocks(db).find((u) => u.piece === 'kitsu-samurai')).toMatchObject({ open: false, goals: [{ now: 0, target: 7 }] })
    expect(() => checkProfileCustom(c, 1, [], [], [], openItems(db))).toThrow('ainda não está aberta')
    expect(openWithCode(db, ['roupa:kitsu-samurai'])).toBe(true)
    expect(isWearOpen(db, { kitsu: wear })).toBe(true)
    expect(checkProfileCustom(c, 1, [], [], [], openItems(db)).petWear).toEqual(wear)
    // a roupa de um pet não passa para outro
    expect(checkProfileCustom({ ...c, pet: 'sombra' as const }, 1, [], [], [], ['pet:sombra']).petWear).toEqual({})
    expect(itemName('roupa:kitsu-samurai')).toBe('Samurai (Kitsu)')
  })
  it('no perfil só entra um pet aberto', () => {
    const c = { ...DEFAULT_PROFILE_CUSTOM, pet: 'grifo' as const, petAt: 'ambos' as const }
    expect(() => checkProfileCustom(c, 1, [], [], [], openItems(db))).toThrow('Grifo ainda não está aberto')
    const out = checkProfileCustom(c, 1, [], [], [], ['pet:grifo'])
    expect([petIn(out, 'pagina'), petIn(out, 'cartao'), petIn({ ...out, petAt: 'pagina' }, 'cartao')]).toEqual(['grifo', 'grifo', null])
  })
})
