import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { createHandlers, type IpcDeps } from '../../src/main/ipc'
import { battleNetExe, isEaOfferId, parseXboxAppId } from '../../src/main/launch/storeLaunch'
import { treeFs } from '../platform/drivesFake'
import type { RegistryReader } from '../../src/main/platform/types'

const reg = (vals: Record<string, Record<string, string>>): RegistryReader => ({
  subkeys: async () => [],
  values: async (p) => { if (!vals[p]) throw new Error('sem chave'); return vals[p] }
})
const BNET = 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Battle.net'

describe('lançar pelas lojas', () => {
  it('Battle.net.exe: a pasta do registo ou a de origem', async () => {
    expect(await battleNetExe(treeFs({ 'D:\\Blizzard\\Battle.net\\Battle.net.exe': '' }), reg({ [BNET]: { InstallLocation: '"D:\\Blizzard\\Battle.net\\"' } }))).toBe('D:\\Blizzard\\Battle.net\\Battle.net.exe')
    expect(await battleNetExe(treeFs({ 'C:\\Program Files (x86)\\Battle.net\\Battle.net.exe': '' }), reg({}))).toBe('C:\\Program Files (x86)\\Battle.net\\Battle.net.exe')
    expect(await battleNetExe(treeFs({}), null)).toBeNull()
  })

  it('Xbox: o Id da aplicação no MicrosoftGame.config', () => {
    expect(parseXboxAppId('<Game><ExecutableList><Executable Name="Game.exe" Id="Game" /></ExecutableList></Game>')).toBe('Game')
    expect(parseXboxAppId('<Executable Name="x.exe" Id="bad id" />')).toBeNull()
  })

  it('EA: offerId da conta vs contentID da instalação', () => {
    expect(isEaOfferId('Origin.OFR.50.0002694')).toBe(true)
    expect(isEaOfferId('1015365')).toBe(false)
  })
})

describe('Jogar (ipc)', () => {
  let db: Db
  let spawned: unknown[][]
  let opened: string[]
  let deps: IpcDeps
  beforeEach(() => {
    db = openDatabase(':memory:')
    spawned = []
    opened = []
    deps = {
      db,
      opener: { openExternal: async (u) => void opened.push(u), spawnDetached: async (...a: unknown[]) => void spawned.push(a) },
      watcher: { watch: () => undefined },
      store: { isAvailable: () => true, write: () => undefined, read: () => null, remove: () => undefined },
      cipher: { isAvailable: () => true, encrypt: (s) => Buffer.from(s), decrypt: (b) => b.toString() },
      createApi: () => { throw new Error('x') },
      resolveSteamId: async () => null,
      triggerCycle: async () => undefined,
      applyAppearance: () => undefined,
      now: () => 2_000_000_000_000,
      fs: treeFs({
        'C:\\Program Files (x86)\\Battle.net\\Battle.net.exe': '',
        'E:\\XboxGames\\Hi-Fi Rush\\Content\\MicrosoftGame.config': '<Game><Executable Name="HiFiRush.exe" Id="Game" /></Game>'
      }),
      reg: reg({})
    }
  })

  it('WoW abre pela Battle.net.exe --exec, não só a página', async () => {
    const id = repo.upsertGame(db, { name: 'World of Warcraft', coverUrl: null, preferredPlatform: 'battlenet', exePath: null, installed: true })
    repo.addPlatformLink(db, id, { platform: 'battlenet', platformGameId: 'WoWC#era', installDir: 'C:\\WoW' })
    expect(await createHandlers(deps).play(id)).toEqual({ ok: true })
    expect(spawned).toEqual([['C:\\Program Files (x86)\\Battle.net\\Battle.net.exe', 'C:\\Program Files (x86)\\Battle.net', ['--exec=launch WoWC']]])
  })

  it('sem Battle.net.exe volta ao battlenet://', async () => {
    deps.fs = treeFs({})
    const id = repo.upsertGame(db, { name: 'Diablo IV', coverUrl: null, preferredPlatform: 'battlenet', exePath: null, installed: true })
    repo.addPlatformLink(db, id, { platform: 'battlenet', platformGameId: 'Fen', installDir: 'C:\\D4' })
    expect(await createHandlers(deps).play(id)).toEqual({ ok: true })
    expect(opened).toEqual(['battlenet://Fen'])
  })

  it('Xbox abre o jogo por shell:AppsFolder, não a Microsoft Store', async () => {
    const id = repo.upsertGame(db, { name: 'Hi-Fi Rush', coverUrl: null, preferredPlatform: 'xbox', exePath: null, installed: true })
    repo.addPlatformLink(db, id, { platform: 'xbox', platformGameId: 'Tango.HiFiRush_8wekyb3d8bbwe', installDir: 'E:\\XboxGames\\Hi-Fi Rush\\Content' })
    expect(await createHandlers(deps).play(id)).toEqual({ ok: true })
    expect(spawned).toEqual([['explorer.exe', '.', ['shell:AppsFolder\\Tango.HiFiRush_8wekyb3d8bbwe!Game']]])
  })
})
