import { describe, it, expect, beforeEach } from 'vitest'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { openDatabase, type Db } from '../src/main/db/database'
import * as repo from '../src/main/db/repo'
import { overlayView } from '../src/main/overlay/data'
import { MEDIA_SCRIPT, appName, createMediaBridge, parseMediaLine } from '../src/main/overlay/media'

describe('quick overlay: dados da sessão', () => {
  let db: Db
  let gameId: number
  const ach = (apiName: string, rarityPct: number | null, xp = 50): number =>
    repo.upsertAchievement(db, { gameId, origin: 'platform', platform: 'steam', apiName, name: apiName, description: `Faz ${apiName}`, iconUrl: null, rarityPct, xp })

  beforeEach(() => {
    db = openDatabase(':memory:')
    gameId = repo.upsertGame(db, { name: 'Ashen Keep', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    repo.addPlatformLink(db, gameId, { platform: 'steam', platformGameId: '570', installDir: null })
  })

  it('sem sessões não há jogo', () => {
    expect(overlayView(db, []).game).toBeNull()
  })

  it('com o jogo aberto conta o tempo, as conquistas e o XP desta sessão', () => {
    const a = ach('portao', 40, 100), b = ach('sombras', 4.2, 50), old = ach('inicio', 90, 10)
    ach('rara', 0.5)
    repo.unlock(db, old, 1000)
    repo.startSession(db, gameId, 5000)
    repo.unlock(db, a, 5100)
    repo.unlock(db, b, 5200)
    const v = overlayView(db, [gameId])
    expect(v.game).toEqual({ id: gameId, name: 'Ashen Keep', steamAppId: 570, coverUrl: null })
    expect(v.running).toBe(true)
    expect(v.sessionStartedAt).toBe(5000)
    expect(v.sessionUnlocks).toBe(2)
    expect(v.sessionXp).toBe(150)
    expect(v.tracker.suggestions[0]?.item.name).toBe('rara')
    expect(v.achievements).toEqual({ total: 4, unlocked: 3 })
    expect(v.hotkey).toBe('')
  })

  it('distingue "sem lista de conquistas" de "todas feitas" (as da app não contam)', () => {
    repo.startSession(db, gameId, 10)
    repo.upsertAchievement(db, { gameId, origin: 'app', platform: null, apiName: 'app-1h', name: '1 hora', description: null, iconUrl: null, rarityPct: null, xp: 10 })
    let v = overlayView(db, [gameId])
    expect(v.tracker.suggestions).toEqual([])
    expect(v.achievements).toEqual({ total: 0, unlocked: 0 })
    repo.unlock(db, ach('fim', 30), 20)
    v = overlayView(db, [gameId])
    expect(v.tracker.suggestions).toEqual([])
    expect(v.achievements).toEqual({ total: 1, unlocked: 1 })
  })

  it('a próxima conquista é a mais comum que falta', () => {
    ach('dificil', 1.2)
    ach('facil', 63)
    repo.startSession(db, gameId, 10)
    expect(overlayView(db, [gameId]).tracker.suggestions[0]?.item.name).toBe('facil')
  })

  it('sem jogo aberto mostra o último jogado, sem sessão', () => {
    const s = repo.startSession(db, gameId, 10)
    repo.endSession(db, s, 500)
    const v = overlayView(db, [])
    expect(v.game?.name).toBe('Ashen Keep')
    expect(v.running).toBe(false)
    expect(v.sessionUnlocks).toBe(0)
  })
})

describe('quick overlay: música do Windows', () => {
  it('lê uma linha do PowerShell', () => {
    const m = parseMediaLine(JSON.stringify({ app: 'Spotify.exe', title: 'Midnight Drive', artist: 'Neon Coast', album: 'Night', playing: true, position: 92, duration: 216, updatedAt: 1000, cover: 'data:image/jpeg;base64,AAAA' }), null)
    expect(m).toEqual({ source: 'windows', app: 'Spotify', title: 'Midnight Drive', artist: 'Neon Coast', album: 'Night', playing: true, position: 92, duration: 216, updatedAt: 1000, cover: 'data:image/jpeg;base64,AAAA' })
    // a capa só vem quando muda a música: fica a anterior
    const again = parseMediaLine(JSON.stringify({ app: 'Spotify.exe', title: 'Midnight Drive', artist: 'Neon Coast', playing: false, position: 95, duration: 216 }), m)
    expect(again?.cover).toBe('data:image/jpeg;base64,AAAA')
    expect(again?.playing).toBe(false)
  })

  it('nada a tocar, linhas estranhas e capas que não são imagens', () => {
    const prev = parseMediaLine('{"title":"A","artist":"B"}', null)
    expect(parseMediaLine('{"none":true}', prev)).toBeNull()
    expect(parseMediaLine('isto não é json', prev)).toBe(prev)
    expect(parseMediaLine('{"error":true}', prev)).toBe(prev)
    expect(parseMediaLine('{"title":""}', prev)).toBeNull()
    expect(parseMediaLine('{"title":"X","cover":"javascript:alert(1)"}', null)?.cover).toBeNull()
  })

  it('nomes das apps', () => {
    expect(appName('SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify')).toBe('Spotify')
    expect(appName('chrome')).toBe('Chrome')
    expect(appName('C:\\Apps\\foobar2000.exe')).toBe('foobar2000')
  })

  function fakeChild(): { child: never; out: PassThrough; written: string[] } {
    const out = new PassThrough()
    const written: string[] = []
    const child = Object.assign(new EventEmitter(), {
      stdout: out,
      stdin: { write: (s: string) => { written.push(s); return true } },
      kill: () => true
    })
    return { child: child as never, out, written }
  }

  it('abre um só PowerShell, lê o estado e manda os comandos', async () => {
    const f = fakeChild()
    const spawned: string[][] = []
    const bridge = createMediaBridge({ platform: 'win32', spawn: (cmd, args) => { spawned.push([cmd, ...args]); return f.child } })
    expect(bridge.state()).toBeNull()
    f.out.write('{"app":"Spotify.exe","title":"Song","artist":"Band","playing":true,"position":1,"duration":200}\n')
    await new Promise((r) => setTimeout(r, 10))
    expect(bridge.state()?.title).toBe('Song')
    bridge.control('next')
    bridge.control('toggle')
    expect(f.written).toEqual(['next\n', 'toggle\n'])
    expect(bridge.state()?.playing).toBe(false)
    expect(spawned).toHaveLength(1)
    expect(spawned[0][0]).toBe('powershell.exe')
    expect(spawned[0]).toContain('-EncodedCommand')
    bridge.stop()
    expect(f.written).toContain('quit\n')
  })

  it('volume da app: lê, muda e não volta atrás com uma linha antiga', async () => {
    const f = fakeChild()
    const clock = { v: 1000 }
    const bridge = createMediaBridge({ platform: 'win32', now: () => clock.v, spawn: () => f.child })
    const line = async (volume?: number) => {
      f.out.write(JSON.stringify({ app: 'chrome', title: 'Song', artist: 'Band', playing: true, position: 1, duration: 200, volume }) + '\n')
      await new Promise((r) => setTimeout(r, 10))
    }
    bridge.state()
    await line()
    // enquanto não se sabe o volume, não se muda
    expect(bridge.state()).not.toHaveProperty('volume')
    bridge.control({ volume: 10 })
    expect(f.written).toEqual([])
    await line(80)
    expect(bridge.state()?.volume).toBe(80)
    bridge.control({ volume: 30 })
    expect(f.written).toEqual(['volume 30\n'])
    await line(80)
    expect(bridge.state()?.volume).toBe(30)
    clock.v += 2000
    await line(55)
    expect(bridge.state()?.volume).toBe(55)
    bridge.stop()
  })

  it('o script cabe na linha de comandos do Windows (32 767 caracteres)', () => {
    expect(Buffer.from(MEDIA_SCRIPT, 'utf16le').toString('base64').length).toBeLessThan(32_000)
  })

  it('fora do Windows não abre nada', () => {
    let calls = 0
    const bridge = createMediaBridge({ platform: 'linux', spawn: () => { calls++; return fakeChild().child } })
    expect(bridge.state()).toBeNull()
    bridge.control('toggle')
    expect(calls).toBe(0)
  })
})
