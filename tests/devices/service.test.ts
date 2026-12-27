import { beforeEach, describe, expect, it } from 'vitest'
import { DeviceStore, INVITE_MS, LINK_TTL_MS } from '../../server/devices'
import { handle, type Env } from '../../server/worker'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { createDeviceClient } from '../../src/main/devices/client'
import type { DeviceData } from '../../src/main/devices/merge'
import { DeviceService, packData } from '../../src/main/devices/service'
import type { ProfileFetch } from '../../src/main/discord/profileServer'
import type { Cipher } from '../../src/main/secrets'
import { ME_HEADER } from '../../src/shared/devices/protocol'
import { PAIRING_MS } from '../../src/shared/mobile/protocol'
import { claimLink } from '../../src/movel/link'
import { memObjects } from '../server/memObject'

const SITE = 'https://perfis.example'
const H = 3600
const cipher: Cipher = { isAvailable: () => true, encrypt: (s) => Buffer.from(Buffer.from(s).toString('base64')), decrypt: (b) => Buffer.from(b.toString(), 'base64').toString() }
let now: number
let online: boolean
let env: Env
let accounts: ReturnType<typeof memObjects>
let puts: number

const send = async (url: string, init?: RequestInit): Promise<Response> => {
  if (!online) throw new TypeError('sem rede')
  if (init?.method === 'PUT' && /aparelhos\/[0-9a-f]+$/.test(url)) puts++
  return handle(new Request(new URL(url, SITE), init), env, { now: () => now, fetch: async () => { throw new Error() } })
}

interface Machine { db: Db; svc: DeviceService; files: Map<string, Buffer>; backups: number; restart(): void; play(name: string, id: string, hours: number, ago: number): void; hours(): number }
function machine(name: string, kind: 'pc' | 'deck'): Machine {
  const db = openDatabase(':memory:')
  const files = new Map<string, Buffer>()
  const make = (): DeviceService => new DeviceService({
    db, cipher, me: { name, kind }, now: () => now, log: () => undefined, changed: () => undefined,
    store: { isAvailable: () => true, write: (n, d) => void files.set(n, d), read: (n) => files.get(n) ?? null, remove: (n) => void files.delete(n) },
    client: createDeviceClient(SITE, ((u, i) => send(u, i as RequestInit)) as ProfileFetch),
    backup: () => { m.backups++ }
  })
  const m: Machine = {
    db, files, backups: 0, svc: make(),
    restart: () => { m.svc = make() },
    play(game, id, hours, ago) {
      let g = repo.findGameIdByLink(db, 'steam', id)
      if (g === null) {
        g = repo.upsertGame(db, { name: game, coverUrl: null, preferredPlatform: null, exePath: null, installed: true })
        repo.addPlatformLink(db, g, { platform: 'steam', platformGameId: id, installDir: null })
      }
      const start = Math.floor(now / 1000) - ago * H
      repo.endSession(db, repo.startSession(db, g, start), start + hours * H)
    },
    hours: () => (db.prepare('SELECT COALESCE(SUM(ended_at - started_at), 0) AS n FROM sessions').get() as { n: number }).n / H
  }
  return m
}
let pc: Machine
let deck: Machine

async function link(a = pc, b = deck): Promise<void> {
  const v = await a.svc.startPairing()
  await b.svc.enterCode(v.pairing!.code)
  await b.svc.confirm()
  await a.svc.sync()
}

beforeEach(() => {
  now = 1_798_000_000_000
  online = true
  puts = 0
  accounts = memObjects(() => now, DeviceStore)
  env = { PERFIS: { get: async () => null, put: async () => undefined, delete: async () => undefined }, MOVEL: memObjects(() => now), APARELHOS: accounts }
  pc = machine('PC-DO-JOAO', 'pc')
  deck = machine('steamdeck', 'deck')
  pc.play('Hades', '1', 6, 40)
  deck.play('Celeste', '2', 2, 10)
})

