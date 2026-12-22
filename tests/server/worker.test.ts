import { describe, it, expect, beforeEach } from 'vitest'
import { handle, cleanPet, cleanProfile, friendKey, type Deps, type Env, type Kv } from '../../server/worker'

function memKv(): Kv & { data: Map<string, any> } {
  const data = new Map<string, any>()
  return {
    data,
    get: async (k) => data.get(k) ?? null,
    put: async (k, v) => void data.set(k, v),
    delete: async (k) => void data.delete(k)
  }
}

const USERS: Record<string, { id: string; username: string; global_name: string | null; avatar: string | null }> = {
  'token-do-joao-123': { id: '111111111111', username: 'joao', global_name: 'João', avatar: 'a'.repeat(32) },
  'token-do-amigo-456': { id: '222222222222', username: 'amigo', global_name: null, avatar: null },
  'token-so-openid-789': { id: '333333333333', username: 'terceiro', global_name: null, avatar: null }
}

let env: Env & { PERFIS: ReturnType<typeof memKv> }
let deps: Deps
let now: number
let discordCalls: number

beforeEach(() => {
  env = { PERFIS: memKv() }
  now = 1_000_000
  discordCalls = 0
  deps = {
    now: () => now,
    fetch: async (url, init) => {
      discordCalls++
      const tok = (init?.headers?.authorization ?? '').replace('Bearer ', '')
      const u = USERS[tok]
      if (!u) return { ok: false, status: 401, json: async () => ({}) }
      // como se o acesso do Social SDK não abrisse /users/@me: só o OpenID responde
      if (tok === 'token-so-openid-789') {
        if (!url.endsWith('/oauth2/userinfo')) return { ok: false, status: 403, json: async () => ({}) }
        return { ok: true, status: 200, json: async () => ({ sub: u.id, preferred_username: u.username }) }
      }
      return { ok: true, status: 200, json: async () => u }
    }
  }
})

const req = (method: string, path: string, token?: string, body?: unknown): Request =>
  new Request(`https://perfis.example${path}`, {
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
  })

const PERFIL = {
  level: 12, title: 'Completista', titleEffect: 'halo',
  stats: { games: 30, hours: 410.5, achievements: 820, legendary: 4 },
  favorite: { name: 'Elden Ring', steamAppId: 1245620, hours: 120, pct: 81 },
  showcase: [{ name: 'Elden Lord', gameName: 'Elden Ring', iconUrl: 'https://cdn.example/x.jpg', rarityPct: 12.3 }],
  playing: { name: 'Hades II', since: 999 },
  steamKey: 'nunca-guardar', extra: 'x'
}

