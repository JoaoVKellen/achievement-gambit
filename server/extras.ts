/**
 * Conjuntos que só abrem com código e reações entre amigos (0.30).
 *
 * Os conjuntos fechados (nome, cores e imagens) só existem aqui: o repositório e o instalador são públicos.
 * Dos códigos guarda-se só o sha256; o texto só se vê uma vez, quando o dono os cria. O que se abre fica ligado
 * ao ID do Discord. Dono é quem tem o ID em DONO (variável do Worker, vinda dos segredos do GitHub).
 *
 * Usa Durable Objects e não o KV: um código de uma só pessoa não pode ser usado por duas ao mesmo tempo.
 * Um objeto guarda os conjuntos e os códigos ("conjuntos"); cada pessoa tem o seu para as reações ("reacoes:<id>").
 * Só o Worker fala com eles, depois de confirmar com o Discord quem é (EU, com o ID e o nome).
 *
 *   GET    /v1/conjuntos                lista: nome, amostra minúscula e se já o abri
 *   GET    /v1/conjunto?chave=&dono=    o conjunto e as imagens: é meu, ou é do amigo cujo perfil estou a ver
 *   POST   /v1/codigo                   usa um código (de um conjunto ou de uma cena do cartão)
 *   GET    /v1/cenas/chave              a chave pública com que se cifram as cenas (sem sessão)
 *   GET    /v1/cenas?dono=              as cenas do cartão que já abri, ou as do amigo cujo cartão estou a ver
 *   GET    /v1/cena?chave=&parte=&dono= um ficheiro da cena: é minha, ou é do amigo cujo cartão estou a ver
 *   GET    /v1/abertos                o que abri com código e não é tema nem cena: os pets
 *   PUT    /v1/reacao?para=&tipo=       manda uma reação a um amigo
 *   GET    /v1/reacoes                  leva as que me mandaram (e apaga-as)
 *   GET    /v1/dono                     painel: conjuntos e códigos
 *   PUT    /v1/dono/conjunto            carrega ou troca um conjunto; se o ficheiro trouxer um código escolhido, cria-o
 *   POST   /v1/dono/codigo              cria um código
 *   DELETE /v1/dono/codigo?id=          cancela-o e tira o conjunto a quem o abriu com ele
 *
 * As cenas do cartão (0.34) trazem vídeo e não cabem no cofre. A lista delas, com o sha256 do código, e os vídeos estão
 * no repositório cifrados (server/cenas, cifra.ts) e só este servidor tem a chave. Vão ao lado do Worker (FICHEIROS), e
 * um pedido de fora a /v1/cenas/… passa sempre por aqui e dá 404. Uma cena marcada com "dono" só o dono a abre.
 */
import { sha256Hex } from '../src/shared/mobile/crypto'
import { cleanSecretSet, SECRET_ART, type SecretArtKind, type SecretSet } from '../src/shared/cosmetics'
import { REACTION_KINDS, type ReactionKind } from '../src/shared/reactions'
import { KEY_FILE, newSceneKeys, openScene, sceneFileKey, sealedName, type SceneKeys } from './cifra'
import { itemName } from '../src/shared/pet/unlocks'
import { canGive, ITEM_CODES } from './itens'
import type { MobileNamespace, ObjectStorage } from './mobile'

export const REACTION_TTL_MS = 7 * 86_400_000
export const MAX_REACTIONS_HOUR = 10
export const MAX_TRIES = 5
const HOUR = 3_600_000
/** reações por mostrar de uma pessoa; as mais antigas saem primeiro */
const MAX_WAITING = 100
const MAX_SETS = 40
const MAX_CODES = 500
export const MAX_CODE_PEOPLE = 1000
/** um valor do Durable Object leva 2 MB */
const MAX_ART_CHARS = 1_900_000
const MAX_BLUR_CHARS = 4_000
export const MAX_PACKAGE_CHARS = 8_000_000
/** sem letras nem números que se confundem (0 e O, 1, I e L) */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const CODE_LENGTH = 12
/** um código escolhido pelo dono é mais fácil de adivinhar; muito curto não serve */
const MIN_CHOSEN = 5

