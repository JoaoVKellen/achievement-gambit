import { describe, expect, it, vi } from 'vitest'
import { PetBrain, type PetHands, type PetOptions, type PetWorld, type Rect } from '../../src/shared/pet/brain'
import { PET_IDS, PETS, type PetId } from '../../src/shared/pet/settings'

/** sorteio que se repete, para os testes darem sempre o mesmo */
const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647 }
const area = { left: 0, top: 0, right: 1500, bottom: 860 }
function setup(pet: PetId, o: Partial<PetOptions> = {}, game = false, seed = 7) {
  const wins: Record<string, Rect> = { a: { x: 150, y: 190, w: 400, h: 240 }, b: { x: 900, y: 310, w: 320, h: 200 } }
  const hands: PetHands = {
    rect: (id) => wins[id] ?? null,
    move: vi.fn((id: string, x: number, y: number) => { wins[id] = { ...wins[id], x, y }; return true }),
    swallow: vi.fn((id: string) => { delete wins[id] }),
    ice: vi.fn()
  }
  const world = (): PetWorld => {
    const l = Object.entries(wins).map(([id, r]) => ({ id, ...r }))
    return { area, platforms: l, targets: game ? [] : l, game }
  }
  const b = new PetBrain({ pet, size: 110, quiet: false, may: null, every: 180, calm: false, ...o }, world(), hands, seeded(seed))
  const run = (s: number, each?: () => void): void => { for (let i = 0; i < s * 30; i++) { b.setWorld(world()); b.step(1 / 30); each?.() } }
  const until = (st: string, max = 60): boolean => { for (let i = 0; i < max * 30 && b.state !== st; i++) run(1 / 30); return b.state === st }
  return { b, wins, hands, run, until }
}
const may = (p: PetId): Partial<PetOptions> => ({ may: PETS[p].mischief ?? null })

