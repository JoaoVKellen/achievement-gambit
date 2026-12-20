import { describe, it, expect } from 'vitest'
import { EventEmitter } from 'node:events'
import { openDatabase } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { overlayView } from '../../src/main/overlay/data'
import { appName, createMediaBridge, parseMediaLine } from '../../src/main/overlay/media'

describe('quick overlay: dados', () => {
  it('sem sessões não mostra jogo; com o jogo aberto conta o XP da sessão e sugere a conquista mais comum', () => {
    const db = openDatabase(':memory:')
    expect(overlayView(db, []).game).toBeNull()
    const g = repo.upsertGame(db, { name: 'Hades', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    repo.addPlatformLink(db, g, { platform: 'steam', platformGameId: '1145360', installDir: null })
    const a = repo.upsertAchievement(db, { gameId: g, origin: 'platform', platform: 'steam', apiName: 'A', name: 'Fuga', description: null, iconUrl: null, rarityPct: 40, xp: 50 })
    repo.upsertAchievement(db, { gameId: g, origin: 'platform', platform: 'steam', apiName: 'B', name: 'Rara', description: null, iconUrl: null, rarityPct: 2, xp: 200 })
    repo.upsertAchievement(db, { gameId: g, origin: 'platform', platform: 'steam', apiName: 'C', name: 'Comum', description: 'Fácil', iconUrl: null, rarityPct: 70, xp: 10 })
    repo.startSession(db, g, 1000)
    repo.unlock(db, a, 1500)
    const v = overlayView(db, [g])
    expect(v).toMatchObject({ game: { id: g, name: 'Hades', steamAppId: 1145360 }, running: true, sessionStartedAt: 1000, sessionUnlocks: 1, sessionXp: 50, hotkey: 'Ctrl+Shift+G' })
    expect(v.next?.name).toBe('Comum')
    // o vigia já não vê o jogo: mostra o último jogado, sem números da sessão
    expect(overlayView(db, [])).toMatchObject({ running: false, sessionUnlocks: 0, sessionXp: 0 })
  })
})

describe('quick overlay: música do Windows', () => {
  it('lê as linhas do leitor e aceita só capas em data URL', () => {
    const s = parseMediaLine('{"app":"Spotify.exe","title":"Song","artist":"Band","playing":true,"position":12,"duration":200,"cover":"https://evil/x.png"}', null)
    expect(s).toMatchObject({ app: 'Spotify', title: 'Song', artist: 'Band', playing: true, cover: null })
    expect(parseMediaLine('não é json', s)).toBe(s)
    expect(parseMediaLine('{"none":true}', s)).toBeNull()
    expect(appName('C:\\\\Apps\\\\Foobar.exe')).toBe('Foobar')
  })
  it('fora do Windows não arranca o PowerShell; os comandos vão pelo stdin', () => {
    let spawned = 0
    const off = createMediaBridge({ platform: 'linux', spawn: () => { spawned++; throw new Error('x') } })
    expect(off.state()).toBeNull()
    expect(spawned).toBe(0)
    const written: string[] = []
    const fake = Object.assign(new EventEmitter(), {
      stdout: Object.assign(new EventEmitter(), { setEncoding: () => undefined }),
      stdin: { write: (s: string) => void written.push(s) },
      kill: () => undefined
    })
    const bridge = createMediaBridge({ platform: 'win32', spawn: () => fake as never })
    bridge.state()
    fake.stdout.emit('data', '{"app":"Spotify.exe","title":"Song","playing":true}\n')
    expect(bridge.state()?.title).toBe('Song')
    bridge.control('next')
    bridge.control('toggle')
    expect(written).toEqual(['next\n', 'toggle\n'])
    expect(bridge.state()?.playing).toBe(false)
    bridge.stop()
  })
})
