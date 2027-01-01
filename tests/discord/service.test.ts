import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest'
import { OWN_THEMES } from '../../src/shared/appStyle'
import { openDatabase, type Db } from '../../src/main/db/database'
import { DiscordService, FRIENDS_EVERY_MS, LOOK_DELAY_MS, PUSH_EVERY_MS, REACTIONS_EVERY_MS } from '../../src/main/discord/service'
import { unavailableSocial, type DiscordSocial, type SocialActivity, type SocialFriend } from '../../src/main/discord/social'
import { createProfileServer, friendKeys, imageVersion, type ProfilePayload, type ProfileServer } from '../../src/main/discord/profileServer'
import { friendKey } from '../../server/worker'
import type { FriendProfile, Reaction, SecretInfo } from '../../src/shared/api'
import type { ExtrasServer } from '../../src/main/discord/extrasServer'
import { cleanFriendPage, type FriendPage } from '../../src/shared/friendPage'
import { PAGE_EVERY_MS } from '../../src/main/discord/service'

const ME = { id: '111111111111', name: 'João', avatarUrl: null }

function fakeSocial(): DiscordSocial & { activities: (SocialActivity | null)[]; sent: [string, string][]; connected: boolean; list: SocialFriend[]; failSend: string | null } {
  const s = {
    activities: [] as (SocialActivity | null)[],
    sent: [] as [string, string][],
    connected: false,
    failSend: null as string | null,
    list: [
      { id: '222222222222', name: 'Diogo', avatarUrl: null, status: 'online' },
      { id: '333333333333', name: 'Rita', avatarUrl: null, status: 'offline' },
      { id: '444444444444', name: 'Ana', avatarUrl: null, status: 'idle' }
    ] as SocialFriend[],
    unavailableReason: () => null,
    resume: async () => false,
    connect: async () => void (s.connected = true),
    disconnect: async () => void (s.connected = false),
    me: () => (s.connected ? ME : null),
    accessToken: () => (s.connected ? 'acesso-123' : null),
    friends: () => (s.connected ? s.list : []),
    setActivity: async (a: SocialActivity | null) => void s.activities.push(a),
    messages: async () => [
      { id: 'm2', authorId: ME.id, text: 'bora?', at: 2000 },
      { id: 'm1', authorId: '222222222222', text: 'olá', at: 1000 }
    ],
    send: async (id: string, text: string) => {
      if (s.failSend) throw new Error(s.failSend)
      s.sent.push([id, text])
    },
    onChange: () => () => undefined
  }
  return s
}

function fakeServer(): ProfileServer & { puts: ProfilePayload[]; friends: string[][]; removed: number; stored: Record<string, FriendProfile>; pages: FriendPage[]; storedPages: Record<string, FriendPage>; pageGets: number } {
  const srv = {
    pages: [] as FriendPage[],
    storedPages: {} as Record<string, FriendPage>,
    pageGets: 0,
    putPage: async (_t: string, p: FriendPage) => {
      srv.pages.push(p)
      return 'ok' as const
    },
    getPage: async (_t: string, id: string) => {
      srv.pageGets++
      return srv.storedPages[id] ?? null
    },
    imageVersions: async () => ({}),
    putImage: async () => 'ok' as const,
    getImage: async () => null,
    puts: [] as ProfilePayload[],
    friends: [] as string[][],
    removed: 0,
    stored: {} as Record<string, FriendProfile>,
    put: async (_t: string, p: ProfilePayload, f: string[]) => {
      srv.puts.push(p)
      srv.friends.push(f)
      return 'ok' as const
    },
    remove: async () => {
      srv.removed++
      return true
    },
    get: async (_t: string, ids: string[]) => Object.fromEntries(ids.filter((id) => srv.stored[id]).map((id) => [id, srv.stored[id]]))
  }
  return srv
}

const profile = (over: Partial<FriendProfile> = {}): FriendProfile => ({
  discordId: '222222222222', discordName: 'Diogo', discordAvatarUrl: null, level: 5, title: null, titleEffect: null,
  stats: { games: 1, hours: 2, achievements: 3, legendary: 0 }, favorite: null, showcase: [], playing: null, updatedAt: 0, ...over
})

let db: Db
let social: ReturnType<typeof fakeSocial>
let server: ReturnType<typeof fakeServer>
let now: number
let level: number
let svc: DiscordService

beforeEach(() => {
  db = openDatabase(':memory:')
  social = fakeSocial()
  server = fakeServer()
  now = 10_000_000
  level = 7
  svc = new DiscordService({
    db, social, server, now: () => now, log: () => undefined,
    buildProfile: () => ({ level, title: 'Completista', titleEffect: null, stats: { games: 3, hours: 10, achievements: 20, legendary: 1 }, favorite: null, showcase: [], playing: null })
  })
})