/** quem pede, posto pelo Worker (o nome vai codificado: um cabeçalho só leva ASCII) */
const USER_HEADER = 'x-ourox-eu'
const NAME_HEADER = 'x-ourox-nome'

interface StoredSet { set: SecretSet; blur: string | null; art: SecretArtKind[]; /** pessoas ao todo; null = sem limite */ max: number | null; people: string[] }
interface StoredCode { id: string; hash: string; set: string; max: number; people: string[]; cancelled: boolean; at: number }
interface Vault { sets: StoredSet[]; codes: StoredCode[] }
/** uma cena do cartão, como vem em cenas.json. tema: em vez de uma cena, é um tema da app, que só se entrega a quem o abriu e nunca se mostra a mais ninguém */
interface SceneFile { key: string; name: string; hash: string; dono: boolean; tema?: boolean; partes: Record<string, string> }
/** onde estão os ficheiros que só o Worker lê */
export interface PrivateFiles { fetch(req: Request): Promise<Response> }
interface Tries { n: number; until: number }
interface StoredReaction { from: string; name: string; kind: ReactionKind; at: number }
interface Box { waiting: StoredReaction[]; sent: Record<string, number[]> }

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
const fail = (status: number, erro: string): Response => json(status, { erro })
const parse = (raw: string): Record<string, unknown> => {
  try {
    const v = JSON.parse(raw) as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
const imageUrl = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.length <= max && /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(v) ? v : null
/** maiúsculas e sem traços nem espaços: o código escreve-se como der mais jeito */
const plainCode = (v: unknown): string => (typeof v === 'string' ? v.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 40) : '')

function newCode(): string {
  let out = ''
  while (out.length < CODE_LENGTH) {
    // só os valores abaixo do maior múltiplo, para nenhuma letra sair mais vezes
    for (const b of crypto.getRandomValues(new Uint8Array(CODE_LENGTH))) if (b < 256 - (256 % ALPHABET.length) && out.length < CODE_LENGTH) out += ALPHABET[b % ALPHABET.length]
  }
  return out
}

export class ExtrasStore {
  private readonly storage: ObjectStorage
  private keys: Promise<SceneKeys> | null = null
  constructor(state: { storage: ObjectStorage }, _env?: unknown, private readonly now: () => number = Date.now) {
    this.storage = state.storage
  }

  /** só o objeto das reações marca alarme */
  async alarm(): Promise<void> {
    const box = await this.storage.get<Box>('reacoes')
    if (box) await this.saveBox(box)
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url)
    const me = req.headers.get(USER_HEADER) ?? ''
    const q = (k: string): string => url.searchParams.get(k) ?? ''
    const body = req.method === 'PUT' || req.method === 'POST' ? parse(await req.text()) : {}
    switch (`${req.method} ${url.pathname}`) {
      case 'PUT /v1/reacao': return this.react(me, decodeURIComponent(req.headers.get(NAME_HEADER) ?? ''), q('tipo') as ReactionKind)
      case 'GET /v1/reacoes': return this.takeReactions()
      case 'POST /v1/codigo': return this.useCode(me, plainCode(body.codigo), (body.cenas ?? []) as SceneFile[])
      case 'GET /v1/cenas': return json(200, { cenas: Object.entries(await this.scenes()).flatMap(([k, people]) => (people.includes(me) ? [k] : [])) })
      case 'GET /v1/abertos': return json(200, { abertos: Object.entries(await this.items()).flatMap(([k, people]) => (people.includes(me) ? [k] : [])) })
      case 'GET /v1/cenas/chave': return json(200, { chave: (await this.sceneKeys()).publica })
      // só o Worker pede isto: de fora, o endereço não existe
      case 'POST /interno/cenas': return json(200, { chave: await sceneFileKey(await this.sceneKeys(), String(body.uma)) })
      case 'PUT /v1/dono/conjunto': return this.putSet(body)
      case 'POST /v1/dono/codigo': return this.createCode(body)
    }
    const v = await this.vault()
    switch (`${req.method} ${url.pathname}`) {
      case 'GET /v1/conjuntos':
        return json(200, { conjuntos: v.sets.map((s) => ({ key: s.set.key, name: s.set.name, blur: s.blur, open: s.people.includes(me) })) })
      case 'GET /v1/conjunto': {
        const s = v.sets.find((x) => x.set.key === q('chave'))
        if (!s || !s.people.includes(q('dono') || me)) return fail(404, 'nao-existe')
        const art = await Promise.all(s.art.map(async (k) => [k, await this.storage.get<string>(`arte:${s.set.key}:${k}`)] as const))
        return json(200, { set: s.set, art: Object.fromEntries(art.filter(([, x]) => x)) })
      }
      case 'GET /v1/dono':
        return json(200, {
          sets: v.sets.map((s) => ({ key: s.set.key, name: s.set.name, max: s.max, people: s.people.length })),
          codes: v.codes.map((c) => ({ id: c.id, set: c.set, max: c.max, used: c.people.length, cancelled: c.cancelled, createdAt: c.at }))
        })
      case 'DELETE /v1/dono/codigo': {
        const c = v.codes.find((x) => x.id === q('id'))
        if (!c) return fail(404, 'nao-existe')
        c.cancelled = true
        const s = v.sets.find((x) => x.set.key === c.set)
        if (s) s.people = s.people.filter((p) => !c.people.includes(p))
        const items = await this.items()
        if (items[c.set]) await this.storage.put('abertos', { ...items, [c.set]: items[c.set].filter((p) => !c.people.includes(p)) })
        c.people = []
        await this.storage.put('cofre', v)
        return json(200, { ok: true })
      }
    }
    return fail(404, 'nao-existe')
  }

  private async vault(): Promise<Vault> {
    return (await this.storage.get<Vault>('cofre')) ?? { sets: [], codes: [] }
  }

  /** o par de chaves das cenas, criado da primeira vez; se se perdesse, era preciso cifrar tudo outra vez */
  private sceneKeys(): Promise<SceneKeys> {
    return (this.keys ??= (async () => {
      const kept = await this.storage.get<SceneKeys>('chave-cenas')
      if (kept) return kept
      const made = await newSceneKeys()
      await this.storage.put('chave-cenas', made)
      return made
    })().catch((e: unknown) => {
      this.keys = null
      throw e
    }))
  }

  /** quem abriu cada cena do cartão */
  private async scenes(): Promise<Record<string, string[]>> {
    return (await this.storage.get<Record<string, string[]>>('cenas')) ?? {}
  }

  /** quem abriu cada pet com um código */
  private async items(): Promise<Record<string, string[]>> {
    return (await this.storage.get<Record<string, string[]>>('abertos')) ?? {}
  }

  private async openItem(item: string, me: string): Promise<void> {
    const all = await this.items()
    if (!all[item]?.includes(me)) await this.storage.put('abertos', { ...all, [item]: [...(all[item] ?? []), me] })
  }

  /** `scenes`: as cenas que esta pessoa pode abrir, postas pelo Worker */
  private async useCode(me: string, code: string, scenes: SceneFile[]): Promise<Response> {
    const hash = await sha256Hex(code)
    const now = this.now()
    const key = `tentativas:${me}`
    let tries = (await this.storage.get<Tries>(key)) ?? { n: 0, until: 0 }
    if (tries.until <= now) tries = { n: 0, until: 0 }
    if (tries.n >= MAX_TRIES) return fail(429, 'espera')
    const scene = scenes.find((x) => x.hash === hash)
    if (scene) {
      const open = await this.scenes()
      if (!open[scene.key]?.includes(me)) {
        await this.storage.put('cenas', { ...open, [scene.key]: [...(open[scene.key] ?? []), me] })
        await this.storage.delete(key)
      }
      return json(200, { key: scene.key, name: scene.name, [scene.tema ? 'tema' : 'cena']: true })
    }
    const fixed = ITEM_CODES.find((x) => x.hash === hash)
    if (fixed) {
      if (!(await this.items())[fixed.item]?.includes(me)) {
        await this.openItem(fixed.item, me)
        await this.storage.delete(key)
      }
      return json(200, { key: fixed.item, name: itemName(fixed.item), item: true })
    }
    const v = await this.vault()
    const c = v.codes.find((x) => x.hash === hash && !x.cancelled)
    if (c && canGive(c.set)) {
      if (!c.people.includes(me)) {
        if (c.people.length >= c.max) return fail(410, 'gasto')
        c.people.push(me)
        await this.storage.put('cofre', v)
        await this.openItem(c.set, me)
        await this.storage.delete(key)
      }
      return json(200, { key: c.set, name: itemName(c.set), item: true })
    }
    const s = c && v.sets.find((x) => x.set.key === c.set)
    if (!c || !s) {
      await this.storage.put(key, { n: tries.n + 1, until: now + HOUR } satisfies Tries)
      return fail(404, 'invalido')
    }
    // quem já o abriu não gasta outro lugar
    if (!s.people.includes(me)) {
      if (c.people.length >= c.max || (s.max !== null && s.people.length >= s.max)) return fail(410, 'gasto')
      c.people.push(me)
      s.people.push(me)
      await this.storage.put('cofre', v)
      // repetir um código já usado não devolve as tentativas: dava para adivinhar sem limite
      await this.storage.delete(key)
    }
    return json(200, { key: s.set.key, name: s.set.name })
  }

  private async putSet(body: Record<string, unknown>): Promise<Response> {
    const set = cleanSecretSet(body.set)
    const given = body.art && typeof body.art === 'object' ? (body.art as Record<string, unknown>) : {}
    const art = SECRET_ART.flatMap((k) => (given[k] === undefined ? [] : [[k, imageUrl(given[k], MAX_ART_CHARS)] as const]))
    const max = body.max === undefined || body.max === null ? null : body.max
    if (!set || art.length === 0 || art.some(([, x]) => !x)) return fail(400, 'conjunto')
    if (max !== null && (!Number.isInteger(max) || (max as number) < 1 || (max as number) > MAX_CODE_PEOPLE)) return fail(400, 'conjunto')
    const code = body.codigo === undefined ? null : plainCode(body.codigo)
    if (code !== null && code.length < MIN_CHOSEN) return fail(400, 'codigo')
    const v = await this.vault()
    const before = v.sets.find((x) => x.set.key === set.key)
    if (!before && v.sets.length >= MAX_SETS) return fail(409, 'cheio')
    if (code !== null) {
      const hash = await sha256Hex(code)
      const same = v.codes.find((x) => x.hash === hash && !x.cancelled)
      if (same && same.set !== set.key) return fail(409, 'codigo-usado')
      // carregar o mesmo ficheiro outra vez não cria outro código; se foi cancelado, volta a servir
      if (!same) {
        v.codes = v.codes.filter((x) => x.hash !== hash)
        if (!this.addCode(v, hash, set.key, (max as number | null) ?? 1)) return fail(409, 'cheio')
      } else if (max !== null) same.max = max as number
    }
    const next: StoredSet = { set, blur: imageUrl(body.blur, MAX_BLUR_CHARS), art: art.map(([k]) => k), max: max as number | null, people: before?.people ?? [] }
    for (const [k, x] of art) await this.storage.put(`arte:${set.key}:${k}`, x)
    for (const k of before?.art ?? []) if (!next.art.includes(k)) await this.storage.delete(`arte:${set.key}:${k}`)
    v.sets = before ? v.sets.map((x) => (x === before ? next : x)) : [...v.sets, next]
    await this.storage.put('cofre', v)
    return json(200, { ok: true })
  }

  /** junta um código ao cofre, sem o gravar; false se não houver lugar */
  private addCode(v: Vault, hash: string, set: string, max: number): boolean {
    if (v.codes.length >= MAX_CODES) {
      // os cancelados mais antigos dão lugar aos novos
      const old = v.codes.find((x) => x.cancelled)
      if (!old) return false
      v.codes = v.codes.filter((x) => x !== old)
    }
    v.codes.push({ id: hash.slice(0, 16), hash, set, max, people: [], cancelled: false, at: this.now() })
    return true
  }

  private async createCode(body: Record<string, unknown>): Promise<Response> {
    const code = newCode()
    const hash = await sha256Hex(code)
    const v = await this.vault()
    const s = v.sets.find((x) => x.set.key === body.conjunto)
    const max = body.max, item = canGive(body.conjunto) ? body.conjunto : null
    if ((!s && !item) || !Number.isInteger(max) || (max as number) < 1 || (max as number) > MAX_CODE_PEOPLE) return fail(400, 'codigo')
    if (!this.addCode(v, hash, s?.set.key ?? (item as string), Math.min(max as number, s?.max ?? MAX_CODE_PEOPLE))) return fail(409, 'cheio')
    await this.storage.put('cofre', v)
    return json(200, { codigo: code.replace(/(.{4})(?=.)/g, '$1-') })
  }

  private async box(): Promise<Box> {
    return (await this.storage.get<Box>('reacoes')) ?? { waiting: [], sent: {} }
  }

  /** guarda só o que ainda conta: reações com menos de 7 dias e envios da última hora */
  private async saveBox(box: Box): Promise<void> {
    const now = this.now()
    const waiting = box.waiting.filter((r) => r.at + REACTION_TTL_MS > now).slice(-MAX_WAITING)
    const sent = Object.fromEntries(Object.entries(box.sent).map(([k, list]) => [k, list.filter((t) => t + HOUR > now)] as const).filter(([, l]) => l.length > 0))
    const ends = [...waiting.map((r) => r.at + REACTION_TTL_MS), ...Object.values(sent).map((l) => l[l.length - 1] + HOUR)]
    if (ends.length === 0) {
      await this.storage.deleteAll()
      return
    }
    await this.storage.put('reacoes', { waiting, sent } satisfies Box)
    await this.storage.setAlarm(Math.min(...ends))
  }

  private async react(me: string, name: string, kind: ReactionKind): Promise<Response> {
    if (!REACTION_KINDS.includes(kind)) return fail(400, 'tipo')
    const now = this.now()
    const box = await this.box()
    const mine = (box.sent[me] ?? []).filter((t) => t + HOUR > now)
    if (mine.length >= MAX_REACTIONS_HOUR) return fail(429, 'limite')
    box.sent[me] = [...mine, now]
    box.waiting.push({ from: me, name, kind, at: now })
    await this.saveBox(box)
    return json(200, { ok: true })
  }

  private async takeReactions(): Promise<Response> {
    const box = await this.box()
    const list = box.waiting.filter((r) => r.at + REACTION_TTL_MS > this.now())
    if (box.waiting.length > 0) await this.saveBox({ ...box, waiting: [] })
    return json(200, { reacoes: list })
  }
}

