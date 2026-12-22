import { describe, it, expect, beforeEach } from 'vitest'
import type { Db } from '../../src/main/db/database'
import { openDatabase } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import type { Fetch } from '../../src/main/accounts/types'
import {
  disconnectFamily, familyView, fetchFamily, mergeFamilyGames, parseSessionCookie, setFamilyConnected, steamFamilyLogin, syncSteamFamily, tokenSteamId
} from '../../src/main/steam/family'
import { libraryView } from '../../src/main/views'

const ME = '76561198000000001'
const MOM = '76561198000000002'
const b64 = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
const TOKEN = `${b64({ typ: 'JWT' })}.${b64({ sub: ME, exp: 9_999_999_999 })}.assinatura`

type Route = { match: RegExp; status?: number; body: unknown }
function fakeHttp(routes: Route[], calls: string[] = []): Fetch {
  return async (url) => {
    calls.push(url)
    const r = routes.find((x) => x.match.test(url))
    if (!r) return { ok: false, status: 404, json: async () => ({}) }
    const status = r.status ?? 200
    return { ok: status >= 200 && status < 300, status, json: async () => r.body }
  }
}

const GROUP = { match: /GetFamilyGroupForUser/, body: { response: { family_groupid: '123456', family_group: { name: 'Casa', members: [{ steamid: ME }, { steamid: MOM }] } } } }
const libraryWith = (apps: unknown[]): Route => ({ match: /GetSharedLibraryApps/, body: { response: { apps } } })

let db: Db
beforeEach(() => {
  db = openDatabase(':memory:')
})

describe('acesso da Steam', () => {
  it('lê o acesso do cookie da sessão da loja, e o SteamID de dentro dele', () => {
    expect(parseSessionCookie(`${ME}%7C%7C${TOKEN}`)).toBe(TOKEN)
    expect(parseSessionCookie(`${ME}||${TOKEN}`)).toBe(TOKEN)
    expect(tokenSteamId(TOKEN)).toBe(ME)
    expect(tokenSteamId('a.b.c')).toBeNull()
  })

  it('recusa um cookie de outra conta, estragado ou com o acesso a acabar', () => {
    expect(parseSessionCookie(`${MOM}%7C%7C${TOKEN}`)).toBeNull()
    expect(parseSessionCookie('')).toBeNull()
    expect(parseSessionCookie('%')).toBeNull()
    expect(parseSessionCookie(`${ME}%7C%7Clixo`)).toBeNull()
    const old = `${b64({})}.${b64({ sub: ME, exp: 1000 })}.x`
    expect(parseSessionCookie(`${ME}%7C%7C${old}`, 900_000)).toBe(old)
    expect(parseSessionCookie(`${ME}%7C%7C${old}`, 999_000)).toBeNull()
  })

  it('o login só navega na Steam e acaba quando a loja tem a sessão aberta', () => {
    expect(steamFamilyLogin.allowedHosts).toEqual(['steampowered.com', 'steamcommunity.com'])
    expect(steamFamilyLogin.sessionCookie).toMatchObject({ url: 'https://store.steampowered.com/', name: 'steamLoginSecure' })
    expect(steamFamilyLogin.sessionCookie?.parse(`${ME}%7C%7C${TOKEN}`)).toBe(TOKEN)
  })
})

describe('fetchFamily', () => {
  it('lê a família e os jogos partilhados, sem os teus nem os excluídos', async () => {
    const calls: string[] = []
    const http = fakeHttp([
      GROUP,
      libraryWith([
        { appid: 620, name: 'Portal 2', owner_steamids: [MOM], exclude_reason: 0 },
        { appid: 570, name: 'Meu', owner_steamids: [ME, MOM] },
        { appid: 10, name: 'Excluído', owner_steamids: [MOM], exclude_reason: 3 },
        { appid: 620, name: 'Portal 2', owner_steamids: [MOM] },
        { appid: 'x', name: 'Lixo' }
      ])
    ], calls)
    const r = await fetchFamily(TOKEN, http)
    expect(r).toEqual({ kind: 'familia', name: 'Casa', members: 2, apps: [{ appId: 620, name: 'Portal 2', owners: [MOM] }] })
    expect(calls[1]).toContain('family_groupid=123456')
    expect(calls[1]).toContain('include_own=false')
    expect(calls.every((u) => u.startsWith('https://api.steampowered.com/IFamilyGroupsService/'))).toBe(true)
  })

  it('sem família: não pede a biblioteca', async () => {
    const calls: string[] = []
    const r = await fetchFamily(TOKEN, fakeHttp([{ match: /GetFamilyGroupForUser/, body: { response: { is_not_member_of_any_group: true } } }], calls))
    expect(r).toEqual({ kind: 'sem-familia' })
    expect(calls).toHaveLength(1)
  })
})

