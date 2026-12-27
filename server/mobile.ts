/**
 * Ourox no telemóvel: guarda o resumo que o PC envia e entrega-o aos telemóveis ligados (/v1/movel/…).
 *
 * O servidor não consegue ler nada: os dados chegam cifrados, com uma chave nova em cada envio, embrulhada
 * com a chave de cada telemóvel. Essas chaves só passam do PC para o telemóvel pelo código do QR, e do código
 * o servidor só vê um identificador derivado. Dos acessos guarda só o sha256.
 *
 * Usa Durable Objects e não o KV: um código acabado de criar tem de se ler logo, e o KV pode demorar 60 s.
 * Cada conta (`conta:<id>`) e cada código (`ligar:<id>`) é um objeto.
 *
 *   PUT  /conta/<conta>             PC: envia os dados e a lista de telemóveis; o primeiro envio cria a conta
 *   GET  /conta/<conta>             PC: quando é que cada telemóvel recebeu dados
 *   GET  /dados/<conta>/<telemóvel> telemóvel: 200 dados, 304 sem novidades, 403 desligado, 404 conta desconhecida
 *   PUT, POST, DELETE /ligar/<id>   PC deixa a ligação cifrada; o telemóvel leva-a (uma vez); o PC cancela
 */
import { sha256Hex } from '../src/shared/mobile/crypto'
import { DEVICES_HEADER, KEY_HEADER, KIND_HEADER, MAX_DEVICES, MAX_SNAPSHOT_BYTES, PAIRING_MS } from '../src/shared/mobile/protocol'

export { MAX_SNAPSHOT_BYTES, PAIRING_MS }
/** sem o PC enviar nem um telemóvel pedir durante este tempo, a conta apaga-se */
export const ACCOUNT_TTL_MS = 90 * 86_400_000
/** a hora do último pedido de cada telemóvel só se escreve de 10 em 10 minutos */
const SEEN_EVERY_MS = 10 * 60_000
const MAX_LINK_CHARS = 2000

/** O pedaço do Durable Object que se usa. */
export interface ObjectStorage {
  get<T>(key: string): Promise<T | undefined>
  put(key: string, value: unknown): Promise<void>
  delete(key: string): Promise<boolean>
  deleteAll(): Promise<void>
  setAlarm(at: number): Promise<void>
}
export interface MobileNamespace {
  idFromName(name: string): unknown
  get(id: unknown): { fetch(req: Request): Promise<Response> }
}
export interface RateLimit { limit(o: { key: string }): Promise<{ success: boolean }> }

interface Device { id: string; hash: string; key: string; name: string | null; seen: number | null }
interface Account { write: string; usedAt: number; version: number; devices: Device[] }
interface Pairing { sealed: string; until: number }

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
const fail = (status: number, erro: string): Response => json(status, { erro })
const bearer = (req: Request): string | null => /^Bearer ([0-9A-Za-z]{32,128})$/.exec(req.headers.get('authorization') ?? '')?.[1] ?? null
const NAMES = ['iPhone', 'iPad', 'Android']

function readDevices(raw: string | null): Pick<Device, 'id' | 'hash' | 'key'>[] | null {
  try {
    const list = JSON.parse(raw ?? '') as unknown
    if (!Array.isArray(list) || list.length > MAX_DEVICES) return null
    const ok = list.every((d) => d && /^[0-9a-f]{16}$/.test(d.id) && /^[0-9a-f]{64}$/.test(d.hash) && typeof d.key === 'string' && /^[\w+/=-]{1,200}$/.test(d.key))
    return ok ? list.map(({ id, hash, key }) => ({ id, hash, key })) : null
  } catch {
    return null
  }
}

export class MobileStore {
  private readonly storage: ObjectStorage
  constructor(state: { storage: ObjectStorage }, _env?: unknown, private readonly now: () => number = Date.now) {
    this.storage = state.storage
  }

  async fetch(req: Request): Promise<Response> {
    const [, , , kind, , device] = new URL(req.url).pathname.split('/')
    if (kind === 'ligar') return this.pairing(req)
    if (kind === 'dados') return this.read(req, device)
    return this.account(req)
  }

  /** códigos fora de prazo e contas sem uso */
  async alarm(): Promise<void> {
    const acc = await this.storage.get<Account>('conta')
    const until = acc ? acc.usedAt + ACCOUNT_TTL_MS : (await this.storage.get<Pairing>('ligar'))?.until
    if (until !== undefined && until > this.now()) await this.storage.setAlarm(until)
    else await this.storage.deleteAll()
  }