describe('Discord', () => {
  it('sem SDK fica indisponível e não tenta ligar', async () => {
    const off = new DiscordService({ db, social: unavailableSocial('Sem SDK'), server, now: () => now, log: () => undefined, buildProfile: () => ({}) as ProfilePayload })
    expect((await off.connect())).toMatchObject({ status: 'indisponivel', detail: 'Sem SDK', friends: [] })
  })

  it('ligar envia o perfil, lê os perfis dos amigos e arruma a lista (a jogar, online, offline)', async () => {
    server.stored['222222222222'] = profile({ playing: { name: 'Peggle', since: 1 }, updatedAt: now })
    server.stored['333333333333'] = profile({ discordId: '333333333333', playing: { name: 'Velho', since: 1 }, updatedAt: now })
    const v = await svc.connect()
    expect(v.status).toBe('ligado')
    expect(v.me).toEqual(ME)
    expect(server.puts).toHaveLength(1)
    // os pets saíram na 0.19.4: o perfil partilhado já não leva o pet
    expect(server.puts[0]).not.toHaveProperty('pet')
    expect(v.friends.map((f) => [f.name, f.playing?.name ?? null, f.hasOurox])).toEqual([
      ['Diogo', 'Peggle', true],
      ['Ana', null, false],
      // offline: o "a jogar" antigo não conta
      ['Rita', null, true]
    ])
  })

  it('o perfil só segue quando muda e no máximo a cada 2 minutos; o jogo aberto passa à frente', async () => {
    await svc.connect()
    await svc.tick()
    expect(server.puts).toHaveLength(1)
    level = 8
    now += 60_000
    await svc.tick()
    expect(server.puts).toHaveLength(1)
    now += PUSH_EVERY_MS
    await svc.tick()
    expect(server.puts).toHaveLength(2)
    now += 60_000
    await svc.setPlaying({ name: 'Hades II', unlocked: 3, total: 49 })
    expect(server.puts).toHaveLength(3)
    expect(server.puts[2].playing).toEqual({ name: 'Hades II', since: now })
    expect(social.activities.at(-1)).toEqual({ details: 'Hades II', state: '3/49 conquistas', startedAt: now })
  })

  it('sem Rich Presence não mostra o jogo; sem partilha apaga o perfil do servidor', async () => {
    await svc.connect()
    await svc.setSettings({ presence: false })
    await svc.setPlaying({ name: 'Hades II' })
    expect(social.activities.at(-1)).toBeNull()
    await svc.setSettings({ shareProfile: false })
    expect(server.removed).toBe(1)
    const before = server.puts.length
    now += PUSH_EVERY_MS * 2
    level = 99
    await svc.tick()
    expect(server.puts).toHaveLength(before)
    expect(svc.settings()).toEqual({ presence: false, shareProfile: false, notifyMessages: true, reactions: true })
  })

  it('chat: só com amigos, mensagens por ordem e erros claros', async () => {
    expect(await svc.send('222222222222', 'olá')).toEqual({ ok: false, error: 'desligado' })
    await svc.connect()
    expect(await svc.chat('222222222222')).toEqual([
      { id: 'm1', mine: false, text: 'olá', at: 1000 },
      { id: 'm2', mine: true, text: 'bora?', at: 2000 }
    ])
    expect(await svc.chat('999999999999')).toEqual([])
    // uma leitura que falha mantém o que já se via
    social.messages = async () => { throw new Error('HTTPError 404') }
    expect((await svc.chat('222222222222')).map((m) => m.id)).toEqual(['m1', 'm2'])
    expect(await svc.chat('333333333333')).toEqual([])
    expect(await svc.send('222222222222', '   ')).toEqual({ ok: false, error: 'vazio' })
    expect(await svc.send('999999999999', 'olá')).toEqual({ ok: false, error: 'nao-amigo' })
    expect(await svc.send('222222222222', '  gg \r\n ')).toEqual({ ok: true })
    expect(social.sent).toEqual([['222222222222', 'gg']])
    social.failSend = 'rate limited'
    expect(await svc.send('222222222222', 'mais')).toEqual({ ok: false, error: 'limite' })
  })

  it('perfil de um amigo só para amigos', async () => {
    server.stored['222222222222'] = profile()
    await svc.connect()
    expect((await svc.friendProfile('222222222222'))?.level).toBe(5)
    expect(await svc.friendProfile('555555555555')).toBeNull()
  })

  it('desligar limpa a lista e o jogo no Discord', async () => {
    await svc.connect()
    const v = await svc.disconnect()
    expect(v).toMatchObject({ status: 'desligado', me: null, friends: [] })
    expect(social.activities.at(-1)).toBeNull()
  })
})

