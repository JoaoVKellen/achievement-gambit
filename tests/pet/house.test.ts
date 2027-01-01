import { describe, expect, it, vi } from 'vitest'
import { PetBrain, type PetHands, type PetHome, type PetOptions, type PetWorld } from '../../src/shared/pet/brain'
import { CHORES, DEFAULT_ROOMS, HOUSE_SCENES, cellFor, cleanRooms, houseLayout, roomChores, type Chore } from '../../src/shared/pet/house'
import { PET_IDS, type PetId } from '../../src/shared/pet/settings'
import { addBlock, cleanBlocks, copyBlock, houseRooms, type ProfileBlock } from '../../src/shared/profileBlocks'

const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647 }
/** largura e altura de um bloco no perfil */
const px = (w: number, h: number): [number, number] => [w * 164 - 14, h * 97 - 14]

describe('desenho da casa', () => {
  it('em todos os tamanhos e escalas, tudo cabe e nada se sobrepõe', () => {
    for (let w = 2; w <= 6; w++) for (let h = 2; h <= 4; h++) for (const ratio of [1, 1.25, 1.5, 2]) for (const scene of HOUSE_SCENES) {
      const [W, H] = px(w, h), at = `${w}x${h} a ${ratio} em ${scene.key}`
      const l = houseLayout(W, H, houseRooms({ w, h }), { dormir: scene.key, comer: scene.key, banho: scene.key, brincar: scene.key }, ratio)
      expect(Number.isInteger(Math.round(l.cell * ratio * 1000) / 1000), at).toBe(true)
      for (const c of CHORES) {
        expect(l.spots[c].x, `${at}: ${c}`).toBeGreaterThan(20)
        expect(l.spots[c].x, `${at}: ${c}`).toBeLessThan(W - 20)
        expect(l.spots[c].y, `${at}: ${c}`).toBeLessThanOrEqual(l.floor)
      }
      const f = Object.values(l.furniture)
      for (const b of f) {
        expect(b.x, at).toBeGreaterThanOrEqual(0)
        expect(b.x + b.w, at).toBeLessThanOrEqual(W)
      }
      for (const a of f) for (const b of f) if (a !== b) expect(a.x + a.w <= b.x + 2 || b.x + b.w <= a.x + 2, at).toBe(true)
      for (const r of l.rooms) {
        // o cenário enche a divisão toda
        expect(r.img.x, at).toBeLessThanOrEqual(0)
        expect(r.img.x + r.img.w, at).toBeGreaterThanOrEqual(r.w - 1)
        expect(r.img.y, at).toBeLessThanOrEqual(0)
        expect(r.img.y + r.img.h, at).toBeGreaterThanOrEqual(H - 1)
      }
    }
  })
  it('mais larga, mais divisões; cada uma usa o cenário do primeiro sítio', () => {
    expect([[3, 3], [6, 2], [2, 2], [6, 4]].map(([w, h]) => houseRooms({ w, h }))).toEqual([1, 4, 1, 2])
    expect(roomChores(1)).toEqual([[...CHORES]])
    expect(roomChores(2)).toEqual([['dormir', 'comer'], ['banho', 'brincar']])
    const l = houseLayout(...px(6, 2), 4, DEFAULT_ROOMS)
    expect(l.rooms.map((r) => r.scene)).toEqual(['cabana', 'floresta', 'recife', 'observatorio'])
    // a mesma casa numa janela estreita
    expect(houseLayout(320, 180, 4, DEFAULT_ROOMS).rooms).toHaveLength(1)
    expect(cellFor(1.25) * 1.25).toBe(3)
  })
  it('só passam cenários que existem', () => {
    expect(cleanRooms({ dormir: 'vulcao', comer: '<img>', outro: 1 })).toEqual({ ...DEFAULT_ROOMS, dormir: 'vulcao' })
    expect(cleanRooms(null)).toEqual(DEFAULT_ROOMS)
  })
  it('há uma por perfil, com tamanho limitado, e os cenários vêm com ela', () => {
    const l = cleanBlocks([{ kind: 'casa', w: 6, h: 12, rooms: { banho: 'gruta', comer: 'x' } }, { kind: 'casa' }, { kind: 'horas', rooms: { banho: 'gruta' } }]) as ProfileBlock[]
    expect(l.map((b) => b.kind)).toEqual(['casa', 'horas'])
    expect(l[0]).toMatchObject({ w: 6, h: 4, rooms: { ...DEFAULT_ROOMS, banho: 'gruta' } })
    expect(l[1].rooms).toBeUndefined()
    expect(copyBlock(l, l[0].id).blocks).toHaveLength(2)
    expect(addBlock(l, 'casa')).toMatchObject({ id: l[0].id, blocks: l })
    expect(cleanBlocks([{ kind: 'casa', w: 1, h: 1 }])?.[0]).toMatchObject({ w: 2, h: 2 })
  })
})

