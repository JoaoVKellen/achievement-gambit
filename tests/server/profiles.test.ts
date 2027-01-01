import { beforeEach, describe, expect, it } from 'vitest'
import { friendKey, handle, type Env, type Kv } from '../../server/worker'
import { ProfileStore } from '../../server/profiles'
import { cleanBlocks, factKey, type ProfileBlock } from '../../src/shared/profileBlocks'
import type { FriendPage } from '../../src/shared/friendPage'
import { MAX_PLATE_BYTES } from '../../src/shared/profileLook'
import { memObjects } from './memObject'

const JOAO = '111111111111', PRIMO = '222222222222', OUTRO = '333333333333'
const TOKENS: Record<string, string> = { 'token-do-joao-1': JOAO, 'token-do-primo-2': PRIMO, 'token-do-outro-3': OUTRO }
const [joao, primo, outro] = Object.keys(TOKENS)
const gif = (n: number): Uint8Array<ArrayBuffer> => { const b = new Uint8Array(2000).fill(n); b.set(new TextEncoder().encode('GIF89a')); return b }
const V1 = 'a'.repeat(32), V2 = 'b'.repeat(32)

/** Um KV como o da Cloudflare: uma chave já lida continua a mostrar o valor antigo durante um minuto. */
function staleKv(now: () => number): Kv & { data: Map<string, unknown>; lists: number } {
  const data = new Map<string, unknown>()
  const cache = new Map<string, { v: unknown; until: number }>()
  const kv = {
    data, lists: 0,
    get: async (k: string) => {
      const c = cache.get(k)
      if (c && c.until > now()) return c.v
      const v = data.get(k) ?? null
      cache.set(k, { v, until: now() + 60_000 })
      return v
    },
    put: async (k: string, v: unknown) => void data.set(k, v),
    delete: async (k: string) => void data.delete(k),
    list: async ({ prefix, cursor, limit = 1000 }: { prefix: string; cursor?: string; limit?: number }) => {
      kv.lists++
      const all = [...data.keys()].filter((k) => k.startsWith(prefix)).sort()
      const from = Number(cursor ?? 0)
      return { keys: all.slice(from, from + limit).map((name) => ({ name })), list_complete: from + limit >= all.length, cursor: String(from + limit) }
    }
  }
  return kv as unknown as Kv & { data: Map<string, unknown>; lists: number }
}

let now: number
let kv: ReturnType<typeof staleKv>
let env: Env

beforeEach(() => {
  now = 1_000_000_000
  kv = staleKv(() => now)
  class Store extends ProfileStore {
    constructor(state: ConstructorParameters<typeof ProfileStore>[0]) { super(state, { PERFIS: kv }) }
    async alarm(): Promise<void> { /* sem alarmes */ }
  }
  env = { PERFIS: kv, PERFIS_JA: memObjects(() => now, Store) }
})

const call = (method: string, path: string, token: string, body?: unknown): Promise<Response> =>
  handle(new Request(`https://perfis.example${path}`, {
    method, headers: { authorization: `Bearer ${token}` }, body: body === undefined ? undefined : body instanceof Uint8Array ? (body as Uint8Array<ArrayBuffer>) : JSON.stringify(body)
  }), env, {
    now: () => now,
    fetch: async (_u, i) => {
      const id = TOKENS[(i?.headers?.authorization ?? '').replace('Bearer ', '')]
      return id ? { ok: true, status: 200, json: async () => ({ id, username: 'x' }) } : { ok: false, status: 401, json: async () => ({}) }
    }
  })
const list = async (token: string): Promise<Record<string, { level: number; pageAt: number | null }>> => ((await (await call('GET', `/v1/perfis?ids=${JOAO},${PRIMO}`, token)).json()) as { perfis: Record<string, never> }).perfis
const bio = async (token: string): Promise<string | undefined> => ((await (await call('GET', `/v1/pagina?id=${JOAO}`, token)).json()) as { pagina: { page: { bio: string } } | null }).pagina?.page.bio
const share = async (level: number): Promise<number> => (await call('PUT', '/v1/perfil', joao, { level, amigos: [await friendKey(JOAO, PRIMO)] })).status