describe('Discord: perfil só para amigos', () => {
  it('a lista de amigos segue com o perfil, cifrada, e uma mudança na lista volta a enviar no tick seguinte', async () => {
    await svc.connect()
    expect(server.friends[0]).toEqual(friendKeys(ME.id, ['222222222222', '333333333333', '444444444444']))
    expect(server.friends[0].join(',')).not.toContain('222222222222')
    // um amigo novo no Discord: não espera pelos 2 minutos
    social.list = [...social.list, { id: '555555555555', name: 'Novo', avatarUrl: null, status: 'online' }]
    now += 31_000
    await svc.tick()
    expect(server.puts).toHaveLength(2)
    expect(server.friends[1]).toHaveLength(4)
  })

  it('a app e o servidor calculam a mesma chave de amigo', async () => {
    const [k] = friendKeys(ME.id, ['222222222222'])
    expect(k).toBe(await friendKey(ME.id, '222222222222'))
    expect(k).toMatch(/^[0-9a-f]{32}$/)
    // a chave depende do dono: o mesmo amigo de outra pessoa dá outra chave
    expect(friendKeys('999999999999', ['222222222222'])[0]).not.toBe(k)
  })

  it('o cliente manda a lista no corpo do pedido', async () => {
    let sent = ''
    const http = async (_url: string, init?: { body?: string | Uint8Array }) => {
      sent = String(init?.body ?? '')
      return { ok: true, status: 200, json: async () => ({}) }
    }
    const c = createProfileServer('https://perfis.example', http)
    expect(await c.put('t', { level: 3 } as ProfilePayload, ['a'.repeat(32)])).toBe('ok')
    expect(JSON.parse(sent)).toMatchObject({ level: 3, amigos: ['a'.repeat(32)] })
  })
})

describe('cliente do servidor de perfis', () => {
  it('manda o acesso, traduz as respostas e ignora IDs estranhos', async () => {
    const calls: [string, string | undefined][] = []
    const http = async (url: string, init?: { method?: string; headers?: Record<string, string> }) => {
      calls.push([url, init?.method])
      if (url.includes('/v1/perfis')) return { ok: true, status: 200, json: async () => ({ perfis: { '222222222222': profile() } }) }
      return { ok: false, status: 429, json: async () => ({}) }
    }
    const c = createProfileServer('https://perfis.example/', http)
    expect(await c.put('t', {} as ProfilePayload, [])).toBe('cedo')
    expect(Object.keys((await c.get('t', ['222222222222', 'x']))!)).toEqual(['222222222222'])
    expect(await c.get('t', ['x'])).toEqual({})
    expect(calls).toEqual([
      ['https://perfis.example/v1/perfil', 'PUT'],
      ['https://perfis.example/v1/perfis?ids=222222222222', undefined]
    ])
  })
  it('imagens inteiras: uma versão antiga ainda no servidor não serve', async () => {
    const bytes = new TextEncoder().encode('GIF89a-goku')
    const http = async () => ({ ok: true, status: 200, json: async () => ({}), arrayBuffer: async () => bytes.slice().buffer })
    const c = createProfileServer('https://perfis.example', http)
    expect(await c.getImage('t', '222222222222', 'banner', imageVersion(bytes))).toEqual(bytes)
    expect(await c.getImage('t', '222222222222', 'banner', 'f'.repeat(32))).toBeNull()
  })
  it('os pets saíram (0.19.4): o pet que amigos com versões antigas ainda mandam é ignorado', async () => {
    const old = { ...profile(), pet: { speciesId: 'ouro', nickname: null, level: 30, phase: 'adulto' } }
    const http = async () => ({ ok: true, status: 200, json: async () => ({ perfis: { '222222222222': old } }) })
    const got = (await createProfileServer('https://perfis.example', http).get('t', ['222222222222']))!
    expect(got['222222222222']).not.toHaveProperty('pet')
    expect(got['222222222222'].level).toBe(old.level)
  })
})

describe('Discord: mensagens novas para o overlay', () => {
  it('avisa quando um amigo escreve, mas não com as minhas mensagens', async () => {
    const s = fakeSocial()
    let emit: (kind: 'friends' | 'message', userId?: string) => void = () => undefined
    s.onChange = (cb) => { emit = cb; return () => undefined }
    const got: string[] = []
    let changed = 0
    new DiscordService({
      db, social: s, server, now: () => now, log: () => undefined, buildProfile: () => ({}) as ProfilePayload,
      changed: () => { changed++ }, onMessage: (id) => void got.push(id)
    })
    await s.connect()
    emit('message', '222222222222')
    emit('message', ME.id)
    emit('friends')
    emit('message')
    expect(got).toEqual(['222222222222'])
    expect(changed).toBe(4)
  })

  it('com "Avisar quando chega uma mensagem" desligado não aparece nada por cima do jogo', async () => {
    const s = fakeSocial()
    let emit: (kind: 'friends' | 'message', userId?: string) => void = () => undefined
    s.onChange = (cb) => { emit = cb; return () => undefined }
    const got: string[] = []
    const d = new DiscordService({
      db, social: s, server, now: () => now, log: () => undefined, buildProfile: () => ({}) as ProfilePayload,
      onMessage: (id) => void got.push(id)
    })
    await d.setSettings({ notifyMessages: false })
    await s.connect()
    emit('message', '222222222222')
    expect(got).toEqual([])
  })
})

