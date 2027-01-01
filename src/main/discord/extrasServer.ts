import type { CodeError, CodeResult, OwnerPanel, Reaction, ReactionKind, ReactionResult, SceneItem, SecretInfo, SecretListItem } from '../../shared/api'
import { cleanSecretSet, SECRET_ART } from '../../shared/cosmetics'
import { REACTION_KINDS } from '../../shared/reactions'
import type { ProfileFetch } from './profileServer'

/** Cliente dos conjuntos com código e das reações (server/extras.ts). */
export interface ExtrasServer {
  /** null se o servidor não respondeu */
  sets(token: string): Promise<SecretListItem[] | null>
  /** owner: de quem é o perfil que se está a ver; null = meu */
  set(token: string, key: string, owner: string | null): Promise<SecretInfo | null>
  useCode(token: string, code: string): Promise<CodeResult>
  /** as cenas do cartão abertas por mim (owner null) ou por um amigo; null se o servidor não respondeu */
  scenes(token: string, owner: string | null): Promise<SceneItem[] | null>
  /** os temas da app que são só meus; null se o servidor não respondeu */
  themes(token: string): Promise<string[] | null>
  /** os pets que abri com código; null se o servidor não respondeu */
  items(token: string): Promise<string[] | null>
  /** um ficheiro de uma cena ou de um tema. owner: de quem é o cartão que se está a ver; null = meu */
  scene(token: string, key: string, part: string, owner: string | null): Promise<Uint8Array<ArrayBuffer> | null>
  react(token: string, to: string, kind: ReactionKind): Promise<ReactionResult>
  /** leva as reações por mostrar (o servidor apaga-as); null se não respondeu */
  reactions(token: string): Promise<Reaction[] | null>
  /** null para quem não é o dono */
  owner(token: string): Promise<OwnerPanel | null>
  createCode(token: string, set: string, max: number): Promise<string>
  cancelCode(token: string, id: string): Promise<void>
  uploadSet(token: string, json: string): Promise<void>
}

const CODE_ERRORS: Record<number, CodeError> = { 401: 'sem-sessao', 404: 'invalido', 410: 'gasto', 429: 'espera' }
const isImage = (v: unknown): v is string => typeof v === 'string' && /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)

export function createExtrasServer(baseUrl: string, http: ProfileFetch): ExtrasServer {
  const base = baseUrl.replace(/\/+$/, '')
  const call = (token: string, path: string, method = 'GET', body?: string): ReturnType<ProfileFetch> =>
    http(`${base}/v1/${path}`, { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(body === undefined ? {} : { body }) })
  const read = async (token: string, path: string): Promise<Record<string, unknown> | null> => {
    try {
      const r = await call(token, path)
      return r.ok ? ((await r.json()) as Record<string, unknown>) : null
    } catch {
      return null
    }
  }
  return {
    async sets(token) {
      const list = (await read(token, 'conjuntos'))?.conjuntos
      if (!Array.isArray(list)) return null
      return (list as Partial<SecretListItem>[]).flatMap((x) =>
        typeof x?.key === 'string' && typeof x.name === 'string' ? [{ key: x.key, name: x.name, blur: isImage(x.blur) ? x.blur : null, open: x.open === true }] : [])
    },
    async set(token, key, owner) {
      const body = await read(token, `conjunto?chave=${encodeURIComponent(key)}${owner ? `&dono=${encodeURIComponent(owner)}` : ''}`)
      const set = cleanSecretSet(body?.set)
      if (!body || !set || set.key !== key) return null
      const art = (body.art ?? {}) as Record<string, unknown>
      return { set, art: Object.fromEntries(SECRET_ART.flatMap((k) => (isImage(art[k]) ? [[k, art[k]]] : []))) }
    },
    async useCode(token, code) {
      try {
        const r = await call(token, 'codigo', 'POST', JSON.stringify({ codigo: code }))
        if (!r.ok) return { ok: false, error: CODE_ERRORS[r.status] ?? 'falhou' }
        const { key, name, cena, tema, item } = (await r.json()) as { key: string; name: string; cena?: boolean; tema?: boolean; item?: boolean }
        return { ok: true, key, name, ...(cena === true ? { scene: true as const } : {}), ...(tema === true ? { theme: true as const } : {}), ...(item === true ? { item: true as const } : {}) }
      } catch {
        return { ok: false, error: 'falhou' }
      }
    },
    async scenes(token, owner) {
      const list = (await read(token, `cenas${owner ? `?dono=${encodeURIComponent(owner)}` : ''}`))?.cenas
      if (!Array.isArray(list)) return null
      return (list as Partial<SceneItem>[]).flatMap((x) => (typeof x?.key === 'string' && typeof x.name === 'string' ? [{ key: x.key, name: x.name }] : []))
    },
    async themes(token) {
      const body = await read(token, 'cenas')
      return body && (Array.isArray(body.temas) ? body.temas.filter((k): k is string => typeof k === 'string') : [])
    },
    async scene(token, key, part, owner) {
      try {
        const r = await call(token, `cena?chave=${encodeURIComponent(key)}&parte=${part}${owner ? `&dono=${encodeURIComponent(owner)}` : ''}`)
        return r.ok && r.arrayBuffer ? new Uint8Array(await r.arrayBuffer()) : null
      } catch {
        return null
      }
    },
    async items(token) {
      const list = (await read(token, 'abertos'))?.abertos
      return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : null
    },
    async react(token, to, kind) {
      try {
        const r = await call(token, `reacao?para=${to}&tipo=${kind}`, 'PUT')
        return r.ok ? 'ok' : r.status === 429 ? 'limite' : r.status === 401 ? 'sem-sessao' : 'falhou'
      } catch {
        return 'falhou'
      }
    },
    async reactions(token) {
      const list = (await read(token, 'reacoes'))?.reacoes
      if (!Array.isArray(list)) return null
      return (list as Partial<Reaction>[]).flatMap((x) => {
        const kind = REACTION_KINDS.find((k) => k === x?.kind)
        return kind && typeof x.from === 'string' && typeof x.name === 'string' ? [{ from: x.from, name: x.name.slice(0, 64), kind, at: Number(x.at) || 0 }] : []
      })
    },
    async owner(token) {
      const p = await read(token, 'dono')
      return p && Array.isArray(p.sets) && Array.isArray(p.codes) ? (p as unknown as OwnerPanel) : null
    },
    async createCode(token, set, max) {
      const r = await call(token, 'dono/codigo', 'POST', JSON.stringify({ conjunto: set, max }))
      if (!r.ok) throw new Error('O código não foi criado')
      return ((await r.json()) as { codigo: string }).codigo
    },
    async cancelCode(token, id) {
      if (!(await call(token, `dono/codigo?id=${encodeURIComponent(id)}`, 'DELETE')).ok) throw new Error('O código não foi cancelado')
    },
    async uploadSet(token, json) {
      const r = await call(token, 'dono/conjunto', 'PUT', json)
      if (!r.ok) throw new Error(r.status === 400 ? 'O ficheiro não é um tema do Ourox' : 'O tema não seguiu')
    }
  }
}
