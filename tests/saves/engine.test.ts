import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { findPack, resolveSaveFiles, runSaveRules, appIdKey } from '../../src/main/saves/engine'
import { loadUserPacks, mergePacks, validatePack } from '../../src/main/saves/userPacks'
import type { SavePack } from '../../src/main/saves/rules'
import type { FileSystem } from '../../src/main/platform/types'
import { allAchievementsView } from '../../src/main/views'
import { runSyncCycle } from '../../src/main/cycle'

const NOW = 1_800_000_000
const env = { USERPROFILE: 'C:\\Users\\joao', APPDATA: 'C:\\Users\\joao\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\joao\\AppData\\Local', PROGRAMDATA: 'C:\\ProgramData' }
let db: Db

/** Sistema de ficheiros falso: caminhos completos → conteúdo; as pastas saem dos caminhos. */
function fakeFs(files: Record<string, string>): FileSystem & { reads: string[] } {
  const reads: string[] = []
  const norm = (p: string): string => p.toLowerCase()
  const keys = Object.keys(files)
  return {
    reads,
    async exists(p) {
      const n = norm(p)
      return keys.some((k) => norm(k) === n || norm(k).startsWith(`${n}\\`))
    },
    async readText(p) {
      const k = keys.find((x) => norm(x) === norm(p))
      if (!k) throw new Error('ENOENT')
      reads.push(k)
      return files[k]
    },
    async list(dir) {
      const prefix = `${norm(dir)}\\`
      const out = new Set<string>()
      for (const k of keys) if (norm(k).startsWith(prefix)) out.add(k.slice(prefix.length).split('\\')[0])
      if (out.size === 0) throw new Error('ENOENT')
      return [...out]
    }
  }
}

const PACK: SavePack = {
  id: 'jogo-teste',
  names: ['Jogo de Teste'],
  steamAppId: 4242,
  saves: ['%APPDATA%\\Estudio\\Jogo\\*\\progress.json'],
  format: 'json',
  rules: {
    CH4: { key: 'chapter', op: '>=', value: 4 },
    RELICS: { key: 'relics', op: 'count>=', value: 3 },
    HARD: [{ key: 'difficulty', op: '==', value: 'hard' }, { key: 'finished', op: '==', value: true }]
  },
  unverifiable: ['NODEATH']
}

function seedGame(name = 'Jogo de Teste', platform: repo.Platform = 'ubisoft', installDir: string | null = null): number {
  const g = repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: platform, exePath: null, installed: true })
  repo.addPlatformLink(db, g, { platform, platformGameId: `${name}-id`, installDir })
  for (const apiName of ['CH4', 'RELICS', 'HARD', 'NODEATH']) {
    repo.upsertAchievement(db, { gameId: g, origin: 'platform', platform: 'steam', apiName, name: apiName, description: null, iconUrl: null, rarityPct: 20, xp: 50, fallback: true })
  }
  return g
}

const view = (gameId: number): Record<string, [boolean, number | null, string | null]> =>
  Object.fromEntries(allAchievementsView(db, {}).filter((a) => a.gameId === gameId && a.origin === 'platform').map((a) => [a.name, [a.pending, a.unlockedAt, a.saveState]]))

beforeEach(() => {
  db = openDatabase(':memory:')
})

