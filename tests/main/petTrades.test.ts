import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import { setSyncState } from '../../src/main/db/repo'
import { createPets, loadPets, type TradeLink } from '../../src/main/pets'
import { createProfileServer, friendKeys } from '../../src/main/discord/profileServer'
import { emptyState, receiveFirstEgg, xpForLevel, type Pet, type PetState } from '../../src/shared/pets/core'
import { seededRng } from '../../src/shared/pets/rng'
import { handle, type Kv } from '../../server/worker'
import type { SharedPet } from '../../src/shared/api'

/**
 * Duas apps (o João e o Diogo, cada um com a sua base de dados) a trocar pets pelo servidor
 * de perfis a sério (server/worker.ts), com um KV em memória.
 */
const JOAO = '111111111111'
const DIOGO = '222222222222'
const TOKENS: Record<string, { id: string; username: string }> = {
  'token-do-joao-123': { id: JOAO, username: 'João' },
  'token-do-diogo-456': { id: DIOGO, username: 'Diogo' }
}

let kv: Map<string, string>
let clock: number

function server() {
  const env = {
    PERFIS: {
      get: async (k: string) => kv.get(k) ?? null,
      put: async (k: string, v: string) => void kv.set(k, v),
      delete: async (k: string) => void kv.delete(k)
    } satisfies Kv
  }
  // o relógio do servidor anda 4 s a cada pedido (o servidor recusa escritas a menos de 3 s umas das outras)
  let ticks = 0
  const workerDeps = {
    now: () => clock * 1000 + 4000 * ++ticks,
    fetch: async (_url: string, init?: { headers?: Record<string, string> }) => {
      const u = TOKENS[(init?.headers?.authorization ?? '').replace('Bearer ', '')]
      return u ? { ok: true, status: 200, json: async () => u } : { ok: false, status: 401, json: async () => ({}) }
    }
  }
  return createProfileServer('https://perfis.example', async (url, init) => {
    const r = await handle(new Request(url, { method: init?.method, headers: init?.headers, body: init?.body }), env, workerDeps)
    return { ok: r.ok, status: r.status, json: () => r.json() }
  })
}

/** dois pets: o ativo (que não se troca) e outro */
function twoPets(rngSeed: number, secondSpecies: string): PetState {
  const s = receiveFirstEgg(emptyState(), 1000, clock, seededRng(rngSeed), 0)
  const first = { ...s.pets[0], hatched: true, xp: xpForLevel(3) }
  const second: Pet = { ...first, id: 'p2', speciesId: secondSpecies, nickname: null, xp: xpForLevel(12), genes: { hp: 1, atk: 2, def: 3, spd: 4 }, moves: null }
  return { ...s, pets: [first, second], activeId: first.id, nextId: 3 }
}

interface App {
  db: Db
  pets: ReturnType<typeof createPets>
  changes: number
  link: TradeLink | null
}

function app(token: string, friendId: string, friendName: string, friendPet: SharedPet, state: PetState): App {
  const db = openDatabase(':memory:')
  setSyncState(db, 'pets', JSON.stringify(state))
  const srv = server()
  let n = 0
  const a: App = {
    db,
    changes: 0,
    link: { token, friendIds: [friendId], server: srv },
    pets: null as unknown as ReturnType<typeof createPets>
  }
  a.pets = createPets({
    db,
    now: () => clock,
    rng: seededRng(5),
    playerXp: () => 1000,
    friendPets: () => [{ friendId, friendName, pet: friendPet }],
    tradeLink: () => a.link,
    changed: () => void a.changes++,
    newTradeId: () => `troca-${token.slice(9, 13)}-${++n}`
  })
  return a
}

const shared = (speciesId: string): SharedPet => ({ speciesId, nickname: null, level: 3, phase: 'cria', genes: { hp: 1, atk: 1, def: 1, spd: 1 }, rare: false })

let joao: App
let diogo: App

beforeEach(async () => {
  kv = new Map()
  clock = 1_800_000_000
  joao = app('token-do-joao-123', DIOGO, 'Diogo', shared('kitsu'), twoPets(1, 'brasa'))
  diogo = app('token-do-diogo-456', JOAO, 'João', shared('brasa'), twoPets(2, 'kitsu'))
  // cada um partilha o perfil com a lista de amigos (o servidor só aceita propostas a amigos)
  const srv = server()
  const profile = { level: 1, title: null, titleEffect: null, stats: { games: 0, hours: 0, achievements: 0, legendary: 0 }, favorite: null, showcase: [], playing: null, pet: null }
  await srv.put('token-do-joao-123', profile, friendKeys(JOAO, [DIOGO]))
  await srv.put('token-do-diogo-456', profile, friendKeys(DIOGO, [JOAO]))
})