const PATHS: Record<string, string[]> = {
  '/v1/conjuntos': ['GET'], '/v1/conjunto': ['GET'], '/v1/codigo': ['POST'], '/v1/cenas': ['GET'], '/v1/cena': ['GET'], '/v1/abertos': ['GET'], '/v1/reacao': ['PUT'], '/v1/reacoes': ['GET'],
  '/v1/dono': ['GET'], '/v1/dono/conjunto': ['PUT'], '/v1/dono/codigo': ['POST', 'DELETE']
}

const FILE_TYPES: Record<string, string> = { webm: 'video/webm', webp: 'image/webp' }
const STORE = 'conjuntos'
interface ExtrasEnv { EXTRAS?: MobileNamespace; DONO?: string; FICHEIROS?: PrivateFiles }
/** a chave de cada conjunto de ficheiros, para não a pedir em cada vídeo */
const fileKeys = new Map<string, string>()

/** O servidor não conseguiu ler os seus ficheiros agora: não é o mesmo que não os ter. */
class Unread extends Error {}

/** Um ficheiro das cenas, já aberto; null se não estiver cá ou se não foi cifrado para este servidor. */
async function privateFile(env: ExtrasEnv, name: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const { EXTRAS, FICHEIROS } = env
  if (!EXTRAS || !FICHEIROS) return null
  const read = (n: string): Promise<Response> => FICHEIROS.fetch(new Request(`https://ficheiros/v1/cenas/${n}`))
  let uma: string, key: string | undefined, data: Uint8Array<ArrayBuffer>
  try {
    const [once, sealed] = await Promise.all([read(KEY_FILE), read(sealedName(name))])
    if (once.status === 404 || sealed.status === 404) return null
    if (!once.ok || !sealed.ok) throw new Error(`${once.status} ${sealed.status}`)
    uma = (await once.text()).trim()
    key = fileKeys.get(uma)
    if (!key) {
      const r = await EXTRAS.get(EXTRAS.idFromName(STORE)).fetch(new Request('https://ourox/interno/cenas', { method: 'POST', body: JSON.stringify({ uma }) }))
      if (!r.ok) throw new Error(String(r.status))
      key = ((await r.json()) as { chave: string }).chave
      fileKeys.set(uma, key)
    }
    data = new Uint8Array(await sealed.arrayBuffer())
  } catch (e) {
    throw new Unread(String(e))
  }
  // cifrado para outro servidor, ou trocado: aqui nunca abre
  return openScene(key, name, data).catch(() => null)
}
/** a lista das cenas; vazia se este servidor não as tiver */
async function sceneList(env: ExtrasEnv): Promise<SceneFile[]> {
  const raw = await privateFile(env, 'cenas.json')
  return raw ? (JSON.parse(new TextDecoder().decode(raw)) as SceneFile[]) : []
}

