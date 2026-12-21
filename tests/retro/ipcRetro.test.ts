import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { createHandlers, type Handlers, type IpcDeps } from '../../src/main/ipc'
import type { Cipher, SecretStore } from '../../src/main/secrets'
import { loadRetroCredentials } from '../../src/main/secrets'
import type { Fetch } from '../../src/main/accounts/types'
import { pruneEmulationLinks } from '../../src/main/emulation/detector'

function memStore(): SecretStore {
  const m = new Map<string, Buffer>()
  return { isAvailable: () => true, write: (n, d) => void m.set(n, d), read: (n) => m.get(n) ?? null, remove: (n) => void m.delete(n) }
}
const cipher: Cipher = { isAvailable: () => true, encrypt: (s) => Buffer.from('enc:' + s), decrypt: (b) => b.toString().slice(4) }

const KEY = 'AbC123'.repeat(5) + 'xy'
let db: Db
let store: SecretStore
let status: number
let picked: string | null
let h: Handlers

beforeEach(() => {
  db = openDatabase(':memory:')
  store = memStore()
  status = 200
  picked = null
  const http = (async (url: string) => {
    const u = new URL(url)
    if (status !== 200) return { ok: false, status, json: async () => ({}) }
    if (u.pathname.endsWith('API_GetUserProfile.php')) return { ok: true, status: 200, json: async () => ({ User: 'Dikatra' }) }
    return { ok: true, status: 200, json: async () => ({ Results: [] }) }
  }) as Fetch
  const deps: IpcDeps = {
    db,
    opener: { openExternal: async () => undefined, spawnDetached: async () => undefined },
    watcher: { watch: () => undefined },
    store,
    cipher,
    createApi: () => { throw new Error('sem steam') },
    resolveSteamId: async () => null,
    triggerCycle: async () => undefined,
    applyAppearance: () => undefined,
    now: () => 2_000_000_000_000,
    http,
    pickFile: async () => picked
  }
  h = createHandlers(deps)
})

describe('Ligar o RetroAchievements', () => {
  it('confirma a chave, guarda-a cifrada e mostra "Ligado como"', async () => {
    expect(await h.connectRetro(' dikatra ', KEY)).toEqual({ ok: true, user: 'Dikatra' })
    expect(loadRetroCredentials(store, cipher)).toEqual({ user: 'dikatra', key: KEY })
    const v = (await h.getEmulation()).retro
    expect(v.status).not.toBe('desligado')
    expect(v.user).toBe('Dikatra')
  })

  it('recusa formatos estranhos sem ir à rede', async () => {
    expect(await h.connectRetro('a b', KEY)).toEqual({ ok: false, error: 'formato' })
    expect(await h.connectRetro('dikatra', '')).toEqual({ ok: false, error: 'formato' })
  })

  it('chave recusada não fica guardada', async () => {
    status = 401
    expect(await h.connectRetro('dikatra', KEY)).toEqual({ ok: false, error: 'recusada' })
    expect(loadRetroCredentials(store, cipher)).toBeNull()
  })

  it('Desligar apaga a chave', async () => {
    await h.connectRetro('dikatra', KEY)
    await h.disconnectRetro()
    expect(loadRetroCredentials(store, cipher)).toBeNull()
    expect((await h.getEmulation()).retro.status).toBe('desligado')
  })
})

describe('Escolher ficheiro de um jogo do RetroAchievements', () => {
  let id: number
  beforeEach(() => {
    id = repo.upsertGame(db, { name: 'Crash Bandicoot', coverUrl: null, preferredPlatform: 'emulacao', exePath: null, installed: false })
    repo.addPlatformLink(db, id, { platform: 'emulacao', platformGameId: 'ps1|ra:11', installDir: null })
  })
  const links = () => repo.listGames(db).find((g) => g.id === id)!.platforms.map((p) => p.platformGameId)

  it('troca a ligação sem ficheiro pelo ficheiro e o jogo fica instalado', async () => {
    picked = 'E:\\Jogos\\Crash.cue'
    expect(await h.chooseRomFile(id)).toEqual({ ok: true, path: 'E:\\Jogos\\Crash.cue' })
    expect(links()).toEqual(['ps1|E:\\Jogos\\Crash.cue'])
    expect(repo.listGames(db).find((g) => g.id === id)!.installed).toBe(true)
    // a procura nas pastas de jogos não tira o ficheiro escolhido à mão
    repo.addPlatformLink(db, id, { platform: 'native', platformGameId: 'x', installDir: null })
    pruneEmulationLinks(db, new Set(), [])
    expect(links()).toContain('ps1|E:\\Jogos\\Crash.cue')
  })

  it('recusa ficheiros de outra consola e pastas de BIOS', async () => {
    picked = 'E:\\Jogos\\Crash.iso'
    expect(await h.chooseRomFile(id)).toEqual({ ok: false, error: 'extensao' })
    picked = 'E:\\RetroArch\\system\\scph1001.cue'
    expect(await h.chooseRomFile(id)).toEqual({ ok: false, error: 'bloqueada' })
    picked = null
    expect(await h.chooseRomFile(id)).toEqual({ ok: false, error: 'cancelado' })
    expect(links()).toEqual(['ps1|ra:11'])
  })
})
