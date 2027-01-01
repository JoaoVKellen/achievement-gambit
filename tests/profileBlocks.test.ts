import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  BLOCKS, BLOCK_COLS, BLOCK_KINDS, BLOCK_TEMPLATES, MAX_BLOCKS, MAX_BLOCK_ROWS, addBlock, blocksFromSections, cleanBlocks, copyBlock, factKey, formOf, isThemed, nudge, place, recolorOldTemplate, removeBlock,
  type BlockFacts, type ProfileBlock
} from '../src/shared/profileBlocks'
import { DEFAULT_PROFILE_CUSTOM, PROFILE_SECTIONS, checkProfileCustom, parseProfileCustom } from '../src/shared/profileCustom'
import { cleanFriendPage } from '../src/shared/friendPage'
import { openDatabase, type Db } from '../src/main/db/database'
import * as repo from '../src/main/db/repo'
import { buildFriendPage } from '../src/main/discord/profilePayload'
import { blockFacts } from '../src/main/profileBlocks'

const overlap = (l: ProfileBlock[]): boolean =>
  l.some((a, i) => l.slice(i + 1).some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h))
/** dentro da grelha, sem sobreposições, sem buracos por cima e com o mínimo da forma */
function expectSound(l: ProfileBlock[]): void {
  expect(overlap(l)).toBe(false)
  for (const b of l) {
    const [w, h] = formOf(b).min
    expect(b.x >= 0 && b.x + b.w <= BLOCK_COLS && b.y >= 0 && b.w >= w && b.h >= h && b.h <= MAX_BLOCK_ROWS, JSON.stringify(b)).toBe(true)
    expect(b.y === 0 || overlap(l.map((o) => (o === b ? { ...b, y: b.y - 1 } : o))), `bloco ${b.id} a flutuar`).toBe(true)
  }
}
const blocks = (l: object[]): ProfileBlock[] => cleanBlocks(l) as ProfileBlock[]