const species = (a: App): string[] => loadPets(a.db).pets.map((p) => p.speciesId).sort()

describe('trocas de pets entre amigos', () => {
  it('proposta aceite: cada um fica com o pet do outro, com nível e nome', async () => {
    const v = await joao.pets.proposeTrade('p2', DIOGO)
    // o pet proposto fica de parte enquanto não há resposta
    expect(v.pets.map((p) => p.id)).not.toContain('p2')
    expect(v.trades.outgoing).toMatchObject([{ toName: 'Diogo', cancelling: false }])
    expect(v.trades.outgoing[0].pet.speciesId).toBe('brasa')

    const d = await diogo.pets.syncTrades()
    expect(d.trades.incoming).toHaveLength(1)
    expect(d.trades.incoming[0]).toMatchObject({ fromName: 'João' })
    expect(d.trades.incoming[0].pet.level).toBe(12)
    const after = await diogo.pets.answerTrade(d.trades.incoming[0].id, true, 'p2')
    expect(after.trades.incoming).toEqual([])
    expect(species(diogo)).toEqual([loadPets(diogo.db).pets[0].speciesId, 'brasa'].sort())
    expect(after.trades.log[0].text).toMatch(/Trocaste/)

    clock += 30
    const j = await joao.pets.syncTrades()
    expect(j.trades.outgoing).toEqual([])
    const got = loadPets(joao.db).pets.find((p) => p.speciesId === 'kitsu' && p.xp === xpForLevel(12))
    expect(got).toBeTruthy()
    expect(got?.genes).toEqual({ hp: 1, atk: 2, def: 3, spd: 4 })
    expect(j.trades.log[0].text).toBe('Diogo aceitou: trocaste Brasa por Kitsu.')
    expect(joao.changes).toBeGreaterThan(0)

    // a proposta sai do servidor, fica só o "li a resposta"; passados 10 min, a resposta sai
    expect(JSON.parse(kv.get(`trocas:${JOAO}`) as string)).toMatchObject({ propostas: [], lidas: [{ para: DIOGO }] })
    clock += 700
    await diogo.pets.syncTrades()
    expect(kv.has(`respostas:${DIOGO}`)).toBe(false)
    // e o anúncio também
    await joao.pets.syncTrades()
    expect(kv.has(`trocas:${JOAO}`)).toBe(false)
  })

  it('recusada: o pet volta a quem propôs', async () => {
    await joao.pets.proposeTrade('p2', DIOGO)
    const d = await diogo.pets.syncTrades()
    await diogo.pets.answerTrade(d.trades.incoming[0].id, false)
    expect(species(diogo)).toHaveLength(2)
    const j = await joao.pets.syncTrades()
    expect(j.pets.map((p) => p.id)).toContain('p2')
    expect(j.trades.log[0].text).toMatch(/recusou/)
  })

  it('cancelar: a proposta sai logo e o pet volta 2 minutos depois', async () => {
    await joao.pets.proposeTrade('p2', DIOGO)
    const d = await diogo.pets.syncTrades()
    let j = await joao.pets.cancelTrade(j0(await joao.pets.syncTrades()))
    expect(j.trades.outgoing[0].cancelling).toBe(true)
    expect(kv.has(`trocas:${JOAO}`)).toBe(false)
    // o Diogo ainda via a proposta: aceitar agora já não passa e o pet dele volta
    await expect(diogo.pets.answerTrade(d.trades.incoming[0].id, true, 'p2')).rejects.toThrow(/já tinha sido cancelada/)
    expect(loadPets(diogo.db).pets.map((p) => p.id)).toContain('p2')
    clock += 121
    j = await joao.pets.syncTrades()
    expect(j.trades.outgoing).toEqual([])
    expect(j.pets.map((p) => p.id)).toContain('p2')
  })

  it('se o amigo aceitou mesmo antes de cancelar, a troca conta', async () => {
    await joao.pets.proposeTrade('p2', DIOGO)
    const d = await diogo.pets.syncTrades()
    await diogo.pets.answerTrade(d.trades.incoming[0].id, true, 'p2')
    // o João cancela sem ter lido a resposta: na leitura seguinte recebe o Kitsu
    const v = await joao.pets.cancelTrade('troca-joao-1')
    expect(v.trades.outgoing).toEqual([])
    expect(species(joao)).toContain('kitsu')
    expect(loadPets(joao.db).pets.map((p) => p.id)).not.toContain('p2')
  })

  it('cancelar sem ler a resposta e voltar muito depois: a troca aceite conta na mesma', async () => {
    await joao.pets.proposeTrade('p2', DIOGO)
    const d = await diogo.pets.syncTrades()
    await diogo.pets.answerTrade(d.trades.incoming[0].id, true, 'p2')
    // o João cancela, a proposta sai do servidor, mas a app fecha antes de ler a resposta
    const link = joao.link as TradeLink
    joao.link = { ...link, server: { ...link.server, getTrades: async () => null } }
    await joao.pets.cancelTrade('troca-joao-1')
    expect(kv.has(`trocas:${JOAO}`)).toBe(false)
    joao.link = null
    // 11 minutos depois, o Diogo não tira a resposta aceite: o João ainda não a leu
    clock += 660
    await diogo.pets.syncTrades()
    expect(kv.get(`respostas:${DIOGO}`)).toContain('troca-joao-1')
    // o João volta: recebe o Kitsu e o Brasa não volta (nada duplicado)
    clock += 60
    joao.link = link
    const j = await joao.pets.syncTrades()
    expect(j.trades.outgoing).toEqual([])
    expect(species(joao)).toContain('kitsu')
    expect(loadPets(joao.db).pets.some((p) => p.speciesId === 'brasa' && p.xp === xpForLevel(12))).toBe(false)
    // o João anunciou que leu: o Diogo tira a resposta, e o anúncio sai depois
    expect(kv.get(`trocas:${JOAO}`)).toContain('troca-joao-1')
    clock += 60
    await diogo.pets.syncTrades()
    expect(kv.has(`respostas:${DIOGO}`)).toBe(false)
    clock += 700
    await joao.pets.syncTrades()
    expect(kv.has(`trocas:${JOAO}`)).toBe(false)
  })

  it('cancelar sem rede: o pet só volta depois de a proposta sair do servidor', async () => {
    await joao.pets.proposeTrade('p2', DIOGO)
    const link = joao.link as TradeLink
    joao.link = null
    await joao.pets.cancelTrade('troca-joao-1')
    clock += 600
    expect(joao.pets.view().pets.map((p) => p.id)).not.toContain('p2')
    joao.link = link
    await joao.pets.syncTrades()
    expect(kv.has(`trocas:${JOAO}`)).toBe(false)
    expect(loadPets(joao.db).pets.map((p) => p.id)).not.toContain('p2')
    clock += 121
    expect((await joao.pets.syncTrades()).pets.map((p) => p.id)).toContain('p2')
  })

  it('o pet ativo não se troca, e sem Discord não há trocas', async () => {
    const active = loadPets(joao.db).activeId as string
    await expect(joao.pets.proposeTrade(active, DIOGO)).rejects.toThrow(/ativo/)
    await expect(joao.pets.proposeTrade('p2', '999999999999')).rejects.toThrow(/amigo/)
    joao.link = null
    expect(joao.pets.view().trades.available).toBe(false)
    await expect(joao.pets.proposeTrade('p2', DIOGO)).rejects.toThrow(/Discord/)
  })

  it('sem rede, a resposta fica por guardar e o pet de parte; segue quando a rede volta', async () => {
    await joao.pets.proposeTrade('p2', DIOGO)
    const d = await diogo.pets.syncTrades()
    const link = diogo.link as TradeLink
    const real = link.server
    diogo.link = { ...link, server: { ...real, putAnswers: async () => ({ ok: false, error: 'erro' }) } }
    const v = await diogo.pets.answerTrade(d.trades.incoming[0].id, true, 'p2')
    expect(v.trades.pending).toHaveLength(1)
    expect(v.pets.map((p) => p.id)).not.toContain('p2')
    expect(species(diogo)).not.toContain('brasa')
    diogo.link = link
    const ok = await diogo.pets.syncTrades()
    expect(ok.trades.pending).toEqual([])
    expect(species(diogo)).toContain('brasa')
  })
})

function j0(v: { trades: { outgoing: { id: string }[] } }): string {
  return v.trades.outgoing[0].id
}
