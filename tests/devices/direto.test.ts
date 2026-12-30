import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeviceStore, type ServerSocket } from '../../server/devices'
import { handle, type Env } from '../../server/worker'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { createDeviceClient, type OpenSocket } from '../../src/main/devices/client'
import { FRESH_UNLOCK_S } from '../../src/main/devices/merge'
import { DeviceService } from '../../src/main/devices/service'
import type { ProfileFetch } from '../../src/main/discord/profileServer'
import { takeNewUnlocks } from '../../src/main/notify/feed'
import type { Cipher } from '../../src/main/secrets'
import { memObjects } from '../server/memObject'

const SITE = 'https://perfis.example'
const cipher: Cipher = { isAvailable: () => true, encrypt: (s) => Buffer.from(s), decrypt: (b) => b.toString() }
const now = 1_798_000_000_000
const sec = now / 1000
let env: Env

/** Os WebSockets da Cloudflare em memória: o que o servidor envia chega ao cliente. */
class Pipe extends EventTarget implements ServerSocket {
  readyState = 1
  send(m: string): void { this.dispatchEvent(new MessageEvent('message', { data: m })) }
  close(): void { if (this.readyState === 1) { this.readyState = 3; this.dispatchEvent(new Event('close')) } }
}
let sockets: { ws: Pipe; tag: string }[]
let last: Pipe
class LiveStore extends DeviceStore {
  constructor(state: ConstructorParameters<typeof DeviceStore>[0], e: unknown, clock: () => number) {
    super({
      ...state,
      acceptWebSocket: (ws, [tag]) => void sockets.push({ ws: ws as Pipe, tag }),
      getWebSockets: (tag) => sockets.filter((s) => s.ws.readyState === 1 && (tag === undefined || s.tag === tag)).map((s) => s.ws)
    }, e, clock)
  }
  protected override openPair(): { mine: ServerSocket; reply: Response } {
    last = new Pipe()
    return { mine: last, reply: new Response(null, { headers: { 'x-ligado': '1' } }) }
  }
}
const send = (url: string, init?: RequestInit): Promise<Response> => handle(new Request(new URL(url, SITE), init), env, { now: () => now, fetch: async () => { throw new Error() } })
const open: OpenSocket = (url, headers) => {
  const mine = new EventTarget() as WebSocket & { readyState: number }
  let far: Pipe | null = null
  Object.assign(mine, { readyState: 0, send: () => undefined, close: () => far?.close() })
  void send(url.replace(/^ws/, 'http'), { headers: { ...headers, upgrade: 'websocket' } }).then((r) => {
    if (!r.headers.get('x-ligado')) return mine.dispatchEvent(new Event('error'))
    far = last
    Object.assign(mine, { readyState: 1 })
    far.addEventListener('message', (e) => mine.dispatchEvent(new MessageEvent('message', { data: (e as MessageEvent).data })))
    far.addEventListener('close', () => mine.dispatchEvent(new Event('close')))
    return true
  })
  return mine
}

interface Machine { db: Db; svc: DeviceService; changes: number; id: number }
function machine(name: string, kind: 'pc' | 'deck'): Machine {
  const db = openDatabase(':memory:')
  repo.setSyncState(db, 'notif_primed', '1')
  const id = repo.upsertGame(db, { name: 'Hades', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: '1', installDir: null })
  for (const c of ['um', 'dois', 'tres']) repo.upsertAchievement(db, { gameId: id, origin: 'platform', platform: 'steam', apiName: c, name: c, description: null, iconUrl: null, rarityPct: 10, xp: 10 })
  const files = new Map<string, Buffer>()
  const m: Machine = { db, id, changes: 0, svc: null as never }
  m.svc = new DeviceService({
    db, cipher, me: { name, kind }, now: () => now, log: () => undefined, changed: () => { m.changes++ }, backup: () => undefined,
    store: { isAvailable: () => true, write: (n, d) => void files.set(n, d), read: (n) => files.get(n) ?? null, remove: (n) => void files.delete(n) },
    client: createDeviceClient(SITE, ((u, i) => send(u, i as RequestInit)) as ProfileFetch, open)
  })
  return m
}
const unlock = (m: Machine, code: string, at: number): void => {
  repo.unlock(m.db, repo.listAchievements(m.db, m.id).find((a) => a.apiName === code)!.id, at)
}
const popups = (m: Machine): string[] => takeNewUnlocks(m.db, sec).map((u) => u.name)
let pc: Machine, deck: Machine

beforeEach(async () => {
  sockets = []
  env = { PERFIS: { get: async () => null, put: async () => undefined, delete: async () => undefined }, MOVEL: memObjects(() => now), APARELHOS: memObjects(() => now, LiveStore as never) }
  pc = machine('PC', 'pc')
  deck = machine('steamdeck', 'deck')
  const v = await pc.svc.startPairing()
  await deck.svc.enterCode(v.pairing!.code)
  await deck.svc.confirm()
  await pc.svc.sync()
  await vi.waitFor(() => expect(new Set(sockets.filter((s) => s.ws.readyState === 1).map((s) => s.tag)).size).toBe(2))
  for (const m of [pc, deck]) popups(m)
})
afterEach(async () => {
  await pc.svc.unlink(false)
  await deck.svc.unlink(false)
})

describe('conquistas ao mesmo tempo nos dois aparelhos', () => {
  it('o que se ganha num aparece e avisa logo no outro, sem esperar pela troca de 5 em 5 minutos', async () => {
    unlock(deck, 'um', sec - 3)
    unlock(deck, 'dois', sec - FRESH_UNLOCK_S - 60)
    await deck.svc.sync()
    await vi.waitFor(() => expect(repo.listAchievements(pc.db, pc.id).filter((a) => a.origin === 'platform' && a.unlockedAt).length).toBe(2))
    // só a acabada de fazer dá aviso, e uma só vez
    expect(popups(pc)).toEqual(['um'])
    unlock(pc, 'um', sec - 3)
    expect(popups(pc)).toEqual([])
  })
  it('a conversa acaba: sem novidades ninguém volta a enviar', async () => {
    unlock(deck, 'um', sec - 3)
    await deck.svc.sync()
    await vi.waitFor(() => expect(pc.changes).toBeGreaterThan(0))
    await new Promise((r) => setTimeout(r, 100))
    const heard = vi.fn()
    for (const s of sockets) s.ws.addEventListener('message', heard)
    await pc.svc.sync()
    await deck.svc.sync()
    await new Promise((r) => setTimeout(r, 50))
    expect(heard).not.toHaveBeenCalled()
  })
  it('se a ligação cair, volta a abrir no minuto seguinte; ao desligar, fecha', async () => {
    const mine = (): number => sockets.filter((s) => s.ws.readyState === 1).length
    for (const s of sockets) s.ws.close()
    expect(mine()).toBe(0)
    await pc.svc.tick()
    await vi.waitFor(() => expect(mine()).toBe(1))
    await pc.svc.unlink(false)
    expect(mine()).toBe(0)
  })
  it('sem acesso à conta não se ouve nada', async () => {
    const r = await send(`/v1/aparelhos/${'a'.repeat(32)}/ouvir`, { headers: { upgrade: 'websocket', authorization: `Bearer ${'b'.repeat(64)}`, 'x-ourox-eu': 'c'.repeat(16) } })
    expect(r.status).toBe(404)
  })
})