describe('grelha dos blocos', () => {
  it('nenhuma sequência de mudanças deixa blocos por cima uns dos outros ou fora da grelha', () => {
    let seed = 7
    const rnd = (n: number): number => { seed = (seed * 48271) % 2147483647; return seed % n }
    for (const t of BLOCK_TEMPLATES.slice(0, 4)) {
      let l = t.blocks
      expectSound(l)
      for (let i = 0; i < 250; i++) {
        const b = l[rnd(l.length)]
        const op = rnd(6)
        if (op === 0) l = place(l, b.id, { x: rnd(9) - 2, y: rnd(14) }, true)
        else if (op === 1) l = place(l, b.id, { w: rnd(9), h: rnd(9) })
        else if (op === 2) l = nudge(l, b.id, rnd(2) ? 1 : -1, 0)
        else if (op === 3) l = nudge(l, b.id, 0, rnd(2) ? 1 : -1)
        else if (op === 4 && l.length < MAX_BLOCKS) l = rnd(2) ? copyBlock(l, b.id).blocks : addBlock(l, BLOCK_KINDS[rnd(BLOCK_KINDS.length)]).blocks
        else if (l.length > 4) l = removeBlock(l, b.id)
        expectSound(l)
        expect(new Set(l.map((x) => x.id)).size).toBe(l.length)
      }
    }
  })
  it('descer um bloco salta o de baixo, e voltar a subir repõe', () => {
    const l = blocks([{ id: 1, kind: 'vitrine', y: 0 }, { id: 2, kind: 'linha', y: 2 }])
    const down = nudge(l, 1, 0, 1)
    expect(down.map((b) => b.y)).toEqual([2, 0])
    expect(nudge(down, 1, 0, -1)).toEqual(l)
    expect(nudge(l, 2, 0, 1)).toBe(l)
  })
  it('o que vem de fora: só o que se conhece, até 24, arrumado', () => {
    const l = blocks([
      { id: 1, kind: 'horas', form: 'grafico', x: 5, y: 9, w: 1, h: 1, source: 'l:steam', period: 'mes', material: 'papel', color: '#ff00aa', font: 'pixel', frame: 'geada', title: false, script: 'x' },
      { id: 1, kind: 'vitrine', form: 'nada', source: 'j:3', period: 'mes', material: 'x', color: 'url(x)', font: 'x', frame: 'x:segredo' },
      { kind: 'bomba' }, [], { kind: 'completos', source: 'j:4' }, { kind: 'rara', source: 'l:pirata' }
    ])
    expectSound(l)
    expect(l[0]).toEqual({ id: 1, kind: 'horas', form: 'grafico', x: 4, y: 0, w: 2, h: 2, source: 'l:steam', period: 'mes', game: 0, material: 'papel', color: '#FF00AA', font: 'pixel', frame: 'geada', title: false })
    expect(l[1]).toMatchObject({ id: 2, form: 'fila', source: 'tudo', period: 'sempre', material: 'atual', color: '', font: 'atual', frame: 'nenhuma', title: true })
    expect(l.slice(2).map((b) => b.source)).toEqual(['tudo', 'tudo'])
    expect(blocks(Array.from({ length: 60 }, () => ({ kind: 'dias' })))).toHaveLength(MAX_BLOCKS)
    expect(cleanBlocks('x')).toBeNull()
  })
  it('as secções de agora passam para blocos, qualquer que seja a escolha', () => {
    const l = blocksFromSections(DEFAULT_PROFILE_CUSTOM.order, DEFAULT_PROFILE_CUSTOM.hidden)
    expectSound(l)
    expect(l.map((b) => b.kind)).toEqual(['horas', 'conquistas', 'completos', 'jogos', 'media', 'jogo', 'vitrine', 'horas', 'rara', 'lojas', 'atividade', 'completos'])
    const all = blocksFromSections(DEFAULT_PROFILE_CUSTOM.order, [])
    expectSound(all)
    expect(all).toHaveLength(PROFILE_SECTIONS.length + 4)
    expect(blocksFromSections(DEFAULT_PROFILE_CUSTOM.order, PROFILE_SECTIONS.map((s) => s.key))).toEqual([])
  })
  it('os modelos só usam as cores do perfil, e quem tinha um antigo passa a usá-las', () => {
    for (const t of BLOCK_TEMPLATES) expect(t.blocks.every(isThemed), t.key).toBe(true)
    // a Revista da 0.41.0, com um bloco pintado à mão e outro mudado de sítio
    const look: [string, string][] = [['papel', ''], ['atual', ''], ['nu', ''], ['papel', ''], ['papel', 'coral'], ['papel', ''], ['madeira', '']]
    const old = BLOCK_TEMPLATES[1].blocks.map((b, i) => ({ ...b, material: look[i][0], color: look[i][1], frame: 'nenhuma' })) as ProfileBlock[]
    old[3] = { ...old[3], color: '#AA3300' }
    old[6] = { ...old[6], y: 12 }
    const now = recolorOldTemplate(old)
    expect(now.map(isThemed)).toEqual([true, true, true, false, true, true, true])
    expect(now[3]).toEqual(old[3])
    expect(now[6].y).toBe(12)
    // dois blocos em papel podem ser escolha da pessoa
    expect(recolorOldTemplate(old.slice(4, 6))).toEqual(old.slice(4, 6))
  })
  it('a passagem às cores do perfil corre uma vez só', () => {
    const dir = mkdtempSync(join(tmpdir(), 'blocos-'))
    const file = join(dir, 'x.db')
    const neon = BLOCK_TEMPLATES[2].blocks.map((b, i) => ({ ...b, material: i === 2 ? 'atual' : 'neon', color: ['rosa', 'ciano', 'violeta', 'violeta', 'ciano', 'rosa'][i], frame: i === 2 ? 'brilho' : 'nenhuma' })) as ProfileBlock[]
    const open = (again: boolean): ProfileBlock[] => {
      const d = openDatabase(file)
      const c = parseProfileCustom(repo.getSyncState(d, 'profile_custom'))
      repo.setSyncState(d, 'profile_custom', JSON.stringify({ ...c, layout: 'blocos', blocks: neon }))
      if (again) d.prepare("DELETE FROM sync_state WHERE key = 'blocks_recolored'").run()
      d.close()
      return c.blocks ?? []
    }
    open(true)
    expect(open(false).every(isThemed)).toBe(true)
    // escolhido outra vez depois, fica
    expect(open(false).some(isThemed)).toBe(false)
    rmSync(dir, { recursive: true, force: true })
  })
  it('trocar de maneira não apaga a outra; sem blocos fica como agora', () => {
    const mine = { ...DEFAULT_PROFILE_CUSTOM, layout: 'blocos' as const, blocks: BLOCK_TEMPLATES[0].blocks, hidden: ['mapa' as const] }
    const saved = checkProfileCustom(mine, 1)
    expect(saved).toMatchObject({ layout: 'blocos', blocks: BLOCK_TEMPLATES[0].blocks })
    const back = checkProfileCustom({ ...saved, layout: 'agora' }, 1)
    expect(back.blocks).toEqual(BLOCK_TEMPLATES[0].blocks)
    expect(back.hidden).toEqual(saved.hidden)
    expect(parseProfileCustom('{"layout":"blocos"}').layout).toBe('agora')
    expect(parseProfileCustom('{"layout":"blocos","blocks":[]}')).toMatchObject({ layout: 'blocos', blocks: [] })
  })
})