const orBusy = async <T extends Response | null>(work: Promise<T>): Promise<T | Response> => {
  try {
    return await work
  } catch (e) {
    if (e instanceof Unread) return fail(503, 'tenta-outra-vez')
    throw e
  }
}

/** A chave pública das cenas (serve para cifrar, não para abrir, por isso não pede sessão) e quantas cenas este servidor consegue abrir. */
export const routeSceneKey = (req: Request, env: ExtrasEnv): Promise<Response> => orBusy(sceneKey(req, env))
async function sceneKey(req: Request, env: ExtrasEnv): Promise<Response> {
  if (!env.EXTRAS) return fail(404, 'nao-existe')
  if (req.method !== 'GET') return fail(405, 'metodo')
  const r = await env.EXTRAS.get(env.EXTRAS.idFromName(STORE)).fetch(new Request('https://ourox/v1/cenas/chave'))
  // logo a seguir a publicar, o objeto ainda pode estar na versão antiga
  if (!r.ok) return fail(503, 'tenta-outra-vez')
  const { chave } = (await r.json()) as { chave: string }
  const whole = await Promise.all((await sceneList(env)).map(async (c) => (await Promise.all(Object.values(c.partes).map((f) => privateFile(env, f)))).every(Boolean)))
  return json(200, { chave, cenas: whole.filter(Boolean).length })
}