describe('Discord: jogo aberto no perfil', () => {
  it('uma mudança de jogo logo a seguir a um envio não se perde: segue no tick seguinte', async () => {
    await svc.connect()
    expect(server.puts).toHaveLength(1)
    now += 5_000
    await svc.setPlaying({ name: 'Hades II' })
    expect(server.puts).toHaveLength(1)
    now += 30_000
    await svc.tick()
    expect(server.puts).toHaveLength(2)
    expect(server.puts[1].playing?.name).toBe('Hades II')
  })

  it('a jogar muito tempo, o perfil volta a seguir antes de os amigos o darem como velho', async () => {
    await svc.connect()
    now += 60_000
    await svc.setPlaying({ name: 'Hades II' })
    expect(server.puts).toHaveLength(2)
    now += 5 * 60_000
    await svc.tick()
    expect(server.puts).toHaveLength(2)
    now += 5 * 60_000
    await svc.tick()
    expect(server.puts).toHaveLength(3)
    expect(server.puts[2].playing?.name).toBe('Hades II')
  })

  describe('página do perfil (perfil inteiro do amigo)', () => {
    const page = (bio: string): FriendPage => cleanFriendPage({ name: 'João', page: { bio } }) as FriendPage
    let bio: string
    let paged: DiscordService
    beforeEach(() => {
      bio = 'olá'
      paged = new DiscordService({
        db, social, server, now: () => now, log: () => undefined,
        buildProfile: () => ({ level, title: null, titleEffect: null, stats: { games: 0, hours: 0, achievements: 0, legendary: 0 }, favorite: null, showcase: [], playing: null }),
        buildPage: () => page(bio)
      })
    })

    it('segue ao ligar e depois só quando muda, no máximo a cada 10 min', async () => {
      await paged.connect()
      expect(server.pages.map((p) => p.page.bio)).toEqual(['olá'])
      bio = 'nova'
      now += 60_000
      await paged.tick()
      expect(server.pages).toHaveLength(1)
      now += PAGE_EVERY_MS
      await paged.tick()
      expect(server.pages.map((p) => p.page.bio)).toEqual(['olá', 'nova'])
      now += PAGE_EVERY_MS
      await paged.tick()
      expect(server.pages).toHaveLength(2)
    })

    it('se o envio falha, não volta a tentar a cada minuto', async () => {
      let tries = 0
      server.putPage = async () => { tries++; return 'erro' as const }
      await paged.connect()
      expect(tries).toBe(1)
      now += 60_000
      await paged.tick()
      expect(tries).toBe(1)
      now += PAGE_EVERY_MS
      await paged.tick()
      expect(tries).toBe(2)
    })

    it('com a partilha desligada não segue', async () => {
      await paged.connect()
      await paged.setSettings({ shareProfile: false })
      bio = 'outra'
      now += PAGE_EVERY_MS
      await paged.tick()
      expect(server.pages).toHaveLength(1)
    })

    it('GIF grande: segue inteiro uma vez, e o amigo vê-o no banner', async () => {
      const gif = new Uint8Array(500 * 1024)
      gif.set(new TextEncoder().encode('GIF89a'))
      const v = imageVersion(gif)
      const stored: Record<string, Uint8Array> = {}
      let puts = 0
      let gets = 0
      server.imageVersions = async () => (stored.banner ? { banner: imageVersion(stored.banner) } : {})
      server.putImage = async (_t, kind, _v, bytes) => { puts++; stored[kind] = bytes; return 'ok' }
      server.getImage = async (_t, _id, kind) => { gets++; return stored[kind] ?? null }
      const withGif = { ...page('com GIF'), images: { banner: v } }
      const svc = new DiscordService({
        db, social, server, now: () => now, log: () => undefined,
        buildProfile: () => ({}) as ProfilePayload, buildPage: () => withGif, readImage: () => gif
      })
      server.storedPages['222222222222'] = withGif
      await svc.connect()
      expect(puts).toBe(1)
      now += PAGE_EVERY_MS
      await svc.tick()
      expect(puts).toBe(1)
      const banner = (await svc.friendPage('222222222222'))?.banner
      expect(banner?.kind === 'file' && banner.url.startsWith('data:image/gif;base64,R0lGODlh')).toBe(true)
      expect((await svc.friendPage('222222222222'))?.banner).toEqual(banner)
      expect([gets, server.pageGets]).toEqual([1, 1])
      // imagem por chegar: fica o banner de reserva e a abertura seguinte volta a pedir
      server.storedPages['222222222222'] = { ...withGif, images: { banner: 'f'.repeat(32) } }
      delete stored.banner
      now += PAGE_EVERY_MS
      const late = await svc.friendPage('222222222222')
      expect(late?.banner.kind).toBe('preset')
      // o ecrã sabe que falta uma imagem e volta a pedir
      expect(late?.images).toEqual({ banner: 'f'.repeat(32) })
      stored.banner = gif
      expect((await svc.friendPage('222222222222'))?.banner.kind).toBe('file')
    })

    it('banner da lista de amigos: a imagem pede-se pela versão do perfil curto e não atrasa a página', async () => {
      const gif = new Uint8Array(2000)
      gif.set(new TextEncoder().encode('GIF89a'))
      const v = imageVersion(gif)
      const asked: string[] = []
      server.getImage = async (_t, id, kind, version) => { asked.push(`${id}:${kind}:${version}`); return gif }
      const base = { scene: 'nenhum', shape: 'circulo', tint: 'original' } as const
      server.stored['222222222222'] = profile({ look: { ...base, plate: 'minha', plateImage: v } })
      server.stored['333333333333'] = profile({ look: { ...base, plate: 'cena', plateImage: v } })
      server.stored['444444444444'] = profile({ look: { ...base, plate: 'aurora' } })
      server.storedPages['222222222222'] = { ...page('do Diogo'), images: { placa: v } }
      await paged.connect()
      expect(await paged.friendPlate('222222222222')).toMatch(/^data:image\/gif;base64,/)
      expect(await paged.friendPlate('333333333333')).toMatch(/^data:image\/gif;base64,/)
      expect(await paged.friendPlate('444444444444')).toBeNull()
      expect(await paged.friendPlate('999999999999')).toBeNull()
      expect(asked).toEqual([`222222222222:placa:${v}`, `333333333333:faixa:${v}`])
      // as do cartão Novo pedem-se uma a uma, só as de amigos
      expect(await paged.friendCardImage('222222222222', 'carta2', v)).toMatch(/^data:image\/gif;base64,/)
      expect(await paged.friendCardImage('999999999999', 'carta2', v)).toBeNull()
      expect(asked.splice(2)).toEqual([`222222222222:carta2:${v}`])
      // a página do perfil não usa essa imagem: nem a pede nem fica à espera dela
      expect((await paged.friendPage('222222222222'))?.images).toBeUndefined()
      expect(asked).toHaveLength(2)
    })

    it('a página de um amigo pede-se uma vez em 5 min; quem não é amigo não', async () => {
      server.storedPages['222222222222'] = page('do Diogo')
      await paged.connect()
      expect((await paged.friendPage('222222222222'))?.page.bio).toBe('do Diogo')
      expect((await paged.friendPage('222222222222'))?.page.bio).toBe('do Diogo')
      expect(server.pageGets).toBe(1)
      expect(await paged.friendPage('999999999999')).toBeNull()
      expect(server.pageGets).toBe(1)
    })

    it('com o servidor em baixo falha, em vez de dizer que não há página; se já a leu, usa essa', async () => {
      await paged.connect()
      const read = server.getPage
      const down = async (): Promise<never> => { throw new Error('rede') }
      server.getPage = down
      await expect(paged.friendPage('222222222222')).rejects.toThrow('rede')
      // a falha não fica guardada
      server.getPage = read
      server.storedPages['222222222222'] = page('do Diogo')
      expect((await paged.friendPage('222222222222'))?.page.bio).toBe('do Diogo')
      server.getPage = down
      now += PAGE_EVERY_MS
      expect((await paged.friendPage('222222222222'))?.page.bio).toBe('do Diogo')
    })
  })
})

