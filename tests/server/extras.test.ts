import { beforeEach, describe, expect, it } from 'vitest'
import { handle, friendKey, type Env } from '../../server/worker'
import { ExtrasStore, MAX_REACTIONS_HOUR, REACTION_TTL_MS } from '../../server/extras'
import { createExtrasServer, type ExtrasServer } from '../../src/main/discord/extrasServer'
import { ITEM_CODES } from '../../server/itens'
import { sealScenes } from '../../server/cifra'
import { fromBase64, sha256Hex } from '../../src/shared/mobile/crypto'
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

  it('repetir um código que já abriu não devolve as tentativas', async () => {
    await app.uploadSet(joao, JSON.stringify(VEU))
    const code = await app.createCode(joao, 'veu', 1)
    await app.useCode(primo, code)
    for (let i = 0; i < 5; i++) {
      expect(await app.useCode(primo, `ERRADO-${i}`)).toEqual({ ok: false, error: 'invalido' })
      if (i < 4) expect((await app.useCode(primo, code)).ok).toBe(true)
    }
    expect(await app.useCode(primo, 'ERRADO-5')).toEqual({ ok: false, error: 'espera' })
  })

  it('carregar o conjunto com mais lugares também abre lugares no código dele', async () => {
    await app.uploadSet(joao, JSON.stringify({ ...VEU, codigo: 'ESCOLHIDO' }))
    expect((await app.useCode(primo, 'escolhido')).ok).toBe(true)
    expect(await app.useCode(outro, 'escolhido')).toEqual({ ok: false, error: 'gasto' })
    await app.uploadSet(joao, JSON.stringify({ ...VEU, max: 5, codigo: 'ESCOLHIDO' }))
    expect((await app.useCode(outro, 'escolhido')).ok).toBe(true)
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
      await expect(app.uploadSet(joao, bad)).rejects.toThrow('não é um tema')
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

describe('cenas do cartão com código', () => {
  // códigos e ficheiros de brincar: os verdadeiros só existem fora do repositório
  const LIVRE = 'ABRE-ISTO', MINHA = '1234'
  const FILES: Record<string, Uint8Array<ArrayBuffer>> = { 'aberta.webm': new Uint8Array([1, 2, 3]), 'minha.webm': new Uint8Array([4, 5]), 'minha-canto.webp': new Uint8Array([6]) }
  let asked: string[]
  /** os ficheiros como estão no repositório: cifrados para a chave deste servidor */
  let sealed: Record<string, Uint8Array<ArrayBuffer>>
  const serverKey = async (e: Env = env): Promise<string> => {
    const r = await handle(new Request('https://perfis.example/v1/cenas/chave'), e, { now: () => now, fetch: async () => ({ ok: false, status: 401, json: async () => ({}) }) } as never)
    expect(r.status).toBe(200)
    return ((await r.json()) as { chave: string }).chave
  }
  beforeEach(async () => {
    asked = []
    const cenas = [
      { key: 'tempestade', name: 'Tempestade', hash: await sha256Hex('ABREISTO'), dono: false, partes: { video: 'aberta.webm' } },
      { key: 'pesca', name: 'Dia de pesca', hash: await sha256Hex('1234'), dono: true, partes: { video: 'minha.webm', canto: 'minha-canto.webp' } }
    ]
    sealed = await sealScenes(await serverKey(), { ...FILES, 'cenas.json': new TextEncoder().encode(JSON.stringify(cenas)) as Uint8Array<ArrayBuffer> })
    env.FICHEIROS = {
      fetch: async (req) => {
        const name = new URL(req.url).pathname.replace('/v1/cenas/', '')
        asked.push(name)
        return sealed[name] ? new Response(sealed[name]) : new Response('', { status: 404 })
      }
    }
  })

  it('a chave pública pede-se sem sessão e é sempre a mesma; a privada não sai do servidor', async () => {
    const chave = await serverKey()
    expect(fromBase64(chave)).toHaveLength(65)
    expect(await serverKey()).toBe(chave)
    const kept = JSON.stringify(objects.all.get('conjuntos')!.data.get('chave-cenas'))
    expect(kept).toContain('"d"')
    const send = (path: string, method = 'GET'): Promise<Response> =>
      handle(new Request(`https://perfis.example${path}`, { method, headers: { authorization: 'Bearer token-do-joao-1' }, ...(method === 'POST' ? { body: '{}' } : {}) }), env, {
        now: () => now, fetch: async () => ({ ok: true, status: 200, json: async () => ({ id: JOAO, username: 'j', global_name: null }) })
      } as never)
    expect((await send('/interno/cenas', 'POST')).status).toBe(404)
    expect((await send('/v1/interno/cenas', 'POST')).status).toBe(404)
    expect((await send('/v1/cenas/chave', 'POST')).status).toBe(405)
  })

  it('diz quantas cenas consegue abrir, para se confirmar depois de publicar', async () => {
    const count = async (): Promise<number> => ((await (await handle(new Request('https://perfis.example/v1/cenas/chave'), env, { now: () => now, fetch: async () => ({ ok: false, status: 401, json: async () => ({}) }) } as never)).json()) as { cenas: number }).cenas
    expect(await count()).toBe(2)
    // um vídeo em falta conta como uma cena que não abre
    delete sealed['minha.webm.cifra']
    expect(await count()).toBe(1)
    env.FICHEIROS = undefined
    expect(await count()).toBe(0)
  })

  it('logo a seguir a publicar, com o armazenamento ainda na versão antiga, dá erro em vez de uma resposta sem chave', async () => {
    const old = { idFromName: (n: string) => n, get: () => ({ fetch: async () => new Response('{"erro":"nao-existe"}', { status: 404 }) }) } as unknown as Env['EXTRAS']
    const r = await handle(new Request('https://perfis.example/v1/cenas/chave'), { ...env, EXTRAS: old }, { now: () => now, fetch: async () => ({ ok: false, status: 401, json: async () => ({}) }) } as never)
    expect(r.status).toBe(503)
  })

  it('o que está no repositório não mostra os códigos nem os vídeos', async () => {
    expect(Object.keys(sealed).sort()).toEqual(['aberta.webm.cifra', 'cenas.json.cifra', 'chave.txt', 'minha-canto.webp.cifra', 'minha.webm.cifra'])
    const all = Object.values(sealed).map((b) => new TextDecoder('latin1').decode(b)).join('')
    expect(all).not.toContain('Tempestade')
    expect(all).not.toContain(await sha256Hex('1234'))
  })

  it('outro servidor, ou um ficheiro trocado, não abre nada', async () => {
    await app.useCode(primo, LIVRE)
    const video = sealed['aberta.webm.cifra']
    sealed['aberta.webm.cifra'] = sealed['minha.webm.cifra']
    expect(await app.scene(primo, 'tempestade', 'video', null)).toBeNull()
    sealed['aberta.webm.cifra'] = video
    expect(await app.scene(primo, 'tempestade', 'video', null)).toEqual(FILES['aberta.webm'])
    // outra chave: os códigos dão inválido, sem erro
    const other: Env = { ...env, EXTRAS: memObjects(() => now, ExtrasStore) }
    sealed = await sealScenes(await serverKey(other), { 'cenas.json': new TextEncoder().encode('[]') as Uint8Array<ArrayBuffer> })
    expect(await app.useCode(outro, LIVRE)).toEqual({ ok: false, error: 'invalido' })
  })

  it('o código abre a cena a quem o escreve, e só a essa pessoa', async () => {
    expect(await app.scenes(primo, null)).toEqual([])
    expect(await app.scene(primo, 'tempestade', 'video', null)).toBeNull()
    expect(await app.useCode(primo, LIVRE.toLowerCase())).toEqual({ ok: true, key: 'tempestade', name: 'Tempestade', scene: true })
    expect(await app.scenes(primo, null)).toEqual([{ key: 'tempestade', name: 'Tempestade' }])
    expect(await app.scene(primo, 'tempestade', 'video', null)).toEqual(FILES['aberta.webm'])
    expect(await app.scene(outro, 'tempestade', 'video', null)).toBeNull()
  })

  it('a cena do dono não abre a mais ninguém, e o erro não o denuncia', async () => {
    expect(await app.useCode(primo, MINHA)).toEqual({ ok: false, error: 'invalido' })
    expect(await app.scenes(primo, null)).toEqual([])
    expect(await app.useCode(joao, MINHA)).toMatchObject({ ok: true, key: 'pesca', scene: true })
    expect(await app.scene(joao, 'pesca', 'canto', null)).toEqual(FILES['minha-canto.webp'])
    env.DONO = ''
    expect(await app.useCode(joao, MINHA)).toEqual({ ok: false, error: 'invalido' })
  })

  it('um amigo vê a cena no cartão de quem a abriu, sem ficar com ela', async () => {
    await app.useCode(joao, MINHA)
    expect(await app.scene(primo, 'pesca', 'video', JOAO)).toBeNull()
    expect(await app.scenes(primo, JOAO)).toBeNull()
    await befriend(JOAO, PRIMO)
    expect(await app.scenes(primo, JOAO)).toEqual([{ key: 'pesca', name: 'Dia de pesca' }])
    expect(await app.scene(primo, 'pesca', 'video', JOAO)).toEqual(FILES['minha.webm'])
    expect(await app.scene(primo, 'pesca', 'video', null)).toBeNull()
    expect(await app.scenes(primo, null)).toEqual([])
  })

  it('quem adivinha tem as mesmas cinco tentativas por hora', async () => {
    for (let i = 0; i < 5; i++) expect(await app.useCode(primo, `999${i}`)).toEqual({ ok: false, error: 'invalido' })
    expect(await app.useCode(primo, LIVRE)).toEqual({ ok: false, error: 'espera' })
  })

  it('uma falha a ler os ficheiros não diz que não há cenas nem gasta tentativas', async () => {
    await app.useCode(primo, LIVRE)
    const files = env.FICHEIROS!
    env.FICHEIROS = { fetch: async () => new Response('', { status: 500 }) }
    expect(await app.scenes(primo, null)).toBeNull()
    for (let i = 0; i < 6; i++) expect(await app.useCode(outro, LIVRE)).toEqual({ ok: false, error: 'falhou' })
    env.FICHEIROS = files
    expect(await app.scenes(primo, null)).toHaveLength(1)
    expect((await app.useCode(outro, LIVRE)).ok).toBe(true)
  })

  it('a lista das cenas não se pede nem se inventa de fora', async () => {
    const send = (path: string, init: RequestInit = {}): Promise<Response> =>
      handle(new Request(`https://perfis.example${path}`, { ...init, headers: { authorization: 'Bearer token-do-primo-2', 'content-type': 'application/json' } }), env, {
        now: () => now, fetch: async () => ({ ok: true, status: 200, json: async () => ({ id: PRIMO, username: 'p', global_name: null }) })
      } as never)
    expect((await send('/v1/cenas/cenas.json')).status).toBe(404)
    expect((await send('/v1/cenas/aberta.webm')).status).toBe(404)
    // um pedido que traz a sua própria lista não abre nada
    const mine = [{ key: 'pesca', name: 'x', hash: await sha256Hex('XPTO1'), dono: false, partes: {} }]
    expect((await send('/v1/codigo', { method: 'POST', body: JSON.stringify({ codigo: 'XPTO1', cenas: mine, dono: true }) })).status).toBe(404)
    expect(await app.scenes(primo, null)).toEqual([])
    // uma parte que não existe não vai buscar outro ficheiro
    await app.useCode(primo, LIVRE)
    asked = []
    expect((await send('/v1/cena?chave=tempestade&parte=../cenas.json')).status).toBe(404)
    expect((await send('/v1/cena?chave=tempestade&parte=constructor')).status).toBe(404)
    expect(asked.filter((x) => x !== 'chave.txt' && x !== 'cenas.json.cifra')).toEqual([])
  })

  it('um tema da app abre com o código dele, só na conta dona, e ninguém o pode ver', async () => {
    const tema = { key: 'rio', name: 'Rio', hash: await sha256Hex('9999'), dono: true, tema: true, partes: { fundo: 'rio.webp' } }
    sealed = await sealScenes(await serverKey(), { 'rio.webp': new Uint8Array([7, 8]), 'cenas.json': new TextEncoder().encode(JSON.stringify([tema])) as Uint8Array<ArrayBuffer> })
    await befriend(JOAO, PRIMO)
    // antes do código não existe, nem para o dono
    expect(await app.themes(joao)).toEqual([])
    expect(await app.scene(joao, 'rio', 'fundo', null)).toBeNull()
    expect(await app.useCode(primo, '9999')).toEqual({ ok: false, error: 'invalido' })
    expect(await app.useCode(joao, '9999')).toEqual({ ok: true, key: 'rio', name: 'Rio', theme: true })
    expect(await app.themes(joao)).toEqual(['rio'])
    expect(await app.scene(joao, 'rio', 'fundo', null)).toEqual(new Uint8Array([7, 8]))
    // não é uma cena do cartão
    expect(await app.scenes(joao, null)).toEqual([])
    // um amigo não sabe que existe, nem a partir do perfil do dono
    expect(await app.themes(primo)).toEqual([])
    expect(await app.scenes(primo, JOAO)).toEqual([])
    expect(await app.scene(primo, 'rio', 'fundo', null)).toBeNull()
    expect(await app.scene(primo, 'rio', 'fundo', JOAO)).toBeNull()
    env.DONO = ''
    expect(await app.themes(joao)).toEqual([])
    expect(await app.scene(joao, 'rio', 'fundo', null)).toBeNull()
  })

  it('sem os ficheiros no servidor, os códigos dos conjuntos continuam a servir', async () => {
    env.FICHEIROS = undefined
    await app.uploadSet(joao, JSON.stringify(VEU))
    const code = await app.createCode(joao, 'veu', 1)
    expect(await app.useCode(primo, code)).toEqual({ ok: true, key: 'veu', name: 'O véu' })
    expect(await app.scenes(primo, null)).toEqual([])
  })
})

describe('pets com código', () => {
  it('o dono dá um pet: abre a quem usa o código, conta pessoas, e cancelar tira-o do servidor', async () => {
    const code = await app.createCode(joao, 'pet:ouro', 1)
    expect(await app.useCode(primo, code)).toMatchObject({ ok: true, key: 'pet:ouro', item: true })
    expect(await app.useCode(primo, code)).toMatchObject({ ok: true })
    expect(await app.useCode(outro, code)).toEqual({ ok: false, error: 'gasto' })
    expect(await app.items(primo)).toEqual(['pet:ouro'])
    expect(await app.items(outro)).toEqual([])
    await app.cancelCode(joao, (await app.owner(joao))!.codes[0].id)
    expect(await app.items(primo)).toEqual([])
  })
  it('não se dá o que já é de todos nem o que não existe', async () => {
    await expect(app.createCode(joao, 'pet:kitsu', 1)).rejects.toThrow()
    await expect(app.createCode(joao, 'pet:nada', 1)).rejects.toThrow()
  })
  it('o código fixo só existe em sha256', () => {
    for (const c of ITEM_CODES) expect(c).toEqual({ hash: expect.stringMatching(/^[0-9a-f]{64}$/), item: expect.stringMatching(/^pet:/) })
  })
})