describe('ligar o PC e a Steam Deck', () => {
  it('o código mostra o que vai mudar, e só com o sim é que junta', async () => {
    const v = await pc.svc.startPairing()
    expect(v).toMatchObject({ linked: true, problem: null, pairing: { until: now + PAIRING_MS } })
    expect(v.pairing!.code).toMatch(/^[0-9A-Z]{16}$/)
    const typed = v.pairing!.code.toLowerCase().replace(/(.{4})/g, '$1 ')
    const p = await deck.svc.enterCode(typed)
    expect(p).toMatchObject({ linked: false, problem: null, preview: { from: ['PC-DO-JOAO'], sessions: 1, seconds: 6 * H, games: 1 } })
    expect(deck.hours()).toBe(2)
    expect(deck.backups).toBe(0)
    expect(await deck.svc.confirm()).toMatchObject({ linked: true, preview: null, syncedAt: now, devices: [{ name: 'PC-DO-JOAO', kind: 'pc' }] })
    expect(deck.hours()).toBe(8)
    expect(deck.backups).toBe(1)
    expect(await pc.svc.sync()).toMatchObject({ pairing: null, devices: [{ name: 'steamdeck', kind: 'deck' }] })
    expect(pc.hours()).toBe(8)
    expect(pc.backups).toBe(1)
  })
  it('depois de ligados, o que se joga num aparece no outro, também depois de reabrir a app', async () => {
    await link()
    now += 600_000
    deck.play('Celeste', '2', 1, 1)
    await deck.svc.sync()
    pc.restart()
    await pc.svc.sync()
    expect(pc.hours()).toBe(9)
    expect(pc.backups).toBe(1)
    // sem novidades nada se envia
    await deck.svc.sync()
    await pc.svc.sync()
    const before = puts
    for (let i = 0; i < 4; i++) { now += 300_000; await deck.svc.sync(); await pc.svc.sync() }
    expect(puts).toBe(before)
  })
  it('dizer que não deixa tudo como estava, nos dois lados', async () => {
    const v = await pc.svc.startPairing()
    await deck.svc.enterCode(v.pairing!.code)
    expect(await deck.svc.cancelLink()).toMatchObject({ linked: false, preview: null, problem: null })
    expect(deck.hours()).toBe(2)
    now += PAIRING_MS + 1000
    expect(await pc.svc.sync()).toMatchObject({ linked: false, devices: [], problem: null })
    expect([...accounts.all.values()].every((x) => x.data.size === 0)).toBe(true)
  })
  it('o código serve uma vez e durante 5 minutos', async () => {
    const v = await pc.svc.startPairing()
    expect((await deck.svc.enterCode('ABC')).problem).toBe('codigo')
    expect((await deck.svc.enterCode('0'.repeat(16))).problem).toBe('codigo')
    await link(pc, deck)
    const other = machine('outro', 'pc')
    expect((await other.svc.enterCode(v.pairing!.code)).problem).toBe('codigo')
    const w = await pc.svc.startPairing()
    now += PAIRING_MS + 1
    expect((await other.svc.enterCode(w.pairing!.code)).problem).toBe('codigo')
  })
  it('um código de telemóvel não liga um aparelho, nem o contrário', async () => {
    const v = await pc.svc.startPairing()
    const got = await claimLink(v.pairing!.code, ((u: string, i?: RequestInit) => send(u, i)) as typeof fetch).catch(() => null)
    expect(got?.device).toBeUndefined()
  })
  it('sem rede diz-se e nada fica a meio', async () => {
    online = false
    expect(await pc.svc.startPairing()).toMatchObject({ linked: false, pairing: null, problem: 'rede' })
    online = true
    await link()
    online = false
    expect((await pc.svc.sync()).problem).toBe('rede')
    online = true
    expect((await pc.svc.sync()).problem).toBeNull()
  })
  it('sem cópia de segurança não se junta nada', async () => {
    const v = await pc.svc.startPairing()
    await deck.svc.enterCode(v.pairing!.code)
    const d = (deck.svc as unknown as { deps: { backup(): void } }).deps
    d.backup = () => { throw new Error('disco cheio') }
    expect(await deck.svc.confirm()).toMatchObject({ linked: false, problem: 'copia' })
    expect(deck.hours()).toBe(2)
  })
  it('dados de uma versão mais nova não se juntam', async () => {
    await link()
    const { exportData } = await import('../../src/main/devices/merge')
    const { sealBytes, fromBase64 } = await import('../../src/shared/mobile/crypto')
    const { deviceContext } = await import('../../src/shared/devices/protocol')
    const { gzipSync } = await import('node:zlib')
    const s = JSON.parse(cipher.decrypt(deck.files.get('aparelhos.bin')!)) as { id: string; link: { account: string; token: string; key: string } }
    const data = { ...exportData(deck.db, { name: 'steamdeck', kind: 'deck' }), v: 2 }
    const sealed = await sealBytes(fromBase64(s.link.key), new Uint8Array(gzipSync(JSON.stringify(data))), deviceContext(s.link.account, s.id))
    await createDeviceClient(SITE, ((u, i) => send(u, i as RequestInit)) as ProfileFetch).send({ account: s.link.account, token: s.link.token, device: s.id }, sealed)
    expect((await pc.svc.sync()).problem).toBe('versao')
  })
})