describe('Discord: mudanças que chegam depressa', () => {
  const page = (bio: string): FriendPage => cleanFriendPage({ name: 'João', page: { bio } }) as FriendPage
  const DIOGO = '222222222222'
  let look: string
  let changed: number
  let d: DiscordService
  beforeEach(() => {
    vi.useFakeTimers()
    look = 'um'
    changed = 0
    d = new DiscordService({
      db, social, server, now: () => now, log: () => undefined, changed: () => { changed++ },
      buildProfile: () => ({ level, title: look, titleEffect: null, stats: { games: 0, hours: 0, achievements: 0, legendary: 0 }, favorite: null, showcase: [], playing: null }),
      buildPage: () => page(look), lookKey: () => look
    })
  })
  afterEach(() => void vi.useRealTimers())
  const pass = async (ms: number): Promise<void> => {
    now += ms
    await vi.advanceTimersByTimeAsync(ms)
  }
  const bios = (): string[] => server.pages.map((p) => p.page.bio)

  it('mexer no perfil envia-o segundos depois, com várias mudanças num só envio', async () => {
    await d.connect()
    await pass(60_000)
    look = 'dois'
    d.touched()
    await pass(1_000)
    look = 'três'
    d.touched()
    await pass(LOOK_DELAY_MS)
    expect(bios()).toEqual(['um', 'três'])
    expect(server.puts.map((p) => p.title)).toEqual(['um', 'três'])
  })

  it('duas mudanças coladas: a segunda espera 10 s e não se perde', async () => {
    await d.connect()
    await pass(60_000)
    look = 'dois'
    d.touched()
    await pass(LOOK_DELAY_MS)
    look = 'três'
    d.touched()
    await pass(LOOK_DELAY_MS)
    expect(bios()).toEqual(['um', 'dois'])
    await pass(10_000)
    expect(bios()).toEqual(['um', 'dois', 'três'])
    expect(server.puts.at(-1)?.title).toBe('três')
  })

  it('o que não é aspeto não apressa nada, e com a partilha desligada nada segue', async () => {
    await d.connect()
    await pass(60_000)
    level = 8
    d.touched()
    await pass(20_000)
    expect(server.puts).toHaveLength(1)
    await d.setSettings({ shareProfile: false })
    look = 'dois'
    d.touched()
    await pass(20_000)
    expect(server.puts).toHaveLength(1)
    expect(bios()).toEqual(['um'])
  })

  it('a página de um amigo volta a pedir-se quando ele a muda, e só então', async () => {
    server.stored[DIOGO] = profile({ pageAt: 1 })
    server.storedPages[DIOGO] = page('antes')
    await d.connect()
    expect((await d.friendPage(DIOGO))?.page.bio).toBe('antes')
    now += FRIENDS_EVERY_MS * 20
    await d.friendPage(DIOGO)
    expect(server.pageGets).toBe(1)
    server.stored[DIOGO] = profile({ pageAt: 2 })
    server.storedPages[DIOGO] = page('depois')
    await d.refreshFriends()
    expect((await d.friendPage(DIOGO))?.page.bio).toBe('depois')
  })

  it('só avisa os ecrãs quando algo mudou, e uma falha não apaga os amigos', async () => {
    server.stored[DIOGO] = profile()
    await d.connect()
    changed = 0
    now += 60_000
    await d.tick()
    expect(changed).toBe(0)
    const get = server.get
    server.get = async () => null
    now += 60_000
    await d.tick()
    expect(d.view().friends.find((f) => f.id === DIOGO)?.hasOurox).toBe(true)
    server.get = get
    server.stored[DIOGO] = profile({ level: 6 })
    now += 60_000
    await d.tick()
    expect(changed).toBe(1)
    expect((await d.friendProfile(DIOGO))?.level).toBe(6)
  })
})

