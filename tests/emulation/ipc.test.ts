import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { createHandlers, type Handlers, type IpcDeps } from '../../src/main/ipc'
import type { Cipher, SecretStore } from '../../src/main/secrets'
import type { SteamApi } from '../../src/main/steam/api'
import { refreshLibrary } from '../../src/main/library/refresh'
import { createEmulationDetector } from '../../src/main/emulation/detector'
import { saveRomFolders, readChoices } from '../../src/main/emulation/config'
import { fallbackCandidates } from '../../src/main/achievements/fallback'
import { libraryView } from '../../src/main/views'
import { treeFs } from '../platform/drivesFake'
import type { FileSystem, RegistryReader } from '../../src/main/platform/types'

const store: SecretStore = { isAvailable: () => true, write: () => undefined, read: () => null, remove: () => undefined }
const cipher: Cipher = { isAvailable: () => true, encrypt: (s) => Buffer.from(s), decrypt: (b) => b.toString() }
const reg: RegistryReader = { subkeys: async () => [], values: async () => ({}) }
const env = { ProgramFiles: 'C:\\Program Files' }

const PCSX2 = 'C:\\Program Files\\PCSX2\\pcsx2-qt.exe'
const DUCK = 'C:\\Program Files\\DuckStation\\duckstation-qt.exe'
const RA = 'C:\\Program Files\\RetroArch\\retroarch.exe'

let db: Db
let files: Record<string, string>
let fs: FileSystem
let h: Handlers
let spawned: { exe: string; args?: string[] }[]
let watched: [number, string][]
let pickedFolder: string | null

const detector = createEmulationDetector({ db: () => db, env })
async function refresh(): Promise<void> {
  fs = treeFs(files)
  await refreshLibrary(db, [detector], { fs, reg, log: () => undefined })
  h = makeHandlers()
}
function makeHandlers(): Handlers {
  const deps: IpcDeps = {
    db,
    opener: { openExternal: async () => undefined, spawnDetached: async (exe, _cwd, args) => void spawned.push({ exe, args }) },
    watcher: { watch: (id, dir) => void watched.push([id, dir]) },
    store,
    cipher,
    createApi: () => ({}) as unknown as SteamApi,
    resolveSteamId: async () => null,
    triggerCycle: async () => undefined,
    applyAppearance: () => undefined,
    now: () => 2_000_000_000_000,
    fs,
    reg,
    env,
    pickFolder: async () => pickedFolder
  }
  return createHandlers(deps)
}
const gameNamed = (name: string): number => {
  const id = repo.findGameIdByName(db, name)
  if (id === null) throw new Error(`sem ${name}`)
  return id
}

beforeEach(() => {
  db = openDatabase(':memory:')
  spawned = []
  watched = []
  pickedFolder = null
  files = {
    [PCSX2]: '',
    'D:\\ROMs\\PS2\\Okami (USA).iso': '',
    'D:\\ROMs\\PS1\\Crash Bandicoot (USA).cue': ''
  }
  saveRomFolders(db, [{ system: 'ps2', path: 'D:\\ROMs\\PS2' }, { system: 'ps1', path: 'D:\\ROMs\\PS1' }])
})

