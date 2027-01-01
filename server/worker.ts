/**
 * Servidor de perfis do Ourox (Cloudflare Worker + KV).
 *
 * Cada pessoa guarda o seu perfil Ourox com a chave do ID do Discord. Para escrever, a app manda
 * o acesso do Discord e o servidor pergunta ao Discord quem é: ninguém escreve o perfil de outra pessoa.
 * Para ler, é preciso ter sessão do Discord e ser amigo do dono: junto com o perfil, a app do dono manda
 * a sua lista de amigos do Discord, cifrada com friendKey (o servidor não fica a saber os IDs), e o perfil
 * só vai para quem está nessa lista. Não guarda tokens: só o ID a que um acesso pertence, 10 min.
 *
 * Além do perfil curto (lista de amigos), cada pessoa guarda a página do perfil (0.16.2): personalização,
 * imagens pequenas e secções, para o amigo ver o perfil inteiro. Lê-se uma de cada vez (/v1/pagina?id=).
 *
 * As imagens que não cabem na página (GIF e WebP até 8 MB) guardam-se inteiras, uma por tipo, em
 * imagem:<id>:<tipo>:<versão>, com a versão atual em imagem-v:<id>:<tipo> (/v1/imagem e /v1/imagens). Só os amigos as leem.
 *
 * Perfis, listas de amigos, páginas e versões das imagens ficam em profiles.ts, para uma mudança se ver logo.
 *
 * Trocas de pets (0.19): cada pessoa guarda as suas propostas (trocas:<id>) e as suas respostas
 * (respostas:<id>). Cada chave só tem um dono a escrever; quem pergunta (/v1/trocas?ids=) recebe só
 * as propostas e as respostas que lhe dizem respeito. Aceitar só passa se a proposta ainda existir.
 *
 * Os conjuntos que só abrem com código e as reações entre amigos (0.30) estão em extras.ts.
 *
 * O Ourox no telemóvel (/v1/movel/…) está em mobile.ts; a app dele (src/movel) sai em / como ficheiros estáticos.
 */
import { cleanFriendPage, FRIEND_PAGE_LIMITS, isImageVersion, maxImageBytes, PAGE_IMAGES } from '../src/shared/friendPage'
import { routeMobile, type MobileNamespace, type RateLimit } from './mobile'
import { routeDevices } from './devices'
import { routeExtras, routeSceneKey, type PrivateFiles } from './extras'
import { profileStorage, type ProfileStorage } from './profiles'
import { cardImagesOf } from '../src/shared/cardFree'
import { cleanLook, plateImageOf, type ShortLook } from '../src/shared/profileCustom'
import { sniffImage } from '../src/shared/imageType'
import { cleanAck, cleanAnswer, cleanProposal, TRADE_LIMITS, type TradeAck, type TradeAnswer, type TradeProposal, type TradePull } from '../src/shared/petTrade'