describe('conjuntos com código e reações', () => {
  const VEU = { set: { key: 'veu', name: 'O véu', colors: { acc: '#FF5148', ac2: '#5E0D12', cd: '#1A1114', fd: '#0C0709' }, look: { shape: 'escudo', nameFx: 'cortado', outline: 'x:veu' }, fx: null, frame: null }, art: { cena: 'data:image/webp;base64,AAAA' } } as SecretInfo
  let extras: ExtrasServer
  let waiting: Reaction[]
  let online: boolean
  let d: DiscordService
  beforeEach(async () => {
    waiting = []
    online = true
    const open = new Set<string>()
    extras = {
      sets: async () => (online ? [{ key: 'veu', name: 'O véu', blur: null, open: open.has('veu') }] : null),
      set: async (_t, key, owner) => (online && (owner || open.has(key)) ? VEU : null),
      useCode: async (_t, code) => { if (code !== 'CERTO') return { ok: false, error: 'invalido' }; open.add('veu'); return { ok: true, key: 'veu', name: 'O véu' } },
      scenes: async () => null, scene: async () => null, themes: async () => null, items: async () => null,
      react: async () => 'ok',
      reactions: async () => waiting.splice(0),
      owner: async () => null, createCode: async () => '', cancelCode: async () => undefined, uploadSet: async () => undefined
    }
    d = new DiscordService({ db, social, server, extras, now: () => now, log: () => undefined, buildProfile: () => ({}) as ProfilePayload })
    await d.connect()
  })

  it('um conjunto aberto continua a ver-se sem rede e com o Discord desligado', async () => {
    expect(await d.useCode('ERRADO')).toEqual({ ok: false, error: 'invalido' })
    expect(d.openSets()).toEqual([])
    expect((await d.useCode('CERTO')).ok).toBe(true)
    expect(d.openSets()).toEqual(['veu'])
    expect(await d.secretSet('veu', null)).toEqual(VEU)
    online = false
    expect(await d.secretSet('veu', null)).toEqual(VEU)
    await d.disconnect()
    expect(await d.secretSet('veu', null)).toEqual(VEU)
    expect(await d.secretSets()).toEqual([{ key: 'veu', name: 'O véu', blur: null, open: true }])
    expect(await d.useCode('CERTO')).toEqual({ ok: false, error: 'sem-sessao' })
  })

  it('cancelado pelo dono, deixa de contar como aberto', async () => {
    await d.useCode('CERTO')
    extras.sets = async () => [{ key: 'veu', name: 'O véu', blur: null, open: false }]
    await d.secretSets()
    expect(d.openSets()).toEqual([])
    extras.set = async () => null
    expect(await d.secretSet('veu', null)).toBeNull()
  })

  it('só pede o conjunto de quem é meu amigo', async () => {
    expect(await d.secretSet('veu', '222222222222')).toEqual(VEU)
    expect(await d.secretSet('veu', '999999999999')).toBeNull()
  })

  it('as reações chegam de 3 em 3 minutos, entregam-se uma vez e podem desligar-se', async () => {
    const r: Reaction = { from: '222222222222', name: 'Diogo', kind: 'coracao', at: 1 }
    waiting.push(r)
    now += 60_000
    await d.tick()
    expect(d.takeReactions()).toEqual([])
    now += REACTIONS_EVERY_MS
    await d.tick()
    expect(d.takeReactions()).toEqual([r])
    expect(d.takeReactions()).toEqual([])
    await d.setSettings({ reactions: false })
    waiting.push(r)
    now += REACTIONS_EVERY_MS
    await d.tick()
    await d.setSettings({ reactions: true })
    expect(d.takeReactions()).toEqual([])
    expect(await d.sendReaction('999999999999', 'raio')).toBe('falhou')
    expect(await d.sendReaction('222222222222', 'raio')).toBe('ok')
  })
})