/** Os pedidos deste ficheiro, já com a sessão do Discord confirmada; null se o endereço não for daqui. */
export const routeExtras = (...a: Parameters<typeof extras>): Promise<Response | null> => orBusy(extras(...a))
async function extras(
  req: Request, env: ExtrasEnv, user: { id: string; name: string }, canRead: (owner: string, reader: string) => Promise<boolean>
): Promise<Response | null> {
  const url = new URL(req.url)
  const methods = PATHS[url.pathname]
  if (!methods) return null
  if (!env.EXTRAS) return fail(404, 'nao-existe')
  if (!methods.includes(req.method)) return fail(405, 'metodo')
  const isOwner = (id: string): boolean => !!env.DONO && id === env.DONO.trim()
  if (url.pathname.startsWith('/v1/dono') && !isOwner(user.id)) return fail(403, 'dono')
  if (Number(req.headers.get('content-length') ?? 0) > (url.pathname === '/v1/dono/conjunto' ? MAX_PACKAGE_CHARS : 1000)) return fail(413, 'grande-demais')
  let object = STORE
  if (url.pathname === '/v1/reacoes') object = `reacoes:${user.id}`
  if (url.pathname === '/v1/reacao') {
    const to = url.searchParams.get('para') ?? ''
    // só a quem me tem na lista de amigos
    if (!/^\d{5,25}$/.test(to) || to === user.id || !(await canRead(to, user.id))) return fail(403, 'nao-amigo')
    object = `reacoes:${to}`
  }
  if (url.pathname === '/v1/conjunto' || url.pathname.startsWith('/v1/cena')) {
    const owner = url.searchParams.get('dono')
    if (owner && !(await canRead(owner, user.id))) return fail(404, 'nao-existe')
  }
  let body = req.method === 'PUT' || req.method === 'POST' ? await req.text() : undefined
  if (body && body.length > MAX_PACKAGE_CHARS) return fail(413, 'grande-demais')
  const store = env.EXTRAS.get(env.EXTRAS.idFromName(object))
  const ask = (id: string, path = req.url): Promise<Response> =>
    store.fetch(new Request(path, { method: req.method, headers: { [USER_HEADER]: id, [NAME_HEADER]: encodeURIComponent(user.name) }, body }))
  // do pedido só segue o código: a lista das cenas é sempre a do servidor
  if (url.pathname === '/v1/codigo') {
    body = JSON.stringify({ codigo: parse(body ?? '').codigo, cenas: (await sceneList(env)).filter((c) => !c.dono || isOwner(user.id)) })
  }
  if (url.pathname !== '/v1/cena' && url.pathname !== '/v1/cenas') return ask(user.id)
  const list = await sceneList(env)
  const whose = url.searchParams.get('dono') || user.id
  const open = ((await (await ask(whose, `${url.origin}/v1/cenas`)).json()) as { cenas: string[] }).cenas
  const opened = list.filter((c) => open.includes(c.key) && (!c.dono || isOwner(whose)))
  const theirs = opened.filter((c) => !c.tema)
  // um tema só se entrega ao próprio: nem a um amigo que lhe veja o perfil
  const themes = whose === user.id ? opened.filter((c) => c.tema) : []
  if (url.pathname === '/v1/cenas') return json(200, { cenas: theirs.map((c) => ({ key: c.key, name: c.name })), ...(themes.length > 0 && { temas: themes.map((c) => c.key) }) })
  const parts = [...theirs, ...themes].find((c) => c.key === url.searchParams.get('chave'))?.partes ?? {}
  const part = url.searchParams.get('parte') ?? ''
  const file = Object.hasOwn(parts, part) ? await privateFile(env, parts[part]) : null
  if (!file) return fail(404, 'nao-existe')
  return new Response(file, { headers: { 'content-type': FILE_TYPES[parts[part].split('.').pop() ?? ''] ?? 'application/octet-stream', 'cache-control': 'no-store' } })
}