  private async pairing(req: Request): Promise<Response> {
    const sealed = req.method === 'PUT' ? await req.text() : ''
    const p = await this.storage.get<Pairing>('ligar')
    const live = p && p.until > this.now() ? p : null
    if (req.method === 'PUT') {
      if (!sealed || sealed.length > MAX_LINK_CHARS) return fail(400, 'ligacao')
      if (live) return fail(409, 'em-uso')
      const until = this.now() + PAIRING_MS
      await this.storage.put('ligar', { sealed, until } satisfies Pairing)
      await this.storage.setAlarm(until)
      return json(200, { ok: true })
    }
    if (p) await this.storage.delete('ligar')
    if (req.method === 'DELETE') return json(200, { ok: true })
    return live ? new Response(live.sealed, { headers: { 'cache-control': 'no-store' } }) : fail(404, 'codigo')
  }

  private async account(req: Request): Promise<Response> {
    const token = bearer(req)
    if (!token) return fail(403, 'acesso')
    const write = await sha256Hex(token)
    if (req.method === 'GET') {
      const acc = await this.storage.get<Account>('conta')
      if (!acc) return fail(404, 'conta')
      if (acc.write !== write) return fail(403, 'acesso')
      return json(200, { telemoveis: acc.devices.map((d) => ({ id: d.id, nome: d.name, visto: d.seen })) })
    }
    const devices = readDevices(req.headers.get(DEVICES_HEADER))
    if (!devices) return fail(400, 'telemoveis')
    if (Number(req.headers.get('content-length')) > MAX_SNAPSHOT_BYTES) return fail(413, 'grande-demais')
    const data = await req.arrayBuffer()
    if (data.byteLength > MAX_SNAPSHOT_BYTES) return fail(413, 'grande-demais')
    // lê-se a conta só depois do corpo, para dois envios seguidos não se atropelarem
    const acc = await this.storage.get<Account>('conta')
    if (acc && acc.write !== write) return fail(403, 'acesso')
    const before = new Map(acc?.devices.map((d) => [d.id, d]))
    const next: Account = {
      write,
      usedAt: this.now(),
      version: Math.max(this.now(), (acc?.version ?? 0) + 1),
      devices: devices.map((d) => ({ ...d, name: before.get(d.id)?.name ?? null, seen: before.get(d.id)?.seen ?? null }))
    }
    if (devices.length > 0) await this.storage.put('dados', data)
    else await this.storage.delete('dados')
    await this.storage.put('conta', next)
    await this.storage.setAlarm(next.usedAt + ACCOUNT_TTL_MS)
    return json(200, { ok: true })
  }

  private async read(req: Request, id: string): Promise<Response> {
    const token = bearer(req)
    const hash = token ? await sha256Hex(token) : null
    const acc = await this.storage.get<Account>('conta')
    if (!acc) return fail(404, 'conta')
    const d = acc.devices.find((x) => x.id === id)
    if (!d || d.hash !== hash) return fail(403, 'desligado')
    const named = req.headers.get(KIND_HEADER)
    if (d.seen === null || this.now() - d.seen >= SEEN_EVERY_MS) {
      d.seen = acc.usedAt = this.now()
      if (named && NAMES.includes(named)) d.name = named
      await this.storage.put('conta', acc)
    }
    const etag = `"${acc.version}"`
    const headers = { etag, 'cache-control': 'no-store', [KEY_HEADER]: d.key }
    if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers })
    const data = await this.storage.get<ArrayBuffer>('dados')
    return data ? new Response(data, { headers: { ...headers, 'content-type': 'application/octet-stream' } }) : fail(404, 'conta')
  }
}

const ROUTE = /^\/v1\/movel\/(?:(conta|ligar)\/([0-9a-f]{32})|(dados)\/([0-9a-f]{32})\/[0-9a-f]{16})$/
const METHODS: Record<string, string[]> = { conta: ['PUT', 'GET'], ligar: ['PUT', 'POST', 'DELETE'], dados: ['GET'] }

/** Os pedidos /v1/movel/…: não usam a sessão do Discord, cada conta tem os seus acessos. */
export async function routeMobile(req: Request, env: { MOVEL?: MobileNamespace; LIMITE?: RateLimit }): Promise<Response> {
  const m = ROUTE.exec(new URL(req.url).pathname)
  const kind = m?.[1] ?? m?.[3]
  const id = m?.[2] ?? m?.[4]
  if (!kind || !id || !env.MOVEL || !METHODS[kind].includes(req.method)) return fail(404, 'nao-existe')
  if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('cf-connecting-ip') ?? '' })).success) return fail(429, 'cedo-demais')
  return env.MOVEL.get(env.MOVEL.idFromName(`${kind === 'ligar' ? 'ligar' : 'conta'}:${id}`)).fetch(req)
}
