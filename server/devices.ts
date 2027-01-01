/**
 * O mesmo Ourox no PC e na Steam Deck (/v1/aparelhos/…): cada aparelho deixa aqui o seu histórico, cifrado, e leva o dos outros.
 *
 * O servidor não consegue ler nada: a chave da conta só passa de um aparelho para o outro pelo código
 * (o mesmo /v1/movel/ligar do telemóvel). Dos acessos guarda só o sha256. Cada conta é um Durable Object.
 *
 *   PUT    /<conta>                    escreve os dados de quem pede; o primeiro pedido cria a conta
 *   GET    /<conta>                    aparelhos da conta e a versão dos dados de cada um
 *   GET    /<conta>/dados/<aparelho>   dados de um aparelho
 *   GET    /<conta>/ouvir              WebSocket: diz "novo" quando outro aparelho escreve, para a troca ser logo
 *   PUT    /<conta>/convite            guarda o acesso (sha256) de um aparelho novo, que o usa em 6 minutos
 *   PUT    /<conta>/ficheiro/<lugar>/<id>/<parte>-<total>   imagem do perfil ou som, cifrado, parte a parte e por ordem
 *   GET    /<conta>/ficheiro/<lugar>/<id>/<parte>-<total>
 *   DELETE /<conta>/aparelho/<id>      desliga um aparelho e apaga os dados dele
 */
import { sha256Hex } from '../src/shared/mobile/crypto'
import { PAIRING_MS } from '../src/shared/mobile/protocol'
import { MAX_DATA_BYTES, MAX_LINKED, MAX_PARTS, ME_HEADER } from '../src/shared/devices/protocol'
import type { MobileNamespace, ObjectStorage, RateLimit } from './mobile'

/** sem nenhum aparelho a pedir durante este tempo, a conta apaga-se (cada um continua com o que já juntou) */
export const LINK_TTL_MS = 90 * 86_400_000
/** folga para um código lido no último segundo */
export const INVITE_MS = PAIRING_MS + 60_000
/** a hora do último pedido só se escreve de 10 em 10 minutos */
const SEEN_EVERY_MS = 10 * 60_000

interface Member { id: string; hash: string; version: number; seen: number }
interface Account { usedAt: number; members: Member[]; invites: { hash: string; until: number }[]; files?: Record<string, StoredFile> }
/** got: partes que já chegaram; só se lê com todas */
interface StoredFile { id: string; total: number; got: number }

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
const fail = (status: number, erro: string): Response => json(status, { erro })

/** O pedaço dos WebSockets da Cloudflare que se usa. Ficam abertos com o objeto a dormir, por isso esperar não gasta nada. */
export interface ServerSocket { send(m: string): void; close(code?: number, why?: string): void }
export interface Sockets {
  acceptWebSocket(ws: ServerSocket, tags: string[]): void
  getWebSockets(tag?: string): ServerSocket[]
  setWebSocketAutoResponse?(pair: unknown): void
}

const hangUp = (ws: ServerSocket): void => {
  try { ws.close(1000) } catch { /* já estava fechado */ }
}

export class DeviceStore {
  private readonly storage: ObjectStorage
  private readonly sockets: Partial<Sockets>
  constructor(state: { storage: ObjectStorage } & Partial<Sockets>, _env?: unknown, private readonly now: () => number = Date.now) {
    this.storage = state.storage
    this.sockets = state
    const Pair = (globalThis as { WebSocketRequestResponsePair?: new (a: string, b: string) => unknown }).WebSocketRequestResponsePair
    if (Pair) state.setWebSocketAutoResponse?.(new Pair('ping', 'pong'))
  }

  /** nada do que os aparelhos dizem por aqui interessa: só ouvem */
  webSocketMessage(): void {}
  webSocketClose(ws: ServerSocket): void { hangUp(ws) }
  webSocketError(ws: ServerSocket): void { hangUp(ws) }