const NOW = Math.floor(new Date(2026, 11, 20, 18).getTime() / 1000)
const DAY = 86_400
describe('o que os blocos mostram', () => {
  let db: Db
  let a: number
  let b: number
  const fact = (o: object): BlockFacts => { const l = blocks([o]); return blockFacts(db, l, NOW)[factKey(l[0])] }
  const played = (g: number, daysAgo: number, hours: number): void => repo.endSession(db, repo.startSession(db, g, NOW - daysAgo * DAY), NOW - daysAgo * DAY + hours * 3600)
  const ach = (g: number, code: string, rarity: number, at: number, platform: 'steam' | 'gog'): void => {
    const id = repo.upsertAchievement(db, { gameId: g, origin: 'platform', platform, apiName: code, name: code, description: null, iconUrl: null, rarityPct: rarity, xp: 10 } as never)
    repo.unlock(db, id, at)
  }
  beforeEach(() => {
    db = openDatabase(':memory:')
    a = repo.upsertGame(db, { name: 'Valdoria', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    b = repo.upsertGame(db, { name: 'Caravela', coverUrl: 'ourox-capa://2', preferredPlatform: 'gog', exePath: null, installed: true })
    repo.addPlatformLink(db, a, { platform: 'steam', platformGameId: '1', installDir: null })
    repo.addPlatformLink(db, b, { platform: 'gog', platformGameId: '2', installDir: null })
    played(a, 0, 2); played(a, 1, 1); played(b, 2, 1); played(a, 3, 0.2); played(b, 20, 4); played(a, 100, 8)
    ach(a, 'Recente', 20, NOW - DAY, 'steam')
    ach(a, 'Antiga', 1, NOW - 200 * DAY, 'steam')
    ach(b, 'Do GOG', 5, NOW - 10 * DAY, 'gog')
  })
  it('horas por período e por fonte', () => {
    const v = (o: object): number | undefined => fact({ kind: 'horas', ...o }).value
    expect(v({ period: 'semana' })).toBe(4.2)
    expect(v({ period: 'mes' })).toBe(8.2)
    expect(v({ period: 'ano' })).toBe(16.2)
    expect(v({})).toBe(16.2)
    expect(v({ period: 'mes', source: 'l:gog' })).toBe(5)
    expect(v({ period: 'mes', source: `j:${a}` })).toBe(3.2)
    expect(fact({ kind: 'horas', source: 'j:999' })).toEqual({ gone: true })
    expect(fact({ kind: 'horas', source: `j:${a}` }).where).toBe('Valdoria')
  })
  it('conquistas: uma data que a loja não deu só conta em "desde sempre"', () => {
    for (let i = 0; i < 6; i++) ach(b, `Lote ${i}`, 50, NOW - 3 * DAY, 'gog')
    const v = (o: object): number | undefined => fact({ kind: 'conquistas', ...o }).value
    expect(v({})).toBe(9)
    expect(v({ period: 'mes' })).toBe(2)
    expect(v({ source: 'l:steam' })).toBe(2)
    expect(fact({ kind: 'rara' }).achievement?.name).toBe('Antiga')
    expect(fact({ kind: 'rara', period: 'mes' }).achievement?.name).toBe('Do GOG')
    expect(fact({ kind: 'rara', period: 'semana', source: 'l:gog' })).toEqual({})
  })
  it('gráfico e calendário somam o mesmo que o número', () => {
    const bars = fact({ kind: 'horas', form: 'grafico', period: 'semana' }).bars ?? []
    expect(bars).toHaveLength(7)
    expect(bars.map((x) => x.v)).toEqual([0, 0, 0, 0.2, 1, 1, 2])
    expect(fact({ kind: 'horas', form: 'grafico', period: 'mes' }).bars?.reduce((n, x) => n + x.v, 0)).toBeCloseTo(8.2)
    expect(fact({ kind: 'horas', form: 'grafico' }).bars).toHaveLength(12)
    expect(fact({ kind: 'horas', form: 'calendario' }).days).toHaveLength(6)
  })
  it('lojas, dias seguidos e jogo à escolha', () => {
    expect(fact({ kind: 'lojas', period: 'semana' }).stores).toEqual([{ platform: 'steam', hours: 3.2 }, { platform: 'gog', hours: 1 }])
    // 12 minutos há três dias não chegam para contar
    expect(fact({ kind: 'dias' }).streak).toEqual({ now: 3, best: 3 })
    expect(fact({ kind: 'jogo', game: b }).game?.name).toBe('Caravela')
    expect(fact({ kind: 'jogo' }).game?.name).toBe('Valdoria')
    expect(fact({ kind: 'atividade', source: 'l:gog' }).games?.map((g) => g.name)).toEqual(['Caravela'])
  })
  it('todas as formas de todos os blocos têm dados sem falhar, também com a biblioteca vazia', () => {
    const every = BLOCK_KINDS.flatMap((kind) => BLOCKS[kind].forms.map((f) => ({ kind, form: f.key, material: 'arte' })))
    for (const d of [db, openDatabase(':memory:')]) for (const o of every) {
      const l = blocks([o])
      expect(Object.keys(blockFacts(d, l, NOW))).toEqual([factKey(l[0])])
    }
  })
  it('o amigo vê os mesmos números, sem nada do PC; em "Como agora" os blocos não saem', () => {
    const mine = blocks([{ kind: 'horas', period: 'mes' }, { kind: 'jogo', game: b }, { kind: 'rara' }, { kind: 'som' }])
    const save = (layout: string): void => repo.setSyncState(db, 'profile_custom', JSON.stringify({ layout, blocks: mine, optIn: [], song: { title: 'Mar', artist: 'Faroleiros' } }))
    save('blocos')
    const sent = cleanFriendPage(JSON.parse(JSON.stringify(buildFriendPage(db, NOW * 1000, () => null, []))))!
    const own = blockFacts(db, mine, NOW)
    expect(sent.custom).toMatchObject({ layout: 'blocos', blocks: mine, song: null })
    expect(sent.blocks?.[factKey(mine[0])]).toEqual(own[factKey(mine[0])])
    expect(sent.blocks?.[factKey(mine[1])].game).toMatchObject({ name: 'Caravela', coverUrl: null, installed: false, hoursPlayed: 5 })
    expect(sent.blocks?.[factKey(mine[2])].achievement?.name).toBe('Antiga')
    expect(sent.blocks?.[factKey(mine[3])].song?.title).toBe('Mar')
    save('agora')
    const plain = buildFriendPage(db, NOW * 1000, () => null, [])
    expect(plain.custom.blocks).toBeNull()
    expect(plain).not.toHaveProperty('blocks')
  })
  it('a página limpa deita fora dados de blocos que a pessoa não tem', () => {
    const mine = blocks([{ kind: 'dias' }])
    const p = cleanFriendPage({ custom: { layout: 'blocos', blocks: mine }, blocks: { [factKey(mine[0])]: { streak: { now: 3, best: 1e9 }, html: '<b>' }, outro: { value: 1 }, __proto__: { value: 2 } } })!
    expect(p.blocks).toEqual({ [factKey(mine[0])]: { streak: { now: 3, best: 1e5 } } })
  })
})