describe('perfis sem a espera do KV', () => {
  it('uma mudança vê-se logo, mesmo por quem acabou de ler a anterior', async () => {
    expect(await share(1)).toBe(200)
    await call('PUT', '/v1/pagina', joao, { page: { bio: 'antes' } })
    expect((await list(primo))[JOAO]).toMatchObject({ level: 1, pageAt: now })
    expect(await bio(primo)).toBe('antes')
    now += 6_000
    expect(await share(2)).toBe(200)
    await call('PUT', '/v1/pagina', joao, { page: { bio: 'depois' } })
    expect((await list(primo))[JOAO]).toMatchObject({ level: 2, pageAt: now })
    expect(await bio(primo)).toBe('depois')
    // quem não é amigo continua sem ver nada
    expect(await list(outro)).toEqual({})
    expect(await bio(outro)).toBeUndefined()
  })

  it('uma imagem trocada chega logo e a antiga sai do servidor', async () => {
    await share(1)
    await call('PUT', `/v1/imagem?tipo=banner&v=${V1}`, joao, gif(1))
    const read = async (): Promise<Uint8Array> => new Uint8Array(await (await call('GET', `/v1/imagem?id=${JOAO}&tipo=banner`, primo)).arrayBuffer())
    expect(await read()).toEqual(gif(1))
    now += 6_000
    expect((await call('PUT', `/v1/imagem?tipo=banner&v=${V2}`, joao, gif(2))).status).toBe(200)
    expect(await read()).toEqual(gif(2))
    expect([...kv.data.keys()].filter((k) => k.startsWith('imagem'))).toEqual([`imagem:${JOAO}:banner:${V2}`])
  })

  it('a imagem da lista de amigos chega com o perfil curto, tem um limite menor e sai quando deixa de se usar', async () => {
    const look = { plate: 'minha', scene: 'nenhum', shape: 'circulo', tint: 'original', plateImage: V1 }
    await call('PUT', '/v1/perfil', joao, { level: 1, look, amigos: [await friendKey(JOAO, PRIMO)] })
    expect((await list(primo))[JOAO]).toMatchObject({ look })
    const grande = new Uint8Array(MAX_PLATE_BYTES + 1)
    grande.set(gif(1))
    expect((await call('PUT', `/v1/imagem?tipo=placa&v=${V1}`, joao, grande)).status).toBe(413)
    expect((await call('PUT', `/v1/imagem?tipo=placa&v=${V1}`, joao, gif(1))).status).toBe(200)
    const read = (token: string): Promise<Response> => call('GET', `/v1/imagem?id=${JOAO}&tipo=placa`, token)
    expect(new Uint8Array(await (await read(primo)).arrayBuffer())).toEqual(gif(1))
    expect((await read(outro)).status).toBe(404)
    const pagina = (images: object): Promise<Response> => call('PUT', '/v1/pagina', joao, { page: { bio: '' }, images })
    await pagina({ placa: V1 })
    expect((await read(primo)).status).toBe(200)
    now += 6_000
    await pagina({})
    expect((await read(primo)).status).toBe(404)
  })

  it('o perfil por blocos chega ao amigo com os números já calculados', async () => {
    await share(1)
    const blocks = [{ id: 1, kind: 'horas', form: 'numero', x: 0, y: 0, w: 3, h: 2, period: 'mes' }]
    const key = factKey((cleanBlocks(blocks) as ProfileBlock[])[0])
    await call('PUT', '/v1/pagina', joao, { page: { bio: '' }, custom: { layout: 'blocos', blocks }, blocks: { [key]: { value: 12 } } })
    const { pagina } = await (await call('GET', `/v1/pagina?id=${JOAO}`, primo)).json() as { pagina: FriendPage }
    expect(pagina.custom).toMatchObject({ layout: 'blocos', blocks: [{ kind: 'horas', period: 'mes', w: 3 }] })
    expect(pagina.blocks).toEqual({ [key]: { value: 12 } })
  })

  it('as imagens do cartão Novo guardam-se como as outras e saem quando deixam de se usar', async () => {
    await share(1)
    expect((await call('PUT', `/v1/imagem?tipo=carta7&v=${V1}`, joao, gif(1))).status).toBeGreaterThanOrEqual(400)
    expect((await call('PUT', `/v1/imagem?tipo=carta6&v=${V1}`, joao, gif(1))).status).toBe(200)
    const read = (token: string): Promise<Response> => call('GET', `/v1/imagem?id=${JOAO}&tipo=carta6`, token)
    const pagina = (images: object): Promise<Response> => call('PUT', '/v1/pagina', joao, { page: { bio: '' }, images })
    await pagina({ carta6: V1 })
    expect((await read(primo)).status).toBe(200)
    expect((await read(outro)).status).toBe(404)
    // um aparelho que ainda não a tem não a apaga enquanto o cartão a usar
    now += 6_000
    const cardFree = { front: { pieces: [{ t: 'st', img: 'carta6' }] } }
    await call('PUT', '/v1/pagina', joao, { page: { bio: '' }, custom: { cardStyle: 'nova', cardFree } })
    expect((await read(primo)).status).toBe(200)
    now += 6_000
    await pagina({})
    expect((await read(primo)).status).toBe(404)
  })

  it('outro aparelho que ainda não tem a imagem da linha não a apaga do servidor', async () => {
    await share(1)
    await call('PUT', `/v1/imagem?tipo=placa&v=${V1}`, joao, gif(1))
    const status = async (): Promise<number> => (await call('GET', `/v1/imagem?id=${JOAO}&tipo=placa`, primo)).status
    await call('PUT', '/v1/pagina', joao, { page: { bio: '' }, custom: { plate: 'minha' } })
    expect(await status()).toBe(200)
    now += 6_000
    await call('PUT', '/v1/pagina', joao, { page: { bio: '' }, custom: { plate: 'nenhuma' } })
    expect(await status()).toBe(404)
  })

  it('o que já estava no KV passa na primeira vez, incluindo as imagens com o nome antigo', async () => {
    kv.data.set(`perfil:${JOAO}`, JSON.stringify({ level: 9, updatedAt: 1 }))
    kv.data.set(`amigos:${JOAO}`, JSON.stringify([await friendKey(JOAO, PRIMO)]))
    kv.data.set(`pagina:${JOAO}`, JSON.stringify({ at: 1, page: { page: { bio: 'de antes' } } }))
    kv.data.set(`imagem-v:${JOAO}:banner`, JSON.stringify({ v: V1, at: 1 }))
    kv.data.set(`imagem:${JOAO}:banner`, gif(1).buffer)
    for (let i = 0; i < 120; i++) kv.data.set(`perfil:9000000${i}`, '{}')
    expect((await list(primo))[JOAO]).toMatchObject({ level: 9, pageAt: null })
    expect(await bio(primo)).toBe('de antes')
    expect(new Uint8Array(await (await call('GET', `/v1/imagem?id=${JOAO}&tipo=banner`, primo)).arrayBuffer())).toEqual(gif(1))
    const lists = kv.lists
    await list(primo)
    expect(kv.lists).toBe(lists)
    // deixar de partilhar apaga também a cópia antiga
    await call('DELETE', '/v1/perfil', joao)
    expect([...kv.data.keys()].filter((k) => k.includes(JOAO) && !k.startsWith('tok:'))).toEqual([])
    expect(await list(primo)).toEqual({})
  })

  it('se a cópia falhar a meio, o pedido seguinte continua', async () => {
    kv.data.set(`perfil:${JOAO}`, JSON.stringify({ level: 9, updatedAt: 1 }))
    kv.data.set(`amigos:${JOAO}`, JSON.stringify([await friendKey(JOAO, PRIMO)]))
    const real = kv.list!
    kv.list = async (o) => { if (o.prefix === 'amigos:') throw new Error('limite'); return real(o) }
    await expect(list(primo)).rejects.toThrow('limite')
    kv.list = real
    expect((await list(primo))[JOAO].level).toBe(9)
  })
})
