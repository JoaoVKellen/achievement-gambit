import { describe, it, expect, beforeEach } from 'vitest'
import { handle, type Env } from '../../server/worker'
import { ACCOUNT_TTL_MS, MAX_SNAPSHOT_BYTES, PAIRING_MS } from '../../server/mobile'
import { sha256Hex } from '../../src/shared/mobile/crypto'
import { memObjects } from './memObject'

const ACC = 'a'.repeat(32), DEV = 'b'.repeat(16), DEV2 = 'c'.repeat(16), PAIR = 'd'.repeat(32)
const WRITE = 'escrita'.padEnd(64, '0'), READ = 'leitura'.padEnd(64, '0')
let now: number
let objects: ReturnType<typeof memObjects>
let env: Env

beforeEach(() => {
  now = 1_000_000_000
  objects = memObjects(() => now)
  env = { PERFIS: { get: async () => null, put: async () => undefined, delete: async () => undefined }, MOVEL: objects }
})

const call = (method: string, path: string, o: { token?: string; body?: BodyInit; headers?: Record<string, string> } = {}): Promise<Response> =>
  handle(new Request(`https://perfis.example/v1/movel${path}`, { method, body: o.body, headers: { ...(o.token ? { authorization: `Bearer ${o.token}` } : {}), ...o.headers } }), env, {
    now: () => now,
    fetch: async () => { throw new Error('o telemóvel não passa pelo Discord') }
  })
const devices = async (...ids: string[]): Promise<Record<string, string>> => ({
  'x-ourox-telemoveis': JSON.stringify(await Promise.all(ids.map(async (id) => ({ id, hash: await sha256Hex(READ + id), key: `chave-${id}` }))))
})
const put = async (body: string, ids = [DEV], token = WRITE): Promise<Response> => call('PUT', `/conta/${ACC}`, { token, body, headers: await devices(...ids) })
const read = (id = DEV, headers: Record<string, string> = {}, token = READ + id): Promise<Response> => call('GET', `/dados/${ACC}/${id}`, { token, headers })

describe('dados do telemóvel no servidor', () => {
  it('um telemóvel ligado recebe os bytes tal como o PC os enviou, com a chave dele', async () => {
    expect((await put('cifrado')).status).toBe(200)
    const r = await read()
    expect(r.status).toBe(200)
    expect(await r.text()).toBe('cifrado')
    expect(r.headers.get('x-ourox-chave')).toBe(`chave-${DEV}`)
  })
  it('sem novidades responde 304, sem voltar a enviar tudo', async () => {
    await put('um')
    const etag = (await read()).headers.get('etag')!
    expect((await read(DEV, { 'if-none-match': etag })).status).toBe(304)
    await put('dois')
    expect(await (await read(DEV, { 'if-none-match': etag })).text()).toBe('dois')
  })
  it('sem o acesso certo não se lê nem se escreve', async () => {
    await put('um')
    expect((await read(DEV, {}, 'errado'.padEnd(64, '0'))).status).toBe(403)
    expect((await read(DEV, {}, READ + DEV2)).status).toBe(403)
    expect((await put('mau', [DEV], 'outra'.padEnd(64, '0'))).status).toBe(403)
    expect(await (await read()).text()).toBe('um')
  })
  it('um telemóvel desligado no PC deixa de receber; os outros continuam', async () => {
    await put('um', [DEV, DEV2])
    await put('dois', [DEV2])
    expect((await read(DEV)).status).toBe(403)
    expect(await (await read(DEV2)).text()).toBe('dois')
  })
  it('sem telemóveis o servidor não guarda dados nenhuns', async () => {
    await put('um')
    await put('', [])
    expect((await read()).status).toBe(403)
    expect(objects.all.get(`conta:${ACC}`)!.data.has('dados')).toBe(false)
  })
  it('conta desconhecida é 404 (o telemóvel guarda o que tem), e não fica nada escrito', async () => {
    expect((await read()).status).toBe(404)
    expect(objects.all.get(`conta:${ACC}`)!.data.size).toBe(0)
  })
  it('o PC sabe quando cada telemóvel recebeu dados, mesmo depois de voltar a enviar', async () => {
    await put('um')
    now += 5000
    await read(DEV, { 'x-ourox-aparelho': 'iPhone' })
    await put('dois', [DEV, DEV2])
    const r = await call('GET', `/conta/${ACC}`, { token: WRITE })
    expect(await r.json()).toEqual({ telemoveis: [{ id: DEV, nome: 'iPhone', visto: 1_000_005_000 }, { id: DEV2, nome: null, visto: null }] })
    expect((await call('GET', `/conta/${ACC}`, { token: READ + DEV })).status).toBe(403)
  })
  it('recusa dados grandes demais, listas estragadas e telemóveis a mais', async () => {
    expect((await put('x'.repeat(MAX_SNAPSHOT_BYTES + 1))).status).toBe(413)
    expect((await call('PUT', `/conta/${ACC}`, { token: WRITE, body: 'x', headers: { 'x-ourox-telemoveis': 'nada' } })).status).toBe(400)
    expect((await put('x', Array.from({ length: 6 }, (_, i) => String(i).repeat(16)))).status).toBe(400)
  })
  it('uma conta sem uso durante 90 dias apaga-se; com uso não', async () => {
    await put('um')
    const o = objects.all.get(`conta:${ACC}`)!
    now += ACCOUNT_TTL_MS - 1000
    await read()
    now += 2000
    await o.store.alarm()
    expect(o.data.size).toBeGreaterThan(0)
    now += ACCOUNT_TTL_MS
    await o.store.alarm()
    expect(o.data.size).toBe(0)
  })
})

describe('ligação por código no servidor', () => {
  it('o código serve uma só vez', async () => {
    expect((await call('PUT', `/ligar/${PAIR}`, { body: 'segredo-cifrado' })).status).toBe(200)
    const r = await call('POST', `/ligar/${PAIR}`)
    expect(await r.text()).toBe('segredo-cifrado')
    expect((await call('POST', `/ligar/${PAIR}`)).status).toBe(404)
  })
  it('passa o prazo ao fim de 5 minutos', async () => {
    await call('PUT', `/ligar/${PAIR}`, { body: 'x' })
    now += PAIRING_MS + 1
    expect((await call('POST', `/ligar/${PAIR}`)).status).toBe(404)
  })
  it('ninguém troca um código em curso, e o PC pode cancelá-lo', async () => {
    await call('PUT', `/ligar/${PAIR}`, { body: 'x' })
    expect((await call('PUT', `/ligar/${PAIR}`, { body: 'y' })).status).toBe(409)
    expect((await call('DELETE', `/ligar/${PAIR}`)).status).toBe(200)
    expect((await call('POST', `/ligar/${PAIR}`)).status).toBe(404)
  })
  it('trava quem faz pedidos a mais', async () => {
    env.LIMITE = { limit: async ({ key }) => ({ success: key !== '9.9.9.9' }) }
    expect((await call('POST', `/ligar/${PAIR}`, { headers: { 'cf-connecting-ip': '9.9.9.9' } })).status).toBe(429)
    expect((await call('POST', `/ligar/${PAIR}`, { headers: { 'cf-connecting-ip': '8.8.8.8' } })).status).toBe(404)
  })
  it('endereços estragados não chegam ao armazenamento', async () => {
    for (const p of ['/ligar/abc', '/conta/../x', `/dados/${ACC}`, '/outra']) expect((await call('GET', p)).status).toBe(404)
    expect(objects.all.size).toBe(0)
  })
})