  /** Os dois lados de um WebSocket: um fica cá, o outro segue na resposta. */
  protected openPair(): { mine: ServerSocket; reply: Response } {
    const Pair = (globalThis as unknown as { WebSocketPair: new () => { 0: unknown; 1: ServerSocket } }).WebSocketPair
    const pair = new Pair()
    return { mine: pair[1], reply: new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit) }
  }

  private listeners(tag?: string): ServerSocket[] {
    return this.sockets.getWebSockets?.(tag) ?? []
  }

  async alarm(): Promise<void> {
    const acc = await this.storage.get<Account>('conta')
    const until = acc ? acc.usedAt + LINK_TTL_MS : 0
    if (until > this.now()) await this.storage.setAlarm(until)
    else await this.storage.deleteAll()
  }

  async fetch(req: Request): Promise<Response> {
    const [, , , , kind, target, file, part] = new URL(req.url).pathname.split('/')
    const token = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('authorization') ?? '')?.[1]
    const id = req.headers.get(ME_HEADER) ?? ''
    if (!token || !/^[0-9a-f]{16}$/.test(id)) return fail(403, 'acesso')
    const hash = await sha256Hex(token)
    if (Number(req.headers.get('content-length')) > MAX_DATA_BYTES) return fail(413, 'grande-demais')
    const body = req.method === 'PUT' ? await req.arrayBuffer() : null
    if (body && body.byteLength > MAX_DATA_BYTES) return fail(413, 'grande-demais')

    // lê-se a conta só depois do corpo, para dois pedidos seguidos não se atropelarem
    const now = this.now()
    let acc = await this.storage.get<Account>('conta')
    if (!acc) {
      if (req.method !== 'PUT' || kind) return fail(404, 'conta')
      acc = { usedAt: 0, members: [{ id, hash, version: 0, seen: 0 }], invites: [] }
    }
    acc.invites = acc.invites.filter((i) => i.until > now)
    let me = acc.members.find((m) => m.id === id && m.hash === hash)
    if (!me) {
      if (!acc.invites.some((i) => i.hash === hash)) return fail(403, 'acesso')
      // um aparelho que se volta a ligar fica com o lugar que tinha
      const before = acc.members.find((m) => m.id === id)
      if (!before && acc.members.length >= MAX_LINKED) return fail(409, 'cheio')
      acc.invites = acc.invites.filter((i) => i.hash !== hash)
      me = { id, hash, version: before?.version ?? 0, seen: 0 }
      acc.members = [...acc.members.filter((m) => m.id !== id), me]
    }
    const touched = now - me.seen >= SEEN_EVERY_MS
    if (touched) me.seen = acc.usedAt = now

    if (req.method === 'DELETE') {
      acc.members = acc.members.filter((m) => m.id !== target)
      await this.storage.delete(`dados:${target}`)
      this.listeners(target).forEach(hangUp)
      if (acc.members.length === 0) await this.storage.deleteAll()
      else await this.save(acc)
      return json(200, { ok: true })
    }
    if (kind === 'ouvir') {
      if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return fail(426, 'websocket')
      await this.save(acc)
      // um por aparelho: o de antes ficou de uma ligação que caiu
      this.listeners(id).forEach(hangUp)
      const { mine, reply } = this.openPair()
      this.sockets.acceptWebSocket?.(mine, [id])
      return reply
    }
    if (kind === 'convite') {
      const invite = new TextDecoder().decode(body as ArrayBuffer)
      if (!/^[0-9a-f]{64}$/.test(invite)) return fail(400, 'convite')
      if (acc.members.length >= MAX_LINKED) return fail(409, 'cheio')
      // um código de cada vez: o novo anula o anterior
      acc.invites = [{ hash: invite, until: now + INVITE_MS }]
      await this.save(acc)
      return json(200, { ok: true })
    }
    if (kind === 'ficheiro') {
      const [n, total] = part.split('-').map(Number)
      const stored = acc.files?.[target]
      if (!body) {
        if (touched) await this.save(acc)
        const data = stored?.id === file && stored.total === total && stored.got === total ? await this.storage.get<ArrayBuffer>(`ficheiro:${target}:${n}`) : undefined
        return data ? new Response(data, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } }) : fail(404, 'dados')
      }
      if (body.byteLength === 0 || total < 1 || total > MAX_PARTS || n >= total) return fail(400, 'dados')
      // a primeira parte começa de novo; as outras só entram a seguir à anterior do mesmo ficheiro
      if (n > 0 && (stored?.id !== file || stored.total !== total || stored.got !== n)) return fail(409, 'ordem')
      if (n === 0) for (let i = total; i < (stored?.total ?? 0); i++) await this.storage.delete(`ficheiro:${target}:${i}`)
      acc.files = { ...acc.files, [target]: { id: file, total, got: n + 1 } }
      await this.storage.put(`ficheiro:${target}:${n}`, body)
      await this.save(acc)
      return json(200, { ok: true })
    }
    if (body) {
      if (body.byteLength === 0) return fail(400, 'dados')
      me.version = Math.max(now, me.version + 1)
      me.seen = acc.usedAt = now
      await this.storage.put(`dados:${id}`, body)
      await this.save(acc)
      const own = new Set(this.listeners(id))
      for (const ws of this.listeners()) {
        if (own.has(ws)) continue
        try { ws.send('novo') } catch { /* caiu: esse aparelho pergunta na troca de 5 em 5 minutos */ }
      }
      return json(200, { versao: me.version })
    }
    if (touched) await this.save(acc)
    if (kind === 'dados') {
      const data = acc.members.some((m) => m.id === target) ? await this.storage.get<ArrayBuffer>(`dados:${target}`) : undefined
      return data ? new Response(data, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } }) : fail(404, 'dados')
    }
    return json(200, { aparelhos: acc.members.map((m) => ({ id: m.id, versao: m.version, visto: m.seen })), ficheiros: Object.fromEntries(Object.entries(acc.files ?? {}).filter(([, f]) => f.got === f.total).map(([k, f]) => [k, { id: f.id, partes: f.total }])) })
  }

  private async save(acc: Account): Promise<void> {
    await this.storage.put('conta', acc)
    await this.storage.setAlarm(acc.usedAt + LINK_TTL_MS)
  }
}

const ROUTE = /^\/v1\/aparelhos\/([0-9a-f]{32})(?:\/(?:(convite|ouvir)|(dados|aparelho)\/[0-9a-f]{16}|(ficheiro)\/(?:banner|avatar|fundo|placa|faixa|som|carta[1-6])\/[0-9a-f]{32}\/\d-\d))?$/
const METHODS: Record<string, string[]> = { conta: ['PUT', 'GET'], convite: ['PUT'], ouvir: ['GET'], dados: ['GET'], aparelho: ['DELETE'], ficheiro: ['PUT', 'GET'] }

/** Os pedidos /v1/aparelhos/…: não usam a sessão do Discord, cada aparelho tem o seu acesso. */
export async function routeDevices(req: Request, env: { APARELHOS?: MobileNamespace; LIMITE?: RateLimit }): Promise<Response> {
  const m = ROUTE.exec(new URL(req.url).pathname)
  if (!m || !env.APARELHOS || !METHODS[m[2] ?? m[3] ?? m[4] ?? 'conta'].includes(req.method)) return fail(404, 'nao-existe')
  if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('cf-connecting-ip') ?? '' })).success) return fail(429, 'cedo-demais')
  return env.APARELHOS.get(env.APARELHOS.idFromName(`aparelhos:${m[1]}`)).fetch(req)
}