/** O pedaço do KV da Cloudflare que o servidor usa. */
export interface Kv {
  get(key: string): Promise<string | null>
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>
  put(key: string, value: string | ArrayBuffer, opts?: { expirationTtl?: number }): Promise<void>
  delete(key: string): Promise<void>
  list?(opts: { prefix: string; cursor?: string; limit?: number }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>
}

export interface Env {
  PERFIS: Kv
  /** perfis, páginas e listas de amigos, sem a espera do KV (profiles.ts) */
  PERFIS_JA?: MobileNamespace
  /** Ourox no telemóvel (mobile.ts) */
  MOVEL?: MobileNamespace
  /** o mesmo Ourox no PC e na Steam Deck (devices.ts) */
  APARELHOS?: MobileNamespace
  LIMITE?: RateLimit
  /** conjuntos com código e reações (extras.ts) */
  EXTRAS?: MobileNamespace
  /** os ficheiros das cenas do cartão, que só o Worker lê (extras.ts) */
  FICHEIROS?: PrivateFiles
  /** ID do Discord de quem cria os códigos */
  DONO?: string
}

export interface DiscordUser {
  id: string
  name: string
  avatarUrl: string | null
}

export interface SharedProfile {
  discordId: string
  discordName: string
  discordAvatarUrl: string | null
  level: number
  title: string | null
  titleEffect: string | null
  stats: { games: number; hours: number; achievements: number; legendary: number }
  favorite: { name: string; steamAppId: number | null; hours: number; pct: number } | null
  showcase: { name: string; gameName: string; iconUrl: string | null; rarityPct: number | null }[]
  playing: { name: string; since: number } | null
  pet: SharedPetCard | null
  /** o que se vê na lista de amigos; null nas versões até à 0.29 */
  look: ShortLook | null
  updatedAt: number
  /** quando a página mudou pela última vez (só ao ler): quem a tem guardada sabe se ainda serve */
  pageAt?: number | null
}

export interface SharedPetCard {
  speciesId: string
  nickname: string | null
  level: number
  phase: 'cria' | 'jovem' | 'adulto' | 'lenda'
  genes: { hp: number; atk: number; def: number; spd: number }
  rare: boolean
  /** golpes que leva para a luta (1 a 4) */
  moves?: string[]
}

const PET_PHASES = ['cria', 'jovem', 'adulto', 'lenda'] as const
const PET_MOVES = ['basico', 'forte', 'rapido', 'cobertura', 'defesa', 'apoio'] as const

/** Cartão do pet: só formatos conhecidos, números limitados. */
export function cleanPet(raw: unknown): SharedPetCard | null {
  if (!raw || typeof raw !== 'object') return null
  const p = raw as Record<string, unknown>
  if (typeof p.speciesId !== 'string' || !/^[a-z]{2,20}$/.test(p.speciesId)) return null
  const phase = PET_PHASES.find((x) => x === p.phase)
  if (!phase) return null
  const g = (p.genes ?? {}) as Record<string, unknown>
  const gene = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(31, Math.floor(v))) : 0)
  const level = typeof p.level === 'number' && Number.isFinite(p.level) ? Math.max(1, Math.min(50, Math.floor(p.level))) : 1
  const moves = Array.isArray(p.moves) ? PET_MOVES.filter((k) => (p.moves as unknown[]).includes(k)).slice(0, 4) : []
  return {
    speciesId: p.speciesId, nickname: str(p.nickname, 16), level, phase, genes: { hp: gene(g.hp), atk: gene(g.atk), def: gene(g.def), spd: gene(g.spd) }, rare: p.rare === true,
    ...(moves.length > 0 ? { moves: [...moves] } : {})
  }
}

/**
 * Onde perguntar quem é o dono de um acesso. O acesso do Social SDK traz os âmbitos openid e
 * sdk.social_layer; conforme o que o Discord aceitar, um destes três responde com o ID.
 */
const WHO_URLS = ['https://discord.com/api/v10/users/@me', 'https://discord.com/api/v10/oauth2/@me', 'https://discord.com/api/oauth2/userinfo']
/** cabe o perfil e a lista de amigos inteira (o Discord deixa ter até 1000) */
const MAX_BODY = 64 * 1024
const MAX_IDS = 100
const MAX_FRIENDS = 1000
const TOKEN_TTL = 600
/** escritas do mesmo perfil, da mesma página e da mesma imagem: no mínimo 5 s entre elas (a app espera 10 s) */
const MIN_WRITE_GAP_MS = 5_000
/** propostas e respostas esquecidas apagam-se sozinhas ao fim de 30 dias */
const TRADE_TTL = 30 * 86400
/** escritas das trocas e das respostas de cada pessoa: no mínimo 3 s entre elas (o KV conta as escritas) */
const MIN_TRADE_GAP_MS = 3_000

interface StoredProposals {
  deNome: string
  propostas: TradeProposal[]
  /** respostas dos amigos que já li: eles podem tirá-las do servidor */
  lidas?: TradeAck[]
  at?: number
}
interface StoredAnswers {
  respostas: TradeAnswer[]
  at?: number
}