describe('biblioteca da família', () => {
  it('junta os jogos partilhados como jogos da Steam com a etiqueta Família', () => {
    mergeFamilyGames(db, [{ appId: 620, name: 'Portal 2', owners: [MOM] }])
    const card = libraryView(db, {}).find((g) => g.name === 'Portal 2')!
    expect(card.family).toBe(true)
    expect(card.platforms).toEqual(['steam'])
    expect(card.installed).toBe(false)
  })

  it('um jogo que já tens noutra loja junta-se a ele; se também o tens na Steam, não é "Família"', () => {
    const epic = repo.upsertGame(db, { name: 'Hades', coverUrl: null, preferredPlatform: 'epic', exePath: null, installed: false })
    repo.addPlatformLink(db, epic, { platform: 'epic', platformGameId: 'h', installDir: null })
    repo.markInAccount(db, 'epic', 'h')
    const own = repo.upsertGame(db, { name: 'Celeste', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: false })
    repo.addPlatformLink(db, own, { platform: 'steam', platformGameId: '504230', installDir: null })
    repo.markInAccount(db, 'steam', '504230')
    mergeFamilyGames(db, [{ appId: 1145360, name: 'Hades', owners: [MOM] }, { appId: 504230, name: 'Celeste', owners: [MOM] }])
    const lib = libraryView(db, {})
    expect(lib.filter((g) => g.name === 'Hades')).toHaveLength(1)
    expect(lib.find((g) => g.name === 'Hades')!.platforms.sort()).toEqual(['epic', 'steam'])
    expect(lib.find((g) => g.name === 'Hades')!.family).toBe(false)
    expect(lib.find((g) => g.name === 'Celeste')!.family).toBe(false)
  })

  it('quando a família deixa de partilhar: sai o que nunca jogaste; o que jogaste ou instalaste fica', () => {
    mergeFamilyGames(db, [{ appId: 1, name: 'Nunca jogado', owners: [MOM] }, { appId: 2, name: 'Jogado', owners: [MOM] }, { appId: 3, name: 'Instalado', owners: [MOM] }])
    const played = repo.findGameIdByLink(db, 'steam', '2')!
    repo.endSession(db, repo.startSession(db, played, 100), 200)
    const inst = repo.findGameIdByLink(db, 'steam', '3')!
    repo.setInstalled(db, inst, true)
    mergeFamilyGames(db, [])
    const names = libraryView(db, {}).map((g) => g.name).sort()
    expect(names).toEqual(['Instalado', 'Jogado'])
    expect(libraryView(db, {}).every((g) => !g.family)).toBe(true)
  })
})

describe('syncSteamFamily', () => {
  const http = fakeHttp([GROUP, libraryWith([{ appid: 620, name: 'Portal 2', owner_steamids: [MOM] }])])

  it('sem a ligação feita não faz nada', async () => {
    expect(await syncSteamFamily({ db, http, token: async () => TOKEN, log: () => undefined })).toBe(false)
    expect(familyView(db).status).toBe('desligado')
  })

  it('ligada: lê os jogos e guarda o nome da família e quantos são', async () => {
    setFamilyConnected(db)
    expect(await syncSteamFamily({ db, http, token: async () => TOKEN, log: () => undefined })).toBe(true)
    expect(familyView(db)).toEqual({ status: 'ligado', name: 'Casa', gameCount: 1, members: 2 })
    expect(libraryView(db, {}).map((g) => g.name)).toEqual(['Portal 2'])
  })

  it('sessão acabada (sem acesso ou 401): "expirada", e os jogos ficam até ligar outra vez', async () => {
    setFamilyConnected(db)
    await syncSteamFamily({ db, http, token: async () => TOKEN, log: () => undefined })
    await syncSteamFamily({ db, http, token: async () => null, log: () => undefined })
    expect(familyView(db).status).toBe('expirada')
    setFamilyConnected(db)
    await syncSteamFamily({ db, http: fakeHttp([{ match: /./, status: 401, body: {} }]), token: async () => TOKEN, log: () => undefined })
    expect(familyView(db).status).toBe('expirada')
    expect(libraryView(db, {}).map((g) => g.name)).toEqual(['Portal 2'])
  })

  it('acesso recusado antes do prazo: renova uma vez e continua ligada', async () => {
    setFamilyConnected(db)
    const NEW = `${TOKEN}2`
    const asked: (boolean | undefined)[] = []
    const picky: Fetch = async (url) => (url.includes(`${NEW}&`) ? http(url) : { ok: false, status: 401, json: async () => ({}) })
    await syncSteamFamily({ db, http: picky, token: async (renew) => (asked.push(renew), renew ? NEW : TOKEN), log: () => undefined })
    expect(asked).toEqual([undefined, true])
    expect(familyView(db)).toMatchObject({ status: 'ligado', gameCount: 1 })
  })

  it('recusado e sem rede para renovar: não pede para ligar outra vez', async () => {
    setFamilyConnected(db)
    const refuse = fakeHttp([{ match: /./, status: 401, body: {} }])
    await syncSteamFamily({ db, http: refuse, token: async (renew) => { if (renew) throw new Error('offline'); return TOKEN }, log: () => undefined })
    expect(familyView(db).status).toBe('ligado')
  })

  it('sem ligação à loja: não muda nada', async () => {
    setFamilyConnected(db)
    expect(await syncSteamFamily({ db, http, token: async () => { throw new Error('offline') }, log: () => undefined })).toBe(false)
    expect(familyView(db).status).toBe('ligado')
  })

  it('sem família na Steam: "sem-familia"', async () => {
    setFamilyConnected(db)
    await syncSteamFamily({ db, http: fakeHttp([{ match: /GetFamilyGroupForUser/, body: { response: { is_not_member_of_any_group: true } } }]), token: async () => TOKEN, log: () => undefined })
    expect(familyView(db)).toMatchObject({ status: 'sem-familia', gameCount: 0 })
  })

  it('desligar apaga o estado e tira os jogos da família nunca jogados', async () => {
    setFamilyConnected(db)
    await syncSteamFamily({ db, http, token: async () => TOKEN, log: () => undefined })
    disconnectFamily(db)
    expect(familyView(db)).toEqual({ status: 'desligado', name: null, gameCount: null, members: null })
    expect(libraryView(db, {})).toEqual([])
  })
})
