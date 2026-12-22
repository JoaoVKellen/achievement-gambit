import { describe, expect, it } from 'vitest'
import { detectEpic } from '../../src/main/platform/epic'
import type { RegistryReader } from '../../src/main/platform/types'
import { fakeFs } from './fakes'

const DIR = 'C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests'
const reg: RegistryReader = { subkeys: async () => [], values: async () => ({}) }

const item = (o: Record<string, unknown> = {}): string =>
  JSON.stringify({
    DisplayName: 'Fortnite',
    InstallLocation: 'C:\\Program Files\\Epic Games\\Fortnite',
    AppName: 'Fortnite',
    CatalogNamespace: 'fn',
    CatalogItemId: '4fe75bbc5a674f4f9b356b5c90567da5',
    LaunchExecutable: 'FortniteGame\\Binaries\\Win64\\FortniteClient-Win64-Shipping.exe',
    bIsIncompleteInstall: false,
    ...o
  })

describe('detectEpic', () => {
  it('deteta um jogo com os campos exatos', async () => {
    const fs = fakeFs({ [DIR + '\\A.item']: item() }, { [DIR]: ['A.item', 'readme.txt'] })
    const games = await detectEpic({ fs, reg, log: () => {} })
    expect(games).toEqual([
      {
        platform: 'epic',
        platformGameId: 'fn:4fe75bbc5a674f4f9b356b5c90567da5:Fortnite',
        name: 'Fortnite',
        installDir: 'C:\\Program Files\\Epic Games\\Fortnite',
        exePath:
          'C:\\Program Files\\Epic Games\\Fortnite\\FortniteGame\\Binaries\\Win64\\FortniteClient-Win64-Shipping.exe',
        installed: true
      }
    ])
  })

  it('marca instalação incompleta como não instalado e exePath null sem executável', async () => {
    const fs = fakeFs(
      { [DIR + '\\A.item']: item({ bIsIncompleteInstall: true, LaunchExecutable: '' }) },
      { [DIR]: ['A.item'] }
    )
    const [g] = await detectEpic({ fs, reg, log: () => {} })
    expect(g.installed).toBe(false)
    expect(g.exePath).toBeNull()
  })

  it('ignora .item inválido com aviso e mantém os outros', async () => {
    const logs: string[] = []
    const fs = fakeFs(
      { [DIR + '\\A.item']: item(), [DIR + '\\B.item']: '{ partido' },
      { [DIR]: ['A.item', 'B.item'] }
    )
    const games = await detectEpic({ fs, reg, log: (m) => logs.push(m) })
    expect(games.map((g) => g.name)).toEqual(['Fortnite'])
    expect(logs).toHaveLength(2)
    expect(logs[1]).toMatch(/^Epic: 1 jogo\(s\) instalado\(s\)/)
  })

  it('ignora .item sem campos obrigatórios', async () => {
    const logs: string[] = []
    const fs = fakeFs({ [DIR + '\\A.item']: '{"DisplayName":"X"}' }, { [DIR]: ['A.item'] })
    expect(await detectEpic({ fs, reg, log: (m) => logs.push(m) })).toEqual([])
    expect(logs).toHaveLength(2)
  })

  it('devolve [] e diz no registo que a pasta não existe', async () => {
    const logs: string[] = []
    expect(await detectEpic({ fs: fakeFs({}), reg, log: (m) => logs.push(m) })).toEqual([])
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatch(/^Epic: sem pasta de manifestos/)
  })
})
