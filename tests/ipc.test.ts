import { cleanCardFree } from '../src/shared/cardFree'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { openDatabase, type Db } from '../src/main/db/database'
import { recomputeProgress } from '../src/main/steam/sync'
import * as repo from '../src/main/db/repo'
import { DEFAULT_APP_STYLE } from '../src/shared/appStyle'
import { createHandlers, readAppearance, registerIpc, upgradeSavedLook, type Handlers, type IpcDeps } from '../src/main/ipc'
import type { Cipher, SecretStore } from '../src/main/secrets'
import { loadSteamKey } from '../src/main/secrets'
import { SteamKeyError, SteamOfflineError, SteamPrivateProfileError, type SteamApi } from '../src/main/steam/api'
import { treeFs } from './platform/drivesFake'
import { defaultOverlayLayout } from '../src/shared/overlayLayout'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { readCustomCover } from '../src/main/library/customCovers'
import { applyTheme } from '../src/shared/appStyle'
import { setSystemLook } from '../src/main/windows/settings'

const KEY = 'a'.repeat(32)

function memStore(): SecretStore {
  const m = new Map<string, Buffer>()
  return {
    isAvailable: () => true,
    write: (n, d) => void m.set(n, d),
    read: (n) => m.get(n) ?? null,
    remove: (n) => void m.delete(n)
  }
}
const cipher: Cipher = {
  isAvailable: () => true,
  encrypt: (s) => Buffer.from('enc:' + s),
  decrypt: (b) => b.toString().slice(4)
}

let db: Db
let h: Handlers
let deps: IpcDeps
let store: SecretStore
let opened: string[]
let watched: [number, string][]
let triggered: number
let summary: () => Promise<{ name: string; avatarUrl: string }>
let steamId: string | null
let themes: unknown[]
let gameId: number
let changed: number

beforeEach(() => {
  db = openDatabase(':memory:')
  store = memStore()
  opened = []
  watched = []
  triggered = 0
  themes = []
  changed = 0
  steamId = '7656'
  summary = async () => ({ name: 'Joao', avatarUrl: 'http://av' })
  gameId = repo.upsertGame(db, { name: 'DS3', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
  repo.addPlatformLink(db, gameId, { platform: 'steam', platformGameId: '374320', installDir: 'C:\\ds3' })
  repo.addPlatformLink(db, gameId, { platform: 'epic', platformGameId: 'abc', installDir: null })
  deps = {
    db,
    opener: {
      openExternal: async (u) => void opened.push(u),
      spawnDetached: async () => undefined
    },
    watcher: { watch: (id, dir) => void watched.push([id, dir]) },
    store,
    cipher,
    createApi: () => ({ playerSummary: () => summary() }) as unknown as SteamApi,
    resolveSteamId: async () => steamId,
    triggerCycle: async () => void triggered++,
    applyAppearance: (a) => void themes.push(a),
    onChanged: () => void changed++,
    now: () => 2_000_000_000_000
  }
  h = createHandlers(deps)
})

/** o Big Picture de origem: tema do Ourox */
const BP = { theme: 'ourox', tint: null, sounds: true, bigText: false, color: 0 } as const

describe('getGame', () => {
  it('devolve 2 listas separadas por origin', async () => {
    const a = repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName: 'A', name: 'A', description: null, iconUrl: null, rarityPct: 3, xp: 100 })
    repo.unlock(db, a, 10)
    repo.upsertAchievement(db, { gameId, origin: 'app', platform: null, apiName: 'primeira-sessao', name: 'P', description: null, iconUrl: null, rarityPct: null, xp: 25 })
    const g = await h.getGame(gameId)
    expect(g.official.map((x) => x.origin)).toEqual(['platform'])
    expect(g.app.map((x) => x.origin)).toEqual(['app'])
  })
})

describe('setSteamKey', () => {
  it("'abc' → formato e nada guardado", async () => {
    expect(await h.setSteamKey('abc')).toEqual({ ok: false, error: 'formato' })
    expect(loadSteamKey(store, cipher)).toBeNull()
  })

  it('sem SteamID: mantém a chave, estado sem-conta', async () => {
    steamId = null
    expect(await h.setSteamKey(KEY)).toEqual({ ok: false, error: 'sem-conta' })
    expect(loadSteamKey(store, cipher)).toBe(KEY)
    expect(repo.getSyncState(db, 'steam_status')).toBe('sem-conta')
  })

  it('chave rejeitada pela Steam: remove a chave', async () => {
    summary = async () => { throw new SteamKeyError() }
    expect(await h.setSteamKey(KEY)).toEqual({ ok: false, error: 'chave' })
    expect(loadSteamKey(store, cipher)).toBeNull()
    expect(triggered).toBe(0)
  })

  it('chave nova recusada não apaga a que já funcionava', async () => {
    expect(await h.setSteamKey(KEY)).toEqual({ ok: true, name: 'Joao' })
    repo.setSyncState(db, 'steam_status', 'ok')
    summary = async () => { throw new SteamKeyError() }
    const other = 'B'.repeat(32)
    expect(await h.setSteamKey(other)).toEqual({ ok: false, error: 'chave' })
    expect(loadSteamKey(store, cipher)).toBe(KEY)
    expect(repo.getSyncState(db, 'steam_status')).toBe('ok')
  })

  it('perfil privado: mantém a chave', async () => {
    summary = async () => { throw new SteamPrivateProfileError() }
    expect(await h.setSteamKey(KEY)).toEqual({ ok: false, error: 'perfil-privado' })
    expect(loadSteamKey(store, cipher)).toBe(KEY)
    expect(repo.getSyncState(db, 'steam_status')).toBe('perfil-privado')
  })

  it('offline: mantém a chave', async () => {
    summary = async () => { throw new SteamOfflineError('network') }
    expect(await h.setSteamKey(KEY)).toEqual({ ok: false, error: 'offline' })
    expect(loadSteamKey(store, cipher)).toBe(KEY)
  })

  it('sucesso: guarda perfil, dispara ciclo e devolve o nome', async () => {
    expect(await h.setSteamKey(`  ${KEY} `)).toEqual({ ok: true, name: 'Joao' })
    expect(repo.getProfile(db)).toMatchObject({ name: 'Joao', avatarUrl: 'http://av' })
    expect(triggered).toBe(1)
  })
})

describe('setFeaturedBadges', () => {
  it('rejeita mais de 3', async () => {
    for (const id of ['completista', 'multiplataforma', 'cacador-lendarias', 'maratonista']) repo.setBadge(db, id, 1, 1)
    await expect(h.setFeaturedBadges(['completista', 'multiplataforma', 'cacador-lendarias', 'maratonista'])).rejects.toThrow()
  })
  it('rejeita distintivos sem grau', async () => {
    repo.setBadge(db, 'completista', 0, 0)
    await expect(h.setFeaturedBadges(['completista'])).rejects.toThrow()
    await expect(h.setFeaturedBadges(['inexistente'])).rejects.toThrow()
  })
  it('guarda JSON', async () => {
    repo.setBadge(db, 'completista', 1, 1)
    await h.setFeaturedBadges(['completista'])
    expect(repo.getProfile(db).featuredBadges).toBe('["completista"]')
  })
})

describe('setTitle', () => {
  it('só títulos disponíveis ou null', async () => {
    repo.setBadge(db, 'completista', 3, 10)
    await h.setTitle('Novato')
    expect(repo.getProfile(db).title).toBe('Novato')
    // os distintivos saíram: os títulos deles já não são aceites
    await expect(h.setTitle('Completista')).rejects.toThrow()
    await expect(h.setTitle('Fénix')).rejects.toThrow()
    await h.setTitle(null)
    expect(repo.getProfile(db).title).toBeNull()
  })

  it('setTitle regista a escolha (também null): recomputeProgress não volta a atribuir', async () => {
    const id = repo.upsertGame(db, { name: 'G', coverUrl: null, preferredPlatform: null, exePath: null, installed: true })
    for (let i = 0; i < 14; i++) {
      const start = Math.floor(new Date(2026, 0, 1 + i, 12, 0, 0).getTime() / 1000)
      repo.endSession(db, repo.startSession(db, id, start), start + 60)
    }
    recomputeProgress(db, 2_000_000_000)
    expect(repo.getProfile(db).title).toBe('Novato')
    await h.setTitle(null)
    expect(repo.getSyncState(db, 'title_chosen')).toBe('1')
    recomputeProgress(db, 2_000_000_000)
    expect(repo.getProfile(db).title).toBeNull()
  })
})

describe('notícias da Steam', () => {
  it('getNews pede à Steam pelos jogos com appid e guarda 30 min; sem http devolve vazio', async () => {
    expect(await h.getNews()).toEqual([])
    const urls: string[] = []
    deps.http = async (url) => { urls.push(url); return { ok: true, status: 200, json: async () => ({ appnews: { newsitems: [{ gid: '9', title: 'Patch', contents: 'x', date: 5, feed_type: 1 }] } }) } }
    h = createHandlers(deps)
    const out = await h.getNews()
    expect(out).toEqual([{ id: '9', gameId, gameName: 'DS3', steamAppId: 374320, title: 'Patch', excerpt: 'x', date: 5 }])
    expect(urls).toHaveLength(1)
    expect(urls[0]).toContain('appid=374320')
    await h.getNews()
    expect(urls).toHaveLength(1)
  })
  it('openNews só abre endereços da loja da Steam feitos com números', async () => {
    await h.openNews(374320, '123')
    expect(opened.at(-1)).toBe('https://store.steampowered.com/news/app/374320/view/123')
    await expect(h.openNews(374320, 'https://mau.example')).rejects.toThrow()
    await expect(h.openNews(-1, '1')).rejects.toThrow()
  })
})

describe('capturePart (retrato do cartão)', () => {
  it('fotografa a parte pedida e recusa medidas que não fazem sentido', async () => {
    const asked: unknown[] = []
    h = createHandlers({ ...deps, capture: async (a) => { asked.push(a); return new Uint8Array([7]) } })
    const area = { x: 10, y: 20, width: 320, height: 470 }
    expect(await h.capturePart(area)).toEqual(new Uint8Array([7]))
    for (const bad of [null, {}, { ...area, width: 0 }, { ...area, x: -1 }, { ...area, y: 1.5 }, { ...area, height: 99_999 }, { ...area, width: '320' }]) {
      expect(await h.capturePart(bad as never)).toBeNull()
    }
    expect(asked).toEqual([area])
  })

  it('sem janela não há fotografia', async () => {
    expect(await h.capturePart({ x: 0, y: 0, width: 10, height: 10 })).toBeNull()
  })
})

