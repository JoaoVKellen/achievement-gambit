import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SaveIndex } from '../../src/main/copies/places'
import { SaveCopies } from '../../src/main/copies/service'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { clean, put, tmp, tree } from './helpers'

const DAY = 86_400_000
let dir: string
let db: Db
let now: number
let open: Set<number>
let step: ((n: string) => void) | undefined
let sleeps: (() => void)[]
let s: SaveCopies

const make = (): SaveCopies => new SaveCopies({
  db, dataDir: join(dir, 'dados'), now: () => now, log: () => undefined, step: (n) => step?.(n),
  isOpen: async (id) => open.has(id), sleep: async () => sleeps.shift()?.(),
  index: () => new SaveIndex([
    ['Jogo A', 1, 0, [], [], ['steam'], [['<winDocuments>/A', ['w:']], ['<base>/saves', ['w:']], ['<xdgData>/A', ['l:']]]],
    ['Jogo B', 2, 0, [], [], [], [['<winDocuments>/B', ['w:']]]]
  ]),
  machine: {
    linux: false, home: join(dir, 'eu'), documents: join(dir, 'docs'), appData: join(dir, 'eu/AppData/Roaming'), localAppData: join(dir, 'eu/AppData/Local'),
    programData: join(dir, 'pd'), publicDir: join(dir, 'pub'), winDir: join(dir, 'win'), steam: async () => null, ubisoftDir: async () => null
  }
})
function add(name: string, platform: repo.Platform, id: string, installDir: string | null = null): number {
  const g = repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: null, exePath: null, installed: true })
  repo.addPlatformLink(db, g, { platform, platformGameId: id, installDir })
  return g
}
const save = (text: string): void => put(dir, { 'docs/A/slot.sav': text })
const saved = (): string => tree(join(dir, 'docs'))['A/slot.sav']
const copies = async (id: number): Promise<string[]> => (await s.view(id)).copies.map((c) => c.kind)
async function played(id: number, text: string): Promise<string> {
  now += 60_000
  save(text)
  await s.afterClose(id)
  return (await s.view(id)).copies[0].id
}

let a: number
beforeEach(() => {
  dir = tmp()
  db = openDatabase(':memory:')
  now = Date.UTC(2026, 11, 30)
  open = new Set()
  step = undefined
  sleeps = []
  a = add('Jogo A', 'steam', '1', join(dir, 'inst/A'))
  s = make()
  s.set({ on: true })
})
afterEach(() => { db.close(); clean(dir) })