describe('motor das regras de save', () => {
  it('encontra o pacote pelo AppID da Steam ou pelo nome', () => {
    expect(findPack([PACK], 'Outro nome', 4242)?.id).toBe('jogo-teste')
    expect(findPack([PACK], 'JOGO DE TESTE™', null)?.id).toBe('jogo-teste')
    expect(findPack([PACK], 'Outro', 1)).toBeNull()
  })

  it('troca "*" pelas pastas que existem (sem maiúsculas) e só devolve ficheiros que existem', async () => {
    const fs = fakeFs({
      'C:\\Saves\\User1\\slot.sav': 'a',
      'C:\\Saves\\User2\\slot.sav': 'b',
      'C:\\Saves\\User3\\outro.txt': 'c'
    })
    expect((await resolveSaveFiles(fs, 'C:\\saves\\*\\slot.sav')).sort()).toEqual(['C:\\saves\\User1\\slot.sav', 'C:\\saves\\User2\\slot.sav'])
    expect(await resolveSaveFiles(fs, 'C:\\Saves\\User*\\*.txt')).toEqual(['C:\\Saves\\User3\\outro.txt'])
    expect(await resolveSaveFiles(fs, 'C:\\Nada\\*\\x')).toEqual([])
  })

  it('confirma as conquistas cuja regra passa, com a data da leitura, e marca as outras "não verificável"', async () => {
    const g = seedGame()
    const fs = fakeFs({ 'C:\\Users\\joao\\AppData\\Roaming\\Estudio\\Jogo\\7656\\progress.json': JSON.stringify({ chapter: 5, relics: [1, 2], difficulty: 'hard', finished: true }) })
    expect(await runSaveRules({ db, fs, env, packs: [PACK], nowSec: NOW, log: () => undefined })).toBe(2)
    expect(view(g)).toEqual({
      CH4: [false, NOW, 'confirmed'],
      RELICS: [true, null, null],
      HARD: [false, NOW, 'confirmed'],
      NODEATH: [true, null, 'unverifiable']
    })
    // a data não muda numa leitura seguinte; uma regra nova a passar desbloqueia com a data dessa leitura
    const fs2 = fakeFs({ 'C:\\Users\\joao\\AppData\\Roaming\\Estudio\\Jogo\\7656\\progress.json': JSON.stringify({ chapter: 6, relics: [1, 2, 3] }) })
    expect(await runSaveRules({ db, fs: fs2, env, packs: [PACK], nowSec: NOW + 100, log: () => undefined })).toBe(1)
    expect(view(g).CH4).toEqual([false, NOW, 'confirmed'])
    expect(view(g).RELICS).toEqual([false, NOW + 100, 'confirmed'])
  })

  it('sem save encontrado continua "por confirmar", mas já mostra o que não é verificável', async () => {
    const g = seedGame()
    expect(await runSaveRules({ db, fs: fakeFs({}), env, packs: [PACK], nowSec: NOW, log: () => undefined })).toBe(0)
    expect(view(g).CH4).toEqual([true, null, null])
    expect(view(g).NODEATH).toEqual([true, null, 'unverifiable'])
  })

  it('nunca lê saves em pastas de cracks ou emuladores da Steam', async () => {
    const g = seedGame()
    const pack: SavePack = { ...PACK, saves: ['%APPDATA%\\Goldberg SteamEmu Saves\\4242\\*.json', '%PROGRAMDATA%\\Steam\\CODEX\\4242\\*.json'] }
    const fs = fakeFs({
      'C:\\Users\\joao\\AppData\\Roaming\\Goldberg SteamEmu Saves\\4242\\p.json': '{"chapter":9}',
      'C:\\ProgramData\\Steam\\CODEX\\4242\\p.json': '{"chapter":9}'
    })
    const logs: string[] = []
    expect(await runSaveRules({ db, fs, env, packs: [pack], nowSec: NOW, log: (m) => logs.push(m) })).toBe(0)
    expect(fs.reads).toEqual([])
    expect(logs.filter((l) => l.includes('crack ou emulador'))).toHaveLength(2)
    expect(view(g).CH4).toEqual([true, null, null])
  })

  it('usa a pasta de instalação e o AppID guardado pelo plano de recurso', async () => {
    const g = seedGame('Nome diferente na loja', 'ea', 'D:\\Jogos\\JT')
    repo.setSyncState(db, appIdKey(g), '4242')
    const pack: SavePack = { ...PACK, saves: ['{installDir}\\save\\progress.ini'], format: 'ini', rules: { CH4: { key: 'Story.Chapter', op: '>=', value: 4 } } }
    const fs = fakeFs({ 'D:\\Jogos\\JT\\save\\progress.ini': '[Story]\nChapter=4' })
    expect(await runSaveRules({ db, fs, env, packs: [pack], nowSec: NOW, log: () => undefined })).toBe(1)
    expect(view(g).CH4[2]).toBe('confirmed')
  })

  it('só olha para os jogos pedidos (o que acabou de fechar) e ignora jogos sem lista por confirmar', async () => {
    const a = seedGame()
    const b = repo.upsertGame(db, { name: 'Jogo de Teste 2', coverUrl: null, preferredPlatform: 'gog', exePath: null, installed: true })
    const fs = fakeFs({ 'C:\\Users\\joao\\AppData\\Roaming\\Estudio\\Jogo\\1\\progress.json': '{"chapter":4}' })
    expect(await runSaveRules({ db, fs, env, packs: [PACK], nowSec: NOW, log: () => undefined, gameIds: [b] })).toBe(0)
    expect(await runSaveRules({ db, fs, env, packs: [PACK], nowSec: NOW, log: () => undefined, gameIds: [a] })).toBe(1)
  })

  it('um save estragado não pára os outros jogos', async () => {
    const g = seedGame()
    const fs = fakeFs({
      'C:\\Users\\joao\\AppData\\Roaming\\Estudio\\Jogo\\1\\progress.json': '{estragado',
      'C:\\Users\\joao\\AppData\\Roaming\\Estudio\\Jogo\\2\\progress.json': '{"chapter":4}'
    })
    expect(await runSaveRules({ db, fs, env, packs: [PACK], nowSec: NOW, log: () => undefined })).toBe(1)
    expect(view(g).CH4[2]).toBe('confirmed')
  })

  it('conquista confirmada pelo save conta para o XP no ciclo', async () => {
    seedGame()
    const fs = fakeFs({ 'C:\\Users\\joao\\AppData\\Roaming\\Estudio\\Jogo\\1\\progress.json': '{"chapter":4}' })
    const dir = 'C:\\Users\\joao\\AppData\\Roaming\\achievement-gambit\\regras-de-save'
    const fs2 = fakeFs({
      'C:\\Users\\joao\\AppData\\Roaming\\Estudio\\Jogo\\1\\progress.json': '{"chapter":4}',
      [`${dir}\\jogo.json`]: JSON.stringify(PACK)
    })
    const before = repo.getProfile(db).xpTotal
    await runSyncCycle({ db, detectors: [], fs: fs2, reg: { subkeys: async () => [], values: async () => ({}) }, log: () => undefined, now: () => NOW * 1000, steam: null, saves: { env, userPackDir: dir } })
    expect(repo.getProfile(db).xpTotal).toBeGreaterThan(before)
    expect(fs.reads).toEqual([])
  })
})