describe('perfil v2', () => {
  it('títulos de nível ficam disponíveis com o nível; título livre até 24 caracteres', async () => {
    await h.setTitle('Novato')
    expect(repo.getProfile(db).title).toBe('Novato')
    await expect(h.setTitle('Aprendiz')).rejects.toThrow()
    repo.saveProfile(db, { xpTotal: 1_000_000 })
    await h.setTitle('Aprendiz')
    expect((await h.getProfile()).availableTitles).toContain('Aprendiz')
    await h.setTitle('  Rei dos Souls ', true)
    expect(repo.getProfile(db).title).toBe('Rei dos Souls')
    expect((await h.getProfile()).titleCustom).toBe(true)
    await expect(h.setTitle('x'.repeat(25), true)).rejects.toThrow()
    await expect(h.setTitle('   ', true)).rejects.toThrow()
    await h.setTitle('Novato')
    expect((await h.getProfile()).titleCustom).toBe(false)
  })

  it('efeitos do título só abrem com o nível', async () => {
    await h.setTitleEffect('liso')
    await expect(h.setTitleEffect('prisma')).rejects.toThrow()
    await expect(h.setTitleEffect('nada')).rejects.toThrow()
    expect((await h.getProfile()).titleEffect).toBe('liso')
  })

  it('o que abre com uma etiqueta só se usa depois de a ganhar', async () => {
    const custom = (await h.getProfile()).custom
    await expect(h.setProfileLook({ emblem: null, tags: ['coroado'] })).rejects.toThrow('Etiqueta não disponível')
    await expect(h.setTitleEffect('ouro')).rejects.toThrow()
    await expect(h.setProfileCustom({ ...custom, tagFx: { coroado: 'liquido' } })).rejects.toThrow('Etiqueta Coroado')
    await expect(h.setProfileCustom({ ...custom, frame: 'chifres' })).rejects.toThrow('Etiqueta Realeza')
    await expect(h.setProfileCustom({ ...custom, stickers: [{ key: 'coroa', x: 50, y: 50, size: 84, turn: 0 }] })).rejects.toThrow('nível 15')
    await h.setProfileCustom({ ...custom, tagFx: { 'bronze-folha': 'neon' }, stickers: [{ key: 'st-gato', x: 50, y: 50, size: 84, turn: 0 }] })
    repo.setSyncState(db, 'tags_earned', JSON.stringify(['coroado', 'realeza', 'fora-de-serie']))
    repo.setSyncState(db, 'tags_unseen', JSON.stringify(['coroado']))
    await h.setProfileLook({ emblem: null, tags: ['coroado'] })
    await h.setTitleEffect('ouro')
    await h.setProfileCustom({ ...custom, tagFx: { coroado: 'liquido' }, frame: 'chifres' })
    const p = await h.getProfile()
    expect(p).toMatchObject({ tags: ['coroado'], titleEffect: 'ouro', custom: { tagFx: { coroado: 'liquido' }, frame: 'chifres' }, newTags: ['coroado'] })
    await h.markTagsSeen()
    expect((await h.getProfile()).newTags).toEqual([])
  })

  it('banner pré-definido, ficheiro do jogador e avatar', async () => {
    const { mkdtempSync, readdirSync } = await import('fs')
    const { tmpdir } = await import('os')
    const { join } = await import('path')
    const dir = join(mkdtempSync(join(tmpdir(), 'ag-')), 'perfil')
    h = createHandlers({ ...deps, mediaDir: dir })
    expect((await h.getProfile()).banner).toEqual({ kind: 'preset', key: 'montanhas' })
    await h.setBannerPreset('aurora')
    expect((await h.getProfile()).banner).toEqual({ kind: 'preset', key: 'aurora' })
    await expect(h.setBannerPreset('nada')).rejects.toThrow()
    const gif = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'binary').toString('base64')
    await h.setProfileMedia('banner', { base64: gif })
    const p = await h.getProfile()
    expect(p.banner.kind).toBe('file')
    expect(p.banner.kind === 'file' && p.banner.url.startsWith('data:image/gif;base64,')).toBe(true)
    await expect(h.setProfileMedia('banner', { base64: Buffer.from('não é imagem').toString('base64') })).rejects.toThrow('Só PNG, JPG, WebP ou GIF')
    await h.setProfileMedia('avatar', { base64: gif })
    expect((await h.getProfile()).customAvatarUrl).toMatch(/^data:image\/gif/)
    expect(readdirSync(dir).sort()).toEqual(['avatar.gif', 'banner.gif'])
    await h.setProfileMedia('banner', null)
    expect((await h.getProfile()).banner).toEqual({ kind: 'preset', key: 'montanhas' })
    await h.setProfileMedia('avatar', null)
    expect((await h.getProfile()).customAvatarUrl).toBeNull()
    expect(readdirSync(dir)).toEqual([])
    // fundo da página: carregar passa o fundo para a imagem; apagar volta à arte do jogo
    await h.setProfileMedia('fundo', { base64: gif })
    let pf = await h.getProfile()
    expect(pf.backgroundUrl).toMatch(/^data:image\/gif/)
    expect(pf.custom.background).toBe('imagem')
    await h.setProfileMedia('fundo', null)
    pf = await h.getProfile()
    expect(pf.backgroundUrl).toBeNull()
    expect(pf.custom.background).toBe('jogo')
  })

  it('cartão Novo: as imagens leem-se pelo lugar, saem quando deixam o cartão, e o cavaleiro precisa do código', async () => {
    const { mkdtempSync, readdirSync } = await import('fs')
    const { tmpdir } = await import('os')
    const { join } = await import('path')
    const dir = join(mkdtempSync(join(tmpdir(), 'ag-')), 'perfil')
    h = createHandlers({ ...deps, mediaDir: dir })
    const gif = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'binary').toString('base64')
    await h.setProfileMedia('carta1', { base64: gif })
    await h.setProfileMedia('carta2', { base64: gif })
    const put = async (pieces: object[], cardStyle: 'classica' | 'nova' = 'nova'): Promise<void> =>
      h.setProfileCustom({ ...(await h.getProfile()).custom, cardStyle, cardFree: cleanCardFree({ front: { pieces } }) })
    await put([{ t: 'st', img: 'carta1' }, { t: 'st', img: 'carta2' }])
    await expect(put([{ t: 'per', img: 'cav-salto' }])).rejects.toThrow('só abre com um código')
    let p = await h.getProfile()
    expect(Object.keys(p.cardImages)).toEqual(['carta1', 'carta2'])
    expect(await h.getCardImage('carta1', null, '')).toMatch(/^data:image\/gif/)
    expect(await h.getCardImage('banner' as 'carta1', null, '')).toBeNull()
    // passar para a Clássica guarda tudo; tirar a peça apaga a imagem
    await put([{ t: 'st', img: 'carta1' }, { t: 'st', img: 'carta2' }], 'classica')
    expect(readdirSync(dir).sort()).toEqual(['carta1.gif', 'carta2.gif'])
    await put([{ t: 'st', img: 'carta2' }])
    p = await h.getProfile()
    expect(Object.keys(p.cardImages)).toEqual(['carta2'])
    expect(readdirSync(dir)).toEqual(['carta2.gif'])
  })

  it('imagem da lista de amigos: carregar escolhe-a, apagar volta a Nenhuma, e não passa de 1,5 MB', async () => {
    const { mkdtempSync } = await import('fs')
    const { tmpdir } = await import('os')
    const { join } = await import('path')
    h = createHandlers({ ...deps, mediaDir: join(mkdtempSync(join(tmpdir(), 'ag-')), 'perfil') })
    const gif = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'binary').toString('base64')
    await h.setProfileMedia('placa', { base64: gif })
    let p = await h.getProfile()
    expect(p.plateUrl).toMatch(/^data:image\/gif/)
    expect(p.custom.plate).toBe('minha')
    // quem entretanto escolheu outro banner fica com ele
    await h.setProfileCustom({ ...p.custom, plate: 'aurora' })
    await h.setProfileMedia('placa', null)
    p = await h.getProfile()
    expect([p.plateUrl, p.custom.plate]).toEqual([null, 'aurora'])
    await h.setProfileMedia('placa', { base64: gif })
    await h.setProfileMedia('placa', null)
    expect((await h.getProfile()).custom.plate).toBe('nenhuma')
    const grande = Buffer.concat([Buffer.from(gif, 'base64'), Buffer.alloc(1.5 * 1024 * 1024)]).toString('base64')
    await expect(h.setProfileMedia('placa', { base64: grande })).rejects.toThrow('Ficheiro maior do que 1,5 MB')
    // a faixa do banner não muda a escolha
    await h.setProfileMedia('faixa', { base64: gif })
    p = await h.getProfile()
    expect([p.hasStrip, p.custom.plate]).toEqual([true, 'nenhuma'])
  })

  it('perfil à medida: guarda a cor, o nome a mostrar e as secções; molduras abrem com o nível', async () => {
    const base = (await h.getProfile()).custom
    expect(base.accent).toBe('jogo')
    await h.setProfileCustom({ ...base, accent: '#12ab34', displayName: '  Kellen ', order: ['vitrine', 'numeros'], hidden: ['mapa'] } as never)
    const p = await h.getProfile()
    expect(p.name).toBe('Kellen')
    expect(p.steamName).toBe(repo.getProfile(db).name)
    // o Início e o Big Picture também mostram o nome escolhido
    expect((await h.getHome()).profile.name).toBe('Kellen')
    expect(p.custom.accent).toBe('#12AB34')
    expect(p.custom.order.slice(0, 2)).toEqual(['vitrine', 'mapa'])
    expect(p.custom.order).toHaveLength(14)
    expect(p.custom.hidden).toEqual(['mapa'])
    // o ecrã não as escondeu: ficam ligadas
    expect(p.custom.optIn).toHaveLength(6)
    // um conjunto fechado só se guarda com o código; o que já veio do outro aparelho não impede de mudar o resto
    await expect(h.setProfileCustom({ ...base, scene: 'x:veu' })).rejects.toThrow('só abre com um código')
    const saved = repo.getSyncState(db, 'profile_custom')
    repo.setSyncState(db, 'profile_custom', JSON.stringify({ ...base, scene: 'x:veu' }))
    await h.setProfileCustom({ ...base, scene: 'x:veu', cardPhrase: 'olá' })
    expect((await h.getProfile()).custom).toMatchObject({ scene: 'x:veu', cardPhrase: 'olá' })
    repo.setSyncState(db, 'profile_custom', saved ?? '')
    await expect(h.setProfileCustom({ ...base, frame: 'aura' })).rejects.toThrow('abre no nível 50')
    await expect(h.setProfileCustom({ ...base, accent: 'roxo' })).rejects.toThrow('Cor inválida')
    await expect(h.setProfileCustom({ ...base, displayName: 'x'.repeat(25) })).rejects.toThrow()
    repo.saveProfile(db, { xpTotal: 1_000_000_000 })
    await h.setProfileCustom({ ...base, frame: 'aura' })
    expect((await h.getProfile()).custom.frame).toBe('aura')
  })
})

describe('overlay à medida (ipc)', () => {
  it('guarda a disposição, mas o atalho do chat só muda depois de registado', async () => {
    let changed = 0
    const taken = new Set(['CommandOrControl+Alt+Enter'])
    const hh = createHandlers({ ...deps, overlay: { data: () => ({ game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, tracker: { followed: [], suggestions: [], staleAt: null }, achievements: { total: 0, unlocked: 0 }, hotkey: '' }), media: () => null, control: () => undefined, close: () => undefined, setHotkey: () => true, setChatHotkey: (a) => !taken.has(a), layoutChanged: () => { changed++ } } })
    expect(await hh.getOverlayLayout()).toEqual(defaultOverlayLayout())
    const l = defaultOverlayLayout()
    l.widgets.hora = { overlay: false, pinned: true, x: 20, y: 9 }
    l.opacity = 50
    const saved = await hh.setOverlayLayout({ ...l, chatHotkey: 'CommandOrControl+Alt+K' })
    expect(saved.widgets.hora).toEqual({ overlay: false, pinned: true, x: 20, y: 9 })
    expect(saved.chatHotkey).toBe('CommandOrControl+Shift+Enter')
    expect(changed).toBe(1)
    expect((await hh.getSettings()).overlayLayout.opacity).toBe(50)
    expect(await hh.setChatHotkey('Ctrl+Alt+Enter')).toEqual({ ok: false, hotkey: 'CommandOrControl+Shift+Enter' })
    expect(await hh.setChatHotkey('Ctrl+Alt+M')).toEqual({ ok: true, hotkey: 'CommandOrControl+Alt+M' })
    expect((await hh.getOverlayLayout()).chatHotkey).toBe('CommandOrControl+Alt+M')
    // os dois atalhos não podem ser o mesmo
    expect(await hh.setChatHotkey('Ctrl+Shift+G')).toEqual({ ok: false, hotkey: 'CommandOrControl+Alt+M' })
    expect(await hh.setOverlayHotkey('Ctrl+Alt+M')).toEqual({ ok: false, hotkey: 'CommandOrControl+Shift+G' })
    await expect(hh.setChatHotkey('M')).rejects.toThrow('Atalho inválido')
    // guardado estragado volta ao de origem
    repo.setSyncState(db, 'overlay_layout', '{oops')
    expect(await hh.getOverlayLayout()).toEqual(defaultOverlayLayout())
  })

  it('arrumar e acabar de escrever passam ao processo principal', async () => {
    const got: string[] = []
    const hh = createHandlers({ ...deps, overlay: { data: () => ({ game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, tracker: { followed: [], suggestions: [], staleAt: null }, achievements: { total: 0, unlocked: 0 }, hotkey: '' }), media: () => null, control: () => undefined, close: () => undefined, arrange: () => void got.push('arrumar'), endChat: () => void got.push('fim do chat') } })
    await hh.arrangeOverlay()
    await hh.endPinnedChat()
    expect(got).toEqual(['arrumar', 'fim do chat'])
    // sem overlay ligado não rebenta
    await h.arrangeOverlay()
    await h.endPinnedChat()
  })
})

