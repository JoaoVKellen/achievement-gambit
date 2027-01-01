import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SaveIndex } from '../../src/main/copies/places'
import { SaveCopies } from '../../src/main/copies/service'
import { recover } from '../../src/main/copies/swap'
import { Vault, VaultFull } from '../../src/main/copies/vault'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { isForbidden } from '../../src/main/saves/rules'
import { clean, put, tmp, tree } from './helpers'

let dir: string
let db: Db
let now: number
let open: boolean | null
let step: ((n: string) => void) | undefined
let s: SaveCopies
beforeEach(() => {
  dir = tmp()
  db = openDatabase(':memory:')
  now = Date.UTC(2027, 0, 1)
  open = false
  step = undefined
  s = new SaveCopies({
    db, dataDir: join(dir, 'dados'), now: () => ++now, log: () => undefined, step: (n) => step?.(n), isOpen: async () => open, sleep: async () => undefined,
    index: () => new SaveIndex([['Jogo A', 1, 0, [], [], [], [['<base>/saves', ['w:']]]]]),
    machine: {
      linux: false, home: join(dir, 'eu'), documents: join(dir, 'docs'), appData: join(dir, 'eu/r'), localAppData: join(dir, 'eu/l'),
      programData: join(dir, 'pd'), publicDir: join(dir, 'pub'), winDir: join(dir, 'win'), steam: async () => null, ubisoftDir: async () => null
    }
  })
  s.set({ on: true })
})
afterEach(() => { db.close(); clean(dir) })

const add = (name: string, links: [repo.Platform, string, string | null][], exePath: string | null = null): number => {
  const g = repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: null, exePath, installed: true })
  for (const [platform, platformGameId, installDir] of links) repo.addPlatformLink(db, g, { platform, platformGameId, installDir })
  return g
}
const last = async (id: number): Promise<string> => (await s.view(id)).copies[0].id

describe('saves: revisão da 0.37.1', () => {
  it('uma cópia que nem assim cabe não apaga as antigas', async () => {
    const v = new Vault(join(dir, 'v'))
    const g = { name: 'X', links: ['steam:1'] }
    const save = (text: string, maxBytes: number): Promise<unknown> => {
      put(dir, { 'x/s': text })
      return v.save(g, { files: [{ place: 'p', token: 't', scope: '', rel: 's', path: join(dir, 'x/s'), size: text.length, mtimeMs: 1 }], places: ['p'], kind: 'sessao', now: ++now, maxBytes })
    }
    for (const t of ['aaaa', 'bbbb', 'cccc']) await save(t, 100)
    await expect(save('d'.repeat(50), 20)).rejects.toThrow(VaultFull)
    expect(await v.list((await v.find(g))!)).toHaveLength(3)
  })

  it('a cópia de uma pasta escolhida não vai para outra', async () => {
    const x = add('Sem lista', [['native', 'x', null]])
    put(dir, { 'um/s': '1', 'dois/outro': 'meu' })
    await s.chooseFolder(x, join(dir, 'um'))
    await s.copyNow(x)
    const id = await last(x)
    await s.chooseFolder(x, join(dir, 'dois'))
    expect(await s.restore(x, id)).toEqual({ ok: false, error: 'sem-lugar' })
    expect(tree(join(dir, 'dois'))).toEqual({ outro: 'meu' })
    await s.chooseFolder(x, join(dir, 'um'))
    put(dir, { 'um/s': '2' })
    expect(await s.restore(x, id)).toMatchObject({ ok: true })
    expect(tree(join(dir, 'um'))).toEqual({ s: '1' })
  })

  it('sem o disco do save, a troca interrompida fica por desfazer', async () => {
    const target = process.platform === 'win32' ? 'Q:\\jogo\\s' : '/mnt/nao-ha/jogo/s'
    put(dir, { 'trocas/troca-3.json': JSON.stringify({ v: 1, gameId: 3, phase: 'a-trocar', items: [{ target, had: true, hash: 'x' }] }) })
    await expect(recover(join(dir, 'trocas'), 3)).rejects.toThrow('disco')
    expect(existsSync(join(dir, 'trocas/troca-3.json'))).toBe(true)
  })

  it('sem conseguir ver se o jogo está aberto, não repõe', async () => {
    const a = add('Jogo A', [['steam', '1', join(dir, 'inst')]])
    put(dir, { 'inst/saves/s': '1' })
    await s.copyNow(a)
    put(dir, { 'inst/saves/s': '2' })
    open = null
    expect(await s.restore(a, await last(a))).toEqual({ ok: false, error: 'por-ver' })
  })

  it('reposto mas com restos por limpar: conta como reposto e dá para anular', async () => {
    const a = add('Jogo A', [['steam', '1', join(dir, 'inst')]])
    put(dir, { 'inst/saves/s': '1' })
    await s.copyNow(a)
    put(dir, { 'inst/saves/s': '2' })
    step = (n) => { if (n === 'limpar') throw new Error('preso') }
    const r = await s.restore(a, await last(a))
    expect(r).toMatchObject({ ok: true, same: false })
    expect(tree(join(dir, 'inst/saves'))).toEqual({ s: '1' })
    step = undefined
    expect(await s.restore(a, (r as { undo: string }).undo)).toMatchObject({ ok: true })
    expect(tree(join(dir, 'inst/saves'))).toEqual({ s: '2' })
  })

  it('jogo que mudou de pasta: conta a pasta nova', async () => {
    put(dir, { 'novo/saves/s': '1' })
    const a = add('Jogo A', [['native', 'velho', join(dir, 'velho')], ['native', 'novo', join(dir, 'novo')]], join(dir, 'novo/a.exe'))
    expect((await s.view(a)).folders).toEqual([join(dir, 'novo', 'saves')])
    mkdirSync(join(dir, 'velho/saves'), { recursive: true })
    writeFileSync(join(dir, 'velho/saves/s'), 'antigo')
    expect((await s.view(a)).folders).toEqual([join(dir, 'novo', 'saves')])
  })

  it('dois repetidos que se juntaram mostram e repõem as cópias dos dois', async () => {
    const a = add('Jogo A', [['steam', '1', join(dir, 'inst')]])
    const b = add('Jogo A GOTY', [['gog', '9', join(dir, 'inst')]])
    put(dir, { 'inst/saves/s': '1' })
    for (const id of [a, b]) { await s.chooseFolder(id, join(dir, 'inst/saves')); await s.copyNow(id) }
    const ids = [await last(a), await last(b)]
    db.prepare('DELETE FROM game_platforms WHERE game_id = ?').run(b)
    repo.addPlatformLink(db, a, { platform: 'gog', platformGameId: '9', installDir: join(dir, 'inst') })
    expect((await s.view(a)).copies.map((c) => c.id).sort()).toEqual([...ids].sort())
    for (const id of ids) {
      put(dir, { 'inst/saves/s': `mudou ${id}` })
      expect(await s.restore(a, id)).toMatchObject({ ok: true, same: false })
    }
  })

  it('o nome do utilizador não faz de uma pasta uma pasta de cracks', () => {
    expect(isForbidden('C:\\Users\\Rune\\Documents\\Jogo\\s.sav')).toBe(false)
    expect(isForbidden('/home/codex/.local/share/j')).toBe(false)
    expect(isForbidden('C:\\Users\\Public\\Documents\\Steam\\RUNE\\10')).toBe(true)
    expect(isForbidden(`/x/${createHash('sha1').digest('hex')}/CODEX/a`)).toBe(true)
  })
})