describe('Emulação na biblioteca', () => {
  it('os jogos das pastas entram instalados, com "PS2 · PCSX2"', async () => {
    await refresh()
    const card = libraryView(db, {}).find((g) => g.name === 'Okami')
    expect(card?.installed).toBe(true)
    expect(card?.platforms).toEqual(['emulacao'])
    expect(card?.emulation).toEqual({ system: 'ps2', path: 'D:\\ROMs\\PS2\\Okami (USA).iso', systemShort: 'PS2', emulator: 'PCSX2' })
    // sem emulador de PS1 ainda: o cartão diz só o sistema
    expect(libraryView(db, {}).find((g) => g.name === 'Crash Bandicoot')?.emulation?.emulator).toBeNull()
  })

  it('jogos só de emulação não vão buscar conquistas da Steam', async () => {
    await refresh()
    expect(fallbackCandidates(db, 2_000_000_000).map((g) => g.name)).toEqual([])
  })

  it('Jogar abre o emulador em ecrã inteiro e conta as horas na pasta dele', async () => {
    await refresh()
    const id = gameNamed('Okami')
    expect(await h.play(id, undefined)).toEqual({ ok: true })
    expect(spawned).toEqual([{ exe: PCSX2, args: ['-batch', '-fullscreen', '--', 'D:\\ROMs\\PS2\\Okami (USA).iso'] }])
    expect(watched).toEqual([[id, 'C:\\Program Files\\PCSX2']])
  })

  it('sem emulador para o sistema, diz para juntar um', async () => {
    await refresh()
    expect(await h.play(gameNamed('Crash Bandicoot'), undefined)).toEqual({ ok: false, error: 'sem-emulador', system: 'ps1' })
    expect(spawned).toEqual([])
  })

  it('com vários emuladores pergunta, e lembra a escolha para o sistema', async () => {
    files[DUCK] = ''
    files[RA] = ''
    files['C:\\Program Files\\RetroArch\\cores\\swanstation_libretro.dll'] = ''
    await refresh()
    const id = gameNamed('Crash Bandicoot')
    const r = await h.play(id, undefined)
    expect(r.error).toBe('escolher-emulador')
    expect(r.emulators?.map((e) => e.name).sort()).toEqual(['DuckStation', 'RetroArch'])
    expect(await h.playEmulated(id, 'duckstation', true)).toEqual({ ok: true })
    expect(spawned[0]).toEqual({ exe: DUCK, args: ['-batch', '-fullscreen', '--', 'D:\\ROMs\\PS1\\Crash Bandicoot (USA).cue'] })
    expect(readChoices(db)).toEqual({ ps1: 'duckstation' })
    expect(await h.play(id, undefined)).toEqual({ ok: true })
    expect(spawned[1].exe).toBe(DUCK)
    // RetroArch com o núcleo certo
    expect(await h.playEmulated(id, 'retroarch', false)).toEqual({ ok: true })
    expect(spawned[2].args).toEqual(['-f', '-L', 'C:\\Program Files\\RetroArch\\cores\\swanstation_libretro.dll', 'D:\\ROMs\\PS1\\Crash Bandicoot (USA).cue'])
  })

  it('o jogo mudou de pasta: a ligação antiga sai e o jogo continua o mesmo', async () => {
    await refresh()
    const id = gameNamed('Okami')
    delete files['D:\\ROMs\\PS2\\Okami (USA).iso']
    files['D:\\ROMs\\PS2\\Clássicos\\Okami (USA).iso'] = ''
    await refresh()
    expect(gameNamed('Okami')).toBe(id)
    const links = repo.listGames(db).find((g) => g.id === id)?.platforms.map((p) => p.platformGameId)
    expect(links).toEqual(['ps2|D:\\ROMs\\PS2\\Clássicos\\Okami (USA).iso'])
  })

  it('ficheiro apagado: o jogo fica não instalado e Jogar explica', async () => {
    await refresh()
    const id = gameNamed('Okami')
    delete files['D:\\ROMs\\PS2\\Okami (USA).iso']
    await refresh()
    expect(repo.listGames(db).find((g) => g.id === id)?.installed).toBe(false)
    expect(await h.play(id, undefined)).toEqual({ ok: false, error: 'sem-ficheiro', system: 'ps2' })
  })

  it('disco desligado: os jogos ficam (por instalar) sem perder a ligação', async () => {
    await refresh()
    const id = gameNamed('Okami')
    files = { [PCSX2]: '' }
    await refresh()
    expect(repo.listGames(db).find((g) => g.id === id)?.platforms).toHaveLength(1)
  })
})

describe('Definições › Emulação', () => {
  it('mostra os emuladores, as pastas e quantos jogos há', async () => {
    await refresh()
    const v = await h.getEmulation()
    expect(v.emulators).toEqual([{ id: 'pcsx2', name: 'PCSX2', exePath: PCSX2, systems: ['ps2'], manual: false }])
    expect(v.folders).toHaveLength(2)
    expect(v.games).toEqual({ ps2: 1, ps1: 1 })
  })

  it('recusa pastas de BIOS, firmware ou chaves, e a raiz de um disco', async () => {
    await refresh()
    pickedFolder = 'C:\\RetroArch\\system'
    expect(await h.addRomFolder('ps1')).toEqual({ ok: false, error: 'bloqueada' })
    pickedFolder = 'D:\\'
    expect(await h.addRomFolder('ps1')).toEqual({ ok: false, error: 'invalida' })
    pickedFolder = 'E:\\Jogos GameCube'
    expect(await h.addRomFolder('gc')).toEqual({ ok: true, path: 'E:\\Jogos GameCube' })
  })

  it('tirar uma pasta tira os jogos nunca jogados; os jogados ficam por instalar', async () => {
    await refresh()
    const okami = gameNamed('Okami')
    db.prepare('INSERT INTO sessions (game_id, started_at, ended_at) VALUES (?, 100, 4000)').run(okami)
    await h.removeRomFolder('ps2', 'D:\\ROMs\\PS2')
    await h.removeRomFolder('ps1', 'D:\\ROMs\\PS1')
    expect(repo.findGameIdByName(db, 'Crash Bandicoot')).toBeNull()
    expect(repo.listGames(db).find((g) => g.id === okami)?.installed).toBe(false)
  })

  it('tirar uma pasta não apaga um jogo por jogar que tem uma nota', async () => {
    await refresh()
    const okami = gameNamed('Okami')
    await h.setGameNote(okami, 'começar pelo prólogo')
    await h.removeRomFolder('ps2', 'D:\\ROMs\\PS2')
    expect(repo.listGames(db).find((g) => g.id === okami)?.installed).toBe(false)
  })

  it('nome novo para um jogo de emulação', async () => {
    await refresh()
    const id = gameNamed('Okami')
    expect(await h.renameGame(id, 'Ōkami')).toEqual({ ok: true })
    await refresh()
    expect(repo.listGames(db).find((g) => g.id === id)?.name).toBe('Ōkami')
  })
})
