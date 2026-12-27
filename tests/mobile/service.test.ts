import { describe, it, expect, beforeEach } from 'vitest'
import { gunzipSync } from 'node:zlib'
import { handle, type Env } from '../../server/worker'
import { MobileService, SEND_EVERY_MS } from '../../src/main/mobile/service'
import { createMobileClient } from '../../src/main/mobile/client'
import type { ProfileFetch } from '../../src/main/discord/profileServer'
import type { Cipher, SecretStore } from '../../src/main/secrets'
import type { MobileSnapshot } from '../../src/shared/mobile/snapshot'
import { claimLink, fetchSnapshot, type Link } from '../../src/movel/link'
import { PAIRING_MS } from '../../src/shared/mobile/protocol'
import { memObjects } from '../server/memObject'

const SITE = 'https://perfis.example'
let now: number
let online: boolean
let puts: number
let env: Env
let files: Map<string, Buffer>
let games: string[]
let http: ProfileFetch
let phoneHttp: typeof fetch
let store: SecretStore
const cipher: Cipher = { isAvailable: () => true, encrypt: (s) => Buffer.from(`cifrado:${Buffer.from(s).toString('base64')}`), decrypt: (b) => Buffer.from(b.toString().slice(8), 'base64').toString() }

const make = (c: Cipher = cipher): MobileService => new MobileService({
  store, cipher: c, site: SITE, client: createMobileClient(SITE, http), now: () => now, log: () => undefined, changed: () => undefined,
  build: async () => ({ v: 1, sentAt: now, games: games.map((name, i) => ({ id: i, name })), achievements: [], withoutList: [] }) as unknown as MobileSnapshot
})

beforeEach(() => {
  now = 2_000_000_000
  online = true
  puts = 0
  games = ['Hades']
  files = new Map()
  store = { isAvailable: () => true, write: (n, d) => void files.set(n, d), read: (n) => files.get(n) ?? null, remove: (n) => void files.delete(n) }
  env = { PERFIS: { get: async () => null, put: async () => undefined, delete: async () => undefined }, MOVEL: memObjects(() => now) }
  const send = async (url: string, init?: RequestInit): Promise<Response> => {
    if (!online) throw new TypeError('sem rede')
    if (init?.method === 'PUT' && url.includes('/conta/')) puts++
    return handle(new Request(new URL(url, SITE), init), env, { now: () => now, fetch: async () => { throw new Error() } })
  }
  http = ((url, init) => send(url, init as RequestInit)) as ProfileFetch
  phoneHttp = ((url: string, init?: RequestInit) => send(url, init)) as typeof fetch
})

async function pair(s: MobileService): Promise<Link> {
  const v = await s.startPairing()
  const link = await claimLink(v.pairing!.code, phoneHttp)
  if (!link) throw new Error('código recusado')
  await fetchSnapshot(link, null, phoneHttp, 'iPhone')
  await s.refresh()
  return link
}
const names = async (l: Link): Promise<string[] | string> => {
  const r = await fetchSnapshot(l, null, phoneHttp, 'iPhone')
  return r.kind === 'data' ? r.snapshot.games.map((g) => g.name) : r.kind
}