describe('cópias', () => {
  it('ao fechar o jogo guarda uma cópia, e só quando o save mudou', async () => {
    await played(a, 'um')
    await played(a, 'um')
    expect(await copies(a)).toEqual(['sessao'])
    await played(a, 'dois')
    const v = await s.view(a)
    expect(v).toMatchObject({ status: 'ok', cloud: true, problem: null, folders: [join(dir, 'docs', 'A')] })
    expect(v.copies.map((c) => c.bytes)).toEqual([4, 2])
  })

  it('espera que o save pare de mudar', async () => {
    save('a meio')
    sleeps = [() => save('quase pronto'), () => save('pronto mesmo')]
    await s.afterClose(a)
    save('estragado')
    expect(await s.restore(a, (await s.view(a)).copies[0].id)).toMatchObject({ ok: true })
    expect(saved()).toBe('pronto mesmo')
  })

  it('com o jogo aberto não copia nem repõe', async () => {
    const id = await played(a, 'um')
    save('dois')
    open.add(a)
    await s.afterClose(a)
    expect(await s.copyNow(a)).toBe('aberto')
    expect(await s.restore(a, id)).toEqual({ ok: false, error: 'aberto' })
    expect(saved()).toBe('dois')
    expect(await copies(a)).toEqual(['sessao'])
  })

  it('um save apagado não apaga nem substitui as cópias', async () => {
    const id = await played(a, 'um')
    rmSync(join(dir, 'docs/A'), { recursive: true })
    await s.afterClose(a)
    expect(await s.copyNow(a)).toBe('sem-save')
    expect(await copies(a)).toEqual(['sessao'])
    expect(await s.restore(a, id)).toMatchObject({ ok: true })
    expect(saved()).toBe('um')
  })

  it('ficam as 10 mais recentes, e os ficheiros que ninguém usa saem do disco', async () => {
    for (let i = 0; i < 13; i++) await played(a, `save ${i}`)
    expect((await s.view(a)).copies).toHaveLength(10)
    const root = s.settings().folder
    expect(readdirSync(join(root, readdirSync(root)[0], 'ficheiros'))).toHaveLength(10)
  })

  it('vem desligado de origem: sem ninguém o ligar, não copia nada', async () => {
    const other = openDatabase(':memory:')
    try {
      const mine = db
      db = other
      const fresh = make()
      const id = add('Jogo A', 'steam', '1', join(dir, 'inst/A'))
      db = mine
      expect(fresh.settings().on).toBe(false)
      save('um')
      await fresh.afterClose(id)
      expect(await fresh.view(id)).toMatchObject({ on: false, copies: [] })
      expect(existsSync(fresh.settings().folder)).toBe(false)
    } finally { other.close() }
  })

  it('desligado nas Definições não lê, não copia e não mostra; as cópias ficam', async () => {
    await played(a, 'um')
    s.set({ on: false })
    await played(a, 'dois').catch(() => undefined)
    expect(await s.view(a)).toMatchObject({ on: false, status: 'sem-suporte', folders: [], copies: [] })
    expect(await s.copyNow(a)).toBe('falhou')
    s.set({ on: true })
    expect(await copies(a)).toEqual(['sessao'])
  })

  it('sem espaço saem as mais antigas, nunca a última de cada jogo; se não couber, avisa', async () => {
    const vault = await import('../../src/main/copies/vault')
    const v = new vault.Vault(join(dir, 'cofre'))
    const key = (n: string): { name: string; links: string[] } => ({ name: n, links: [`steam:${n}`] })
    const one = async (n: string, text: string, maxBytes: number): Promise<unknown> => {
      now += 1000
      put(dir, { [`x/${n}`]: text })
      const { scan } = await import('../../src/main/copies/scan')
      const { chosenPlace } = await import('../../src/main/copies/places')
      const files = (await scan([chosenPlace(join(dir, 'x'))])).filter((f) => f.rel === n)
      return v.save(key(n), { files, places: [], kind: 'sessao', now, maxBytes })
    }
    await one('a', 'aaaa1', 100)
    await one('b', 'bbbb1', 100)
    await one('a', 'aaaa2', 100)
    await one('a', 'aaaa3', 100)
    // cabem 20: sai a mais antiga de "a"; a única de "b" fica
    await one('a', 'aaaa4', 20)
    expect((await v.list((await v.find(key('a')))!)).length).toBe(3)
    expect((await v.list((await v.find(key('b')))!)).length).toBe(1)
    await expect(one('b', 'b'.repeat(30), 20)).rejects.toThrow(vault.VaultFull)
    expect((await v.list((await v.find(key('b')))!)).length).toBe(1)
    // nem sem as antigas cabia: nenhuma sai
    expect((await v.list((await v.find(key('a')))!)).length).toBe(3)
  })

  it('dois jogos com o mesmo nome em lojas não partilham cópias', async () => {
    const vault = await import('../../src/main/copies/vault')
    const v = new vault.Vault(join(dir, 'cofre'))
    await v.save({ name: 'Prey', links: ['steam:1'] }, { files: [], places: [], kind: 'antes', now, maxBytes: 0 })
    expect(await v.find({ name: 'Prey', links: ['steam:2'] })).toBeNull()
    expect(await v.find({ name: 'Outro nome', links: ['gog:9', 'steam:1'] })).not.toBeNull()
  })
})