describe('comportamento dos pets', () => {
  it.each(PET_IDS)('%s: dez minutos sem sair do ecrã, sempre com um quadro que existe', (p) => {
    const { b, run, wins } = setup(p, { ...may(p), every: 20 })
    const rows = p === 'kitsu' ? 8 : 6
    run(600, () => {
      const f = b.frame()
      expect(Number.isFinite(b.x + b.y + f.rot + f.sx + f.sy)).toBe(true)
      expect(b.x).toBeGreaterThan(-80)
      expect(b.x).toBeLessThan(1580)
      expect(b.y).toBeLessThanOrEqual(861)
      expect(f.row).toBeLessThan(rows)
      expect(f.col).toBeLessThan(4)
      for (const r of Object.values(wins)) {
        expect(r.x).toBeGreaterThanOrEqual(0)
        expect(r.x + r.w).toBeLessThanOrEqual(1500)
        expect(r.y).toBeGreaterThan(0)
      }
    })
  })
  it.each(['gelatina', 'sombra', 'geada', 'grifo'] as PetId[])('%s: sem permissão nunca mexe numa janela', (p) => {
    const { b, run, hands } = setup(p, { every: 5 })
    run(600)
    expect(b.mischief()).toBe(false)
    expect(hands.move).not.toHaveBeenCalled()
    expect(hands.swallow).not.toHaveBeenCalled()
    expect(hands.ice).not.toHaveBeenCalled()
  })
  it('sossegado em cima de uma janela, a traquinice pedida no menu acaba-se', () => {
    const { b, until, run, hands } = setup('gelatina', { ...may('gelatina'), quiet: true })
    until('dormir')
    expect(b.mischief()).toBe(true)
    b.y = 300 // estava no alto: primeiro cai
    b.state = 'cair'
    run(20)
    expect(hands.swallow).toHaveBeenCalledOnce()
    expect(until('dormir')).toBe(true)
  })
  it('num jogo não há traquinices, e a que estiver a meio para', () => {
    const g = setup('grifo', may('grifo'), true)
    g.run(3)
    expect(g.b.mischief()).toBe(false)
    const { b, until, hands } = setup('grifo', may('grifo'))
    until('parado')
    expect(b.mischief()).toBe(true)
    until('leva')
    b.setWorld({ area, platforms: [], targets: [], game: true })
    expect(b.state).toBe('cair')
    const n = vi.mocked(hands.move).mock.calls.length
    for (let i = 0; i < 90; i++) b.step(1 / 30)
    expect(hands.move).toHaveBeenCalledTimes(n)
  })
  it('respeita o tempo mínimo entre traquinices', () => {
    const { run, hands } = setup('gelatina', { ...may('gelatina'), every: 180 })
    run(178)
    expect(hands.swallow).not.toHaveBeenCalled()
  })
  it('a Gelatina vai ter com a janela, engole-a e fica inchada', () => {
    const { b, until, hands } = setup('gelatina', may('gelatina'))
    until('parado')
    b.mischief()
    expect(until('cheio')).toBe(true)
    expect(hands.swallow).toHaveBeenCalledTimes(1)
    expect(b.y).toBe(860)
  })
  it('a Geada gela aos poucos e acaba com o gelo inteiro', () => {
    const { b, until, hands, run } = setup('geada', may('geada'))
    until('parado')
    b.mischief()
    until('sopra')
    run(2.6)
    const l = vi.mocked(hands.ice).mock.calls
    expect(l[0][1]).toBeLessThan(0.1)
    expect(l[0][2]).not.toBeNull()
    expect(l.at(-1)).toEqual([l[0][0], 1, null])
  })
  it('o Grifo muda a janela de sítio e senta-se em cima dela', () => {
    const { b, until, hands, wins } = setup('grifo', may('grifo'))
    const before = structuredClone(wins)
    until('parado')
    b.mischief()
    until('leva')
    expect(until('feliz')).toBe(true)
    const id = vi.mocked(hands.move).mock.calls[0][0]
    expect(wins[id]).not.toEqual(before[id])
    expect(b.on).toBe(id)
  })
  it('se a janela fecha ou passa a ser usada a meio, larga-a', () => {
    for (const p of ['sombra', 'grifo'] as PetId[]) {
      const { b, until, wins, run } = setup(p, may(p))
      until('parado')
      b.mischief()
      until(p === 'sombra' ? 'empurra' : 'leva')
      delete wins.a
      delete wins.b
      run(0.1)
      expect(b.busy).toBe(false)
    }
  })
  it('cai quando fecham a janela em que está sentado', () => {
    const { b, until, wins, run } = setup('grifo', may('grifo'))
    until('parado'); b.mischief(); until('leva'); until('feliz')
    delete wins.a; delete wins.b
    run(2)
    expect(b.on).toBeNull()
    expect(b.y).toBe(860)
  })
  it('cai também quando a janela fica toda tapada', () => {
    const { b, until, hands } = setup('grifo', may('grifo'))
    until('parado'); b.mischief(); until('leva'); until('feliz')
    for (let i = 0; i < 90; i++) { b.setWorld({ area, platforms: [], targets: [], game: false }); b.step(1 / 30) }
    expect(hands.rect('a')).not.toBeNull()
    expect(b.on).toBeNull()
  })
  it('agarrar, atirar e cair tonto', () => {
    const { b, until, run } = setup('ouro')
    until('parado')
    b.pointer(700, 100, true)
    b.grab()
    run(0.5)
    expect(b.frame().hang).toBe(PETS.ouro.grip)
    b.release()
    run(1.2)
    expect(b.y).toBe(860)
    expect(b.state).toBe('tonto')
  })
  it('com o rato em cima para de andar e espera, e depois segue', () => {
    const { b, until, run } = setup('ouro')
    expect(until('andar')).toBe(true)
    run(0.3)
    const f = b.frame()
    expect(b.touches(f.x, f.y - 50)).toBe(true)
    expect(b.touches(f.x + 150, f.y - 50)).toBe(false)
    b.pointer(f.x, f.y - 50, true)
    run(20)
    expect(b.x).toBeCloseTo(f.x, 0)
    b.pointer(-900, 0, false)
    expect(until('andar')).toBe(true)
  })
  it('sossegado: vai para um canto e dorme, quase sem gastar', () => {
    const { b, until, run } = setup('kitsu', { quiet: true })
    expect(until('dormir')).toBe(true)
    run(300)
    expect(b.state).toBe('dormir')
    expect([1 / 6, 1 / 30]).toContain(b.wait)
  })
  it('num jogo fica quase transparente quando o rato se aproxima', () => {
    const { b, run } = setup('kitsu', { quiet: true }, true)
    run(20)
    b.pointer(b.x, b.y - 40, false)
    run(1)
    expect(b.frame().alpha).toBeLessThan(0.25)
  })
  it('festeja uma conquista, mas não a meio de uma traquinice', () => {
    const { b, until } = setup('grifo', may('grifo'))
    until('parado')
    b.celebrate()
    expect(b.state).toBe('festa')
    until('parado'); b.mischief(); b.celebrate()
    expect(b.state).toBe('busca')
  })
})