describe('ligar um telemóvel', () => {
  it('o telemóvel lê o código, recebe a biblioteca e aparece na lista do PC', async () => {
    const s = make()
    const v = await s.startPairing()
    expect(v.pairing).toMatchObject({ until: now + PAIRING_MS, link: `${SITE}/#ligar=${v.pairing!.code}` })
    expect(v.devices).toEqual([])
    const link = (await claimLink(v.pairing!.code, phoneHttp))!
    expect(await names(link)).toEqual(['Hades'])
    expect(await s.refresh()).toMatchObject({ pairing: null, devices: [{ id: link.device, name: 'iPhone', linkedAt: now, seenAt: now }] })
  })
  it('o servidor nunca tem nada legível nem as chaves', async () => {
    const s = make()
    const v = await s.startPairing()
    const objects = env.MOVEL as ReturnType<typeof memObjects>
    const seen = [...objects.all].map(([name, o]) => name + [...o.data.values()].map((x) => (x instanceof ArrayBuffer ? Buffer.from(x).toString('latin1') : JSON.stringify(x))).join()).join()
    expect(seen).not.toContain(v.pairing!.code)
    expect(seen).not.toContain('Hades')
    const secrets = JSON.parse(cipher.decrypt(files.get('telemoveis.bin')!)) as { write: string; devices: { key: string }[] }
    for (const k of [secrets.write, secrets.devices[0].key]) expect(seen).not.toContain(k)
    const raw = [...objects.all.values()].map((o) => o.data.get('dados')).find((x) => x instanceof ArrayBuffer) as ArrayBuffer
    expect(() => gunzipSync(Buffer.from(raw))).toThrow()
  })
  it('um código fora de prazo não liga, e o telemóvel por ligar sai da conta', async () => {
    const s = make()
    const code = (await s.startPairing()).pairing!.code
    now += PAIRING_MS + 1000
    expect(await claimLink(code, phoneHttp)).toBeNull()
    expect((await s.refresh()).pairing).toBeNull()
    now += 120_000
    await s.tick()
    expect(JSON.parse(cipher.decrypt(files.get('telemoveis.bin')!)).devices).toEqual([])
  })
  it('se a app fechar logo a seguir à leitura do código, o telemóvel fica ligado na mesma', async () => {
    const s = make()
    const link = (await claimLink((await s.startPairing()).pairing!.code, phoneHttp))!
    await names(link)
    now += 3_600_000
    const again = make()
    await again.tick()
    expect(again.view().devices.map((d) => d.id)).toEqual([link.device])
    expect(await names(link)).toEqual(['Hades'])
  })
  it('sem rede não mostra um código que não ia funcionar', async () => {
    online = false
    expect(await make().startPairing()).toMatchObject({ pairing: null, problem: 'rede' })
  })
  it('sem a cifra do sistema não guarda chaves: fica indisponível', async () => {
    const s = make({ ...cipher, isAvailable: () => false })
    expect((await s.startPairing()).available).toBe(false)
    expect(files.size).toBe(0)
  })
})

describe('envios', () => {
  it('envia só quando algo muda e no máximo de 30 em 30 minutos', async () => {
    const s = make()
    const link = await pair(s)
    const first = puts
    s.changed()
    now += SEND_EVERY_MS
    await s.tick()
    expect(puts).toBe(first)
    games = ['Hades', 'Celeste']
    s.changed()
    await s.tick()
    expect(puts).toBe(first)
    now += SEND_EVERY_MS
    await s.tick()
    expect(puts).toBe(first + 1)
    expect(await names(link)).toEqual(['Hades', 'Celeste'])
  })
  it('sem telemóveis ligados não envia nada', async () => {
    const s = make()
    s.changed()
    await s.tick()
    expect(puts).toBe(0)
  })
  it('se faltar a rede, tenta outra vez mais tarde', async () => {
    const s = make()
    const link = await pair(s)
    games = ['Celeste']
    s.changed()
    now += SEND_EVERY_MS
    online = false
    await s.tick()
    online = true
    now += 5 * 60_000
    await s.tick()
    expect(await names(link)).toEqual(['Celeste'])
  })
})

describe('desligar um telemóvel', () => {
  it('deixa logo de receber; os outros continuam', async () => {
    const s = make()
    const a = await pair(s)
    const b = await pair(s)
    expect((await s.unlink(a.device)).devices.map((d) => d.id)).toEqual([b.device])
    expect(await names(a)).toBe('unlinked')
    expect(await names(b)).toEqual(['Hades'])
  })
  it('sem rede, desliga assim que a rede voltar, mesmo depois de reabrir a app', async () => {
    const s = make()
    const a = await pair(s)
    online = false
    expect(await s.unlink(a.device)).toMatchObject({ devices: [], problem: 'rede' })
    online = true
    now += 5 * 60_000
    await make().tick()
    expect(await names(a)).toBe('unlinked')
  })
  it('no telemóvel, sem rede não é o mesmo que desligado', async () => {
    const a = await pair(make())
    online = false
    expect(await names(a)).toBe('offline')
  })
})