describe('repor', () => {
  it('troca o save, guarda o que lá estava e deixa anular', async () => {
    const id = await played(a, 'um')
    put(dir, { 'docs/A/extra.sav': 'novo desde então' })
    await played(a, 'dois')
    save('três, nunca copiado')
    const r = await s.restore(a, id)
    expect(tree(join(dir, 'docs'))).toEqual({ 'A/slot.sav': 'um' })
    expect(r).toMatchObject({ ok: true, same: false })
    expect(await copies(a)).toEqual(['antes', 'sessao', 'sessao'])
    await s.restore(a, (r as { undo: string }).undo)
    expect(tree(join(dir, 'docs'))).toEqual({ 'A/slot.sav': 'três, nunca copiado', 'A/extra.sav': 'novo desde então' })
  })

  it('save igual à cópia: não mexe nem enche a lista', async () => {
    const id = await played(a, 'um')
    expect(await s.restore(a, id)).toEqual({ ok: true, same: true, undo: null })
    expect(await copies(a)).toEqual(['sessao'])
  })

  it('a cópia de antes fica 90 dias, mesmo com muitas sessões a seguir', async () => {
    const id = await played(a, 'um')
    await played(a, 'dois')
    await s.restore(a, id)
    for (let i = 0; i < 12; i++) await played(a, `depois ${i}`)
    expect((await copies(a)).filter((k) => k === 'antes')).toHaveLength(1)
    now += 91 * DAY
    await played(a, 'muito depois')
    expect((await copies(a)).filter((k) => k === 'antes')).toHaveLength(0)
  }, 20_000) // 15 cópias a sério no disco: num Windows lento passa dos 5 s

  it('falha a meio: volta logo o que estava', async () => {
    const id = await played(a, 'um')
    await played(a, 'dois')
    step = (n) => { if (n.startsWith('por ')) throw new Error('disco') }
    expect(await s.restore(a, id)).toEqual({ ok: false, error: 'falhou' })
    expect(tree(join(dir, 'docs'))).toEqual({ 'A/slot.sav': 'dois' })
    expect(await s.readyToPlay(a)).toBe(true)
  })

  it('a loja mexe no save durante a reposição: não troca', async () => {
    const id = await played(a, 'um')
    await played(a, 'dois')
    let n = 0
    const isOpen = async (): Promise<boolean> => { if (++n === 2) save('da cloud, agora mesmo'); return false }
    ;(s as unknown as { deps: { isOpen: typeof isOpen } }).deps.isOpen = isOpen
    expect(await s.restore(a, id)).toEqual({ ok: false, error: 'aberto' })
    expect(saved()).toBe('da cloud, agora mesmo')
  })

  it('cópia estragada no disco: não mexe no save', async () => {
    const id = await played(a, 'um')
    await played(a, 'dois')
    const root = s.settings().folder
    const files = join(root, readdirSync(root)[0], 'ficheiros')
    for (const f of readdirSync(files)) writeFileSync(join(files, f), 'lixo')
    expect(await s.restore(a, id)).toEqual({ ok: false, error: 'estragada' })
    expect(saved()).toBe('dois')
  })

  it('jogo desinstalado: o save que estava na pasta dele não tem para onde ir', async () => {
    put(dir, { 'inst/A/saves/x': '1' })
    const id = await played(a, 'um')
    db.prepare('UPDATE game_platforms SET install_dir = NULL').run()
    save('dois')
    expect(await s.restore(a, id)).toEqual({ ok: false, error: 'sem-lugar' })
    expect(saved()).toBe('dois')
  })

  it('repor não mexe em sítios que a cópia não conhecia', async () => {
    const dirOf = db.prepare('UPDATE game_platforms SET install_dir = ?')
    dirOf.run(null)
    const id = await played(a, 'um')
    dirOf.run(join(dir, 'inst/A'))
    put(dir, { 'inst/A/saves/x': 'outro save' })
    save('dois')
    expect(await s.restore(a, id)).toMatchObject({ ok: true })
    expect(tree(join(dir, 'inst'))).toEqual({ 'A/saves/x': 'outro save' })
  })
})

describe('pastas', () => {
  it('a app morre a meio de uma reposição: ao voltar, o save está como antes e só então se joga', async () => {
    const id = await played(a, 'um')
    await played(a, 'dois')
    const swap = await import('../../src/main/copies/swap')
    const root = s.settings().folder
    const game = join(root, readdirSync(root)[0])
    const copy = JSON.parse(tree(game)[`copia-${id}.json`]) as { files: { hash: string }[] }
    const target = join(dir, 'docs/A/slot.sav')
    await swap.applySwap(join(dir, 'dados/trocas'), a, [{ target, had: true, hash: copy.files[0].hash, source: join(game, 'ficheiros', copy.files[0].hash), mtimeMs: 1 }], (n) => {
      if (n.startsWith('por ')) throw new Error('morreu')
    }).catch(() => undefined)
    expect(existsSync(target)).toBe(false)
    s = make()
    await s.recoverAll()
    expect(saved()).toBe('dois')
    expect(await s.readyToPlay(a)).toBe(true)
  })

  it('a pasta das cópias muda-se com tudo dentro; sem o disco, não cria outra', async () => {
    const id = await played(a, 'um')
    const old = s.settings().folder
    put(dir, { 'externo/x': '' })
    await s.setFolder(join(dir, 'externo'))
    expect(readdirSync(old)).toEqual([])
    save('dois')
    expect(await s.restore(a, id)).toMatchObject({ ok: true })
    expect(saved()).toBe('um')
    rmSync(join(dir, 'externo'), { recursive: true })
    await played(a, 'três').catch(() => undefined)
    expect((await s.view(a)).problem).toBe('sem-pasta')
    expect(s.settings().missing).toBe(true)
    expect(existsSync(join(dir, 'externo'))).toBe(false)
  })

  it('pasta escolhida pelo jogador: recusa pastas largas e de cracks', async () => {
    const x = add('Sem lista', 'native', 'x')
    put(dir, { 'antigo/saves/s1': '1', 'antigo/CODEX/s1': '1', 'eu/a': '' })
    expect((await s.view(x)).status).toBe('desconhecido')
    expect(await s.chooseFolder(x, join(dir, 'eu'))).toEqual({ ok: false, error: 'larga' })
    expect(await s.chooseFolder(x, dir)).toEqual({ ok: false, error: 'larga' })
    expect(await s.chooseFolder(x, join(dir, 'antigo/CODEX'))).toEqual({ ok: false, error: 'proibida' })
    expect(await s.chooseFolder(x, join(dir, 'antigo/saves'))).toEqual({ ok: true })
    expect(await s.copyNow(x)).toBe('ok')
    expect(await s.view(x)).toMatchObject({ status: 'ok', chosen: true })
    await s.chooseFolder(x, null)
    expect((await s.view(x)).status).toBe('desconhecido')
  })
})