type Fetch = (url: string, init?: { headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

export interface Deps {
  fetch: Fetch
  now(): number
}

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * A marca de "readerId é amigo de ownerId" guardada no servidor, em vez do ID do amigo.
 * A app calcula a mesma coisa em src/main/discord/profileServer.ts (friendKeys).
 */
export async function friendKey(ownerId: string, readerId: string): Promise<string> {
  return (await sha256(`gambit-amigo:${ownerId}:${readerId}`)).slice(0, 32)
}

const isFriendKey = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{32}$/.test(s)

/** a lista de amigos que veio com o perfil, já limpa e ordenada; null se a app não a mandou (versão antiga) */
export function cleanFriends(body: unknown): string[] | null {
  if (!body || typeof body !== 'object') return null
  const list = (body as Record<string, unknown>).amigos
  if (!Array.isArray(list)) return null
  return [...new Set(list.filter(isFriendKey))].sort().slice(0, MAX_FRIENDS)
}

const isId = (s: unknown): s is string => typeof s === 'string' && /^\d{5,25}$/.test(s)
const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const num = (v: unknown, max = 1e9): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, 0), max) : 0)
const httpsUrl = (v: unknown): string | null => {
  const s = str(v, 500)
  return s && /^https:\/\/[^\s"'<>]+$/.test(s) ? s : null
}

/** Quem é o dono do acesso do Discord (guardado 10 min pelo hash do acesso). */
async function whoIs(req: Request, env: Env, deps: Deps): Promise<DiscordUser | null> {
  const auth = req.headers.get('authorization') ?? ''
  const m = /^Bearer ([A-Za-z0-9._~+/=-]{10,400})$/.exec(auth)
  if (!m) return null
  const key = `tok:${await sha256(m[1])}`
  const cached = await env.PERFIS.get(key)
  if (cached) return JSON.parse(cached) as DiscordUser
  let me: { id?: unknown; username?: unknown; global_name?: unknown; avatar?: unknown } | null = null
  for (const url of WHO_URLS) {
    const r = await deps.fetch(url, { headers: { authorization: `Bearer ${m[1]}` } })
    if (r.status === 401) return null
    if (!r.ok) continue
    const body = (await r.json()) as Record<string, unknown>
    // /users/@me: o utilizador; /oauth2/@me: { user }; userinfo (OpenID): { sub, preferred_username, picture }
    const u = (body.user ?? body) as Record<string, unknown>
    const id = u.id ?? u.sub
    if (isId(id)) {
      me = { id, username: u.username ?? u.preferred_username, global_name: u.global_name ?? u.nickname, avatar: u.avatar }
      break
    }
  }
  if (!me || !isId(me.id)) return null
  const avatar = typeof me.avatar === 'string' && /^(a_)?[0-9a-f]{32}$/.test(me.avatar) ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=128` : null
  const user: DiscordUser = { id: me.id, name: str(me.global_name, 64) ?? str(me.username, 64) ?? 'Discord', avatarUrl: avatar }
  await env.PERFIS.put(key, JSON.stringify(user), { expirationTtl: TOKEN_TTL })
  return user
}

/** Só os campos conhecidos, com tamanhos limitados: o resto do corpo é ignorado. */
export function cleanProfile(body: unknown, user: DiscordUser, now: number): SharedProfile | null {
  if (!body || typeof body !== 'object') return null
  const b = body as Record<string, unknown>
  const st = (b.stats ?? {}) as Record<string, unknown>
  const fav = b.favorite as Record<string, unknown> | null | undefined
  const play = b.playing as Record<string, unknown> | null | undefined
  const showcase = Array.isArray(b.showcase) ? b.showcase.slice(0, 6) : []
  return {
    discordId: user.id,
    discordName: user.name,
    discordAvatarUrl: user.avatarUrl,
    level: Math.floor(num(b.level, 1000)),
    title: str(b.title, 40),
    titleEffect: str(b.titleEffect, 20),
    stats: { games: num(st.games), hours: num(st.hours), achievements: num(st.achievements), legendary: num(st.legendary) },
    favorite: fav && str(fav.name, 120)
      ? { name: str(fav.name, 120) as string, steamAppId: typeof fav.steamAppId === 'number' && Number.isInteger(fav.steamAppId) ? fav.steamAppId : null, hours: num(fav.hours), pct: num(fav.pct, 100) }
      : null,
    showcase: showcase
      .map((a) => (a && typeof a === 'object' ? (a as Record<string, unknown>) : {}))
      .filter((a) => str(a.name, 120))
      .map((a) => ({ name: str(a.name, 120) as string, gameName: str(a.gameName, 120) ?? '', iconUrl: httpsUrl(a.iconUrl), rarityPct: typeof a.rarityPct === 'number' ? num(a.rarityPct, 100) : null })),
    playing: play && str(play.name, 120) ? { name: str(play.name, 120) as string, since: num(play.since, 1e13) } : null,
    pet: cleanPet(b.pet),
    look: cleanLook(b.look),
    updatedAt: now
  }
}

const imageKey = (id: string, kind: string, v: string): string => `imagem:${id}:${kind}:${v}`
/** onde ficavam até à 0.30, sem a versão no nome */
const oldImageKey = (id: string, kind: string): string => `imagem:${id}:${kind}`
const imageVersionKey = (id: string, kind: string): string => `imagem-v:${id}:${kind}`

interface StoredImage { v: string; at: number; /** guardada na chave com a versão */ own?: boolean }
async function storedImage(store: ProfileStorage, id: string, kind: string): Promise<StoredImage | null> {
  const raw = await store.read(imageVersionKey(id, kind))
  return raw ? (JSON.parse(raw) as StoredImage) : null
}
const keyOf = (id: string, kind: string, im: StoredImage): string => (im.own ? imageKey(id, kind, im.v) : oldImageKey(id, kind))

/** apaga as imagens inteiras que o perfil já não usa */
async function dropImages(env: Env, store: ProfileStorage, id: string, keep: Partial<Record<string, string>>): Promise<void> {
  for (const kind of PAGE_IMAGES) {
    const im = keep[kind] ? null : await storedImage(store, id, kind)
    if (!im) continue
    await env.PERFIS.delete(keyOf(id, kind, im))
    await store.write({ [imageVersionKey(id, kind)]: null })
  }
}

/** só quem está na lista de amigos do dono (o próprio também vê o que é seu) */
async function canRead(store: ProfileStorage, ownerId: string, readerId: string): Promise<boolean> {
  if (ownerId === readerId) return true
  return inList(await store.read(`amigos:${ownerId}`), ownerId, readerId)
}
async function inList(friends: string | null, ownerId: string, readerId: string): Promise<boolean> {
  const list = friends ? (JSON.parse(friends) as unknown) : null
  return Array.isArray(list) && list.includes(await friendKey(ownerId, readerId))
}

export async function handle(req: Request, env: Env, deps: Deps): Promise<Response> {
  const url = new URL(req.url)
  if (url.pathname === '/' || url.pathname === '/v1/estado') return json(200, { ok: true, servico: 'ourox' })
  if (!url.pathname.startsWith('/v1/')) return json(404, { erro: 'nao-existe' })
  if (url.pathname.startsWith('/v1/movel/')) return routeMobile(req, env)
  if (url.pathname.startsWith('/v1/aparelhos/')) return routeDevices(req, env)
  if (url.pathname === '/v1/cenas/chave') return routeSceneKey(req, env)
  const user = await whoIs(req, env, deps)
  if (!user) return json(401, { erro: 'sem-sessao' })

  const store = profileStorage(env)
  const extra = await routeExtras(req, env, user, (owner, reader) => canRead(store, owner, reader))
  if (extra) return extra

  if (url.pathname === '/v1/perfil') {
    const key = `perfil:${user.id}`
    if (req.method === 'DELETE') {
      await store.write({ [key]: null, [`amigos:${user.id}`]: null, [`pagina:${user.id}`]: null, [`pagina-em:${user.id}`]: null })
      await dropImages(env, store, user.id, {})
      return json(200, { ok: true })
    }
    if (req.method === 'PUT') {
      const text = await req.text()
      if (text.length > MAX_BODY) return json(413, { erro: 'grande-demais' })
      let body: unknown
      try {
        body = JSON.parse(text)
      } catch {
        return json(400, { erro: 'json' })
      }
      const prev = await store.read(key)
      if (prev && deps.now() - (JSON.parse(prev) as SharedProfile).updatedAt < MIN_WRITE_GAP_MS) return json(429, { erro: 'cedo-demais' })
      const profile = cleanProfile(body, user, deps.now())
      if (!profile) return json(400, { erro: 'perfil' })
      const next: Record<string, string> = { [key]: JSON.stringify(profile) }
      // a lista de amigos só se escreve quando muda (as escritas contam)
      const friends = cleanFriends(body)
      const fkey = `amigos:${user.id}`
      if (friends && (await store.read(fkey)) !== JSON.stringify(friends)) next[fkey] = JSON.stringify(friends)
      await store.write(next)
      return json(200, { ok: true })
    }
    if (req.method === 'GET') {
      const p = await store.read(key)
      return json(200, { perfil: p ? JSON.parse(p) : null, eu: user })
    }
    return json(405, { erro: 'metodo' })
  }

  if (url.pathname === '/v1/pagina') {
    if (req.method === 'PUT') {
      const text = await req.text()
      if (text.length > FRIEND_PAGE_LIMITS.body) return json(413, { erro: 'grande-demais' })
      let body: unknown
      try {
        body = JSON.parse(text)
      } catch {
        return json(400, { erro: 'json' })
      }
      const key = `pagina:${user.id}`
      const prev = await store.read(key)
      if (prev && deps.now() - ((JSON.parse(prev) as { at?: number }).at ?? 0) < MIN_WRITE_GAP_MS) return json(429, { erro: 'cedo-demais' })
      const page = cleanFriendPage(body)
      if (!page) return json(400, { erro: 'pagina' })
      const at = deps.now()
      await store.write({ [key]: JSON.stringify({ at, page }), [`pagina-em:${user.id}`]: String(at) })
      // um aparelho sem a imagem da linha de Amigos, ou do cartão Novo, não apaga a que outro já enviou, enquanto a escolha for essa
      const row = plateImageOf(page.custom)
      const cards = page.custom.cardStyle === 'nova' ? cardImagesOf(page.custom.cardFree) : []
      const used = row === 'placa' || (row === 'faixa' && (page.banner.kind === 'file' || !!page.images?.banner))
      await dropImages(env, store, user.id, { ...page.images, ...(row && used ? { [row]: 'fica' } : {}), ...Object.fromEntries(cards.map((k) => [k, 'fica'])) })
      return json(200, { ok: true })
    }
    if (req.method === 'GET') {
      const id = url.searchParams.get('id') ?? ''
      if (!isId(id)) return json(400, { erro: 'id' })
      const [p, allowed] = await Promise.all([store.read(`pagina:${id}`), canRead(store, id, user.id)])
      if (!allowed) return json(200, { pagina: null })
      return json(200, { pagina: p ? (JSON.parse(p) as { page: unknown }).page : null })
    }
    return json(405, { erro: 'metodo' })
  }

  // as versões das minhas imagens inteiras, para a app só enviar o que mudou
  if (url.pathname === '/v1/imagens' && req.method === 'GET') {
    const list = await Promise.all(PAGE_IMAGES.map(async (kind) => [kind, (await storedImage(store, user.id, kind))?.v] as const))
    return json(200, { imagens: Object.fromEntries(list.filter(([, v]) => v)) })
  }

  if (url.pathname === '/v1/imagem') {
    const kind = PAGE_IMAGES.find((k) => k === url.searchParams.get('tipo'))
    if (!kind) return json(400, { erro: 'tipo' })
    if (req.method === 'PUT') {
      const v = url.searchParams.get('v')
      if (!isImageVersion(v)) return json(400, { erro: 'versao' })
      if (Number(req.headers.get('content-length') ?? 0) > maxImageBytes(kind)) return json(413, { erro: 'grande-demais' })
      const prev = await storedImage(store, user.id, kind)
      if (prev && deps.now() - prev.at < MIN_WRITE_GAP_MS) return json(429, { erro: 'cedo-demais' })
      const bytes = await req.arrayBuffer()
      if (bytes.byteLength > maxImageBytes(kind)) return json(413, { erro: 'grande-demais' })
      if (!sniffImage(new Uint8Array(bytes))) return json(400, { erro: 'imagem' })
      const next: StoredImage = { v, at: deps.now(), own: true }
      await env.PERFIS.put(keyOf(user.id, kind, next), bytes)
      await store.write({ [imageVersionKey(user.id, kind)]: JSON.stringify(next) })
      if (prev && keyOf(user.id, kind, prev) !== keyOf(user.id, kind, next)) await env.PERFIS.delete(keyOf(user.id, kind, prev))
      return json(200, { ok: true })
    }
    if (req.method === 'GET') {
      const id = url.searchParams.get('id') ?? ''
      if (!isId(id)) return json(400, { erro: 'id' })
      const im = (await canRead(store, id, user.id)) ? await storedImage(store, id, kind) : null
      const bytes = im ? await env.PERFIS.get(keyOf(id, kind, im), 'arrayBuffer') : null
      if (!bytes) return json(404, { erro: 'nao-existe' })
      return new Response(bytes, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
    }
    return json(405, { erro: 'metodo' })
  }

  if (url.pathname === '/v1/trocas' && req.method === 'GET') {
    const ids = [...new Set((url.searchParams.get('ids') ?? '').split(',').filter(isId))].filter((id) => id !== user.id).slice(0, MAX_IDS)
    const pull: TradePull = { recebidas: [], respostas: [], lidas: [] }
    await Promise.all(
      ids.map(async (id) => {
        const [t, r] = await Promise.all([env.PERFIS.get(`trocas:${id}`), env.PERFIS.get(`respostas:${id}`)])
        if (t) {
          const box = JSON.parse(t) as StoredProposals
          for (const p of box.propostas) if (p.para === user.id) pull.recebidas.push({ ...p, de: id, deNome: box.deNome })
          for (const a of box.lidas ?? []) if (a.para === user.id) pull.lidas.push({ ...a, de: id })
        }
        if (r) {
          for (const a of (JSON.parse(r) as StoredAnswers).respostas) if (a.para === user.id) pull.respostas.push({ ...a, de: id })
        }
      })
    )
    return json(200, pull)
  }

  if ((url.pathname === '/v1/trocas' || url.pathname === '/v1/respostas') && req.method === 'PUT') {
    const text = await req.text()
    if (text.length > TRADE_LIMITS.body) return json(413, { erro: 'grande-demais' })
    let body: Record<string, unknown>
    try {
      body = JSON.parse(text) as Record<string, unknown>
    } catch {
      return json(400, { erro: 'json' })
    }
    const proposals = url.pathname === '/v1/trocas'
    const raw = body && typeof body === 'object' ? (proposals ? body.propostas : body.respostas) : null
    if (!Array.isArray(raw)) return json(400, { erro: 'lista' })
    if (raw.length > (proposals ? TRADE_LIMITS.proposals : TRADE_LIMITS.answers)) return json(400, { erro: 'demasiadas' })
    const key = `${proposals ? 'trocas' : 'respostas'}:${user.id}`
    const prev = await env.PERFIS.get(key)
    let next: string | null
    if (proposals) {
      const list = raw.map(cleanProposal)
      if (list.some((p) => !p)) return json(400, { erro: 'proposta' })
      const clean = list as TradeProposal[]
      if (new Set(clean.map((p) => p.id)).size !== clean.length) return json(400, { erro: 'repetida' })
      // só se propõe a quem está na lista de amigos que veio com o perfil
      if (clean.length > 0) {
        const friends = await store.read(`amigos:${user.id}`)
        const mine = friends ? (JSON.parse(friends) as unknown) : null
        for (const p of clean) {
          if (!Array.isArray(mine) || !mine.includes(await friendKey(user.id, p.para))) return json(403, { erro: 'nao-amigo', id: p.id })
        }
      }
      const acks = Array.isArray(body.lidas) ? body.lidas.slice(0, TRADE_LIMITS.acks).flatMap((x) => cleanAck(x) ?? []) : []
      next = clean.length > 0 || acks.length > 0 ? JSON.stringify({ deNome: user.name, propostas: clean, lidas: acks } satisfies StoredProposals) : null
    } else {
      const list = raw.map(cleanAnswer)
      if (list.some((a) => !a)) return json(400, { erro: 'resposta' })
      const clean = list as TradeAnswer[]
      if (new Set(clean.map((a) => a.id)).size !== clean.length) return json(400, { erro: 'repetida' })
      const before = new Set(prev ? (JSON.parse(prev) as StoredAnswers).respostas.filter((a) => a.resposta === 'aceite').map((a) => a.id) : [])
      // aceitar uma proposta nova: ela tem de existir ainda (quem propôs pode tê-la cancelado)
      for (const a of clean) {
        if (a.resposta !== 'aceite' || before.has(a.id)) continue
        const t = await env.PERFIS.get(`trocas:${a.para}`)
        const open = t ? (JSON.parse(t) as StoredProposals).propostas.some((p) => p.id === a.id && p.para === user.id) : false
        if (!open) return json(409, { erro: 'troca-acabou', id: a.id })
      }
      next = clean.length > 0 ? JSON.stringify({ respostas: clean } satisfies StoredAnswers) : null
    }
    // só se escreve quando muda (o KV conta as escritas), e não mais do que uma vez a cada 3 s
    const before = prev ? (JSON.parse(prev) as { at?: number }) : null
    const same = (prev === null && next === null) || (prev !== null && next !== null && JSON.stringify({ ...before, at: undefined }) === JSON.stringify({ ...JSON.parse(next), at: undefined }))
    if (same) return json(200, { ok: true })
    if (before && deps.now() - (before.at ?? 0) < MIN_TRADE_GAP_MS) return json(429, { erro: 'cedo-demais' })
    if (next === null) await env.PERFIS.delete(key)
    else await env.PERFIS.put(key, JSON.stringify({ ...JSON.parse(next), at: deps.now() }), { expirationTtl: TRADE_TTL })
    return json(200, { ok: true })
  }

  if (url.pathname === '/v1/perfis' && req.method === 'GET') {
    const ids = [...new Set((url.searchParams.get('ids') ?? '').split(',').filter(isId))].slice(0, MAX_IDS)
    const perfis: Record<string, SharedProfile> = {}
    const rows = await store.rows(ids)
    for (const [id, row] of Object.entries(rows)) {
      // só os amigos do dono: quem não está na lista dele (ou um perfil sem lista, de uma versão antiga) não vê nada
      if (await inList(row.amigos, id, user.id)) perfis[id] = { ...(JSON.parse(row.perfil) as SharedProfile), pageAt: row.paginaEm }
    }
    return json(200, { perfis })
  }
  return json(404, { erro: 'nao-existe' })
}

export { MobileStore } from './mobile'
export { DeviceStore } from './devices'
export { ExtrasStore } from './extras'
export { ProfileStore } from './profiles'

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    return handle(req, env, { fetch: (u, i) => fetch(u, i), now: () => Date.now() }).catch(() => json(500, { erro: 'interno' }))
  }
}