describe('servidor de perfis', () => {
  it('sem sessão do Discord não lê nem escreve', async () => {
    expect((await handle(req('GET', '/v1/perfis?ids=111111111111'), env, deps)).status).toBe(401)
    expect((await handle(req('PUT', '/v1/perfil', 'token-falso-0000', PERFIL), env, deps)).status).toBe(401)
    expect((await handle(req('GET', '/'), env, deps)).status).toBe(200)
  })

  it('guarda o perfil de quem é dono do acesso, só com os campos conhecidos', async () => {
    const r = await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', PERFIL), env, deps)
    expect(r.status).toBe(200)
    const saved = JSON.parse(env.PERFIS.data.get('perfil:111111111111') as string)
    expect(saved).toMatchObject({ discordId: '111111111111', discordName: 'João', level: 12, title: 'Completista', playing: { name: 'Hades II', since: 999 }, updatedAt: now })
    expect(saved.discordAvatarUrl).toBe(`https://cdn.discordapp.com/avatars/111111111111/${'a'.repeat(32)}.png?size=128`)
    expect(JSON.stringify(saved)).not.toContain('nunca-guardar')
    expect(saved.extra).toBeUndefined()
    // o token não fica guardado: só o hash e o ID, por 10 min
    expect([...env.PERFIS.data.keys()].some((k) => k.includes('token-do-joao'))).toBe(false)
  })

  it('um amigo com sessão lê os perfis pedidos; IDs estranhos são ignorados', async () => {
    const amigos = [await friendKey('111111111111', '222222222222')]
    await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', { ...PERFIL, amigos }), env, deps)
    const ok = await handle(req('GET', '/v1/perfis?ids=111111111111,333333333333,abc,1', 'token-do-amigo-456'), env, deps)
    const body = (await ok.json()) as { perfis: Record<string, { level: number }> }
    expect(Object.keys(body.perfis)).toEqual(['111111111111'])
    expect(body.perfis['111111111111'].level).toBe(12)
  })

  it('só os amigos do dono veem o perfil', async () => {
    const amigos = [await friendKey('111111111111', '222222222222')]
    await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', { ...PERFIL, amigos }), env, deps)
    // o servidor guarda a lista cifrada, nunca os IDs dos amigos
    expect(env.PERFIS.data.get('amigos:111111111111')).toBe(JSON.stringify(amigos))
    expect(env.PERFIS.data.get('amigos:111111111111')).not.toContain('222222222222')
    // alguém com sessão do Discord que não é amigo não vê nada
    const outro = await handle(req('GET', '/v1/perfis?ids=111111111111', 'token-so-openid-789'), env, deps)
    expect(((await outro.json()) as { perfis: Record<string, unknown> }).perfis).toEqual({})
    // e nem a chave de amigo de outra pessoa serve
    now += 60_000
    await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', { ...PERFIL, amigos: [await friendKey('999999999999', '333333333333')] }), env, deps)
    const ainda = await handle(req('GET', '/v1/perfis?ids=111111111111', 'token-so-openid-789'), env, deps)
    expect(((await ainda.json()) as { perfis: Record<string, unknown> }).perfis).toEqual({})
  })

  it('um perfil sem lista de amigos (de uma versão antiga) não aparece a ninguém', async () => {
    await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', PERFIL), env, deps)
    expect(env.PERFIS.data.has('amigos:111111111111')).toBe(false)
    const r = await handle(req('GET', '/v1/perfis?ids=111111111111', 'token-do-amigo-456'), env, deps)
    expect(((await r.json()) as { perfis: Record<string, unknown> }).perfis).toEqual({})
  })

  it('a lista de amigos só se escreve quando muda e sai com o perfil', async () => {
    let writes = 0
    const put = env.PERFIS.put
    env.PERFIS.put = async (k, v, o) => {
      if (k.startsWith('amigos:')) writes++
      return put(k, v, o)
    }
    const amigos = [await friendKey('111111111111', '222222222222'), 'nao-e-chave', 'f'.repeat(32)]
    await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', { ...PERFIL, amigos }), env, deps)
    now += 60_000
    await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', { ...PERFIL, amigos: [...amigos].reverse() }), env, deps)
    expect(writes).toBe(1)
    expect(JSON.parse(env.PERFIS.data.get('amigos:111111111111') as string)).toHaveLength(2)
    await handle(req('DELETE', '/v1/perfil', 'token-do-joao-123'), env, deps)
    expect(env.PERFIS.data.has('amigos:111111111111')).toBe(false)
  })

  it('se o Discord só responder pelo OpenID, o ID vem do sub', async () => {
    expect((await handle(req('PUT', '/v1/perfil', 'token-so-openid-789', PERFIL), env, deps)).status).toBe(200)
    expect(JSON.parse(env.PERFIS.data.get('perfil:333333333333') as string).discordName).toBe('terceiro')
  })

  it('pergunta ao Discord uma vez por acesso a cada 10 minutos', async () => {
    await handle(req('GET', '/v1/perfil', 'token-do-amigo-456'), env, deps)
    await handle(req('GET', '/v1/perfil', 'token-do-amigo-456'), env, deps)
    expect(discordCalls).toBe(1)
  })

  it('escritas seguidas demais são recusadas e apagar tira o perfil', async () => {
    expect((await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', PERFIL), env, deps)).status).toBe(200)
    now += 5_000
    expect((await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', PERFIL), env, deps)).status).toBe(429)
    now += 60_000
    expect((await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', PERFIL), env, deps)).status).toBe(200)
    expect((await handle(req('DELETE', '/v1/perfil', 'token-do-joao-123'), env, deps)).status).toBe(200)
    expect(env.PERFIS.data.has('perfil:111111111111')).toBe(false)
  })

  it('corpo grande demais ou JSON partido', async () => {
    expect((await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', 'x'.repeat(70_000)), env, deps)).status).toBe(413)
    expect((await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', '{partido'), env, deps)).status).toBe(400)
  })

  it('limpa valores estranhos: imagens só https, números dentro dos limites, vitrine até 6', () => {
    const p = cleanProfile(
      { level: -5, stats: { hours: 'muitas' }, showcase: Array.from({ length: 9 }, (_, i) => ({ name: `C${i}`, iconUrl: 'javascript:alert(1)' })), playing: { name: '' } },
      { id: '111111111111', name: 'João', avatarUrl: null },
      1
    )
    expect(p).toMatchObject({ level: 0, stats: { hours: 0 }, playing: null, favorite: null })
    expect(p?.showcase).toHaveLength(6)
    expect(p?.showcase[0].iconUrl).toBeNull()
  })

  it('pet partilhado: golpes só dos conhecidos, sem repetir, no máximo 4', () => {
    const base = { speciesId: 'kitsu', nickname: 'Ki', level: 30, phase: 'adulto', genes: { hp: 1, atk: 2, def: 3, spd: 4 }, rare: false }
    expect(cleanPet({ ...base, moves: ['apoio', 'xpto', 'basico', 'basico', 'cobertura', 'rapido', 'forte'] })?.moves).toEqual(['basico', 'forte', 'rapido', 'cobertura'])
    expect(cleanPet(base)).not.toHaveProperty('moves')
    expect(cleanPet({ ...base, moves: 'basico' })).not.toHaveProperty('moves')
  })

  describe('imagens inteiras (GIF que não cabem na página)', () => {
    const V = 'a'.repeat(32)
    const gif = (n = 500 * 1024): Uint8Array<ArrayBuffer> => { const b = new Uint8Array(n); b.set(new TextEncoder().encode('GIF89a')); return b }
    const put = (path: string, body: Uint8Array<ArrayBuffer>): Promise<Response> =>
      handle(new Request(`https://perfis.example${path}`, { method: 'PUT', headers: { authorization: 'Bearer token-do-joao-123' }, body }), env, deps)
    const read = (token: string): Promise<Response> => handle(req('GET', '/v1/imagem?id=111111111111&tipo=banner', token), env, deps)

    it('guarda os bytes tal como vêm e só os amigos os leem', async () => {
      await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', { ...PERFIL, amigos: [await friendKey('111111111111', '222222222222')] }), env, deps)
      expect((await put(`/v1/imagem?tipo=banner&v=${V}`, gif())).status).toBe(200)
      const r = await read('token-do-amigo-456')
      expect(r.status).toBe(200)
      expect(new Uint8Array(await r.arrayBuffer())).toEqual(gif())
      expect((await read('token-so-openid-789')).status).toBe(404)
      expect(await (await handle(req('GET', '/v1/imagens', 'token-do-joao-123'), env, deps)).json()).toEqual({ imagens: { banner: V } })
    })

    it('recusa o que não é imagem, tipos estranhos, mais de 8 MB e escritas seguidas', async () => {
      expect((await put(`/v1/imagem?tipo=banner&v=${V}`, new TextEncoder().encode('<html>olá mundo</html>') as Uint8Array<ArrayBuffer>)).status).toBe(400)
      expect((await put(`/v1/imagem?tipo=outro&v=${V}`, gif())).status).toBe(400)
      expect((await put('/v1/imagem?tipo=banner&v=x', gif())).status).toBe(400)
      expect((await put(`/v1/imagem?tipo=banner&v=${V}`, gif(8 * 1024 * 1024 + 1))).status).toBe(413)
      expect((await put(`/v1/imagem?tipo=banner&v=${V}`, gif())).status).toBe(200)
      expect((await put(`/v1/imagem?tipo=banner&v=${V}`, gif())).status).toBe(429)
    })

    it('sai do servidor quando a página deixa de a usar ou o perfil se apaga', async () => {
      const stored = (): string[] => [...env.PERFIS.data.keys()].filter((k) => k.startsWith('imagem'))
      await put(`/v1/imagem?tipo=banner&v=${V}`, gif())
      await handle(req('PUT', '/v1/pagina', 'token-do-joao-123', { name: 'João', images: { banner: V } }), env, deps)
      expect(stored()).toHaveLength(2)
      now += 61_000
      await handle(req('PUT', '/v1/pagina', 'token-do-joao-123', { name: 'João' }), env, deps)
      expect(stored()).toEqual([])
      await put(`/v1/imagem?tipo=fundo&v=${V}`, gif())
      await handle(req('DELETE', '/v1/perfil', 'token-do-joao-123'), env, deps)
      expect(stored()).toEqual([])
    })
  })

  describe('página do perfil', () => {
    const PAGINA = { name: 'João', emblem: 'coroa', custom: { accent: 'verde' }, page: { bio: 'olá' }, segredo: 'x' }
    const get = async (id: string, token: string): Promise<{ pagina: { name: string; page: { bio: string } } | null }> =>
      (await (await handle(req('GET', `/v1/pagina?id=${id}`, token), env, deps)).json()) as { pagina: { name: string; page: { bio: string } } | null }

    it('guarda limpa e só os amigos do dono a leem', async () => {
      await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', { ...PERFIL, amigos: [await friendKey('111111111111', '222222222222')] }), env, deps)
      expect((await handle(req('PUT', '/v1/pagina', 'token-do-joao-123', PAGINA), env, deps)).status).toBe(200)
      expect(env.PERFIS.data.get('pagina:111111111111')).not.toContain('segredo')
      const r = await get('111111111111', 'token-do-amigo-456')
      expect(r.pagina?.name).toBe('João')
      expect(r.pagina?.page.bio).toBe('olá')
      expect((await get('111111111111', 'token-so-openid-789')).pagina).toBeNull()
      expect((await get('111111111111', 'token-do-joao-123')).pagina?.name).toBe('João')
    })

    it('sem lista de amigos ninguém a lê; escritas seguidas esperam 60 s; apagar o perfil leva a página', async () => {
      await handle(req('PUT', '/v1/pagina', 'token-do-joao-123', PAGINA), env, deps)
      expect((await get('111111111111', 'token-do-amigo-456')).pagina).toBeNull()
      expect((await handle(req('PUT', '/v1/pagina', 'token-do-joao-123', PAGINA), env, deps)).status).toBe(429)
      now += 61_000
      expect((await handle(req('PUT', '/v1/pagina', 'token-do-joao-123', PAGINA), env, deps)).status).toBe(200)
      await handle(req('DELETE', '/v1/perfil', 'token-do-joao-123'), env, deps)
      expect(env.PERFIS.data.has('pagina:111111111111')).toBe(false)
    })

    it('recusa corpos grandes demais e IDs estranhos', async () => {
      const big = { ...PAGINA, name: 'x'.repeat(950 * 1024) }
      expect((await handle(req('PUT', '/v1/pagina', 'token-do-joao-123', big), env, deps)).status).toBe(413)
      expect((await handle(req('GET', '/v1/pagina?id=abc', 'token-do-amigo-456'), env, deps)).status).toBe(400)
      expect((await handle(req('GET', '/v1/pagina?id=111111111111'), env, deps)).status).toBe(401)
    })
  })
})

describe('trocas de pets', () => {
  const JOAO = '111111111111'
  const AMIGO = '222222222222'
  const PET = { speciesId: 'brasa', nickname: 'Faísca', xp: 1500, genes: { hp: 10, atk: 40, def: 3, spd: 7 }, rare: false, hatched: true, moves: ['basico', 'voar'], wins: 2, losses: 1, bornAt: 5, home: 'floresta', extra: 'x' }
  const proposta = (id = 'troca-0001', para = AMIGO) => ({ id, para, pet: PET, em: 10 })

  async function amigos(): Promise<void> {
    await handle(req('PUT', '/v1/perfil', 'token-do-joao-123', { ...PERFIL, amigos: [await friendKey(JOAO, AMIGO)] }), env, deps)
    await handle(req('PUT', '/v1/perfil', 'token-do-amigo-456', { ...PERFIL, amigos: [await friendKey(AMIGO, JOAO)] }), env, deps)
  }

  it('a proposta só chega a quem ela é dirigida, com o pet limpo', async () => {
    await amigos()
    expect((await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: [proposta()] }), env, deps)).status).toBe(200)
    const r = await handle(req('GET', `/v1/trocas?ids=${JOAO}`, 'token-do-amigo-456'), env, deps)
    const body = (await r.json()) as { recebidas: { id: string; de: string; deNome: string; pet: Record<string, unknown> }[]; respostas: unknown[] }
    expect(body.recebidas).toHaveLength(1)
    expect(body.recebidas[0]).toMatchObject({ id: 'troca-0001', de: JOAO, deNome: 'João' })
    expect(body.recebidas[0].pet.moves).toEqual(['basico'])
    expect(body.recebidas[0].pet.extra).toBeUndefined()
    // um terceiro não vê a proposta, nem o próprio a vê como recebida
    const outro = await handle(req('GET', `/v1/trocas?ids=${JOAO}`, 'token-so-openid-789'), env, deps)
    expect(((await outro.json()) as { recebidas: unknown[] }).recebidas).toEqual([])
  })

  it('só se propõe a amigos, até 5 de cada vez', async () => {
    await amigos()
    const r = await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: [proposta('troca-0002', '333333333333')] }), env, deps)
    expect(r.status).toBe(403)
    expect(((await r.json()) as { id: string }).id).toBe('troca-0002')
    const seis = Array.from({ length: 6 }, (_, i) => proposta(`troca-000${i}`))
    expect((await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: seis }), env, deps)).status).toBe(400)
    expect((await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: [{ ...proposta(), id: 'X' }] }), env, deps)).status).toBe(400)
  })

  it('aceitar só passa enquanto a proposta existe; a resposta chega a quem propôs', async () => {
    await amigos()
    await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: [proposta()] }), env, deps)
    const resposta = { id: 'troca-0001', para: JOAO, resposta: 'aceite', pet: { ...PET, speciesId: 'kitsu' }, em: 20 }
    expect((await handle(req('PUT', '/v1/respostas', 'token-do-amigo-456', { respostas: [resposta] }), env, deps)).status).toBe(200)
    const r = await handle(req('GET', `/v1/trocas?ids=${AMIGO}`, 'token-do-joao-123'), env, deps)
    const body = (await r.json()) as { respostas: { id: string; de: string; pet: { speciesId: string } }[] }
    expect(body.respostas).toMatchObject([{ id: 'troca-0001', de: AMIGO, resposta: 'aceite' }])
    expect(body.respostas[0].pet.speciesId).toBe('kitsu')
    // aceitar uma proposta que já não existe é recusado
    now += 5000
    await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: [] }), env, deps)
    expect(env.PERFIS.data.has(`trocas:${JOAO}`)).toBe(false)
    now += 5000
    const tarde = await handle(req('PUT', '/v1/respostas', 'token-do-amigo-456', { respostas: [resposta, { ...resposta, id: 'troca-0009' }] }), env, deps)
    expect(tarde.status).toBe(409)
    expect(((await tarde.json()) as { id: string }).id).toBe('troca-0009')
    // aceitar sem dar um pet não serve
    expect((await handle(req('PUT', '/v1/respostas', 'token-do-amigo-456', { respostas: [{ ...resposta, pet: null }] }), env, deps)).status).toBe(400)
  })

  it('só se escreve no servidor quando a lista muda', async () => {
    await amigos()
    let writes = 0
    const put = env.PERFIS.put
    env.PERFIS.put = async (k, v, o) => {
      if (k.startsWith('trocas:')) writes++
      return put(k, v, o)
    }
    await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: [proposta()] }), env, deps)
    await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: [proposta()] }), env, deps)
    expect(writes).toBe(1)
    // uma lista diferente logo a seguir espera 3 s
    const cedo = await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: [] }), env, deps)
    expect(cedo.status).toBe(429)
    now += 3000
    expect((await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: [] }), env, deps)).status).toBe(200)
  })

  it('quem propôs anuncia as respostas que leu, só a quem respondeu', async () => {
    await amigos()
    await handle(req('PUT', '/v1/trocas', 'token-do-joao-123', { propostas: [], lidas: [{ id: 'troca-0001', para: AMIGO }, { id: 'troca-0002', para: '333333333333' }, { id: 'x' }] }), env, deps)
    const r = await handle(req('GET', `/v1/trocas?ids=${JOAO}`, 'token-do-amigo-456'), env, deps)
    expect(((await r.json()) as { lidas: unknown[] }).lidas).toEqual([{ id: 'troca-0001', para: AMIGO, de: JOAO }])
  })
})
