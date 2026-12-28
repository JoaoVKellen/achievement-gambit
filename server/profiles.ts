/**
 * Onde ficam os perfis que mudam a toda a hora (0.31): perfil curto, lista de amigos, página e versões das imagens.
 *
 * Antes estavam no KV, que pode mostrar o valor antigo durante um minuto e só dá 1000 escritas por dia no plano
 * grátis. Um Durable Object mostra logo o que se acabou de escrever e dá 100 000. As imagens inteiras (até 8 MB)
 * continuam no KV, porque um valor daqui leva 2 MB; cada versão tem a sua chave, por isso nunca vem uma antiga.
 *
 * Há um só objeto ("perfis"), para uma lista de amigos se ler num pedido. Só o Worker fala com ele, depois de
 * confirmar com o Discord quem pede; quem pode ver o quê decide-se no Worker.
 */
import type { Kv } from './worker'
import type { MobileNamespace, ObjectStorage } from './mobile'

/** o que se copia do KV na primeira vez */
const MOVED = ['perfil:', 'amigos:', 'pagina:', 'imagem-v:'] as const
const MOVE_KEY = 'mudanca'
const MOVE_BATCH = 50

/** uma linha da lista de amigos: textos JSON tal como foram guardados */
export interface ProfileRow { perfil: string; amigos: string; paginaEm: number | null }

export interface ProfileStorage {
  read(key: string): Promise<string | null>
  /** null apaga */
  write(entries: Record<string, string | null>): Promise<void>
  rows(ids: string[]): Promise<Record<string, ProfileRow>>
}

type Get = (key: string) => Promise<string | null>

/** só os perfis com lista de amigos: sem ela ninguém os vê */
async function rowsFrom(get: Get, ids: string[]): Promise<Record<string, ProfileRow>> {
  const list = await Promise.all(ids.map(async (id) => {
    // a maior parte dos amigos do Discord não tem o Ourox: para esses lê-se só uma chave
    const perfil = await get(`perfil:${id}`)
    if (!perfil) return null
    const [amigos, em] = await Promise.all([get(`amigos:${id}`), get(`pagina-em:${id}`)])
    return amigos ? ([id, { perfil, amigos, paginaEm: em ? Number(em) : null }] as const) : null
  }))
  return Object.fromEntries(list.filter((x) => x !== null))
}

export class ProfileStore {
  private readonly storage: ObjectStorage
  private ready: Promise<void> | null = null

  constructor(state: { storage: ObjectStorage }, private readonly env?: { PERFIS?: Kv }) {
    this.storage = state.storage
  }

  async fetch(req: Request): Promise<Response> {
    // nada se lê nem escreve antes de a cópia acabar; se falhar, o pedido seguinte continua-a
    await (this.ready ??= this.move().catch((e) => {
      this.ready = null
      throw e
    }))
    const body = (await req.json()) as { chave?: string; ids?: string[]; escrever?: Record<string, string | null> }
    const get: Get = async (k) => (await this.storage.get<string>(k)) ?? null
    if (body.ids) return Response.json(await rowsFrom(get, body.ids))
    if (body.chave) return Response.json(await get(body.chave))
    for (const [k, v] of Object.entries(body.escrever ?? {})) await (v === null ? this.storage.delete(k) : this.storage.put(k, v))
    return Response.json(null)
  }

  /** os perfis que já estavam no KV, para ninguém desaparecer da lista até voltar a abrir a app */
  private async move(): Promise<void> {
    const kv = this.env?.PERFIS
    if (!kv?.list) return
    let at = (await this.storage.get<{ prefix: number; cursor?: string }>(MOVE_KEY)) ?? { prefix: 0 }
    while (at.prefix < MOVED.length) {
      const page = await kv.list({ prefix: MOVED[at.prefix], cursor: at.cursor, limit: MOVE_BATCH })
      for (const { name } of page.keys) {
        const v = await kv.get(name)
        if (v !== null) await this.storage.put(name, v)
      }
      at = page.list_complete ? { prefix: at.prefix + 1 } : { prefix: at.prefix, cursor: page.cursor }
      await this.storage.put(MOVE_KEY, at)
    }
  }
}

/** O armazém dos perfis; sem o Durable Object configurado usa o KV, como antes. */
export function profileStorage(env: { PERFIS: Kv; PERFIS_JA?: MobileNamespace }): ProfileStorage {
  const kv = env.PERFIS
  const ns = env.PERFIS_JA
  if (!ns) {
    const get: Get = (k) => kv.get(k)
    return {
      read: get,
      rows: (ids) => rowsFrom(get, ids),
      async write(entries) {
        for (const [k, v] of Object.entries(entries)) await (v === null ? kv.delete(k) : kv.put(k, v))
      }
    }
  }
  const ask = async <T>(body: unknown): Promise<T> => {
    const r = await ns.get(ns.idFromName('perfis')).fetch(new Request('https://perfis/', { method: 'POST', body: JSON.stringify(body) }))
    if (!r.ok) throw new Error(`Perfis: ${r.status}`)
    return (await r.json()) as T
  }
  return {
    read: (chave) => ask({ chave }),
    rows: (ids) => (ids.length > 0 ? ask({ ids }) : Promise.resolve({})),
    async write(entries) {
      await ask({ escrever: entries })
      // o que se apaga sai também da cópia antiga
      for (const [k, v] of Object.entries(entries)) if (v === null && MOVED.some((p) => k.startsWith(p)) && (await kv.get(k)) !== null) await kv.delete(k)
    }
  }
}
