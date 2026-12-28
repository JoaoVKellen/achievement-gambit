import { beforeEach, describe, expect, it } from 'vitest'
import { handle, friendKey, type Env } from '../../server/worker'
import { ExtrasStore, MAX_REACTIONS_HOUR, REACTION_TTL_MS } from '../../server/extras'
import { createExtrasServer, type ExtrasServer } from '../../src/main/discord/extrasServer'
import { memObjects } from './memObject'

const JOAO = '111111111111', PRIMO = '222222222222', OUTRO = '333333333333'
const TOKENS: Record<string, string> = { 'token-do-joao-1': JOAO, 'token-do-primo-2': PRIMO, 'token-do-outro-3': OUTRO }
const [joao, primo, outro] = Object.keys(TOKENS)
const PIC = 'data:image/webp;base64,AAAA'
const VEU = {
  max: 1, blur: PIC,
  set: { key: 'veu', name: 'O véu', colors: { acc: '#FF5148', ac2: '#5E0D12', cd: '#1A1114', fd: '#0C0709' }, look: { shape: 'escudo', nameFx: 'cortado', outline: 'x:veu' }, fx: 'Rosas', frame: null },
  art: { cena: PIC, mini: PIC }
}
const ABERTO = { ...VEU, max: null, set: { ...VEU.set, key: 'outro', name: 'Outro' } }

let now: number
let objects: ReturnType<typeof memObjects>
let kv: Map<string, string>
let env: Env
let app: ExtrasServer

beforeEach(() => {
  now = 1_000_000_000
  objects = memObjects(() => now, ExtrasStore)
  kv = new Map()
  env = {
    PERFIS: { get: (async (k: string) => kv.get(k) ?? null) as Env['PERFIS']['get'], put: async (k, v) => void kv.set(k, v as string), delete: async (k) => void kv.delete(k) },
    EXTRAS: objects, DONO: JOAO
  }
  app = createExtrasServer('https://perfis.example', (url, init) => handle(new Request(url, init as RequestInit), env, {
    now: () => now,
    fetch: async (_u, i) => {
      const id = TOKENS[(i?.headers?.authorization ?? '').replace('Bearer ', '')]
      return id ? { ok: true, status: 200, json: async () => ({ id, username: `nome-${id[0]}`, global_name: id === PRIMO ? 'Ricárd ✦' : null }) } : { ok: false, status: 401, json: async () => ({}) }
    }
  }) as never)
})
/** `reader` está na lista de amigos de `owner` */
const befriend = async (owner: string, reader: string): Promise<void> => void kv.set(`amigos:${owner}`, JSON.stringify([await friendKey(owner, reader)]))