describe('quick overlay (ipc)', () => {
  it('sem overlay ligado devolve vazio e recusa comandos estranhos', async () => {
    expect((await h.getOverlay()).game).toBeNull()
    expect((await h.getOverlay()).skin).toBeUndefined()
    await h.setAppearance(applyTheme(await h.getSettings().then((x) => x.appearance), 'onda'))
    expect(await h.getOverlay()).toMatchObject({ skin: 'onda', tint: '#4E97E2' })
    expect(await h.getMedia()).toBeNull()
    await expect(h.mediaControl('apagar' as never)).rejects.toThrow()
  })
  it('passa os comandos ao leitor e fecha', async () => {
    const got: string[] = []
    const hh = createHandlers({ ...deps, overlay: { data: () => ({ game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, tracker: { followed: [], suggestions: [], staleAt: null }, achievements: { total: 0, unlocked: 0 }, hotkey: 'Ctrl+Shift+G' }), media: () => null, control: (c) => void got.push(JSON.stringify(c)), close: () => void got.push('fechar') } })
    await hh.mediaControl('next')
    await hh.mediaControl({ volume: 35 })
    for (const volume of [-1, 101, 2.5, NaN, '5']) await expect(hh.mediaControl({ volume } as never)).rejects.toThrow('Comando inválido')
    await hh.closeOverlay()
    expect(got).toEqual(['"next"', '{"volume":35}', 'fechar'])
  })
  it('o atalho guarda-se, é recusado se for estranho e fica o anterior se estiver ocupado', async () => {
    const taken = new Set(['Alt+F4'])
    const hh = createHandlers({ ...deps, overlay: { data: () => ({ game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, tracker: { followed: [], suggestions: [], staleAt: null }, achievements: { total: 0, unlocked: 0 }, hotkey: '' }), media: () => null, control: () => undefined, close: () => undefined, setHotkey: (a) => !taken.has(a) } })
    expect((await hh.getSettings()).overlayHotkey).toBe('CommandOrControl+Shift+G')
    expect((await hh.getOverlay()).hotkey).toBe('Ctrl+Shift+G')
    expect(await hh.setOverlayHotkey('Ctrl+Alt+O')).toEqual({ ok: true, hotkey: 'CommandOrControl+Alt+O' })
    expect((await hh.getSettings()).overlayHotkey).toBe('CommandOrControl+Alt+O')
    expect((await hh.getOverlay()).hotkey).toBe('Ctrl+Alt+O')
    expect(await hh.setOverlayHotkey('Alt+F4')).toEqual({ ok: false, hotkey: 'CommandOrControl+Alt+O' })
    await expect(hh.setOverlayHotkey('G')).rejects.toThrow('Atalho inválido')
  })

  it('a música vem do Spotify só com a fonte Spotify e a conta ligada', async () => {
    const got: string[] = []
    let linked = false
    const spMedia = { source: 'spotify' as const, app: 'Spotify', title: 'Faixa', artist: 'Banda', album: '', playing: true, position: 0, duration: 100, updatedAt: 0, cover: null }
    const winMedia = { ...spMedia, source: 'windows' as const, app: 'Chrome', title: 'Vídeo' }
    const spotify = {
      connect: async (id: string) => { got.push(`ligar ${id}`); linked = true; return { ok: true } },
      disconnect: () => { got.push('desligar'); linked = false },
      connected: () => linked,
      state: () => spMedia,
      control: async (c: unknown) => void got.push(`spotify ${c}`)
    }
    const hh = createHandlers({ ...deps, spotify, overlay: { data: () => ({ game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, tracker: { followed: [], suggestions: [], staleAt: null }, achievements: { total: 0, unlocked: 0 }, hotkey: '' }), media: () => winMedia, control: (c) => void got.push(`windows ${c}`), close: () => undefined } })
    expect((await hh.getSettings()).music).toEqual({ source: 'windows', spotifyConnected: false, spotifyClientId: null, redirectUri: 'http://127.0.0.1:43821/callback', spotifyNeedsReconnect: false })
    expect((await hh.getMedia())?.app).toBe('Chrome')

    // escolher Spotify sem conta ligada continua a ler o Windows
    await hh.setMusicSource('spotify')
    expect((await hh.getMedia())?.app).toBe('Chrome')
    await expect(hh.setMusicSource('radio' as never)).rejects.toThrow()

    expect(await hh.connectSpotify('curto')).toMatchObject({ ok: false })
    const id = '0123456789abcdef0123456789abcdef'
    expect(await hh.connectSpotify(id)).toEqual({ ok: true })
    expect((await hh.getSettings()).music).toMatchObject({ source: 'spotify', spotifyConnected: true, spotifyClientId: id })
    expect((await hh.getMedia())?.app).toBe('Spotify')
    await hh.mediaControl('toggle')

    await hh.disconnectSpotify()
    expect((await hh.getSettings()).music).toMatchObject({ source: 'windows', spotifyConnected: false })
    await hh.mediaControl('next')
    expect(got).toEqual([`ligar ${id}`, 'spotify toggle', 'desligar', 'windows next'])

    // a ilha sem música abre o Spotify
    let opened = 0
    const h2 = createHandlers({ ...deps, musicApp: { open: async () => { opened++ } } })
    await h2.openMusicApp()
    expect(opened).toBe(1)
    // sem quem o abra (fora do Windows), não falha
    await expect(hh.openMusicApp()).resolves.toBeUndefined()
  })

  it('playlists do Spotify: só com a fonte Spotify ligada, IDs validados e abre o Spotify se estiver fechado', async () => {
    const PL = '37i9dQZF1DXcBWIGoYBM5M'
    const TR = '4uLU6hMCjMI75M1A2tKUQC'
    let browse = false
    const plays: string[] = []
    let opened = 0
    const spotify = {
      connect: async () => ({ ok: true }), disconnect: () => undefined, connected: () => true, state: () => null, control: async () => undefined,
      canBrowse: () => browse,
      playlists: async () => ({ state: 'ok' as const, playlists: [{ id: PL, uri: `spotify:playlist:${PL}`, name: 'Para jogar', cover: null, tracks: 3, collaborative: false, owner: 'João' }] }),
      playlistTracks: async (id: string) => ({ state: 'ok' as const, tracks: [{ uri: `spotify:track:${TR}`, name: `de ${id}`, artist: 'X', duration: 60 }] }),
      search: async (q: string) => ({ state: 'ok' as const, tracks: [{ uri: `spotify:track:${TR}`, name: q, artist: 'X', duration: 60 }], playlists: [] }),
      play: async (t: { playlistUri: string | null; trackUri?: string | null }, launch?: () => Promise<unknown>) => { plays.push(`${t.playlistUri} ${t.trackUri ?? '-'}`); await launch?.(); return 'ok' as const }
    }
    const hh = createHandlers({ ...deps, spotify, musicApp: { open: async () => { opened++ } } })
    // fonte Windows: a ilha não mostra as playlists
    expect(await hh.getMusicLibrary()).toEqual({ state: 'windows' })
    expect(await hh.searchMusic('vida loka')).toEqual({ state: 'windows' })
    expect(await hh.getPlaylistTracks(PL)).toEqual({ state: 'ok', tracks: [] })
    expect(await hh.playMusic(`spotify:playlist:${PL}`)).toBe('reconnect')
    await hh.setMusicSource('spotify')
    expect((await hh.getSettings()).music.spotifyNeedsReconnect).toBe(true)
    browse = true
    expect((await hh.getSettings()).music.spotifyNeedsReconnect).toBe(false)
    expect(await hh.getMusicLibrary()).toMatchObject({ state: 'ok', playlists: [{ name: 'Para jogar' }] })
    expect(await hh.getPlaylistTracks(PL)).toMatchObject({ state: 'ok', tracks: [{ name: `de ${PL}` }] })
    expect(await hh.playMusic(`spotify:playlist:${PL}`, `spotify:track:${TR}`)).toBe('ok')
    expect(await hh.playMusic(`spotify:playlist:${PL}`, null)).toBe('ok')
    expect(await hh.playMusic(null, `spotify:track:${TR}`)).toBe('ok')
    expect(plays).toEqual([`spotify:playlist:${PL} spotify:track:${TR}`, `spotify:playlist:${PL} -`, `null spotify:track:${TR}`])
    expect(opened).toBe(3)
    expect(await hh.searchMusic('vida loka')).toMatchObject({ state: 'ok', tracks: [{ name: 'vida loka' }] })
    await expect(hh.searchMusic('x'.repeat(201))).rejects.toThrow('Pesquisa inválida')
    // banda sonora de um perfil: toca no Spotify ligado; sem ligação da música, abre a pesquisa no navegador
    const song = { title: 'Vida Loka', artist: 'Racionais & Cia', cover: null, uri: `spotify:track:${TR}` }
    expect(await hh.playProfileSong(song)).toBe('playing')
    const urls: string[] = []
    const web = createHandlers({ ...deps, opener: { ...deps.opener, openExternal: async (u: string) => { urls.push(u) } } })
    await web.setMusicSource('windows')
    expect(await web.playProfileSong(song)).toBe('opened')
    expect(await web.playProfileSong({ ...song, uri: 'https://evil.example' })).toBe('opened')
    expect(urls).toEqual([`https://open.spotify.com/track/${TR}`, 'https://open.spotify.com/search/Vida%20Loka%20Racionais%20%26%20Cia'])
    await expect(web.playProfileSong({ ...song, title: '' })).rejects.toThrow('Música inválida')
    // fotos para o cartão: só da Steam e do Discord
    const asked: string[] = []
    const img = createHandlers({ ...deps, readImage: async (u: string) => { asked.push(u); return 'data:image/png;base64,AAAA' } })
    expect(await img.readAvatar('https://avatars.steamstatic.com/abc_full.jpg')).toBe('data:image/png;base64,AAAA')
    expect(await img.readAvatar('https://evil.example/avatars.steamstatic.com/a.jpg')).toBeNull()
    expect(await img.readAvatar('http://127.0.0.1/a.png')).toBeNull()
    expect(asked).toHaveLength(1)
    await expect(hh.playMusic(null, null)).rejects.toThrow('Música inválida')
    await expect(hh.getPlaylistTracks('../me/player')).rejects.toThrow('Playlist inválida')
    await expect(hh.playMusic('https://evil.example')).rejects.toThrow('Playlist inválida')
    await expect(hh.playMusic(`spotify:playlist:${PL}`, 'spotify:track:x')).rejects.toThrow('Música inválida')
  })
})