describe('desligar', () => {
  it('com desfazer sai o que veio do outro; sem desfazer fica', async () => {
    await link()
    expect(await deck.svc.unlink(true)).toMatchObject({ linked: false, devices: [], problem: null })
    expect(deck.hours()).toBe(2)
    expect(await pc.svc.sync()).toMatchObject({ linked: false, problem: 'removido' })
    expect(pc.hours()).toBe(8)
    await link()
    expect([pc.hours(), deck.hours()]).toEqual([8, 8])
    await deck.svc.unlink(false)
    expect(deck.hours()).toBe(8)
    await pc.svc.sync()
    await link(deck, pc)
    expect([pc.hours(), deck.hours()]).toEqual([8, 8])
  })
  it('tirar o outro aparelho corta-lhe o acesso', async () => {
    await link()
    const id = pc.svc.view().devices[0].id
    expect((await pc.svc.remove(id)).devices).toEqual([])
    expect(await deck.svc.sync()).toMatchObject({ linked: false, problem: 'removido' })
    expect(deck.hours()).toBe(8)
  })
  it('até cinco aparelhos', async () => {
    await link()
    for (let i = 0; i < 3; i++) await link(pc, machine(`m${i}`, 'pc'))
    expect(await pc.svc.startPairing()).toMatchObject({ full: true, pairing: null, problem: 'cheio', linked: true })
  })
})

describe('o servidor', () => {
  it('não tem nada legível nem as chaves', async () => {
    await link()
    const s = JSON.parse(cipher.decrypt(pc.files.get('aparelhos.bin')!)) as { link: { token: string; key: string } }
    const dump = [...accounts.all.values()].map((x) => JSON.stringify([...x.data], (_k, v) => (v instanceof ArrayBuffer ? Buffer.from(v).toString('latin1') : v))).join()
    for (const secret of ['Hades', 'PC-DO-JOAO', 'steamdeck', s.link.token, s.link.key]) expect(dump).not.toContain(secret)
    expect(dump.length).toBeGreaterThan(200)
  })
  it('sem o acesso certo não dá nada, e um convite velho não serve', async () => {
    await link()
    const s = JSON.parse(cipher.decrypt(pc.files.get('aparelhos.bin')!)) as { id: string; link: { account: string; token: string } }
    const get = (token: string, id = s.id): Promise<Response> => send(`/v1/aparelhos/${s.link.account}`, { headers: { authorization: `Bearer ${token}`, [ME_HEADER]: id } })
    expect((await get(s.link.token)).status).toBe(200)
    expect((await get('0'.repeat(64))).status).toBe(403)
    expect((await get(s.link.token, 'f'.repeat(16))).status).toBe(403)
    const { sha256Hex } = await import('../../src/shared/mobile/crypto')
    await send(`/v1/aparelhos/${s.link.account}/convite`, { method: 'PUT', body: await sha256Hex('1'.repeat(64)), headers: { authorization: `Bearer ${s.link.token}`, [ME_HEADER]: s.id } })
    now += INVITE_MS + 1
    expect((await get('1'.repeat(64), 'e'.repeat(16))).status).toBe(403)
  })
  it('apaga a conta ao fim de 90 dias sem uso', async () => {
    await link()
    const acc = [...accounts.all.values()][0]
    now += LINK_TTL_MS - 86_400_000
    await acc.store.alarm()
    expect(acc.data.size).toBeGreaterThan(0)
    now += 2 * 86_400_000
    await acc.store.alarm()
    expect(acc.data.size).toBe(0)
  })
})

it('um histórico grande demais deixa primeiro as conquistas por fazer', () => {
  const ach = (n: number, done: boolean): DeviceData['games'][number]['achievements'][number] => ({
    origin: 'platform', platform: 'steam', code: `c${n}-${Math.sin(n)}`, name: `Nome ${Math.cos(n)}`, text: null, icon: null, rarity: null, xp: 1, save: null, unlock: done ? [n, null, null, 0] : null
  })
  const data: DeviceData = { v: 1, name: 'PC', kind: 'pc', challenges: [], games: Array.from({ length: 40 }, (_, g) => ({ name: `J${g}`, cover: null, links: [], native: true, system: null, sessions: [], achievements: Array.from({ length: 50 }, (_, i) => ach(g * 50 + i, i === 0)) })) }
  const full = packData(data, 1e9).length
  expect(packData(data, full / 2).length).toBeLessThanOrEqual(full / 2)
  expect(() => packData(data, 50)).toThrow()
})