describe('cenas do cartão com código', () => {
  const FRIEND = '222222222222'
  const VIDEO = new Uint8Array([1, 2, 3]), CANTO = new Uint8Array([9])
  let mine: string[]
  let theirs: string[]
  let online: boolean
  let asked: string[]
  let saved: Map<string, Uint8Array<ArrayBuffer>>
  let d: DiscordService
  let themes: string[]
  const NAMES: Record<string, string> = { tempestade: 'Tempestade', pesca: 'Dia de pesca' }
  beforeEach(async () => {
    mine = []; theirs = []; themes = []; asked = []; online = true; saved = new Map()
    const extras = {
      sets: async () => [], set: async () => null, react: async () => 'ok', reactions: async () => [], owner: async () => null,
      createCode: async () => '', cancelCode: async () => undefined, uploadSet: async () => undefined,
      useCode: async (_t: string, code: string) => { if (code === 'TEMA') { themes = ['urso']; return { ok: true, key: 'urso', name: 'Dia de pesca', theme: true } } if (code !== 'CENA') return { ok: true, key: 'veu', name: 'O véu' }; mine.push('pesca'); return { ok: true, key: 'pesca', name: NAMES.pesca, scene: true } },
      scenes: async (_t: string, owner: string | null) => (online ? (owner ? theirs : mine).map((key) => ({ key, name: NAMES[key] })) : null),
      themes: async () => (online ? themes : null),
      scene: async (_t: string, key: string, part: string, owner: string | null) => {
        asked.push(`${key}-${part}`)
        if (themes.includes(key)) return online ? VIDEO : null
        return online && (owner ? theirs : mine).includes(key) ? (part === 'canto' ? CANTO : VIDEO) : null
      }
    } as unknown as ExtrasServer
    d = new DiscordService({
      db, social, server, extras, now: () => now, log: () => undefined, buildProfile: () => ({}) as ProfilePayload,
      sceneFiles: { read: (n) => saved.get(n) ?? null, write: (n, b) => void saved.set(n, new Uint8Array(b)) }
    })
    await d.connect()
  })

  it('o código de uma cena abre a cena e não um conjunto', async () => {
    expect(d.openScenes()).toEqual([])
    expect(await d.useCode('CENA')).toMatchObject({ ok: true, scene: true })
    expect(d.openScenes()).toEqual(['pesca'])
    expect(d.openSets()).toEqual([])
    await d.useCode('OUTRO')
    expect(d.openScenes()).toEqual(['pesca'])
  })

  it('os ficheiros descem uma vez e ficam no PC, também sem rede', async () => {
    expect(await d.cardScene('pesca', null)).toBeNull()
    await d.useCode('CENA')
    expect(await d.cardScene('pesca', null)).toEqual({ video: VIDEO, canto: CANTO })
    asked = []
    online = false
    expect(await d.cardScene('pesca', null)).toEqual({ video: VIDEO, canto: CANTO })
    expect(asked).toEqual([])
    expect(await d.cardScenes()).toEqual([{ key: 'pesca', name: 'Dia de pesca' }])
  })

  it('aberta noutro aparelho, também se vê neste', async () => {
    mine = ['tempestade']
    expect(await d.cardScene('tempestade', null)).toEqual({ video: VIDEO })
    expect(d.openScenes()).toEqual(['tempestade'])
  })

  it('no cartão de um amigo só passa a cena que ele abriu, mesmo com os ficheiros já no PC', async () => {
    await d.useCode('CENA')
    await d.cardScene('pesca', null)
    expect(await d.cardScene('pesca', FRIEND)).toBeNull()
    theirs = ['pesca']
    expect(await d.cardScene('pesca', FRIEND)).toEqual({ video: VIDEO, canto: CANTO })
    expect(await d.cardScene('pesca', '999999999999')).toBeNull()
  })

  it('o tema só meu desce uma vez e fica no PC, também sem rede', async () => {
    expect(await d.ownThemes()).toEqual([])
    expect(await d.useCode('TEMA')).toMatchObject({ ok: true, theme: true })
    expect(d.openSets()).toEqual([])
    expect(await d.ownThemes()).toEqual(['urso'])
    const files = await d.ownTheme('urso')
    expect(Object.keys(files!).sort()).toEqual([...OWN_THEMES[0].parts].sort())
    asked = []; online = false
    expect(await d.ownThemes()).toEqual(['urso'])
    expect(await d.ownTheme('urso')).toEqual(files)
    expect(asked).toEqual([])
    // não aparece entre as cenas do cartão
    expect(d.openScenes()).toEqual([])
  })

  it('quem não é dono do tema não o tem nem o pede, e perde-o se o servidor o tirar', async () => {
    expect(await d.ownThemes()).toEqual([])
    expect(await d.ownTheme('urso')).toBeNull()
    expect(asked).toEqual([])
    themes = ['urso']
    expect(await d.ownTheme('urso')).not.toBeNull()
    themes = []
    expect(await d.ownThemes()).toEqual([])
    expect(await d.ownTheme('urso')).toBeNull()
  })

  it('as poses do cavaleiro vêm com a cena dele, e no cartão de um amigo só se ele a abriu', async () => {
    expect(await d.cardFigure('cav-salto', null)).toBeNull()
    mine = ['tempestade']
    expect(await d.cardFigure('cav-salto', null)).toEqual(VIDEO)
    expect(asked).toContain('tempestade-cav-salto')
    expect(await d.cardFigure('cav-salto', FRIEND)).toBeNull()
    theirs = ['tempestade']
    expect(await d.cardFigure('cav-salto', FRIEND)).toEqual(VIDEO)
    expect(await d.cardFigure('cav-salto', '999999999999')).toBeNull()
  })

  it('uma chave que a app não conhece não vai ao servidor', async () => {
    expect(await d.cardScene('../segredo', FRIEND)).toBeNull()
    expect(asked).toEqual([])
  })
})