describe('tema e definições', () => {
  it('setAppearance guarda a personalização e recusa ícones acima do nível', async () => {
    const base = readAppearance(db)
    expect(base.custom).toBeUndefined()
    await h.setAppearance({ ...base, custom: { ...DEFAULT_APP_STYLE, palette: 'abismo', home: ['dia'] } })
    // as opções que vieram eram do Ourox; o Abismo não tem nenhuma
    expect(readAppearance(db).custom).toEqual({ ...DEFAULT_APP_STYLE, palette: 'abismo', home: ['dia'], opts: [] })
    await expect(h.setAppearance({ ...base, custom: { ...DEFAULT_APP_STYLE, icon: 'obsidiana' } })).rejects.toThrow('Ícone não disponível')
    await expect(h.setAppearance({ ...base, custom: { ...DEFAULT_APP_STYLE, font: 'x' } as never })).rejects.toThrow('Aparência inválida')
    expect(readAppearance(db).custom?.palette).toBe('abismo')
  })

  it('quem tinha um tema que saiu na 0.33 passa para o Ourox ao abrir, uma só vez', async () => {
    const save = (palette: string): void => {
      for (const [k, v] of [['colors', 'app'], ['look', 'solido'], ['mode', 'escuro'], ['custom', JSON.stringify({ ...DEFAULT_APP_STYLE, palette, backdrop: palette, menu: palette, home: ['dia'], toast: 'epico' })]]) repo.setSyncState(db, `appearance_${k}`, v)
    }
    save('canais')
    upgradeSavedLook(db)
    expect(readAppearance(db)).toMatchObject({ colors: 'jogo', look: 'vidro', custom: { ...DEFAULT_APP_STYLE, home: ['dia'], toast: 'epico' } })
    // o que se escolher depois já não é mexido
    await h.setAppearance({ ...readAppearance(db), look: 'solido' })
    upgradeSavedLook(db)
    expect(readAppearance(db).look).toBe('solido')
    save('ourox')
    upgradeSavedLook(db)
    expect(readAppearance(db)).toMatchObject({ darkTone: 'dourado', colors: 'app', custom: { palette: 'sempre' } })
    // sem nada guardado, ou com lixo, não rebenta nem escreve
    for (const raw of ['', '{estragado']) {
      repo.setSyncState(db, 'appearance_custom', raw)
      upgradeSavedLook(db)
      expect(repo.getSyncState(db, 'appearance_custom')).toBe(raw)
    }
  })

  it('a fotografia do fundo fica numa pasta deste PC, troca-se e apaga-se', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fundo-'))
    const hh = createHandlers({ ...deps, photoDir: join(dir, 'fundo') })
    const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40)]), png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)])
    expect(await hh.getOwnPhoto()).toBeNull()
    await hh.setOwnPhoto({ base64: jpg.toString('base64') })
    expect(await hh.getOwnPhoto()).toBe(`data:image/jpeg;base64,${jpg.toString('base64')}`)
    await hh.setOwnPhoto({ base64: png.toString('base64') })
    expect(readdirSync(join(dir, 'fundo'))).toEqual(['fotografia.png'])
    // um ficheiro que não é imagem, ou grande demais, não estraga a que lá está
    await expect(hh.setOwnPhoto({ base64: Buffer.from('MZ programa').toString('base64') })).rejects.toThrow('Só PNG')
    await expect(hh.setOwnPhoto({ base64: Buffer.concat([jpg, Buffer.alloc(8 * 1024 * 1024)]).toString('base64') })).rejects.toThrow('8 MB')
    expect(await hh.getOwnPhoto()).toContain('data:image/png')
    writeFileSync(join(dir, 'fundo', 'fotografia.png'), 'estragado')
    expect(await hh.getOwnPhoto()).toBeNull()
    await hh.setOwnPhoto(null)
    expect(readdirSync(join(dir, 'fundo'))).toEqual([])
    expect(await h.getOwnPhoto()).toBeNull()
    rmSync(dir, { recursive: true })
  })

  it('os meus temas guardam-se com nome e recusam códigos estranhos', async () => {
    expect(await h.getMyThemes()).toEqual([])
    const mine = [{ name: 'Noite', code: 'OUROX-ECL-SEM-ECL-ECL-SUA-FAS-SOL-APP-BLO-GRA-ECL' }]
    await h.setMyThemes(mine)
    expect(await h.getMyThemes()).toEqual(mine)
    await expect(h.setMyThemes([{ name: 'x', code: 'OUROX-NADA' }])).rejects.toThrow('Tema inválido')
    await expect(h.setMyThemes('x' as never)).rejects.toThrow('Tema inválido')
    expect(await h.getMyThemes()).toEqual(mine)
    await h.setMyThemes([])
    expect(await h.getMyThemes()).toEqual([])
  })

  it('setAppearance guarda e aplica; valores estranhos são recusados', async () => {
    expect(readAppearance(db)).toEqual({ mode: 'escuro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'nevoa', platformLabels: 'nome' })
    await h.setAppearance({ mode: 'claro', colors: 'jogo', look: 'solido', layout: 'continuo', darkTone: 'ameixa', lightTone: 'pedra', platformLabels: 'nome' })
    expect(readAppearance(db)).toEqual({ mode: 'claro', colors: 'jogo', look: 'solido', layout: 'continuo', darkTone: 'ameixa', lightTone: 'pedra', platformLabels: 'nome' })
    expect(themes).toEqual([{ mode: 'claro', colors: 'jogo', look: 'solido', layout: 'continuo', darkTone: 'ameixa', lightTone: 'pedra', platformLabels: 'nome' }])
    await expect(h.setAppearance({ mode: 'rosa', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'nevoa', platformLabels: 'nome' } as never)).rejects.toThrow()
    await expect(h.setAppearance({ mode: 'escuro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: 'branco', lightTone: 'nevoa', platformLabels: 'nome' })).rejects.toThrow()
    await expect(h.setAppearance({ mode: 'escuro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'neve', platformLabels: 'nome' })).rejects.toThrow()
    await expect(h.setAppearance({ mode: 'escuro', colors: 'neon', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'nevoa', platformLabels: 'nome' } as never)).rejects.toThrow()
    await h.setAppearance({ mode: 'escuro', colors: 'app', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'nevoa', platformLabels: 'nome' })
    expect(readAppearance(db).colors).toBe('app')
  })

  it('lojas com nome, ícone e nome, ou só ícone: guarda, recusa o estranho e aceita aparências antigas sem a opção', async () => {
    const base = { mode: 'escuro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'nevoa' } as const
    await h.setAppearance({ ...base, platformLabels: 'icone' })
    expect(readAppearance(db).platformLabels).toBe('icone')
    await h.setAppearance({ ...base, platformLabels: 'ambos' })
    expect(readAppearance(db).platformLabels).toBe('ambos')
    await expect(h.setAppearance({ ...base, platformLabels: 'logo' } as never)).rejects.toThrow('Aparência inválida')
    expect(readAppearance(db).platformLabels).toBe('ambos')
    await h.setAppearance(base as never)
    expect(readAppearance(db).platformLabels).toBe('nome')
  })

  it('getArtPalette tira as cores da arte (https), guarda-as e não rebenta com imagens que falham', async () => {
    const asked: string[] = []
    const amber = Uint8Array.from(Array.from({ length: 40 }, () => [60, 150, 235, 255]).flat()) // BGRA
    const hh = createHandlers({
      ...deps,
      artPixels: async (url) => { asked.push(url); if (url.endsWith('mal.jpg')) throw new Error('404'); return { data: amber, order: 'bgra' } }
    })
    const url = 'https://cdn.cloudflare.steamstatic.com/steam/apps/570/header.jpg'
    const p = await hh.getArtPalette(url)
    expect(p?.accentDark).toMatch(/^#[0-9A-F]{6}$/)
    expect(p!.hue).toBeGreaterThan(20)
    expect(p!.hue).toBeLessThan(45)
    await hh.getArtPalette(url)
    expect(asked).toEqual([url])
    expect(await hh.getArtPalette('https://x.test/mal.jpg')).toBeNull()
    expect(await hh.getArtPalette('file:///C:/Windows/x.jpg')).toBeNull()
    expect(asked).toHaveLength(2)
    expect(await h.getArtPalette(url)).toBeNull()
  })

  it('a definição antiga "claro" passa para o claro novo', async () => {
    repo.setSyncState(db, 'theme', 'claro')
    expect(readAppearance(db).mode).toBe('claro')
    repo.setSyncState(db, 'theme', 'sistema')
    expect(readAppearance(db).mode).toBe('escuro')
  })

  it('getSettings', async () => {
    expect(await h.getSettings()).toEqual({ appearance: { mode: 'escuro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'nevoa', platformLabels: 'nome' }, steamStatus: 'sem-chave', steamFrom: null, steamErrors: [], hasKey: false, steamName: null, accounts: ['gog', 'epic', 'xbox', 'ubisoft', 'ea', 'rockstar', 'psn', 'nintendo'].map((id) => ({ id, status: 'desligado', userName: null, gameCount: null })), autoDetected: [{ platform: 'battlenet', installed: 0 }], appVersion: null, notifications: { enabled: true, position: 'inferior-direito', sound: 'bolha', volume: 70, customSound: null }, gameFolders: { auto: [], custom: [] }, overlayHotkey: 'CommandOrControl+Shift+G', overlayLayout: defaultOverlayLayout(), music: { source: 'windows', spotifyConnected: false, spotifyClientId: null, redirectUri: 'http://127.0.0.1:43821/callback', spotifyNeedsReconnect: false }, priceKeys: { ggdeals: false }, imageKey: false, steamFamily: { status: 'desligado', name: null, gameCount: null, members: null }, bigPicture: { onController: 'perguntar', switchConfirm: 'direita', ...BP }, closeToTray: true, askNote: true, openAtLogin: null })
    await h.setSteamKey(KEY)
    repo.setSyncState(db, 'steam_status', 'perfil-privado')
    repo.setSyncState(db, 'steam_errors', JSON.stringify(['perfil-privado']))
    expect(await h.getSettings()).toMatchObject({ steamStatus: 'perfil-privado', steamErrors: ['perfil-privado'], hasKey: true, steamName: 'Joao' })
  })

  it('sem a Steam aqui, diz de que aparelho vêm os dados; um problema da conta daqui continua a ver-se', async () => {
    const hh = createHandlers({ ...deps, devices: { steamFrom: () => 'R-Deck' } as unknown as IpcDeps['devices'] })
    for (const s of ['sem-chave', 'sem-conta']) {
      repo.setSyncState(db, 'steam_status', s)
      expect((await hh.getSettings()).steamFrom).toBe('R-Deck')
    }
    for (const s of ['ok', 'chave', 'perfil-privado']) {
      repo.setSyncState(db, 'steam_status', s)
      expect((await hh.getSettings()).steamFrom).toBeNull()
    }
  })
})

it('o Início recebe os nomes dos aparelhos ligados, para dizer onde se abriu o último jogo', async () => {
  const id = repo.upsertGame(db, { name: 'Celeste', coverUrl: null, preferredPlatform: null, exePath: null, installed: false })
  const at = Math.floor(Date.now() / 1000) - 7200
  repo.endSession(db, repo.startSession(db, id, at), at + 60)
  db.prepare("UPDATE sessions SET device = 'deck1', remote_id = 1 WHERE game_id = ?").run(id)
  const linked = createHandlers({ ...deps, devices: { names: () => new Map([['deck1', 'steamdeck']]) } as unknown as IpcDeps['devices'] })
  expect((await linked.getHome()).elsewhere).toMatchObject({ device: 'steamdeck', game: { name: 'Celeste', installed: false } })
  expect((await h.getHome()).elsewhere).toBeNull()
})

describe('play e install', () => {
  it('play usa a preferida e vigia a pasta', async () => {
    expect(await h.play(gameId)).toEqual({ ok: true })
    expect(opened).toEqual(['steam://rungameid/374320'])
    expect(watched).toEqual([[gameId, 'C:\\ds3']])
  })
  it('play com plataforma indicada; sem installDir não vigia', async () => {
    expect(await h.play(gameId, 'epic')).toEqual({ ok: true })
    expect(opened[0]).toContain('com.epicgames.launcher')
    expect(watched).toEqual([])
  })
  it('nao-encontrado', async () => {
    expect(await h.play(999)).toEqual({ ok: false, error: 'nao-encontrado' })
    expect(await h.play(gameId, 'gog')).toEqual({ ok: false, error: 'nao-encontrado' })
    expect(await h.install(gameId, 'gog')).toEqual({ ok: false, error: 'nao-encontrado' })
  })
  it('sem-executavel para nativo sem exe', async () => {
    const n = repo.upsertGame(db, { name: 'N', coverUrl: null, preferredPlatform: 'native', exePath: null, installed: true })
    repo.addPlatformLink(db, n, { platform: 'native', platformGameId: 'n', installDir: null })
    expect(await h.play(n)).toEqual({ ok: false, error: 'sem-executavel' })
    expect(await h.install(n, 'native')).toEqual({ ok: false, error: 'sem-executavel' })
  })
  it('launcher quando o opener rejeita; nunca rejeita', async () => {
    deps.opener.openExternal = async () => { throw new Error('x') }
    expect(await h.play(gameId)).toEqual({ ok: false, error: 'launcher' })
    expect(await h.install(gameId, 'steam')).toEqual({ ok: false, error: 'launcher' })
    expect(watched).toEqual([])
  })
  it('na Steam Deck escolhem-se os botões do overlay; no Windows não existem', async () => {
    expect((await h.getSettings()).padCombo).toBeUndefined()
    const hh = createHandlers({ ...deps, hasPadCombo: true })
    expect((await hh.getSettings()).padCombo).toEqual(['view', 'menu'])
    expect(await hh.setPadCombo(['l3', 'r3'])).toEqual(['l3', 'r3'])
    expect((await hh.getSettings()).padCombo).toEqual(['l3', 'r3'])
    expect((await hh.getOverlay()).padCombo).toBe('L3 + R3')
    await expect(hh.setPadCombo(['l3', 'l3'])).rejects.toThrow('Combinação inválida')
  })
  it('em Linux a loja pode abrir por outro programa, ou não existir', async () => {
    const opened: string[] = []
    const own = vi.fn(async (_l: unknown, kind: string) => (kind === 'play' ? { kind: 'uri' as const, value: 'heroic://launch?appName=a' } : 'sem-heroic' as const))
    const hh = createHandlers({ ...deps, storeTarget: own, opener: { ...deps.opener, openExternal: async (u) => void opened.push(u) } })
    expect(await hh.play(gameId)).toEqual({ ok: true })
    expect(await hh.install(gameId, 'steam')).toEqual({ ok: false, error: 'sem-heroic' })
    expect(opened).toEqual(['heroic://launch?appName=a'])
  })
  it('install abre o URI de instalação', async () => {
    expect(await h.install(gameId, 'steam')).toEqual({ ok: true })
    expect(opened).toEqual(['steam://install/374320'])
  })
})

describe('escolha da loja', () => {
  it('a loja lembrada passa à frente da preferida', async () => {
    await h.setChosenPlatform(gameId, 'epic')
    expect(changed).toBe(1)
    expect(await h.play(gameId)).toEqual({ ok: true })
    expect(opened[0]).toContain('com.epicgames.launcher')
    const g = await h.getGame(gameId)
    expect(g.chosenPlatform).toBe('epic')
    await h.setChosenPlatform(gameId, null)
    expect((await h.getGame(gameId)).chosenPlatform).toBeNull()
  })
  it('rejeita lojas onde o jogo não está e valores estranhos', async () => {
    await expect(h.setChosenPlatform(gameId, 'gog')).rejects.toThrow()
    await expect(h.setChosenPlatform(gameId, 'x' as never)).rejects.toThrow()
    await expect(h.setChosenPlatform('1' as never, 'steam')).rejects.toThrow()
  })
  it('installedPlatforms: só as lojas com pasta de instalação, e vazio se não está instalado', async () => {
    expect((await h.getGame(gameId)).installedPlatforms).toEqual(['steam'])
    repo.setInstalled(db, gameId, false)
    expect((await h.getGame(gameId)).installedPlatforms).toEqual([])
  })
})

describe('pop-up de instalar e jogar', () => {
  it('cada arranque com sucesso abre um pop-up com a loja usada', async () => {
    const started: unknown[] = []
    h = createHandlers({ ...deps, activities: { start: (a) => void started.push(a), list: () => [], dismiss: () => undefined } })
    await h.install(gameId, 'steam')
    await h.play(gameId, 'epic')
    expect(started).toEqual([
      expect.objectContaining({ gameId, kind: 'install', platform: 'steam', platformGameId: '374320', steamAppId: 374320, gameName: 'DS3' }),
      expect.objectContaining({ gameId, kind: 'play', platform: 'epic', platformGameId: 'abc' })
    ])
  })
  it('arranque falhado não abre pop-up; sem tracker devolve lista vazia', async () => {
    const started: unknown[] = []
    deps.opener.openExternal = async () => { throw new Error('x') }
    h = createHandlers({ ...deps, activities: { start: (a) => void started.push(a), list: () => [], dismiss: () => undefined } })
    await h.play(gameId)
    expect(started).toEqual([])
    expect(await createHandlers(deps).getActivities()).toEqual([])
  })
})

describe('pastas de jogos', () => {
  it('junta uma pasta escolhida, sem repetir, e pede uma recolha', async () => {
    let picked: string | null = 'E:\\Jogos antigos\\'
    h = createHandlers({ ...deps, pickFolder: async () => picked })
    expect(await h.addGameFolder()).toBe('E:\\Jogos antigos')
    picked = 'e:\\jogos antigos'
    await h.addGameFolder()
    expect((await h.getSettings()).gameFolders.custom).toEqual(['E:\\Jogos antigos'])
    expect(triggered).toBe(1)
    picked = null
    expect(await h.addGameFolder()).toBeNull()
  })
  it('recusa caminhos que não são de um disco e tira pastas', async () => {
    h = createHandlers({ ...deps, pickFolder: async () => '\\\\servidor\\jogos' })
    await expect(h.addGameFolder()).rejects.toThrow('Pasta inválida')
    h = createHandlers({ ...deps, pickFolder: async () => 'D:\\Retro' })
    await h.addGameFolder()
    await h.removeGameFolder('d:\\retro')
    expect((await h.getSettings()).gameFolders.custom).toEqual([])
    await expect(h.removeGameFolder(3 as unknown as string)).rejects.toThrow('Pasta inválida')
  })
})

describe('preços', () => {
  const okHttp: NonNullable<IpcDeps['http']> = async (url) => ({
    ok: true,
    status: 200,
    json: async () =>
      url.includes('steampowered')
        ? { '374320': { success: true, data: { price_overview: { currency: 'EUR', initial: 3999, final: 999, discount_percent: 75 } } } }
        : { found: true, game: { id: 'x' } }
  })
  it('guarda a chave só depois de a fonte a aceitar, e tira-a', async () => {
    h = createHandlers({ ...deps, http: async () => ({ ok: false, status: 401, json: async () => ({}) }) })
    expect(await h.setPriceKey('ggdeals', 'curta')).toEqual({ ok: false, error: 'formato' })
    expect(await h.setPriceKey('ggdeals', 'chave-recusada-1234567890')).toEqual({ ok: false, error: 'invalida' })
    expect((await h.getSettings()).priceKeys).toEqual({ ggdeals: false })
    h = createHandlers({ ...deps, http: okHttp })
    expect(await h.setPriceKey('ggdeals', '  chave-boa-1234567890  ')).toEqual({ ok: true, checked: true })
    expect((await h.getSettings()).priceKeys).toEqual({ ggdeals: true })
    // uma chave nova recusada não apaga a boa
    h = createHandlers({ ...deps, http: async () => ({ ok: false, status: 401, json: async () => ({}) }) })
    expect(await h.setPriceKey('ggdeals', 'chave-recusada-1234567890')).toEqual({ ok: false, error: 'invalida' })
    expect((await h.getSettings()).priceKeys).toEqual({ ggdeals: true })
    await h.clearPriceKey('ggdeals')
    expect((await h.getSettings()).priceKeys.ggdeals).toBe(false)
    // o IsThereAnyDeal saiu: já não aceita chave dele
    await expect(h.setPriceKey('itad' as 'ggdeals', 'chave-boa-1234567890')).rejects.toThrow('Fonte de preços inválida')
  })
  it('imagens dos jogos: guarda a chave da SteamGridDB só se for aceite, e volta a procurar as capas já', async () => {
    const urls: string[] = []
    h = createHandlers({ ...deps, http: async (u: string) => { urls.push(u); return { ok: false, status: 401, json: async () => ({}) } } })
    expect(await h.setImageKey('curta')).toEqual({ ok: false, error: 'formato' })
    expect(await h.setImageKey('a'.repeat(32))).toEqual({ ok: false, error: 'invalida' })
    expect(urls.every((u) => u.startsWith('https://www.steamgriddb.com/api/v2/'))).toBe(true)
    expect((await h.getSettings()).imageKey).toBe(false)
    db.prepare(`INSERT OR REPLACE INTO sync_state (key, value) VALUES ('cover_checked_${gameId}', '1800000000')`).run()
    const before = triggered
    h = createHandlers({ ...deps, http: async () => ({ ok: true, status: 200, json: async () => ({ success: true, data: [] }) }) })
    expect(await h.setImageKey(` ${'a'.repeat(32)} `)).toEqual({ ok: true, checked: true })
    expect((await h.getSettings()).imageKey).toBe(true)
    expect(db.prepare(`SELECT 1 FROM sync_state WHERE key LIKE 'cover_checked_%'`).get()).toBeUndefined()
    expect(triggered).toBe(before + 1)
    await h.clearImageKey()
    expect((await h.getSettings()).imageKey).toBe(false)
  })
  it('sem rede guarda a chave sem a confirmar', async () => {
    h = createHandlers({ ...deps, http: async () => { throw new Error('offline') } })
    expect(await h.setPriceKey('ggdeals', 'chave-boa-1234567890')).toEqual({ ok: true, checked: false })
    expect((await h.getSettings()).priceKeys.ggdeals).toBe(true)
  })
  it('Comprar só abre endereços dos preços lidos; a Steam abre na app quando está instalada', async () => {
    h = createHandlers({ ...deps, http: okHttp })
    const v = await h.getGamePrices(gameId)
    expect(v?.official.map((o) => [o.shop, o.price])).toEqual([['Steam', 9.99]])
    expect(v?.owned).toEqual(['epic', 'steam'])
    await expect(h.openPriceOffer(gameId, 'https://evil.example.com/')).rejects.toThrow('Endereço de compra desconhecido')
    await h.openPriceOffer(gameId, 'https://store.steampowered.com/app/374320/')
    expect(opened).toEqual(['steam://store/374320'])
  })
  it('sem pedidos de rede configurados, não há preços', async () => {
    expect(await createHandlers({ ...deps, http: undefined }).getGamePrices(gameId)).toBeNull()
  })
})

describe('refresh e registo', () => {
  it('refresh dispara o ciclo', async () => {
    await h.refresh()
    expect(triggered).toBe(1)
  })
  it('registerIpc regista ourox:<método>', async () => {
    const reg = new Map<string, (e: unknown, ...a: unknown[]) => unknown>()
    registerIpc(h, { handle: (c, fn) => void reg.set(c, fn) })
    expect(reg.has('ourox:getHome')).toBe(true)
    expect(reg.has('ourox:setSteamKey')).toBe(true)
    expect(await reg.get('ourox:setSteamKey')!({}, 'abc')).toEqual({ ok: false, error: 'formato' })
  })
})

describe('onChanged', () => {
  it('é chamado depois de guardar aparência, título e distintivos, e não quando falha', async () => {
    await h.setAppearance({ mode: 'escuro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'nevoa', platformLabels: 'nome' })
    expect(changed).toBe(1)
    await h.setTitle(null)
    expect(changed).toBe(2)
    await h.setFeaturedBadges([])
    expect(changed).toBe(3)
    await expect(h.setTitle('Fénix')).rejects.toThrow()
    await expect(h.setAppearance({ mode: 'rosa' } as never)).rejects.toThrow()
    expect(changed).toBe(3)
  })
})

describe('segundo plano', () => {
  it('ligado de origem; guarda e avisa a interface; recusa valores estranhos', async () => {
    expect((await h.getSettings()).closeToTray).toBe(true)
    await h.setCloseToTray(false)
    expect(changed).toBe(1)
    expect((await h.getSettings()).closeToTray).toBe(false)
    await h.setCloseToTray(true)
    expect((await h.getSettings()).closeToTray).toBe(true)
    await expect(h.setCloseToTray('sim' as never)).rejects.toThrow()
  })

  it('iniciar com o Windows: lê e muda o registo do Windows; sem ele fica indisponível', async () => {
    let on = false
    const hh = createHandlers({ ...deps, loginItem: { get: () => on, set: (v) => { on = v } } })
    expect((await hh.getSettings()).openAtLogin).toBe(false)
    await hh.setOpenAtLogin(true)
    expect(on).toBe(true)
    expect((await hh.getSettings()).openAtLogin).toBe(true)
    await expect(hh.setOpenAtLogin(1 as never)).rejects.toThrow()
    await expect(h.setOpenAtLogin(true)).rejects.toThrow()
  })
})

describe('Pet do ecrã', () => {
  it('só existe no Windows; guarda e aplica logo', async () => {
    expect((await h.getSettings()).pet).toBeUndefined()
    await expect(h.setPet({ pet: 'ouro' })).rejects.toThrow()
    const calls: unknown[] = []
    const hh = createHandlers({ ...deps, pet: { changed: () => void calls.push('mudou'), apps: () => [], pointer: (k) => void calls.push(k), over: (on) => void calls.push(on) } })
    await expect(hh.setPet({ pet: 'ouro' })).rejects.toThrow('ainda não está aberto')
    await hh.setPet({ pet: 'kitsu' })
    expect((await hh.getSettings()).pet).toMatchObject({ pet: 'kitsu', allowed: [] })
    expect((await hh.getSettings()).petUnlocks?.filter((u) => u.open).map((u) => u.pet)).toEqual(['kitsu'])
    await hh.petPointer('gelo')
    await expect(hh.petPointer('fechar' as never)).rejects.toThrow()
    await hh.petOver(true)
    expect(calls).toEqual(['mudou', 'gelo', true])
  })
})

describe('Definições › Windows', () => {
  let login = false
  const calls: unknown[] = []
  const win = (): Handlers => createHandlers({
    ...deps, loginItem: { get: () => login, set: (v) => { login = v } },
    windows: { changed: () => void calls.push('mudou'), desktop: async (id) => { calls.push(id); return true } }
  })
  beforeEach(() => { login = false; calls.length = 0 })

  it('na Steam Deck não existe', async () => {
    expect((await h.getSettings()).windows).toBeUndefined()
    expect(await h.getInStartMenu(gameId)).toBeNull()
    await expect(h.setWindows({ recent: false })).rejects.toThrow()
  })
  it('guarda e aplica logo', async () => {
    const hh = win()
    await hh.setWindows({ recent: false })
    expect((await hh.getSettings()).windows).toMatchObject({ recent: false, progress: true })
    expect(calls).toEqual(['mudou'])
  })
  it('Big Picture ao ligar o PC precisa de iniciar com o Windows: liga-o, e ao desligar repõe', async () => {
    const hh = win()
    await hh.setWindows({ bigPicture: true })
    expect(login).toBe(true)
    await hh.setWindows({ bigPicture: false })
    expect(login).toBe(false)
    // já estava ligado antes: fica
    login = true
    await hh.setWindows({ bigPicture: true })
    await hh.setWindows({ bigPicture: false })
    expect(login).toBe(true)
  })
  it('deixar de iniciar com o Windows desliga também o Big Picture ao ligar', async () => {
    const hh = win()
    await hh.setWindows({ bigPicture: true })
    await hh.setOpenAtLogin(false)
    expect((await hh.getSettings()).windows?.bigPicture).toBe(false)
  })
  it('pôr um jogo no menu Iniciar passa a escolha para "os que eu escolher"', async () => {
    const hh = win()
    expect(await hh.getInStartMenu(gameId)).toBe('nao')
    await hh.setInStartMenu(gameId, true)
    expect(await hh.getInStartMenu(gameId)).toBe('sim')
    expect((await hh.getSettings()).windows?.startMenu).toBe('escolhidos')
    await hh.setWindows({ startMenu: 'todos' })
    expect(await hh.getInStartMenu(gameId)).toBe('todos')
    await expect(hh.setInStartMenu(9999, true)).rejects.toThrow()
  })
  it('as teclas da procura rápida não podem ser as do overlay nem as do chat, nem ao contrário', async () => {
    let free = true
    const hh = createHandlers({ ...deps, windows: { changed: () => undefined, desktop: async () => true, setQuickHotkey: () => free, quickTaken: () => !free } })
    const s = await hh.getSettings()
    const mine = s.windows!.quickHotkey
    expect(await hh.setQuickHotkey(s.overlayHotkey)).toEqual({ ok: false, hotkey: mine })
    expect(await hh.setQuickHotkey(s.overlayLayout.chatHotkey)).toEqual({ ok: false, hotkey: mine })
    expect((await hh.setOverlayHotkey(mine)).ok).toBe(false)
    expect((await hh.setChatHotkey(mine)).ok).toBe(false)
    expect(await hh.setQuickHotkey('Alt+Q')).toEqual({ ok: true, hotkey: 'Alt+Q' })
    free = false
    expect(await hh.setQuickHotkey('Alt+W')).toEqual({ ok: false, hotkey: 'Alt+Q' })
    expect((await hh.getSettings()).quickTaken).toBe(true)
    await expect(hh.setQuickHotkey('A')).rejects.toThrow()
  })
  it('link para mandar: um jogo da Steam ou o meu perfil; sem número na Steam não há', async () => {
    expect(await h.getShareLink({ gameId })).toBe('https://ourox.jgvkrs.workers.dev/abrir/#jogo/374320')
    const other = repo.upsertGame(db, { name: 'Sem loja', coverUrl: null, preferredPlatform: 'native', exePath: null, installed: true })
    expect(await h.getShareLink({ gameId: other })).toBeNull()
    expect(await h.getShareLink('perfil')).toBeNull()
    const hh = createHandlers({ ...deps, discord: { view: () => ({ me: { id: '123456789012345678' } }) } as never })
    expect(await hh.getShareLink('perfil')).toBe('https://ourox.jgvkrs.workers.dev/abrir/#perfil/123456789012345678')
  })
  it('atalho no ambiente de trabalho', async () => {
    expect(await win().createDesktopShortcut(gameId)).toBe(true)
    expect(calls).toEqual([gameId])
  })
  it('escolher à mão o modo ou a cor deixa de seguir o Windows; mudar outra coisa não', async () => {
    const hh = win()
    setSystemLook(db, { dark: false, accent: '#D83B01' })
    await hh.setWindows({ theme: true, accent: true })
    const a = (await hh.getSettings()).appearance
    expect(a.mode).toBe('claro')
    await hh.setAppearance({ ...a, look: 'solido' })
    expect((await hh.getSettings()).windows).toMatchObject({ theme: true, accent: true })
    await hh.setAppearance({ ...a, colors: 'app' })
    expect((await hh.getSettings()).windows).toMatchObject({ theme: true, accent: false })
    await hh.setWindows({ theme: false })
    expect((await hh.getSettings()).appearance.mode).toBe('escuro')
    await hh.setWindows({ theme: true })
    await hh.setAppearance({ ...a, mode: 'escuro' })
    expect((await hh.getSettings()).windows?.theme).toBe(false)
    expect((await hh.getSettings()).appearance.mode).toBe('escuro')
  })
})

describe('notificações', () => {
  it('guarda as definições, avisa a interface e o teste chama o pop-up', async () => {
    let tests = 0
    h = createHandlers({ ...deps, notifications: { test: () => void tests++ } })
    expect((await h.getSettings()).notifications).toEqual({ enabled: true, position: 'inferior-direito', sound: 'bolha', volume: 70, customSound: null })
    await h.setNotifications({ enabled: false, position: 'superior-esquerdo', sound: 'arcada', volume: 40 })
    expect(changed).toBe(1)
    expect((await h.getSettings()).notifications).toEqual({ enabled: false, position: 'superior-esquerdo', sound: 'arcada', volume: 40, customSound: null })
    await expect(h.setNotifications({ enabled: true, position: 'x' as never, sound: 'bolha', volume: 70 })).rejects.toThrow()
    await h.testNotification()
    expect(tests).toBe(1)
  })
  it('som: escolher ficheiro próprio passa a usá-lo; remover volta à Bolha', async () => {
    const { mkdtempSync } = await import('fs')
    const { tmpdir } = await import('os')
    const { join } = await import('path')
    h = createHandlers({ ...deps, soundDir: join(mkdtempSync(join(tmpdir(), 'ag-')), 'sons') })
    expect((await h.getNotificationSound())?.url).toMatch(/^data:audio\/wav;base64,/)
    expect(await h.getNotificationSound('nenhum')).toBeNull()
    await expect(h.getNotificationSound('habbo' as never)).rejects.toThrow()
    expect(await h.setNotificationSoundFile({ name: 'C:\\Sons\\aviso.exe', base64: Buffer.from('MZ não é som').toString('base64') })).toEqual({ ok: false, error: 'formato' })
    expect((await h.getSettings()).notifications).toMatchObject({ sound: 'bolha', customSound: null })
    const mp3 = Buffer.from('ID3\x04\x00\x00\x00\x00\x00\x00' + '\x00'.repeat(32), 'binary').toString('base64')
    expect(await h.setNotificationSoundFile({ name: 'C:\\Sons\\aviso.mp3', base64: mp3 })).toEqual({ ok: true })
    expect((await h.getSettings()).notifications).toMatchObject({ sound: 'proprio', customSound: 'aviso.mp3', volume: 70 })
    expect(await h.getNotificationSound()).toEqual({ url: `data:audio/mpeg;base64,${mp3}`, volume: 0.7 })
    await h.setNotificationSoundFile(null)
    expect((await h.getSettings()).notifications).toMatchObject({ sound: 'bolha', customSound: null })
  })
})

describe('getGameDetails', () => {
  it('sem acesso à rede devolve null; com rede pede a página da Steam do jogo', async () => {
    expect(await h.getGameDetails(gameId)).toBeNull()
    const urls: string[] = []
    h = createHandlers({
      ...deps,
      http: async (url) => {
        urls.push(url)
        return { ok: true, status: 200, json: async () => ({ '374320': { success: true, data: { name: 'DARK SOULS III' } } }) }
      }
    })
    expect((await h.getGameDetails(gameId))?.name).toBe('DARK SOULS III')
    expect(urls).toEqual(['https://store.steampowered.com/api/appdetails?appids=374320&l=portuguese'])
    await expect(h.getGameDetails('x' as never)).rejects.toThrow()
  })
})

describe('Descobrir, Backlog e Desafios', () => {
  it('getDiscover pede a atualização em segundo plano só quando passou a validade, no máximo de 10 em 10 min', async () => {
    const calls: boolean[] = []
    let now = 2_000_000_000_000
    const hh = createHandlers({ ...deps, now: () => now, discover: { refresh: async (force) => void calls.push(force) } })
    const v = await hh.getDiscover()
    expect(v).toMatchObject({ wishlist: [], promos: [], featured: null, refreshing: false })
    await hh.getDiscover()
    expect(calls).toEqual([false])
    now += 11 * 60_000
    repo.setSyncState(db, 'discover_at', String(Math.floor(now / 1000) - 60))
    await hh.getDiscover()
    expect(calls).toEqual([false])
    await hh.refreshDiscover()
    expect(calls).toEqual([false, true])
  })

  it('lista de desejos: valida o que chega da interface', async () => {
    await h.addToWishlist({ appId: 100, title: '  Chrono Reach ', imageUrl: 'https://evil.example/x.png' })
    const [w] = (await h.getDiscover()).wishlist
    expect(w).toMatchObject({ appId: 100, title: 'Chrono Reach', imageUrl: null, source: 'app' })
    await expect(h.addToWishlist({ appId: -1, title: 'x' })).rejects.toThrow()
    await expect(h.addToWishlist({ appId: 5, title: '   ' })).rejects.toThrow()
    await h.setWishlistTarget(w.id, 19.999)
    expect((await h.getDiscover()).wishlist[0].target).toBe(20)
    await expect(h.setWishlistTarget(w.id, -3)).rejects.toThrow()
    await expect(h.setWishlistTarget(w.id, Number.NaN)).rejects.toThrow()
    await h.setWishlistTarget(w.id, null)
    await h.setWishlistAlert(w.id, false)
    expect((await h.getDiscover()).wishlist[0]).toMatchObject({ target: null, alert: false })
    await h.removeFromWishlist(w.id)
    expect((await h.getDiscover()).wishlist).toEqual([])
  })

  it('openDiscoverLink: os endereços são feitos aqui e só abrem jogos conhecidos', async () => {
    await h.openDiscoverLink({ to: 'allkeyshop' })
    await h.openDiscoverLink({ to: 'ggdeals' })
    await expect(h.openDiscoverLink({ to: 'steam', appId: 999 })).rejects.toThrow()
    await h.addToWishlist({ appId: 100, title: 'Chrono Reach' })
    await h.openDiscoverLink({ to: 'steam', appId: 100 })
    const [w] = (await h.getDiscover()).wishlist
    // sem preços guardados, "Ofertas" abre a página do jogo
    await h.openDiscoverLink({ to: 'ofertas', wishlistId: w.id })
    await expect(h.openDiscoverLink({ to: 'nada' } as never)).rejects.toThrow()
    expect(opened).toEqual(['https://www.allkeyshop.com/blog/', 'https://gg.deals/', 'steam://store/100', 'steam://store/100'])
  })

  it('backlog: tirar e voltar a pôr', async () => {
    for (let i = 0; i < 3; i++) {
      const a = repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName: `A${i}`, name: 'A', description: null, iconUrl: null, rarityPct: 30, xp: 50 })
      if (i < 2) repo.unlock(db, a, 10)
    }
    expect((await h.getBacklog()).items.map((i) => i.gameId)).toEqual([gameId])
    await h.setBacklogHidden(gameId, true)
    expect((await h.getBacklog()).hidden).toEqual([{ gameId, name: 'DS3' }])
    await expect(h.setBacklogHidden(gameId, 'sim' as never)).rejects.toThrow()
  })

  it('desafios: sem alternativa não há "Trocar"', async () => {
    const v = await h.getChallenges()
    expect(v.week.map((c) => c.kind).sort()).toEqual(['dias-seguidos', 'horas'])
    expect(v.week.every((c) => !c.canSwap)).toBe(true)
  })

  it('desafios: cria os da semana; o título ganho no desafio do mês pode ser escolhido', async () => {
    for (let i = 0; i < 6; i++) {
      const a = repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName: `A${i}`, name: 'A', description: null, iconUrl: null, rarityPct: 3, xp: 50 })
      if (i < 2) repo.unlock(db, a, 10)
    }
    const v = await h.getChallenges()
    expect(v.week).toHaveLength(3)
    await expect(h.setTitle('Grão-Mestre')).rejects.toThrow()
    db.prepare(
      `INSERT INTO challenges (period, period_key, slot, kind, target, baseline, created_at, progress, completed_at, xp, reward_title, ends_at)
       VALUES ('mes', '2033-04', 0, 'mes-conquistas', 20, '{}', 1, 20, 2, 1000, 'Grão-Mestre', 3)`
    ).run()
    await h.setTitle('Grão-Mestre')
    const p = await h.getProfile()
    expect(p.title).toBe('Grão-Mestre')
    expect(p.availableTitles).toContain('Grão-Mestre')
    const swapped = await h.swapChallenge(v.week[0].id)
    expect(swapped.swapUsed).toBe(true)
  })
})

describe('jogos sem loja (ipc)', () => {
  const FILES = {
    'D:\\Velho\\Jogo Antigo\\bin\\jogo.exe': '',
    'D:\\Jogos\\Peggle\\Peggle.exe': '',
    'D:\\Velho\\Crack\\jogo.exe': '',
    'D:\\Velho\\Crack\\steam_emu.ini': ''
  }
  const pick = (exe: string | null): void => {
    deps.pickExe = async () => exe
    deps.fs = treeFs(FILES)
  }

  it('Adicionar jogo junta o executável escolhido e abre a secção Nativo', async () => {
    pick('D:\\Velho\\Jogo Antigo\\bin\\jogo.exe')
    const r = await h.addNativeGame()
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const g = repo.listGames(db).find((x) => x.id === r.gameId)
    expect(g).toMatchObject({ name: 'Jogo Antigo', exePath: 'D:\\Velho\\Jogo Antigo\\bin\\jogo.exe', installed: true })
    expect(g?.platforms.map((p) => [p.platform, p.installDir])).toEqual([['native', 'D:\\Velho\\Jogo Antigo']])
    expect(repo.nativeOptions(db, r.gameId).exeManual).toBe(true)
    expect(triggered).toBe(1)
  })

  it('recusa pastas com cracks, ficheiros que não existem e a janela cancelada', async () => {
    pick('D:\\Velho\\Crack\\jogo.exe')
    expect(await h.addNativeGame()).toEqual({ ok: false, error: 'proibido' })
    pick('D:\\Velho\\Nada\\x.exe')
    expect(await h.addNativeGame()).toEqual({ ok: false, error: 'nao-encontrado' })
    pick(null)
    expect(await h.addNativeGame()).toEqual({ ok: false, error: 'cancelado' })
    expect(repo.listGames(db)).toHaveLength(1)
  })

  it('Escolher executável só nos jogos sem loja, e o jogo passa a jogar-se com argumentos', async () => {
    pick('D:\\Velho\\Jogo Antigo\\bin\\jogo.exe')
    const ps = repo.upsertGame(db, { name: 'Só PS5', coverUrl: null, preferredPlatform: 'psn', exePath: null, installed: false })
    repo.addPlatformLink(db, ps, { platform: 'psn', platformGameId: 'PPSA1', installDir: null })
    expect(await h.chooseGameExe(ps)).toEqual({ ok: false, error: 'loja' })
    const n = repo.upsertGame(db, { name: 'N', coverUrl: null, preferredPlatform: 'native', exePath: null, installed: false })
    repo.addPlatformLink(db, n, { platform: 'native', platformGameId: 'n', installDir: null })
    expect(await h.play(n)).toEqual({ ok: false, error: 'sem-executavel' })
    expect(await h.chooseGameExe(n)).toEqual({ ok: true, exePath: 'D:\\Velho\\Jogo Antigo\\bin\\jogo.exe' })
    await h.setGameLaunchArgs(n, '-windowed\n-lang "pt pt"')
    expect(repo.nativeOptions(db, n).launchArgs).toBe('-windowed -lang "pt pt"')
    const spawned: unknown[][] = []
    deps.opener.spawnDetached = async (...a: unknown[]) => void spawned.push(a)
    expect(await h.play(n)).toEqual({ ok: true })
    expect(spawned).toEqual([['D:\\Velho\\Jogo Antigo\\bin\\jogo.exe', 'D:\\Velho\\Jogo Antigo\\bin', ['-windowed', '-lang', 'pt pt']]])
    expect(watched).toEqual([[n, 'D:\\Velho\\Jogo Antigo']])
    await expect(h.setGameLaunchArgs(gameId, '-x')).rejects.toThrow()
  })

  it('jogo de loja que a app não vê instalado: o .exe escolhido passa a abrir no Jogar', async () => {
    pick('D:\\Jogos\\Peggle\\Peggle.exe')
    const ea = repo.upsertGame(db, { name: 'Peggle', coverUrl: null, preferredPlatform: 'ea', exePath: null, installed: false })
    repo.addPlatformLink(db, ea, { platform: 'ea', platformGameId: 'Origin.OFR.50.0000500', installDir: null })
    expect(await h.chooseGameExe(ea)).toEqual({ ok: true, exePath: 'D:\\Jogos\\Peggle\\Peggle.exe' })
    const spawned: unknown[][] = []
    deps.opener.spawnDetached = async (...a: unknown[]) => void spawned.push(a)
    expect(await h.play(ea)).toEqual({ ok: true })
    expect(spawned).toEqual([['D:\\Jogos\\Peggle\\Peggle.exe', 'D:\\Jogos\\Peggle']])
    expect(watched).toContainEqual([ea, 'D:\\Jogos\\Peggle'])
  })

  it('EA instalado: abre pelo offerId da conta, não pelo contentID da instalação', async () => {
    const ea = repo.upsertGame(db, { name: 'Peggle', coverUrl: null, preferredPlatform: 'ea', exePath: null, installed: true })
    repo.addPlatformLink(db, ea, { platform: 'ea', platformGameId: '1015365', installDir: 'C:\\EA\\Peggle' })
    repo.addPlatformLink(db, ea, { platform: 'ea', platformGameId: 'Origin.OFR.50.0000500', installDir: null })
    opened.length = 0
    expect(await h.play(ea, 'ea')).toEqual({ ok: true })
    expect(opened).toEqual(['origin2://game/launch?offerIds=Origin.OFR.50.0000500'])
  })

  it('EA instalado com o executável do installerdata: abre o .exe (a EA app dizia "You don\'t have access")', async () => {
    deps.fs = treeFs({ 'C:\\EA\\Peggle\\Peggle.exe': '' })
    const ea = repo.upsertGame(db, { name: 'Peggle', coverUrl: null, preferredPlatform: 'ea', exePath: 'C:\\EA\\Peggle\\Peggle.exe', installed: true })
    repo.addPlatformLink(db, ea, { platform: 'ea', platformGameId: '1015365', installDir: 'C:\\EA\\Peggle' })
    repo.addPlatformLink(db, ea, { platform: 'ea', platformGameId: 'Origin.OFR.50.0000500', installDir: null })
    const spawned: unknown[][] = []
    deps.opener.spawnDetached = async (...a: unknown[]) => void spawned.push(a)
    opened.length = 0
    expect(await h.play(ea, 'ea')).toEqual({ ok: true })
    expect(opened).toEqual([])
    expect(spawned.map((a) => a.slice(0, 2))).toEqual([['C:\\EA\\Peggle\\Peggle.exe', 'C:\\EA\\Peggle']])
  })

  it('mudar o nome: vazio, repetido e jogos de loja não', async () => {
    const n = repo.upsertGame(db, { name: 'Pasta_Feia', coverUrl: null, preferredPlatform: 'native', exePath: null, installed: false })
    repo.addPlatformLink(db, n, { platform: 'native', platformGameId: 'p', installDir: null })
    expect(await h.renameGame(n, '   ')).toEqual({ ok: false, error: 'vazio' })
    expect(await h.renameGame(n, 'DS3')).toEqual({ ok: false, error: 'existe' })
    expect(await h.renameGame(gameId, 'Outro')).toEqual({ ok: false, error: 'loja' })
    expect(await h.renameGame(n, '  Jogo Bonito ')).toEqual({ ok: true })
    expect(repo.listGames(db).find((x) => x.id === n)?.name).toBe('Jogo Bonito')
  })

  it('tirar da biblioteca apaga o jogo e a deteção deixa de o trazer; juntá-lo à mão volta a contar', async () => {
    pick('D:\\Velho\\Jogo Antigo\\bin\\jogo.exe')
    const r = await h.addNativeGame()
    if (!r.ok) throw new Error('falhou')
    await h.removeNativeGame(r.gameId)
    expect(repo.listGames(db).some((x) => x.id === r.gameId)).toBe(false)
    expect(JSON.parse(repo.getSyncState(db, 'native_ignored') ?? '[]')).toEqual(['d:\\velho\\jogo antigo'])
    await expect(h.removeNativeGame(gameId)).rejects.toThrow()
    await h.addNativeGame()
    expect(JSON.parse(repo.getSyncState(db, 'native_ignored') ?? '[]')).toEqual([])
  })

  it('Abrir pasta do jogo abre a pasta do executável escolhido', async () => {
    const paths: string[] = []
    deps.openPath = async (p) => void paths.push(p)
    pick('D:\\Velho\\Jogo Antigo\\bin\\jogo.exe')
    const r = await h.addNativeGame()
    if (!r.ok) throw new Error('falhou')
    await h.openGameFolder(r.gameId)
    await h.openGameFolder(gameId)
    expect(paths).toEqual(['D:\\Velho\\Jogo Antigo'])
  })
})

describe('Big Picture (ipc)', () => {
  it('guarda o tema, a cor e os sons do Big Picture, e recusa o que não conhece', async () => {
    expect(await h.setBigPictureSettings({ theme: 'bolso', tint: 0, sounds: false })).toMatchObject({ theme: 'bolso', tint: 0, sounds: false })
    expect((await h.getSettings()).bigPicture).toMatchObject({ theme: 'bolso', tint: 0, sounds: false })
    expect(await h.setBigPictureSettings({ tint: null })).toMatchObject({ theme: 'bolso', tint: null })
    // cada tema guarda a sua cor
    expect(await h.setBigPictureSettings({ theme: 'conves', color: 2 })).toMatchObject({ theme: 'conves', color: 2 })
    expect(await h.setBigPictureSettings({ theme: 'cinema' })).toMatchObject({ theme: 'cinema', color: 0 })
    expect(await h.setBigPictureSettings({ theme: 'conves' })).toMatchObject({ color: 2 })
    for (const bad of [{ color: 9 }, { color: -1 }, { color: 0.5 }, { color: '1' }]) await expect(h.setBigPictureSettings(bad as never)).rejects.toThrow()
    await h.setBigPictureSettings({ theme: 'bolso' })
    // o Cristal saiu da escolha: quem o tinha fica com o do Ourox, e nada do que guardou se apaga
    await expect(h.setBigPictureSettings({ theme: 'prisma' })).rejects.toThrow()
    repo.setSyncState(db, 'bp_theme', 'prisma')
    expect((await h.getSettings()).bigPicture.theme).toBe('ourox')
    expect(repo.getSyncState(db, 'bp_theme')).toBe('prisma')
    await h.setBigPictureSettings({ theme: 'bolso' })
    for (const bad of [{ theme: 'outro' }, { tint: 12 }, { tint: 1.5 }, { sounds: 'sim' }]) await expect(h.setBigPictureSettings(bad as never)).rejects.toThrow()
  })

  it('letra grande: a Steam Deck começa com ela, o PC não, e a escolha fica guardada', async () => {
    expect((await h.getSettings()).bigPicture.bigText).toBe(false)
    const hd = createHandlers({ ...deps, deck: { returnToGame: async () => true, keyboard: async () => undefined } })
    expect((await hd.getSettings()).bigPicture.bigText).toBe(true)
    expect(await hd.setBigPictureSettings({ bigText: false })).toMatchObject({ bigText: false })
    expect((await hd.getSettings()).bigPicture.bigText).toBe(false)
    await expect(hd.setBigPictureSettings({ bigText: 'sim' as never })).rejects.toThrow()
  })

  it('as novidades da versão instalada leem-se outra vez, mesmo já vistas', async () => {
    const hv = createHandlers({ ...deps, appVersion: '0.33.0' })
    await hv.dismissWhatsNew()
    expect(await hv.getWhatsNew()).toBeNull()
    const again = await hv.getReleaseNotes()
    expect(again?.version).toBe('0.33.0')
    expect(again?.items.length).toBeGreaterThan(0)
  })

  it('guarda a loja por onde se jogou da última vez', async () => {
    expect(await h.getLastStore(gameId)).toBeNull()
    await h.play(gameId, 'steam')
    expect(await h.getLastStore(gameId)).toBe('steam')
  })

  it('por defeito pergunta ao ligar um comando e confirma à direita na Switch', async () => {
    expect((await h.getSettings()).bigPicture).toEqual({ onController: 'perguntar', switchConfirm: 'direita', ...BP })
  })
  it('guarda as escolhas, recusa valores estranhos e avisa a interface', async () => {
    expect(await h.setBigPictureSettings({ onController: 'sempre' })).toEqual({ onController: 'sempre', switchConfirm: 'direita', ...BP })
    expect(await h.setBigPictureSettings({ switchConfirm: 'baixo' })).toEqual({ onController: 'sempre', switchConfirm: 'baixo', ...BP })
    expect((await h.getSettings()).bigPicture).toEqual({ onController: 'sempre', switchConfirm: 'baixo', ...BP })
    expect(changed).toBe(2)
    await expect(h.setBigPictureSettings({ onController: 'talvez' as never })).rejects.toThrow()
    await expect(h.setBigPictureSettings({ switchConfirm: 'cima' as never })).rejects.toThrow()
    await expect(h.setBigPictureSettings(null as never)).rejects.toThrow()
  })
  it('ecrã inteiro: passa à janela e recusa o que não for verdadeiro/falso', async () => {
    const got: boolean[] = []
    const hh = createHandlers({ ...deps, bigPicture: { set: (on) => void got.push(on) } })
    await hh.setBigPicture(true)
    await hh.setBigPicture(false)
    expect(got).toEqual([true, false])
    await expect(hh.setBigPicture('sim' as never)).rejects.toThrow()
  })
})

describe('ligar uma loja com o comando (ipc)', () => {
  it('a página da loja abre dentro da moldura pedida; uma moldura estranha abre a janela de sempre', async () => {
    const frames: unknown[] = []
    const hh = createHandlers({ ...deps, http: {} as never, cipher: { ...deps.cipher, isAvailable: () => true }, openLogin: async (_p, frame) => { frames.push(frame); return null } })
    expect(await hh.connectAccount('gog', { x: 10, y: 20, width: 800, height: 500 })).toEqual({ ok: false, error: 'cancelado' })
    await hh.connectAccount('gog')
    await hh.connectAccount('gog', { x: 'a' } as never)
    expect(frames).toEqual([{ x: 10, y: 20, width: 800, height: 500 }, undefined, undefined])
  })
  it('o comando mexe na página da loja, e pedidos estranhos são recusados', async () => {
    const got: unknown[] = []
    const hh = createHandlers({ ...deps, loginPad: (x) => void got.push(x) })
    await hh.loginPad({ kind: 'move', dx: 1, dy: 0 })
    await hh.loginPad({ kind: 'click' })
    expect(got).toEqual([{ kind: 'move', dx: 1, dy: 0 }, { kind: 'click' }])
    for (const bad of [null, { kind: 'outro' }, { kind: 'move', dx: 'x', dy: 0 }]) await expect(hh.loginPad(bad as never)).rejects.toThrow()
  })
})

describe('mudar a imagem de um jogo (ipc)', () => {
  const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)])
  let dir: string
  let wow: number
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'capas-'))
    deps.coversDir = dir
    wow = repo.upsertGame(db, { name: 'World of Warcraft', coverUrl: null, preferredPlatform: 'battlenet', exePath: null, installed: true })
    repo.addPlatformLink(db, wow, { platform: 'battlenet', platformGameId: 'WoW', installDir: null })
  })
  const cover = (id: number): string | null => (db.prepare('SELECT cover_url AS c FROM games WHERE id = ?').get(id) as { c: string | null }).c

  it('escolher guarda a imagem e o jogo passa a mostrá-la; automática volta atrás', async () => {
    deps.pickImage = async () => PNG
    expect(await h.setGameCover(wow, 'escolher')).toEqual({ ok: true })
    expect(cover(wow)).toMatch(new RegExp(`^ourox-capa://jogo/${wow}\\?v=\\d+$`))
    expect(readCustomCover(dir, cover(wow) as string)?.mime).toBe('image/png')
    expect(changed).toBeGreaterThan(0)
    expect(await h.setGameCover(wow, 'automatica')).toEqual({ ok: true })
    expect(cover(wow)).toBeNull()
    expect(readdirSync(dir)).toEqual([])
  })

  it('recusa ficheiros que não são imagens, a janela cancelada e os jogos da Steam', async () => {
    deps.pickImage = async () => Buffer.from('MZ isto é um exe')
    expect(await h.setGameCover(wow, 'escolher')).toEqual({ ok: false, error: 'formato' })
    deps.pickImage = async () => null
    expect(await h.setGameCover(wow, 'escolher')).toEqual({ ok: false, error: 'cancelado' })
    expect(await h.setGameCover(gameId, 'escolher')).toEqual({ ok: false, error: 'steam' })
    expect(cover(wow)).toBeNull()
    await expect(h.setGameCover(wow, 'apagar' as never)).rejects.toThrow()
  })
})

describe('Loja (ipc)', () => {
  const HADES = { appId: 1145360, title: 'Hades' }
  const storeHttp: NonNullable<IpcDeps['http']> = async (url) => ({
    ok: true,
    status: 200,
    json: async () =>
      url.includes('filters=price_overview')
        ? { '1145360': { success: true, data: { price_overview: { currency: 'EUR', initial: 2450, final: 980, discount_percent: 60 } } } }
        : url.includes('/api/appdetails')
          ? { '1145360': { success: true, data: { name: 'Hades', short_description: 'Foge do submundo.', genres: [{ description: 'Ação' }], pc_requirements: {} } } }
          : { found: false }
  })

  it('página do jogo: detalhes da Steam, se já está na biblioteca e na lista de desejos', async () => {
    h = createHandlers({ ...deps, http: storeHttp })
    const v = await h.getStoreGame(HADES)
    expect(v).toMatchObject({ appId: 1145360, name: 'Hades', libraryGameId: null, wishlistId: null })
    expect(v.details?.shortDescription).toBe('Foge do submundo.')
    await h.addToWishlist({ appId: 1145360, title: 'Hades', imageUrl: null })
    expect((await h.getStoreGame(HADES)).wishlistId).not.toBeNull()
    // o DS3 da biblioteca (ligação Steam 374320) é reconhecido
    expect((await h.getStoreGame({ appId: 374320, title: 'Dark Souls III' })).libraryGameId).toBe(gameId)
    await expect(h.getStoreGame({ appId: -1, title: 'x' })).rejects.toThrow('Jogo inválido')
    await expect(h.getStoreGame({ appId: 5, title: '   ' })).rejects.toThrow('Jogo sem nome')
  })

  it('preços e Comprar: só endereços dos preços lidos; a Steam abre na app', async () => {
    h = createHandlers({ ...deps, http: storeHttp })
    const v = await h.getStorePrices(HADES)
    expect(v?.official.map((o) => [o.shop, o.price])).toEqual([['Steam', 9.8]])
    await expect(h.openStoreOffer(HADES, 'https://evil.example.com/')).rejects.toThrow('Endereço de compra desconhecido')
    await h.openStoreOffer(HADES, 'https://store.steampowered.com/app/1145360/')
    expect(opened).toEqual(['steam://store/1145360'])
    expect(await createHandlers({ ...deps, http: undefined }).getStorePrices(HADES)).toBeNull()
  })

  it('Adicionar à biblioteca: Nativo, por instalar, com a capa e o appid; depois Escolher executável troca a ligação pela pasta', async () => {
    const before = triggered
    const r = await h.addStoreGame(HADES)
    if (!r.ok) throw new Error('falhou')
    expect(triggered).toBe(before + 1)
    const g = repo.listGames(db).find((x) => x.id === r.gameId)!
    expect(g).toMatchObject({ name: 'Hades', installed: false, preferredPlatform: 'native', coverUrl: 'https://cdn.cloudflare.steamstatic.com/steam/apps/1145360/header.jpg' })
    expect(g.platforms).toEqual([{ platform: 'native', platformGameId: 'loja:1145360', installDir: null }])
    expect(repo.getSyncState(db, `fallback_appid_${r.gameId}`)).toBe('1145360')
    expect(await h.addStoreGame(HADES)).toEqual({ ok: false, error: 'existe', gameId: r.gameId })
    expect((await h.getStoreGame(HADES)).libraryGameId).toBe(r.gameId)
    // na página do jogo, o botão principal é Escolher executável
    expect((await h.getGame(r.gameId)).native).toMatchObject({ exePath: null, folder: null })

    deps.pickExe = async () => 'E:\\Jogos\\Hades\\x64\\Hades.exe'
    deps.fs = treeFs({ 'E:\\Jogos\\Hades\\x64\\Hades.exe': '' })
    expect(await h.chooseGameExe(r.gameId)).toEqual({ ok: true, exePath: 'E:\\Jogos\\Hades\\x64\\Hades.exe' })
    const after = repo.listGames(db).find((x) => x.id === r.gameId)!
    expect(after.installed).toBe(true)
    expect(after.platforms).toEqual([{ platform: 'native', platformGameId: 'e:\\jogos\\hades', installDir: 'E:\\Jogos\\Hades' }])
    // continua a ser reconhecido na Loja pelo appid
    expect((await h.getStoreGame(HADES)).libraryGameId).toBe(r.gameId)
  })

  it('tirar da biblioteca um jogo juntado pela Loja não põe a ligação na lista das pastas ignoradas', async () => {
    const r = await h.addStoreGame(HADES)
    if (!r.ok) throw new Error('falhou')
    await h.removeNativeGame(r.gameId)
    expect(JSON.parse(repo.getSyncState(db, 'native_ignored') ?? '[]')).toEqual([])
    expect(repo.listGames(db).some((x) => x.id === r.gameId)).toBe(false)
  })

  it('conquistas da Loja: com a chave, a lista; sem ela, só quantas são', async () => {
    const api = {
      globalPercentages: async () => ({ A: 80, B: 2 }),
      schema: async () => [
        { apiName: 'B', name: 'Rara', description: 'Difícil', icon: 'https://i/b.jpg' },
        { apiName: 'A', name: 'Comum', description: '', icon: '' }
      ]
    } as unknown as SteamApi
    h = createHandlers({ ...deps, createApi: () => api })
    const none = await h.getStoreAchievements(111)
    expect(none).toEqual({ status: 'sem-chave', total: 2, list: [] })
    store.write('steam-key.bin', Buffer.from('enc:' + KEY))
    const withKey = await h.getStoreAchievements(222)
    expect(withKey.status).toBe('ok')
    expect(withKey.list.map((a) => [a.name, a.rarityPct])).toEqual([['Comum', 80], ['Rara', 2]])
    await expect(h.getStoreAchievements(0)).rejects.toThrow('Jogo inválido')
  })
})