const hands: PetHands = { rect: () => null, move: vi.fn(() => false), swallow: vi.fn(), ice: vi.fn() }
const layout = houseLayout(...px(3, 3), 1, DEFAULT_ROOMS)
const home: PetHome = {
  left: 100, right: 578, top: 300, floor: 300 + layout.floor, near: true,
  spots: Object.fromEntries(CHORES.map((c) => [c, { x: 100 + layout.spots[c].x, y: 300 + layout.spots[c].y }])) as PetHome['spots']
}
function setup(pet: PetId = 'kitsu', o: Partial<PetOptions> = {}, h: PetHome | null = home, seed = 7) {
  const world = (): PetWorld => ({
    area: { left: 0, top: -150, right: 980, bottom: 900 }, targets: [], game: false, home: h ?? undefined,
    platforms: [{ id: 'casa-0', x: 100, y: 300, w: 478 }, { id: 'horas-1', x: 594, y: 300, w: 314 }, { id: 'dias-2', x: 100, y: 606, w: 314 }]
  })
  const b = new PetBrain({ pet, size: 76, quiet: false, may: null, every: 1e9, calm: false, ...o }, world(), hands, seeded(seed))
  const run = (s: number, each?: () => void): void => { for (let i = 0; i < s * 30; i++) { b.setWorld(world()); b.step(1 / 30); each?.() } }
  const until = (ok: () => boolean, max = 15): boolean => { for (let i = 0; i < max * 30 && !ok(); i++) run(1 / 30); return ok() }
  return { b, run, until }
}
const inside = (b: PetBrain): boolean => b.x >= home.left && b.x <= home.right && b.y <= home.floor + 1 && b.y > home.top

describe('o pet em casa', () => {
  it.each(PET_IDS)('%s: dez minutos entre a casa e a página, sempre à vista e a fazer de tudo', (p) => {
    const { b, run } = setup(p)
    const did = new Set<Chore>()
    let out = 0
    run(600, () => {
      const f = b.frame()
      expect(Number.isFinite(b.x + b.y + f.rot + f.sx + f.sy)).toBe(true)
      expect(b.x).toBeGreaterThan(-80)
      expect(b.x).toBeLessThan(1060)
      expect(b.y).toBeLessThanOrEqual(901)
      if (f.chore) { did.add(f.chore); expect(inside(b)).toBe(true) }
      expect(f.tub && f.chore !== 'banho' && b.state === 'dormir').toBe(false)
      if (!f.home) out++
    })
    expect([...did].sort()).toEqual([...CHORES].sort())
    expect(out).toBeGreaterThan(300)
  })
  it.each(CHORES)('chamado para %s, vai lá de onde estiver', (z) => {
    for (const seed of [3, 11, 42]) {
      const { b, until, run } = setup('ouro', {}, home, seed)
      expect(until(() => !b.frame().home, 120)).toBe(true)
      run(1.5)
      b.call(z)
      expect(until(() => b.frame().chore === z), `${z}, sorteio ${seed}`).toBe(true)
      const s = home.spots[z]
      expect(Math.abs(b.x - s.x)).toBeLessThan(z === 'dormir' || z === 'banho' ? 4 : 76)
      expect(b.frame().tub).toBe(z === 'banho')
    }
  })
  it.each(['kitsu', 'sombra', 'gelatina', 'grifo'] as PetId[])('%s: chamado a qualquer momento, mesmo a meio de um salto, vai sempre', (p) => {
    const { b, run, until } = setup(p), r = seeded(5)
    for (let i = 0; i < 300; i++) {
      run(r() * 30)
      const z = CHORES[Math.floor(r() * 4)], was = `${b.state} para ${z}`
      b.call(z)
      expect(until(() => b.frame().chore === z, 9), was).toBe(true)
    }
  })
  it('de um sítio para o outro não fica preso na banheira nem na cama', () => {
    const { b, until } = setup()
    for (const z of ['banho', 'dormir', 'banho', 'comer', 'dormir', 'brincar'] as Chore[]) {
      b.call(z)
      expect(until(() => b.frame().chore === z), z).toBe(true)
    }
  })
  it('largado na banheira toma banho; largado na cama dorme', () => {
    for (const z of ['banho', 'dormir'] as Chore[]) for (const up of [180, 120, 70, 50]) {
      const { b, run, until } = setup()
      run(0.5)
      b.pointer(b.x, b.y - 30, true)
      b.grab()
      // de bem alto a já encostado ao chão
      b.pointer(home.spots[z].x, home.spots[z].y - up, true)
      run(1)
      b.release()
      b.pointer(-999, -999, false)
      expect(until(() => b.frame().chore === z, 6), `${z} a ${up}`).toBe(true)
    }
  })
  it('com o movimento reduzido aparece lá, sem andar', () => {
    const { b, run } = setup('kitsu', { calm: true })
    run(1)
    b.call('banho')
    run(1 / 30)
    expect(b.frame()).toMatchObject({ chore: 'banho', tub: true })
    expect(Math.abs(b.x - home.spots.banho.x)).toBeLessThan(1)
  })
  it('sem casa nada muda, e com ela fora da vista não vai para lá sozinho', () => {
    const none = setup('kitsu', {}, null)
    none.b.call('banho')
    const far = setup('kitsu', {}, { ...home, near: false })
    none.run(120, () => expect(none.b.frame()).toMatchObject({ chore: null, home: false, tub: false }))
    far.run(120, () => expect(far.b.frame().chore).toBeNull())
  })
  it('a casa que sai da página não o deixa no ar', () => {
    const { b, run, until } = setup()
    b.call('dormir')
    until(() => b.frame().chore === 'dormir')
    const w: PetWorld = { area: { left: 0, top: -150, right: 980, bottom: 900 }, platforms: [], targets: [], game: false }
    for (let i = 0; i < 90; i++) { b.setWorld(w); b.step(1 / 30) }
    expect(b.y).toBe(900)
    expect(b.frame()).toMatchObject({ chore: null, home: false, tub: false })
    run(1)
  })
})