describe('envios demorados', () => {
  const page = cleanFriendPage({ page: {} })!
  it('desligar a partilha com o perfil a caminho apaga-o outra vez no fim', async () => {
    const server = fakeServer()
    const order: string[] = []
    let arrive = (): void => undefined
    server.put = () => new Promise((r) => { arrive = () => { order.push('chegou'); r('ok') } })
    server.remove = async () => { order.push('apagar'); return true }
    const svc = new DiscordService({ db: openDatabase(':memory:'), social: fakeSocial(), server, now: () => 1e9, log: () => undefined, buildProfile: () => ({}) as never })
    void svc.connect()
    await vi.waitFor(() => expect(arrive).not.toBe(undefined))
    await new Promise((r) => setTimeout(r, 5))
    await svc.setSettings({ shareProfile: false })
    arrive()
    await vi.waitFor(() => expect(order).toEqual(['apagar', 'chegou', 'apagar']))
  })

  it('página recusada por ir cedo demais: segue uns segundos depois, não daqui a 10 minutos', async () => {
    let now = 1e9
    const server = fakeServer()
    const answers = ['cedo', 'ok'] as const
    let asked = 0
    server.putPage = async () => answers[asked++] ?? 'ok'
    const svc = new DiscordService({ db: openDatabase(':memory:'), social: fakeSocial(), server, now: () => now, log: () => undefined, buildProfile: () => ({}) as never, buildPage: () => page })
    await svc.connect()
    await vi.waitFor(() => expect(asked).toBe(1))
    await new Promise((r) => setTimeout(r, 5))
    await svc.pushPage()
    expect(asked).toBe(1)
    now += 11_000
    await svc.pushPage()
    expect(asked).toBe(2)
  })
})