describe('pacotes do utilizador', () => {
  it('aceita só pacotes com a forma certa', () => {
    expect(validatePack(PACK)?.id).toBe('jogo-teste')
    expect(validatePack({ ...PACK, format: 'xml' })).toBeNull()
    expect(validatePack({ ...PACK, names: [] })).toBeNull()
    expect(validatePack({ ...PACK, rules: { X: { key: 'a', op: 'maior' } } })).toBeNull()
    expect(validatePack({ ...PACK, rules: { X: { regex: '(' } } })).toBeNull()
    expect(validatePack({ ...PACK, steamAppId: -1 })).toBeNull()
    expect(validatePack(null)).toBeNull()
  })

  it('lê os .json da pasta, ignora os inválidos e substitui os da app com o mesmo id', async () => {
    const dir = 'C:\\AG\\regras-de-save'
    const fs = fakeFs({
      [`${dir}\\a.json`]: JSON.stringify({ ...PACK, names: ['Do amigo'] }),
      [`${dir}\\b.json`]: '{nope',
      [`${dir}\\c.txt`]: 'x'
    })
    const logs: string[] = []
    const user = await loadUserPacks(fs, dir, (m) => logs.push(m))
    expect(user.map((p) => p.names[0])).toEqual(['Do amigo'])
    expect(logs).toHaveLength(1)
    expect(mergePacks(user, [PACK, { ...PACK, id: 'outro' }]).map((p) => `${p.id}:${p.names[0]}`)).toEqual(['jogo-teste:Do amigo', 'outro:Jogo de Teste'])
    expect(await loadUserPacks(fakeFs({}), dir, () => undefined)).toEqual([])
  })
})