describe('conjuntos com código', () => {
  it('só o dono carrega conjuntos e cria códigos; sem DONO ninguém é dono', async () => {
    expect(await app.owner(primo)).toBeNull()
    await expect(app.uploadSet(primo, JSON.stringify(VEU))).rejects.toThrow()
    await app.uploadSet(joao, JSON.stringify(VEU))
    await expect(app.createCode(primo, 'veu', 1)).rejects.toThrow()
    env.DONO = ''
    expect(await app.owner(joao)).toBeNull()
  })

  it('o código abre o conjunto; quem não o tem só vê o nome e a amostra', async () => {
    await app.uploadSet(joao, JSON.stringify(VEU))
    const code = await app.createCode(joao, 'veu', 1)
    expect(code).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/)
    expect(await app.sets(primo)).toEqual([{ key: 'veu', name: 'O véu', blur: PIC, open: false }])
    expect(await app.set(primo, 'veu', null)).toBeNull()
    // minúsculas e espaços também servem
    expect(await app.useCode(primo, ` ${code.toLowerCase().replaceAll('-', ' ')} `)).toEqual({ ok: true, key: 'veu', name: 'O véu' })
    expect((await app.set(primo, 'veu', null))?.art).toEqual(VEU.art)
    expect((await app.sets(primo))?.[0].open).toBe(true)
    // nem o texto do código nem o de outro ficam guardados
    expect(JSON.stringify([...objects.all.get('conjuntos')!.data])).not.toContain(code.replaceAll('-', ''))
  })

  it('O véu só aceita uma pessoa, seja qual for o código', async () => {
    await app.uploadSet(joao, JSON.stringify(VEU))
    const a = await app.createCode(joao, 'veu', 1), b = await app.createCode(joao, 'veu', 50)
    expect((await app.useCode(primo, a)).ok).toBe(true)
    expect(await app.useCode(outro, a)).toEqual({ ok: false, error: 'gasto' })
    expect(await app.useCode(outro, b)).toEqual({ ok: false, error: 'gasto' })
    expect((await app.useCode(primo, b)).ok).toBe(true)
    // carregar o ficheiro outra vez não o tira a quem o tem
    await app.uploadSet(joao, JSON.stringify(VEU))
    expect((await app.owner(joao))?.sets).toEqual([{ key: 'veu', name: 'O véu', max: 1, people: 1 }])
  })

  it('o ficheiro do conjunto pode trazer um código escolhido', async () => {
    const file = JSON.stringify({ ...VEU, codigo: 'Exemplo' })
    await app.uploadSet(joao, file)
    await app.uploadSet(joao, file)
    expect((await app.owner(joao))?.codes).toMatchObject([{ set: 'veu', max: 1, used: 0, cancelled: false }])
    expect(JSON.stringify([...objects.all.get('conjuntos')!.data])).not.toMatch(/exemplo/i)
    expect(await app.useCode(primo, 'exemplo')).toEqual({ ok: true, key: 'veu', name: 'O véu' })
    expect(await app.useCode(outro, 'EXEMPLO')).toEqual({ ok: false, error: 'gasto' })
    // cancelado e carregado outra vez, volta a servir, e só há um
    await app.cancelCode(joao, (await app.owner(joao))!.codes[0].id)
    expect(await app.useCode(primo, 'exemplo')).toEqual({ ok: false, error: 'invalido' })
    await app.uploadSet(joao, file)
    expect((await app.owner(joao))?.codes).toHaveLength(1)
    expect((await app.useCode(primo, 'exemplo')).ok).toBe(true)
    // muito curto, ou já de outro conjunto, não entra
    await expect(app.uploadSet(joao, JSON.stringify({ ...ABERTO, codigo: 'abc' }))).rejects.toThrow()
    await expect(app.uploadSet(joao, JSON.stringify({ ...ABERTO, codigo: 'exemplo' }))).rejects.toThrow()
    expect((await app.owner(joao))?.sets).toHaveLength(1)
  })

  it('dois pedidos ao mesmo tempo não dividem o último lugar', async () => {
    await app.uploadSet(joao, JSON.stringify(ABERTO))
    const code = await app.createCode(joao, 'outro', 2)
    expect((await app.useCode(primo, code)).ok).toBe(true)
    expect((await app.useCode(outro, code)).ok).toBe(true)
    expect(await app.useCode(joao, code)).toEqual({ ok: false, error: 'gasto' })
  })

  it('cancelar um código tira o conjunto a quem o abriu com ele e deixa o lugar livre', async () => {
    await app.uploadSet(joao, JSON.stringify(VEU))
    const errado = await app.createCode(joao, 'veu', 1)
    await app.useCode(outro, errado)
    const [c] = (await app.owner(joao))!.codes
    await app.cancelCode(joao, c.id)
    expect(await app.set(outro, 'veu', null)).toBeNull()
    expect(await app.useCode(primo, errado)).toEqual({ ok: false, error: 'invalido' })
    expect((await app.useCode(primo, await app.createCode(joao, 'veu', 1))).ok).toBe(true)
  })

  it('ao fim de 5 códigos errados espera-se uma hora, mesmo com o certo', async () => {
    await app.uploadSet(joao, JSON.stringify(VEU))
    const code = await app.createCode(joao, 'veu', 1)
    for (let i = 0; i < 5; i++) expect(await app.useCode(primo, `ERRADO${i}`)).toEqual({ ok: false, error: 'invalido' })
    expect(await app.useCode(primo, code)).toEqual({ ok: false, error: 'espera' })
    now += 3_600_001
    expect((await app.useCode(primo, code)).ok).toBe(true)
  })

  it('os amigos veem o conjunto no perfil de quem o tem; os outros não', async () => {
    await app.uploadSet(joao, JSON.stringify(VEU))
    await app.useCode(primo, await app.createCode(joao, 'veu', 1))
    await befriend(PRIMO, JOAO)
    expect((await app.set(joao, 'veu', PRIMO))?.set.name).toBe('O véu')
    expect(await app.set(outro, 'veu', PRIMO)).toBeNull()
    expect(await app.set(joao, 'veu', null)).toBeNull()
  })

  it('recusa ficheiros estragados', async () => {
    for (const bad of ['{', '{}', JSON.stringify({ ...VEU, art: { cena: 'https://fora.example/x.webp' } }), JSON.stringify({ ...VEU, max: 0 })]) {
      await expect(app.uploadSet(joao, bad)).rejects.toThrow('não é um conjunto')
    }
  })
})

describe('reações', () => {
  it('só chegam de amigos, com o nome, e só uma vez', async () => {
    expect(await app.react(primo, JOAO, 'coracao')).toBe('falhou')
    await befriend(JOAO, PRIMO)
    expect(await app.react(primo, JOAO, 'coracao')).toBe('ok')
    expect(await app.reactions(joao)).toEqual([{ from: PRIMO, name: 'Ricárd ✦', kind: 'coracao', at: now }])
    expect(await app.reactions(joao)).toEqual([])
    expect(await app.react(primo, JOAO, 'bomba' as never)).toBe('falhou')
  })

  it('no máximo 10 por hora para cada amigo, mesmo que já as tenha visto', async () => {
    await befriend(JOAO, PRIMO)
    for (let i = 0; i < MAX_REACTIONS_HOUR; i++) expect(await app.react(primo, JOAO, 'raio')).toBe('ok')
    await app.reactions(joao)
    expect(await app.react(primo, JOAO, 'raio')).toBe('limite')
    now += 3_600_001
    expect(await app.react(primo, JOAO, 'raio')).toBe('ok')
  })

  it('ao fim de 7 dias apagam-se', async () => {
    await befriend(JOAO, PRIMO)
    await app.react(primo, JOAO, 'moeda')
    const box = objects.all.get(`reacoes:${JOAO}`)!
    now = box.alarm!
    await box.store.alarm()
    expect(box.data.size).toBe(1)
    now += REACTION_TTL_MS
    expect(await app.reactions(joao)).toEqual([])
    await box.store.alarm()
    expect(box.data.size).toBe(0)
  })
})
