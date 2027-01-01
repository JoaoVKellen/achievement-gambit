import { cleanCardFree } from '../../src/shared/cardFree'
import { cleanBlocks } from '../../src/shared/profileBlocks'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DeviceStore } from '../../server/devices'
import { handle, type Env } from '../../server/worker'
import { backlogHidden, setBacklogHidden } from '../../src/main/backlog'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { createDeviceClient } from '../../src/main/devices/client'
import { mediaFiles } from '../../src/main/devices/media'
import type { MediaFiles } from '../../src/main/devices/prefs'
import { DeviceService } from '../../src/main/devices/service'
import type { ProfileFetch } from '../../src/main/discord/profileServer'
import { createHandlers, readAppearance, type Handlers, type IpcDeps } from '../../src/main/ipc'
import type { Cipher, SecretStore } from '../../src/main/secrets'
import { DEFAULT_APP_STYLE, applyTheme, styleOf, type AppStyle } from '../../src/shared/appStyle'
import { parseProfileCustom, type ProfileCustom } from '../../src/shared/profileCustom'
import { memObjects } from '../server/memObject'

const cipher: Cipher = { isAvailable: () => true, encrypt: (s) => Buffer.from(s), decrypt: (b) => b.toString() }
let now: number
let root: string
let env: Env
let puts: string[]
let drop: RegExp | null

interface Machine { db: Db; svc: DeviceService; api: Handlers; media: MediaFiles; looks: number }
function machine(name: string, kind: 'pc' | 'deck'): Machine {
  const db = openDatabase(':memory:')
  const files = new Map<string, Buffer>()
  const store: SecretStore = { isAvailable: () => true, write: (n, d) => void files.set(n, d), read: (n) => files.get(n) ?? null, remove: (n) => void files.delete(n) }
  const dir = (s: string): string => join(root, name, s)
  const media = mediaFiles(dir('perfil'), dir('sons'), dir('antes'))
  const http = async (url: string, init?: RequestInit): Promise<Response> => {
    if (drop?.test(url)) throw new TypeError('sem rede')
    if (init?.method === 'PUT') puts.push(url)
    return handle(new Request(url, init), env, { now: () => now, fetch: async () => { throw new Error() } })
  }
  const m = { db, media, looks: 0 } as Machine
  m.svc = new DeviceService({
    db, cipher, store, media, me: { name, kind }, now: () => now, log: () => undefined, backup: () => undefined,
    changed: (look) => { if (look) m.looks++ },
    client: createDeviceClient('https://perfis.example', http as unknown as ProfileFetch)
  })
  m.api = createHandlers({ db, store, cipher, now: () => now, mediaDir: dir('perfil'), soundDir: dir('sons'), onChanged: () => m.svc.noticeChanges(), applyAppearance: () => undefined } as unknown as IpcDeps)
  return m
}
let pc: Machine
let deck: Machine
const custom = (m: Machine): ProfileCustom => parseProfileCustom(repo.getSyncState(m.db, 'profile_custom'))
const setCustom = (m: Machine, p: Partial<ProfileCustom>): Promise<unknown> => m.api.setProfileCustom({ ...custom(m), ...p })
const setLook = (m: Machine, p: object): Promise<unknown> => m.api.setAppearance({ ...readAppearance(m.db), ...p })
const bio = (m: Machine): string | null => repo.getSyncState(m.db, 'profile_bio')
const game = (m: Machine, name: string, id: string): number => {
  const g = repo.upsertGame(m.db, { name, coverUrl: null, preferredPlatform: null, exePath: null, installed: true })
  repo.addPlatformLink(m.db, g, { platform: 'steam', platformGameId: id, installDir: `/j/${id}` })
  repo.endSession(m.db, repo.startSession(m.db, g, now / 1000 - 9000), now / 1000 - 5000)
  return g
}
async function link(): Promise<void> {
  const v = await pc.svc.startPairing()
  await deck.svc.enterCode(v.pairing!.code)
  await deck.svc.confirm()
  await pc.svc.sync()
}
async function trade(): Promise<void> {
  now += 1000
  for (const m of [pc, deck, pc, deck]) expect((await m.svc.sync()).problem).toBeNull()
}
const image = (size: number, fill: number): Buffer => Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(size, fill)])

