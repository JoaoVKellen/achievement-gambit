import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { detectSteam, readSteamManifest, steamPath } from '../../src/main/platform/steam'
import type { FileSystem, RegistryReader } from '../../src/main/platform/types'

const fx = (n: string): string => readFileSync(join(__dirname, '../fixtures/steam', n), 'utf8')

const MAIN = 'C:\\Program Files (x86)\\Steam'
const LIB = MAIN + '\\steamapps'

// Windows é insensível a maiúsculas: as chaves são comparadas em minúsculas.
function fakeFs(rawFiles: Record<string, string>, rawDirs: Record<string, string[]>): FileSystem {
  const lower = <T>(o: Record<string, T>): Record<string, T> =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v]))
  const files = lower(rawFiles)
  const dirs = lower(rawDirs)
  return {
    async exists(p) {
      return p.toLowerCase() in files || p.toLowerCase() in dirs
    },
    async readText(p) {
      const k = p.toLowerCase()
      if (!(k in files)) throw new Error('ENOENT ' + p)
      return files[k]
    },
    async list(d) {
      const k = d.toLowerCase()
      if (!(k in dirs)) throw new Error('ENOENT ' + d)
      return dirs[k]
    }
  }
}

function fakeReg(steam: string | null): RegistryReader {
  return {
    async subkeys() {
      return []
    },
    async values(path): Promise<Record<string, string>> {
      return path === 'HKCU\\Software\\Valve\\Steam' && steam !== null ? { SteamPath: steam } : {}
    }
  }
}

const reg = fakeReg('c:/program files (x86)/steam')

describe('steamPath', () => {
  it('normaliza barras para barras invertidas', async () => {
    expect(await steamPath(reg)).toBe('c:\\program files (x86)\\steam')
  })
  it('devolve null se a chave não existe', async () => {
    expect(await steamPath(fakeReg(null))).toBeNull()
  })
})

describe('detectSteam', () => {
  const base = {
    [LIB + '\\libraryfolders.vdf']: fx('libraryfolders.vdf'),
    [LIB + '\\appmanifest_1245620.acf']: fx('appmanifest_1245620.acf'),
    [LIB + '\\appmanifest_228980.acf']: fx('appmanifest_228980.acf')
  }

  it('deteta um jogo instalado e ignora os Steamworks Common Redistributables', async () => {
    const logs: string[] = []
    const fs = fakeFs(base, {
      [LIB]: ['libraryfolders.vdf', 'appmanifest_1245620.acf', 'appmanifest_228980.acf']
    })
    const games = await detectSteam({ fs, reg, log: (m) => logs.push(m) })
    expect(games).toEqual([
      {
        platform: 'steam',
        platformGameId: '1245620',
        steamAppId: 1245620,
        name: 'ELDEN RING',
        installed: true,
        installDir: MAIN + '\\steamapps\\common\\ELDEN RING',
        exePath: null
      }
    ])
  })

  it('ignora biblioteca inexistente e .acf inválido, com 2 avisos', async () => {
    const logs: string[] = []
    const fs = fakeFs(
      { ...base, [LIB + '\\appmanifest_999.acf']: '"AppState" { "appid" ' },
      { [LIB]: ['appmanifest_1245620.acf', 'appmanifest_999.acf', 'appmanifest_228980.acf'] }
    )
    const games = await detectSteam({ fs, reg, log: (m) => logs.push(m) })
    expect(games.map((g) => g.name)).toEqual(['ELDEN RING'])
    expect(logs).toHaveLength(2)
  })

  it('lê várias bibliotecas e marca como não instalado sem o bit 4', async () => {
    const lib2 = 'D:\\SteamLibrary\\steamapps'
    const fs = fakeFs(
      { ...base, [lib2 + '\\appmanifest_570.acf']: fx('appmanifest_570.acf') },
      { [LIB]: ['appmanifest_1245620.acf'], [lib2]: ['appmanifest_570.acf'] }
    )
    const games = await detectSteam({ fs, reg, log: () => {} })
    expect(games.map((g) => [g.name, g.installed])).toEqual([
      ['ELDEN RING', true],
      ['Dota 2', false]
    ])
    expect(games[1].installDir).toBe('D:\\SteamLibrary\\steamapps\\common\\dota 2 beta')
  })

  it('inclui a biblioteca principal mesmo sem libraryfolders.vdf, sem duplicar', async () => {
    const fs = fakeFs(
      { [LIB + '\\appmanifest_1245620.acf']: fx('appmanifest_1245620.acf') },
      { [LIB]: ['appmanifest_1245620.acf'] }
    )
    const games = await detectSteam({ fs, reg, log: () => {} })
    expect(games).toHaveLength(1)
  })

  it('devolve [] sem log se o Steam não está instalado', async () => {
    const logs: string[] = []
    const games = await detectSteam({
      fs: fakeFs({}, {}),
      reg: fakeReg(null),
      log: (m) => logs.push(m)
    })
    expect(games).toEqual([])
    expect(logs).toEqual([])
  })
})

describe('readSteamManifest', () => {
  const acf = (flags: number, extra = ''): string =>
    `"AppState"\n{\n\t"appid"\t\t"620"\n\t"StateFlags"\t\t"${flags}"\n${extra}}\n`
  it('lê o estado e os bytes da biblioteca onde está o jogo', async () => {
    const fs = fakeFs(
      { 'D:\\Jogos\\steamapps\\appmanifest_620.acf': acf(1026, '\t"BytesToDownload"\t\t"4000"\n\t"BytesDownloaded"\t\t"1000"\n') },
      {}
    )
    expect(await readSteamManifest(fs, [MAIN, 'D:\\Jogos'], '620')).toEqual({
      flags: 1026, bytesToDownload: 4000, bytesDownloaded: 1000, bytesToStage: 0, bytesStaged: 0
    })
  })
  it('sem manifesto ou appid estranho: null', async () => {
    const fs = fakeFs({}, {})
    expect(await readSteamManifest(fs, [MAIN], '620')).toBeNull()
    expect(await readSteamManifest(fs, [MAIN], '../x')).toBeNull()
  })
})