beforeEach(() => {
  now = 1_798_000_000_000
  puts = []
  drop = null
  root = mkdtempSync(join(tmpdir(), 'ourox-prefs-'))
  env = { PERFIS: { get: async () => null, put: async () => undefined, delete: async () => undefined }, MOVEL: memObjects(() => now), APARELHOS: memObjects(() => now, DeviceStore) }
  pc = machine('PC', 'pc')
  deck = machine('Deck', 'deck')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('perfil e aparência entre aparelhos', () => {
  it('ao ligar juntam-se as escolhas dos dois, e onde havia duas vale a do PC', async () => {
    await pc.api.setProfileBio('No PC')
    await deck.api.setProfileBio('Na Deck')
    await setCustom(pc, { accent: 'violeta' })
    await setCustom(deck, { displayName: 'Rita' })
    await setLook(deck, { mode: 'claro', custom: { ...DEFAULT_APP_STYLE, palette: 'neon' } })
    await link()
    await trade()
    for (const m of [pc, deck]) {
      expect(bio(m)).toBe('No PC')
      expect(custom(m)).toMatchObject({ accent: 'violeta', displayName: 'Rita' })
      expect(readAppearance(m.db)).toMatchObject({ mode: 'claro', custom: { palette: 'neon' } })
    }
    expect(pc.looks).toBeGreaterThan(0)
  })
  it('vale a última mudança, campo a campo, e sem mudanças nada se envia', async () => {
    await link()
    now += 60_000
    await pc.api.setProfileBio('Olá')
    await setCustom(pc, { accent: 'rosa' })
    now += 60_000
    await setCustom(deck, { accent: 'verde', topFive: { title: 'Os melhores', items: ['Hades'] } })
    await deck.svc.sync()
    await trade()
    for (const m of [pc, deck]) {
      expect(bio(m)).toBe('Olá')
      expect(custom(m).topFive.items).toEqual(['Hades'])
      expect(custom(m).accent).toBe('verde')
    }
    await pc.api.setProfileBio('')
    await trade()
    expect(bio(deck)).toBe('')
    puts = []
    await trade()
    expect(puts).toEqual([])
  })
  it('jogo favorito, vitrine, estante e escondidos falam do mesmo jogo, com números diferentes em cada um', async () => {
    game(deck, 'Outro', '9')
    game(deck, 'Mais um', '8')
    const hades = game(pc, 'Hades', '1')
    const celeste = game(pc, 'Celeste', '2')
    const a = repo.upsertAchievement(pc.db, { gameId: hades, origin: 'platform', platform: 'steam', apiName: 'fim', name: 'Fim', description: null, iconUrl: null, rarityPct: 5, xp: 100 })
    repo.unlock(pc.db, a, 1_700_000_000)
    await pc.api.setFavoriteGame(hades)
    await pc.api.setShowcase([{ kind: 'achievement', id: a }, { kind: 'game', id: celeste }])
    await setCustom(pc, { shelf: [celeste, hades], cardStyle: 'nova', cardFree: cleanCardFree({ platinum: hades, game: celeste, front: { pieces: [{ t: 'nome' }] } }), layout: 'blocos', blocks: cleanBlocks([{ kind: 'jogo', game: celeste }, { kind: 'horas', source: `j:${hades}` }, { kind: 'jogo' }]) })
    setBacklogHidden(pc.db, celeste, true)
    await link()
    await trade()
    const id = (n: string): number => repo.findGameIdByLink(deck.db, 'steam', n)!
    expect(id('1')).not.toBe(hades)
    expect(repo.getSyncState(deck.db, 'profile_favorite')).toBe(String(id('1')))
    const page = await deck.api.getProfilePage()
    expect(page.showcase.map((s) => (s.kind === 'game' ? s.game.name : s.achievement.name))).toEqual(['Fim', 'Celeste'])
    expect(custom(deck).shelf).toEqual([id('2'), id('1')])
    expect(custom(deck)).toMatchObject({ cardStyle: 'nova', cardFree: { platinum: id('1'), game: id('2'), front: { pieces: [{ t: 'nome' }] } } })
    expect(custom(deck)).toMatchObject({ layout: 'blocos', blocks: [{ kind: 'jogo', game: id('2') }, { kind: 'horas', source: `j:${id('1')}` }, { kind: 'jogo', game: 0 }] })
    expect([...backlogHidden(deck.db)]).toEqual([id('2')])
    // e continuam a ser as do PC
    expect(repo.getSyncState(pc.db, 'profile_favorite')).toBe(String(hades))
  })
  it('as imagens e o som passam inteiros, também os grandes, e só uma vez', async () => {
    const big = image(5_000_000, 7)
    const wav = Buffer.concat([Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'latin1'), Buffer.alloc(3000, 1)])
    await pc.api.setProfileMedia('banner', { base64: big.toString('base64') } as never)
    await deck.api.setProfileMedia('avatar', { base64: image(500, 3).toString('base64') } as never)
    expect(await pc.api.setNotificationSoundFile({ base64: wav.toString('base64'), name: 'gongo.wav' } as never)).toEqual({ ok: true })
    await link()
    await trade()
    for (const s of ['banner', 'avatar', 'som'] as const) {
      expect(pc.media.hash(s)).not.toBe('')
      expect(deck.media.hash(s)).toBe(pc.media.hash(s))
    }
    expect((await deck.api.getProfile()).banner.kind).toBe('file')
    expect((await deck.api.getSettings()).notifications.sound).toBe('proprio')
    expect(puts.filter((u) => /ficheiro\/banner/.test(u))).toHaveLength(3)
    // apagar também passa
    now += 1000
    await deck.api.setProfileMedia('banner', null)
    await deck.svc.sync()
    await trade()
    expect(pc.media.hash('banner')).toBe('')
    expect((await pc.api.getProfile()).banner.kind).toBe('preset')
  })
  it('a imagem da linha de Amigos passa com a escolha, e um ficheiro que não se deixa ler não conta como tirado', async () => {
    await link()
    await pc.api.setProfileMedia('placa', { base64: image(300, 7).toString('base64') })
    await setCustom(pc, { plate: 'minha' })
    await trade()
    expect(custom(deck).plate).toBe('minha')
    expect(deck.media.hash('placa')).toBe(pc.media.hash('placa'))
    const hash = pc.media.hash
    pc.media.hash = () => null
    await trade()
    expect(deck.media.hash('placa')).not.toBe('')
    pc.media.hash = hash
    await trade()
    expect(deck.media.hash('placa')).toBe(hash('placa'))
  })

  it('uma imagem que não chega por falta de rede vem na troca seguinte', async () => {
    await pc.api.setProfileMedia('avatar', { base64: image(900, 3).toString('base64') } as never)
    drop = /ficheiro/
    await link()
    await trade()
    expect(deck.media.hash('avatar')).toBe('')
    drop = null
    await trade()
    expect(deck.media.hash('avatar')).toBe(pc.media.hash('avatar'))
  })
  it('as opções do tema e os fundos HD passam; a fotografia fica só no aparelho onde está', async () => {
    await link()
    const look = (m: Machine): AppStyle => styleOf(readAppearance(m.db))
    await pc.api.setAppearance(applyTheme(readAppearance(pc.db), 'neon'))
    await pc.api.setAppearance({ ...readAppearance(pc.db), custom: { ...look(pc), opts: ['brasa', 'chuva', 'forte'], backdrop: 'aurora', dim: 'muito' } })
    await trade()
    expect(look(deck)).toMatchObject({ palette: 'neon', opts: ['brasa', 'chuva', 'forte'], backdrop: 'aurora', dim: 'muito' })
    now += 60_000
    await pc.api.setAppearance({ ...readAppearance(pc.db), colors: 'fundo', custom: { ...look(pc), backdrop: 'foto', soft: 'leve' } })
    await trade()
    expect(look(pc).backdrop).toBe('foto')
    // na Deck fica o fundo que lá estava, e o resto segue
    expect(look(deck)).toMatchObject({ backdrop: 'aurora', soft: 'leve' })
    now += 60_000
    await setLook(deck, { mode: 'claro' })
    await trade()
    expect(look(pc).backdrop).toBe('foto')
    now += 60_000
    await pc.api.setAppearance({ ...readAppearance(pc.db), custom: { ...look(pc), backdrop: 'oceano' } })
    await trade()
    expect(look(deck).backdrop).toBe('oceano')
  })
  it('com a aparência separada só o perfil passa; ao juntar outra vez fica a dos outros', async () => {
    await link()
    await deck.svc.setSameLook(false)
    now += 1000
    await setLook(deck, { look: 'solido' })
    await setLook(pc, { mode: 'claro' })
    await pc.api.setProfileBio('Olá')
    await trade()
    expect(readAppearance(pc.db)).toMatchObject({ mode: 'claro', look: 'vidro' })
    expect(readAppearance(deck.db)).toMatchObject({ mode: 'escuro', look: 'solido' })
    expect(bio(deck)).toBe('Olá')
    expect(deck.svc.view().sameLook).toBe(false)
    expect(await deck.svc.setSameLook(true)).toMatchObject({ sameLook: true, problem: null })
    await trade()
    expect(readAppearance(deck.db)).toEqual(readAppearance(pc.db))
    expect(readAppearance(pc.db).mode).toBe('claro')
  })
  it('desfazer volta ao perfil que este aparelho tinha, e fica o que se mudou aqui depois', async () => {
    await deck.api.setProfileBio('Na Deck')
    await deck.api.setProfileMedia('avatar', { base64: image(300, 1).toString('base64') } as never)
    const before = deck.media.hash('avatar')
    await pc.api.setProfileBio('No PC')
    await pc.api.setProfileMedia('avatar', { base64: image(300, 2).toString('base64') } as never)
    await setLook(pc, { mode: 'claro' })
    await pc.api.setTitle('O maior', true)
    await link()
    await trade()
    expect(deck.media.hash('avatar')).toBe(pc.media.hash('avatar'))
    expect(repo.getProfile(deck.db).title).toBe('O maior')
    now += 1000
    await setCustom(deck, { accent: 'ouro' })
    await deck.svc.unlink(true)
    expect(bio(deck)).toBe('Na Deck')
    expect(deck.media.hash('avatar')).toBe(before)
    expect(readAppearance(deck.db).mode).toBe('escuro')
    expect(repo.getProfile(deck.db).title).not.toBe('O maior')
    expect(custom(deck).accent).toBe('ouro')
  })
  it('não seguem chaves, contas, atalhos nem o volume', async () => {
    await pc.api.setProfileBio('Olá')
    for (const k of ['overlay_hotkey', 'spotify_client_id', 'game_folders', 'notif_volume']) repo.setSyncState(pc.db, k, 'segredo-55')
    await link()
    await trade()
    expect(JSON.stringify(deck.db.prepare('SELECT * FROM sync_state').all())).not.toContain('segredo-55')
  })
})
